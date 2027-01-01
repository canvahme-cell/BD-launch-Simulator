"""December 2026 water from Sentinel-2 (three clear days, median) on a 1/9000 degree grid, one file per map tile."""
import rasterio,numpy as np,time,json,os,sys,threading
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from concurrent.futures import ThreadPoolExecutor
from places import *
B='/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/';SC=json.load(open('scenes.json'));os.makedirs('w',exist_ok=True)
DAYS=['20261203','20261211','20261216'];f=1/9000;n=768;t0=time.time()
by={}
for s in SC:
    d=s[0].split('_')[2]
    if d in DAYS and (s[1] or 0)<3: by.setdefault(d,[]).append(s)
T=set(map(tuple,json.load(open('tiles1.json')))) if len(sys.argv)<2 else set(map(tuple,json.load(open(sys.argv[1]))))
for lo,la,_ in GHATS.values():
    c,r=int((lo-W)*3000)//256,int((N-la)*3000)//256
    T|={(c+a,r+b) for a in(-1,0,1) for b in(-1,0,1)}
T=[t for t in T if 0<=t[0]<18 and 0<=t[1]<25 and not os.path.exists(f'w/{t[0]}_{t[1]}.npz')];T.sort(key=lambda t:(t[1],t[0]))
def rd(path,b,l,t):
    with rasterio.open(B+path+b+'.tif') as d, WarpedVRT(d,crs='EPSG:4326',transform=from_origin(l,t,f,f),width=n,height=n,resampling=Resampling.bilinear) as v: return v.read(1).astype(np.float32)
def one(k):
    c,r=k;l=W+c*n*f;t=N-r*n*f;e=l+n*f;b=t-n*f;I=[];V=[]
    for d in DAYS:
        cand=[s for s in by[d] if s[2][0]<e and s[2][2]>l and s[2][1]<t and s[2][3]>b]
        cand.sort(key=lambda s:-(min(e,s[2][2])-max(l,s[2][0]))*(min(t,s[2][3])-max(b,s[2][1])))
        G=None
        for s in cand:
            try: q=[rd(s[3],x,l,t) for x in('B03','B08','B11')]
            except Exception as ex: print(k,s[0],str(ex)[:80]);continue
            ok=(q[0]>0)&(q[1]>0)&(q[2]>0)
            if G is None: G=[np.where(ok,x,np.nan) for x in q]
            else:
                m=np.isnan(G[0])&ok
                for i in range(3): G[i][m]=q[i][m]
            if not np.isnan(G[0]).any(): break
        if G is None: continue
        g,ni,s=[np.maximum(x,1) for x in G];I.append((g-s)/(g+s));V.append((ni-s)/(ni+s))
    if not I: print('nothing for',k);return
    with np.errstate(all='ignore'): i,v=np.nanmedian(I,0),np.nanmedian(V,0)
    np.savez_compressed(f'w/{c}_{r}.npz',i=np.where(np.isnan(i),0,np.clip(i*100+128,1,255)).astype(np.uint8),v=np.where(np.isnan(v),0,np.clip(v*100+128,1,255)).astype(np.uint8))
print('to do',len(T),flush=True);done=0
with ThreadPoolExecutor(20) as ex:
    for _ in ex.map(one,T):
        done+=1
        if done%40==0: print(done,round(time.time()-t0),flush=True)
print('done',round(time.time()-t0))
