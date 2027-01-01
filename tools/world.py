"""Everything the game knows of the delta, from the prepared grids. usage: world.py <workdir> <public/geo> [check]
In: f9.npy n9.npy o9.npy (mosaic.py), cells.npz (cover.py), o_*.json (ov.py), br*.json (bridges.py). Out: world.json."""
import sys,json,math,os,time,numpy as np
from scipy.ndimage import gaussian_filter,distance_transform_edt as edt,label,map_coordinates
from skimage.graph import MCP_Geometric
from shapely.geometry import LineString
sys.path.insert(0,os.path.dirname(__file__));from places import *
src,dst=sys.argv[1:3];C=1/3000;DX=111320*math.cos(math.radians(22.9))*C;DY=110700*C;X0=round((W-90)/C);t0=time.time()
F=np.load(src+'/f9.npy');H,Wd=F.shape[0]//3,F.shape[1]//3
f=(F.reshape(H,3,Wd,3).mean((1,3),dtype=np.float32)/255);M=f>=.5      # metres from here on are measured from the grid's corner; +X0 cells for the game
lab,_=label(M,np.ones((3,3)));sz=np.bincount(lab.ravel());M=lab==(sz[1:].argmax()+1)
clr=(edt(M,sampling=(DY,DX))-edt(~M,sampling=(DY,DX))).astype(np.float32);cg=gaussian_filter(clr,1.5);GY,GX=np.gradient(cg)
land=~M;lb,_=label(land);s2=np.bincount(lb.ravel());s2[0]=0;big=s2[lb]>60;_,ix=edt(~big,return_indices=True)
smp=lambda A,x,y:map_coordinates(A,[np.atleast_1d(y)/DY-.5,np.atleast_1d(x)/DX-.5],order=1,mode='nearest')
print('grids',round(time.time()-t0))
sm=gaussian_filter(f,3)
def berth(lo,la,reach):
    """Best place for a pontoon near the listed point: on a real bank, with clear water in front."""
    r0,c0=int((N-la)/C),int((lo-W)/C);best=None
    for r in range(r0-reach,r0+reach+1):
        for c in range(c0-reach,c0+reach+1):
            if not(30<r<H-30 and 30<c<Wd-30) or not big[r,c] or not(-75<clr[r,c]<=0): continue
            gy,gx=(sm[r+2,c]-sm[r-2,c])/DY,(sm[r,c+2]-sm[r,c-2])/DX;n=math.hypot(gx,gy)
            if n<1e-5: continue
            nx,ny=gx/n,gy/n;x,y=(c+.5)*DX,(r+.5)*DY;s=0
            while s<200 and smp(f,x+nx*s,y+ny*s)[0]<.62: s+=6
            if s>=200: continue
            x+=nx*s;y+=ny*s;t=np.arange(0,620,15);w=smp(f,x+nx*t,y+ny*t);room=int(t[np.argmax(w<.5)]) if (w<.5).any() else 620
            side=min(smp(clr,x+nx*60-ny*q,y+ny*60+nx*q)[0] for q in(-60,-30,0,30,60))
            d=math.hypot(r-r0,c-c0)*35;sc=min(room,420)*.9+min(side,60)*3-(900 if smp(clr,x+nx*60,y+ny*60)[0]<40 else 0)-d*.55-max(0,215-room)*6
            if best is None or sc>best[0]: best=(sc,x,y,nx,ny,room,d)
    return best
gh={}
for k,(lo,la,t) in GHATS.items():
    b=None
    for reach in(9,20,40,70):
        b=berth(lo,la,reach)
        if b and b[5]>=(225 if t=='d' else 200): break
    if not b: print('!! no bank for',k);continue
    gh[k]=b;q=b[6]>300 or b[5]<190
    if q: print(k,'moved m',round(b[6]),'room',b[5])
print('ghats',len(gh),round(time.time()-t0))
d2=np.maximum(clr,0);cost=np.where(M,1+4.5/np.maximum(d2/73,.35)**1.3,9e3)
cell=lambda x,y:(int(y/DY),int(x/DX))
st={k:cell(b[1]+b[3]*70,b[2]+b[4]*70) for k,b in gh.items()}
mc=MCP_Geometric(cost,sampling=(DY,DX));mc.find_costs([st['dhaka']],list(st.values()));raw={k:np.array(mc.traceback(st[k])) for k in gh if k!='dhaka'};print('mcp',round(time.time()-t0))
def via(a,b):
    p=raw[a];m2=MCP_Geometric(cost,sampling=(DY,DX));m2.find_costs([st[a]],[st[b]]);q=m2.traceback(st[b]);at={tuple(c):i for i,c in enumerate(q)}
    for i,c in enumerate(p):
        h=[at[(c[0]+u,c[1]+v)] for u in(-1,0,1) for v in(-1,0,1) if (c[0]+u,c[1]+v) in at]
        if h: return np.vstack([p[:i+1],np.array(q[max(h):])])
raw['kalapara']=via('rangabali','kalapara')
ker=np.array([.04,.12,.68,.12,.04])
def smooth(p,fix):
    L=LineString(p);n=max(6,int(L.length/60));s=np.array([L.interpolate(i/n,normalized=True).coords[0] for i in range(n+1)]);a=s[0].copy();e=s[-1].copy()
    g=np.exp(-.5*(np.arange(-12,13)/5)**2);g/=g.sum();q=np.pad(s,((12,12),(0,0)),'edge');z=np.stack([np.convolve(q[:,i],g,'valid') for i in(0,1)],1);bad=smp(f,z[:,0],z[:,1])<.6;z[bad]=s[bad];s=z;s[0]=a;s[-1]=e
    for _ in range(300):
        d=smp(clr,s[:,0],s[:,1]);g=np.stack([smp(GX,s[:,0],s[:,1]),smp(GY,s[:,0],s[:,1])],1);n=np.linalg.norm(g,axis=1,keepdims=True)+1e-6
        s=s+g/n*np.clip((135-d)*.2,0,14)[:,None];q=np.pad(s,((2,2),(0,0)),'edge');s=np.stack([np.convolve(q[:,i],ker,'valid') for i in(0,1)],1);s[0]=a;s[-1]=e
    for _ in range(90):        # sharp bends in narrow rivers: back to the middle
        d=smp(clr,s[:,0],s[:,1]);bad=d<38;bad[[0,-1]]=False
        if not bad.any(): break
        g=np.stack([smp(GX,s[:,0],s[:,1]),smp(GY,s[:,0],s[:,1])],1);s[bad]+=(g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-6)*5)[bad]
    return s
def resample(q,st=45):
    L=LineString(q);n=max(3,int(round(L.length/st)));return np.array([L.interpolate(k/n,normalized=True).coords[0] for k in range(n+1)])
def centre(s,p,keep=2):
    """Narrow reaches again, on the 11 m grid: every point moves to the middle of the water it lies in."""
    n=len(s);d=smp(clr,s[:,0],s[:,1]);nar=d<95;nar[:1]=False;nar[n-keep:]=False
    for k in range(n-1):
        if (map_coordinates(F,[np.linspace(s[k][1],s[k+1][1],8)/DY*3-.5,np.linspace(s[k][0],s[k+1][0],8)/DX*3-.5],order=1)<206).any(): nar[max(1,k-2):min(n-keep,k+4)]=True
    i=0;fy,fx=DY/3,DX/3;out=[];last=0
    while i<n:
        if not nar[i]: i+=1;continue
        j=i
        while j+1<n and nar[j+1] and j-i<60: j+=1
        a,b=max(last,i-1),min(n-1,j+1);raw0=p[int(np.argmin(np.hypot(*(p-s[a]).T))):int(np.argmin(np.hypot(*(p-s[b]).T)))+1];al=np.vstack([s[a:b+1],raw0]) if len(raw0) else s[a:b+1]
        r0,r1=int(max(0,(al[:,1].min()-420)/fy)),int((al[:,1].max()+420)/fy);c0,c1=int(max(0,(al[:,0].min()-420)/fx)),int((al[:,0].max()+420)/fx)
        w=gaussian_filter((np.asarray(F[r0:r1,c0:c1],np.float32)/255),.8)>=.72;D=gaussian_filter((edt(w,sampling=(fy,fx))-edt(~w,sampling=(fy,fx))).astype(np.float32),1.2);gy,gx=np.gradient(D,fy,fx);at=lambda A,q:map_coordinates(A,[q[:,1]/fy-r0-.5,q[:,0]/fx-c0-.5],order=1,mode='nearest')
        best=None
        for src0 in(s[a:b+1],np.vstack([s[a],raw0,s[b]]) if len(raw0)>2 else None):
            if src0 is None: continue
            q=resample(src0)
            for it in range(160):
                if it in(40,80,120): q=resample(q)
                m=q[1:-1];dd=at(D,m);g=np.stack([at(gx,m),at(gy,m)],1);m=m+g*np.clip((75-dd)*.12,0,5)[:,None];q[1:-1]=m;k=.16 if it<140 else .05;q[1:-1]=q[1:-1]*(1-2*k)+k*(q[:-2]+q[2:])
            sc=at(D,resample(q,12)).min()
            if best is None or sc>best[0]+4: best=(sc,q)
            if sc>25: break
        out.append((a,b,best[1]));last=b;i=b+1
    r=[];k=0
    for a,b,q in out: r.append(s[k:a]);r.append(q if b==n-1 else q[:-1]);k=b
    if not out or out[-1][1]<n-1: r.append(s[k:])
    return np.vstack([q for q in r if len(q)])
# routes as a tree: each one leaves an earlier one where their channels part
done={};rt={};tight={'dhaka':99};order=sorted(raw,key=lambda k:(GHATS[k][2]!='d',-len(raw[k])))
for k in order:
    p=np.stack([(raw[k][:,1]+.5)*DX,(raw[k][:,0]+.5)*DY],1);par=None
    for o,pts in done.items():
        m=min(len(raw[o]),len(raw[k]));e=(np.abs(raw[o][:m]-raw[k][:m]).max(1)>1);j=int(np.argmax(e)) if e.any() else m   # same search, so the cells are shared up to the fork
        if par is None or j>par[1]: par=(o,j)
    b=gh[k];end=[b[1]+b[3]*45,b[2]+b[4]*45]
    if par is None:
        a=gh['dhaka'];s=smooth(p,0);al=(s[:,0]-a[1])*a[4]-(s[:,1]-a[2])*a[3];i0=int(np.argmax(np.abs(al)>190));sd=np.sign(al[i0]);s=np.vstack([[a[1]+a[3]*100+sd*a[4]*62,a[2]+a[4]*100-sd*a[3]*62],s[i0:]]);root=''
        s[-1]=end;s=centre(s,p);done[k]=s;rt[k]=['',0]+[int(round(v)) for v in s.ravel()]
    else:
        o,j=par;j=min(j,len(p)-1);D=done[o];i=int(np.argmin(np.hypot(D[:,0]-p[j,0],D[:,1]-p[j,1])))
        if np.hypot(*(D[i]-p[j]))>260: i=int(np.argmin(np.hypot(D[:,0]-p[j,0],D[:,1]-p[j,1])))
        i=max(1,i-4);L=np.hypot(p[j:,0]-D[i][0],p[j:,1]-D[i][1]);j+=int(np.argmax(L>150)) if (L>150).any() else len(L)-1
        q=np.vstack([D[i],p[j:]])
        s=smooth(q,1) if LineString(q).length>200 else np.array([done[o][i],end]);s[-1]=end;s=centre(s,p);done[k]=np.vstack([done[o][:i],s]);rt[k]=[o,i]+[int(round(v)) for v in s.ravel()]
    s=done[k];w=smp(f,s[:-2,0],s[:-2,1]);w10=map_coordinates(F,[s[:-2,1]/DY*3-.5,s[:-2,0]/DX*3-.5],order=1);tl=(len(rt[k])-2)//2;c=smp(clr,s[-tl:-2,0],s[-tl:-2,1]) if tl>3 else [99]
    print(f"{k:12s} {rt[k][0] or '-':10s} km {LineString(s).length/1000:5.0f} own pts {tl:4d} land {int((w<.5).sum())} fine-land {int((w10<128).sum())} tightest {min(c):4.0f} room {b[5]}");tight[k]=int(max(0,min(c)))
    if (w<.5).any(): i=int(np.argmax(w<.5));print('    !! on land at',i,'of',len(s),[round(float(v)) for v in s[i]],'own from',len(s)-tl)
print('routes',round(time.time()-t0));OX=X0*DX
# a second way in to every ghat on the way: from further down the parent route, for launches coming up river or carrying on down
alt={}
for k,v in rt.items():
    if not v[0]: continue
    o,i=v[0],v[1];D=done[o]
    if len(D)-i<14: continue
    g0=done[k][-1];near=np.hypot(D[i:,0]-g0[0],D[i:,1]-g0[1]);n=i+int(np.argmin(near));i2=min(len(D)-1,max(n,i)+8)
    a,b=cell(*D[i2]),st[k];r0,r1=max(0,min(a[0],b[0])-160),min(H,max(a[0],b[0])+160);c0,c1=max(0,min(a[1],b[1])-160),min(Wd,max(a[1],b[1])+160)
    if (r1-r0)*(c1-c0)>1.6e6: continue
    m3=MCP_Geometric(cost[r0:r1,c0:c1],sampling=(DY,DX))
    try: m3.find_costs([(a[0]-r0,a[1]-c0)],[(b[0]-r0,b[1]-c0)]);p=np.array(m3.traceback((b[0]-r0,b[1]-c0)))+[r0,c0]
    except ValueError: continue
    s=smooth(np.vstack([D[i2],np.stack([(p[1:,1]+.5)*DX,(p[1:,0]+.5)*DY],1)]),1);s[-1]=g0;s=centre(s,np.stack([(p[:,1]+.5)*DX,(p[:,0]+.5)*DY],1));w=smp(f,s[:-2,0],s[:-2,1])
    if (w<.5).any() or len(s)>260: print('no second way to',k,len(s),int((w<.5).sum()));continue
    alt[k]=[i2]+[int(round(q)) for q in s.ravel()]
print('second ways',len(alt),round(time.time()-t0))
P=lambda q:((q[0]-W)/C*DX,(N-q[1])/C*DY);B0=[]
for i in(0,1):
  for o in json.load(open(f'{src}/br{i}.json')):
    ln=LineString([P(q) for q in o['pts']])
    for k in rt:
        RL=LineString(done[k])
        if not ln.intersects(RL): continue
        x=ln.intersection(RL);q0=x if x.geom_type=='Point' else x.geoms[0];q0=q0.centroid;s=ln.project(q0);a,b=ln.interpolate(max(0,s-60)),ln.interpolate(min(ln.length,s+60));an=math.atan2(b.y-a.y,b.x-a.x)
        if any(math.hypot(e['x']-q0.x,e['z']-q0.y)<90 for e in B0): break
        en=[]
        for sg in(-1,1):
            t=0
            while t<3500 and smp(f,q0.x+sg*math.cos(an)*t,q0.y+sg*math.sin(an)*t)[0]>.4: t+=10
            en.append(t+60)
        B0.append(dict(x=q0.x,z=q0.y,a=round(an,4),l=en[0],r=en[1],rail=o['sub']=='rail',name=o['name']));break
for b in B0: print(b); b['x']=round(b['x']+OX);b['z']=round(b['z'])
for k in rt: rt[k][2::2]=[v+round(OX) for v in rt[k][2::2]]
for k in alt: alt[k][1::2]=[v+round(OX) for v in alt[k][1::2]]
g2={k:[round(float(b[1]+OX),1),round(float(b[2]),1),round(float(b[3]),4),round(float(b[4]),4),b[5],tight[k]] for k,b in gh.items()}
json.dump(dict(dx=DX,dy=DY,T=256,x0=X0,w=Wd,h=H,ghats=g2,routes=rt,alt=alt,bridges=B0),open(src+'/world0.json','w'),separators=(',',':'),ensure_ascii=False);np.save(src+'/clr.npy',clr);print('all',round(time.time()-t0),os.path.getsize(src+'/world0.json')//1024,'KB')
