"""Pack satellite land cover + routes + bridges into small game files.
usage: pack.py <workdir with cells.npz, routes.json, br*.json> <public/geo>"""
import sys,json,math,os,numpy as np
from scipy.ndimage import gaussian_filter,distance_transform_edt as edt,binary_dilation,label
from shapely.geometry import LineString,Point
from PIL import Image
src,dst=sys.argv[1:3];os.makedirs(dst,exist_ok=True)
z=np.load(src+'/cells.npz');R=json.load(open(src+'/routes.json'));DX,DY=R['DX'],R['DY'];T=256
W0,N0,C=90.0,23.85,1/3000
cov=sum(z[k].astype(int) for k in z.files);wat=z['water'].copy();wat[cov<40]=255   # no-data = open sea
H,W=wat.shape
q=lambda k:np.minimum(3,(z[k].astype(int)+42)//85).astype(np.uint8)
A=((wat.astype(int)*16+127)//255).astype(np.uint8);B=q('tree')|q('built')<<2|q('bare')<<4|q('wet')<<6
f=gaussian_filter((wat/255).astype(np.float32),2.5);land=wat<100
lb,_=label(land);sz=np.bincount(lb.ravel());sz[0]=0;land=sz[lb]>60
d,ix=edt(land==0,return_indices=True)
R['snap'].pop('jhalokati',None);R['routes'].pop('jhalokati',None)  # canal too narrow at 10 m data
gh={}
for k,(x,y) in R['snap'].items():
    r,c=int(y/DY),int(x/DX);r2,c2=int(ix[0][r,c]),int(ix[1][r,c])
    gy,gx=np.gradient(gaussian_filter((wat[r2-20:r2+21,c2-20:c2+21]/255).astype(float),4));nx,ny=gx[20,20]/DX,gy[20,20]/DY;n=math.hypot(nx,ny);nx/=n;ny/=n
    px,py=(c2+.5)*DX,(r2+.5)*DY
    # walk to the waterline, then into clear water for the pontoon
    s=0
    while s<400 and f[int((py+ny*s)/DY),int((px+nx*s)/DX)]<.62: s+=4
    gh[k]=[round(px+nx*s,1),round(py+ny*s,1),round(nx,4),round(ny,4)]
    s2=s
    while s2<6000 and f[int(min(H-1,max(0,(py+ny*s2)/DY))),int(min(W-1,max(0,(px+nx*s2)/DX)))]>.5: s2+=10
    print(k,gh[k],'river width there',s2-s)
rt={}
from scipy.ndimage import map_coordinates
clr=edt(f>.5,sampling=(DY,DX))-edt(f<=.5,sampling=(DY,DX));cg=gaussian_filter(clr,1.5);GY,GX=np.gradient(cg)
def centre(s):
    # push the channel off the inside of bends, towards deeper water, keeping it smooth
    ker=np.array([.04,.12,.68,.12,.04])
    for _ in range(300):
        yx=np.stack([s[:,1]/DY-.5,s[:,0]/DX-.5]);d=map_coordinates(clr,yx,order=1);g=np.stack([map_coordinates(GX,yx,order=1),map_coordinates(GY,yx,order=1)],1)
        n=np.linalg.norm(g,axis=1,keepdims=True)+1e-6;s=s+g/n*np.clip((135-d)*.2,0,14)[:,None]
        p=np.pad(s,((2,2),(0,0)),'edge');s=np.stack([np.convolve(p[:,i],ker,'valid') for i in (0,1)],1)
    return s
for k,xy in R['routes'].items():
    L=LineString(xy);n=max(8,int(L.length/60));p=np.array([L.interpolate(i/n,normalized=True).coords[0] for i in range(n+1)])
    pad=np.pad(p,((12,12),(0,0)),'edge');ker=np.exp(-.5*(np.arange(-12,13)/5)**2);ker/=ker.sum()
    s=np.stack([np.convolve(pad[:,i],ker,'valid') for i in (0,1)],1)
    bad=[f[int(y/DY),int(x/DX)]<.6 for x,y in s];s[bad]=p[bad]
    s=centre(s);a,b=gh['dhaka'],gh[k]
    al=(s[:,0]-a[0])*a[3]-(s[:,1]-a[1])*a[2];i0=int(np.argmax(al>190));s=np.vstack([[a[0]+a[3]*100+a[2]*62,a[1]-a[2]*100+a[3]*62],s[i0:]])  # Sadarghat berth is below the moored rows
    s[-1]=[b[0]+b[2]*45,b[1]+b[3]*45]
    rt[k]=[int(round(v)) for v in s.ravel()];print(k,len(s),'on land after smoothing',sum(f[int(y/DY),int(x/DX)]<.5 for x,y in s),'tightest m',round(min(map_coordinates(clr,np.stack([s[3:-3,1]/DY-.5,s[3:-3,0]/DX-.5]),order=1))),'min bend radius m',round(min(np.hypot(*(s[i]-s[i-2]))/max(1e-6,abs(math.remainder(math.atan2(*(s[i]-s[i-1])[::-1])-math.atan2(*(s[i-1]-s[i-2])[::-1]),2*math.pi))) /2 for i in range(4,len(s)-4))))
P=lambda q:((q[0]-W0)/C*DX,(N0-q[1])/C*DY)
B0=[];names={}
from itertools import chain
for o in chain(*(json.load(open(f'{src}/br{i}.json')) for i in (0,1))):
    ln=LineString([P(q) for q in o['pts']])
    for k,v in rt.items():
        RL=LineString(np.array(v).reshape(-1,2))
        if not ln.intersects(RL): continue
        q0=ln.intersection(RL).centroid
        s=ln.project(q0);a,b=ln.interpolate(max(0,s-60)),ln.interpolate(min(ln.length,s+60));an=math.atan2(b.y-a.y,b.x-a.x)
        if any(math.hypot(e['x']-q0.x,e['z']-q0.y)<90 for e in B0): break
        ends=[]
        for sg in(-1,1):
            t=0
            while t<2500 and f[int((q0.y+sg*math.sin(an)*t)/DY),int((q0.x+sg*math.cos(an)*t)/DX)]>.4: t+=10
            ends.append(t+60)
        B0.append(dict(x=round(q0.x),z=round(q0.y),a=round(an,4),l=ends[0],r=ends[1],rail=o['sub']=='rail',name=o['name']));break
for b in B0:print(b)
need=np.zeros((H//T+1,W//T+1),bool)
for v in rt.values():
    for x,y in np.array(v).reshape(-1,2):
        r,c=int(y/DY)//T,int(x/DX)//T;need[max(0,r-1):r+2,max(0,c-1):c+2]=True
tot=0;tl=[]
for r,c in zip(*np.nonzero(need)):
    a=np.full((T,T),16,np.uint8);b=np.zeros((T,T),np.uint8);s=A[r*T:r*T+T,c*T:c*T+T];a[:s.shape[0],:s.shape[1]]=s;b[:s.shape[0],:s.shape[1]]=B[r*T:r*T+T,c*T:c*T+T]
    fn=f'{dst}/{c}_{r}.png';Image.fromarray(np.stack([a*15,b,b*0],-1).astype(np.uint8)).save(fn,optimize=True);tot+=os.path.getsize(fn);tl.append(f'{c}_{r}')
print('tiles',len(tl),'KB',tot//1024)
json.dump(dict(dx=DX,dy=DY,T=T,w=W,h=H,tiles=tl,ghats=gh,routes=rt,bridges=B0),open(dst+'/world.json','w'),separators=(',',':'),ensure_ascii=False)
s=4;w=(wat[:H//s*s,:W//s*s].reshape(H//s,s,W//s,s).mean((1,3))/255)[...,None]
g=lambda k:(z[k][:H//s*s,:W//s*s].reshape(H//s,s,W//s,s).mean((1,3))/255)[...,None]
col=np.array([214,205,160])*1.;col=col+(np.array([126,158,104])-col)*g('tree')*.9;col=col+(np.array([190,120,96])-col)*g('built');col=col+(np.array([84,150,172])-col)*w
Image.fromarray(col.astype(np.uint8)).save(dst+'/map.webp',quality=72);print('map KB',os.path.getsize(dst+'/map.webp')//1024)
