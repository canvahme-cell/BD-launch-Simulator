import numpy as np,json,math,time
from skimage.graph import MCP_Geometric
from scipy.ndimage import distance_transform_edt as edt,label
from shapely.geometry import LineString,Point
W,S,E,N=90.0,21.75,91.35,23.85;C=1/3000;DX=111320*math.cos(math.radians(22.9))*C;DY=110700*C
z=np.load('cells.npz');wat=z['water'];H,WW=wat.shape;m=wat>=128
G=dict(dhaka=(90.4100,23.7055),fatullah=(90.4790,23.6300),munshiganj=(90.5290,23.5590),chandpur=(90.6440,23.2330),barishal=(90.3740,22.7010),bhola=(90.6500,22.7850),patuakhali=(90.3350,22.3650),amtali=(90.2230,22.1330),betua=(90.8300,22.1900),monpura=(90.9500,22.2900),hatiya=(91.0700,22.3400),rangabali=(90.4154,22.0281),kalapara=(90.2246,21.9828))
st=2 # route grid = 2 cells
M=m[:H//st*st,:WW//st*st].reshape(H//st,st,WW//st,st).mean((1,3))>=.5
dist=edt(M)
lab,_=label(M,np.ones((3,3)));sz=np.bincount(lab.ravel());big=lab==(sz[1:].argmax()+1)
cost=np.where(M,1+14/np.maximum(dist,1)**1.3,300.)
dd,idx=edt(~big,return_indices=True)
def cell(p): return int((N-p[1])/C/st),int((p[0]-W)/C/st)
sn={}
for k,p in G.items():
    r,c=cell(p);sn[k]=(int(idx[0][r,c]),int(idx[1][r,c]));print(k,'snap m',round(dd[r,c]*73),'w',round(dist[sn[k]]*73))
t=time.time();mc=MCP_Geometric(cost,sampling=(DY*st,DX*st));mc.find_costs([sn['dhaka']],list(sn.values()));print('mcp',time.time()-t)
rt={}
def via(a,b):
    # launches to b call at a on the way: follow a's channel as far as it is shared, then a's own way on to b
    p=mc.traceback(sn[a]);m2=MCP_Geometric(cost,sampling=(DY*st,DX*st));m2.find_costs([sn[a]],[sn[b]]);q=m2.traceback(sn[b])
    at={c:i for i,c in enumerate(q)};i=next(i for i,c in enumerate(p) if any((c[0]+u,c[1]+v) in at for u in(-1,0,1) for v in(-1,0,1)))
    j=max(at[(p[i][0]+u,p[i][1]+v)] for u in(-1,0,1) for v in(-1,0,1) if (p[i][0]+u,p[i][1]+v) in at)
    return p[:i+1]+q[j:]
for k in G:
    if k=='dhaka':continue
    p=via('rangabali',k) if k=='kalapara' else mc.traceback(sn[k]);bad=sum(not M[a] for a in p)
    xy=[((c+.5)*st*DX,(r+.5)*st*DY) for r,c in p]
    L=LineString(xy);rt[k]=dict(cells=p,xy=xy)
    print(k,'km',round(L.length/1000,1),'nonwater',bad,'min clear m',round(min(dist[a] for a in p[4:-4])*73))
json.dump(dict(routes={k:v['xy'] for k,v in rt.items()},snap={k:((c+.5)*st*DX,(r+.5)*st*DY) for k,(r,c) in sn.items()},DX=DX,DY=DY),open('routes.json','w'))
b=json.load(open('br0.json'))+json.load(open('br1.json'))
P=lambda q:((q[0]-W)/C*DX,(N-q[1])/C*DY)
seen=[]
for o in b:
    ln=LineString([P(q) for q in o['pts']])
    for k,v in rt.items():
        R=LineString(v['xy'])
        if ln.intersects(R):
            q=ln.intersection(R);q=q if q.geom_type=='Point' else q.centroid
            d=min((Point(s['p']).distance(q) for s in seen),default=9e9)
            if d<1:continue
            seen.append(dict(p=(q.x,q.y),name=o['name'],cls=o['cls'],sub=o['sub'],len=round(ln.length),rng=o['rng'],ll=(round(W+q.x/DX*C,4),round(N-q.y/DY*C,4)),near=round(d)))
for s in seen:print(s['ll'],s['name'],s['cls'],s['sub'],s['len'],s['rng'],s['near'])
from PIL import Image,ImageDraw
im=Image.open('ov.png').convert('RGB');dr=ImageDraw.Draw(im)
for k,v in rt.items(): dr.line([(x/DX/4,y/DY/4) for x,y in v['xy']],fill=(255,255,255),width=2)
im.save('ovr.png')
