"""Cut the prepared grids into the game's tiles. usage: pack.py <workdir> <public/geo>
Coarse tiles (34 m, land cover), fine tiles (11 m, water line and roads, only near the routes), world.json, map.webp."""
import sys,json,math,os,glob,time,numpy as np
from scipy.ndimage import gaussian_filter,distance_transform_edt as edt,binary_dilation,label
from PIL import Image,ImageDraw
sys.path.insert(0,os.path.dirname(__file__));from places import *
Image.MAX_IMAGE_PIXELS=None
src,dst=sys.argv[1:3];os.makedirs(dst+'/f',exist_ok=True);t0=time.time()
R=json.load(open(src+'/world0.json'));DX,DY,X0,T=R['dx'],R['dy'],R['x0'],256;C=1/3000
F=np.load(src+'/f9.npy');OLD=np.load(src+'/o9.npy');H,Wd=F.shape[0]//3,F.shape[1]//3;z=np.load(src+'/cells.npz')
fm=F.reshape(H,3,Wd,3).mean((1,3),dtype=np.float32)/255;wat=(fm*255).astype(np.uint8);was=z['water']
bare=z['bare'].copy();bare[(was>150)&(wat<110)]=255      # what has come up out of the river since 2021 is sand
px=lambda lo,la:((lo-W)*9000,(N-la)*9000)
pts=[]
for k,v in R['routes'].items(): a=np.array(v[2:]).reshape(-1,2);pts.append(a[::3]);pts.append(a[-1:])
pts=np.vstack(pts);near=np.zeros((H//4+1,Wd//4+1),bool);near[(pts[:,1]/DY/4).astype(int),((pts[:,0]/DX-X0)/4).astype(int)]=True;dist=edt(~near)*4*.0355   # km from the routes
# roads and canals
road=Image.new('L',(Wd*3,H*3));dr=ImageDraw.Draw(road);can=Image.new('L',(Wd*3,H*3));dc=ImageDraw.Draw(can);nr=0
for k in(0,1):
    for c,nm,_,p in json.load(open(f'{src}/o_road{k}.json')):
        big=c in('motorway','trunk','primary','secondary','standard_gauge');dr.line([px(*q) for q in p],fill=255 if big else 205,width=2 if big else 1);nr+=1
for o in json.load(open(src+'/o_water0.json')):
    if o[2]==0 and o[0] in('canal','river','stream') and len(o[3])>1: dc.line([px(*q) for q in o[3]],fill=255,width=1)
road=np.array(road);can=np.array(can);road[F>120]=0
print('roads',nr,round(time.time()-t0))
g=F.copy();m=(can>0)&(F<128);g[m]=150;print('canal cells burnt',int(m.sum()))
for k,b in R['ghats'].items(): # keep the small canals out of the quay itself
    c,r=int((b[0]/DX-X0)*3),int(b[1]/DY*3);s=np.s_[r-9:r+10,c-9:c+10];g[s]=F[s];bare[r//3-9:r//3+10,c//3-9:c//3+10]=0
# marks: real mosques, markets, brick kilns within reach of the river banks
M=[];seen=set();rx=__import__('re')
def mark(kind,lo,la):
    x,y=(lo-W)/C,(N-la)/C
    if not(0<x<Wd-1 and 0<y<H-1) or dist[int(y)//4,int(x)//4]>2.2 or wat[int(y),int(x)]>90: return
    X,Z=round((x+X0)*DX),round(y*DY);q=(X//(90 if kind else 120),Z//(90 if kind else 120),kind)
    if q in seen: return
    seen.add(q);M.extend([X,Z,kind])
for nm,cat,lo,la in json.load(open(src+'/o_mark0.json')):
    nm=nm or ''
    if rx.search('ইট ?ভাটা|ইটভাটা|brick ?(field|kiln|s\\b)',nm,rx.I): mark(1,lo,la)
    elif cat=='muslim_place_of_worship' or rx.search('মসজিদ|masjid|mosque',nm,rx.I): mark(0,lo,la)
    elif rx.search('বাজার$|বাজার |bazar$|bazaar$|হাট$',nm,rx.I) and not rx.search('ব্যাংক|bank|স্কুল|school',nm,rx.I): mark(2,lo,la)
    elif rx.search('উচ্চ বিদ্যালয়|প্রাথমিক বিদ্যালয়|high school|primary school',nm,rx.I): mark(3,lo,la)
for c,nm,a,p,*_ in json.load(open(src+'/o_bld0.json')):
    if c=='mosque': mark(0,*p[0])
    elif c=='school': mark(3,*p[0])
import collections;print('marks',collections.Counter(M[2::3]))
# banks that have gone into the river since 2021, along the routes
e=(was<60)&(wat>170);lb,_=label(e);sz=np.bincount(lb.ravel());ok=sz>60;ok[0]=False;e=ok[lb];land=wat<90;rim=land&binary_dilation(e,iterations=2);gr=np.gradient(gaussian_filter(fm,2));E0=[];cells=set()
for r,c in zip(*np.nonzero(rim)):
    if dist[r//4,c//4]>1.8 or (r//7,c//7) in cells: continue
    cells.add((r//7,c//7));E0+= [round((c+.5+X0)*DX),round((r+.5)*DY),round(math.atan2(gr[0][r,c]/DY,gr[1][r,c]/DX)*100)]
print('eroding spots',len(E0)//3,round(time.time()-t0))
cov=sum(z[k].astype(int) for k in z.files);wat[(cov<40)]=255
q=lambda a:np.minimum(3,(a.astype(int)+42)//85).astype(np.uint8);A=((wat.astype(int)*16+127)//255).astype(np.uint8);B=q(z['tree'])|q(z['built'])<<2|q(bare)<<4|q(z['wet'])<<6
def cut(a,tx,ty,s,fill):
    o=np.full((T*s,T*s),fill,np.uint8);x=(tx*T-X0)*s;y=ty*T*s;x1,y1=max(0,x),max(0,y);p=a[y1:max(0,y+T*s),x1:max(0,x+T*s)];o[y1-y:y1-y+p.shape[0],x1-x:x1-x+p.shape[1]]=p;return o
need=set();fine=set()
for x,y in pts:
    c,r=x/DX/T,y/DY/T
    for a in(-1,0,1):
        for b in(-1,0,1): need.add((math.floor(c)+a,math.floor(r)+b))
    for a in(-.34,0,.34):        # 3 km each side
        for b in(-.32,0,.32): fine.add((math.floor(c+a),math.floor(r+b)))
for p in glob.glob(dst+'/*_*.png')+glob.glob(dst+'/f/*.png'): os.remove(p)
tot=[0,0];tl=[];fl=[]
for c,r in sorted(need):
    if r<0 or r*T>=H or (c+1)*T<=X0: continue
    fn=f'{dst}/{c}_{r}.png';a=cut(A,c,r,1,16);b=cut(B,c,r,1,0);Image.fromarray(np.stack([a*15,b,b*0],-1).astype(np.uint8)).save(fn,optimize=True);tot[0]+=os.path.getsize(fn);tl.append(f'{c}_{r}')
for c,r in sorted(fine):
    if r<0 or r*T>=H: continue
    w=cut(g,c,r,3,255);a=(w.astype(int)*16+127)//255;rd=cut(road,c,r,3,0);b=np.where(rd>230,3,np.where(rd>0,2,0));fn=f'{dst}/f/{c}_{r}.png'
    Image.fromarray((a+b*32).astype(np.uint8)).save(fn,optimize=True);tot[1]+=os.path.getsize(fn);fl.append(f'{c}_{r}')
print('coarse',len(tl),tot[0]//1024,'KB fine',len(fl),tot[1]//1024,'KB',round(time.time()-t0))
R.update(tiles=tl,fine=fl,marks=M,ero=E0);json.dump(R,open(dst+'/world.json','w'),separators=(',',':'),ensure_ascii=False);print('world KB',os.path.getsize(dst+'/world.json')//1024)
s=3;h,w2=H//s*s,Wd//s*s;av=lambda a:(a[:h,:w2].reshape(H//s,s,Wd//s,s).mean((1,3))/255)[...,None]
col=np.array([214,205,160])*1.;col=col+(np.array([126,158,104])-col)*av(z['tree'])*.9;col=col+(np.array([190,120,96])-col)*av(z['built']);col=col+(np.array([236,222,176])-col)*av(bare);rw=np.clip(av(road[1::3,1::3])*2.2,0,1);col=col+(np.array([250,244,226])-col)*rw*.7;col=col+(np.array([84,150,172])-col)*av(wat)
Image.fromarray(col.astype(np.uint8)).save(dst+'/map.webp',quality=74,method=5);print('map',col.shape,os.path.getsize(dst+'/map.webp')//1024,round(time.time()-t0))
