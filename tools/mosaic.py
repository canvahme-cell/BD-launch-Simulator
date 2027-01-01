"""December 2026 water on a 1/9000 degree grid: fine.npz (f = water 0..255, n = where Sentinel data exists)."""
import numpy as np,json,time,glob,os
from scipy.ndimage import binary_closing,binary_opening,label,zoom
from skimage.draw import polygon,line
from places import *
t0=time.time();f9=9000;w=round((E-W)*f9);h=round((N-S)*f9);I=np.zeros((h,w),np.uint8)
for fn in glob.glob('w/*.npz'):
    c,r=map(int,os.path.basename(fn)[:-4].split('_'));a=np.load(fn)['i'];y,x=r*768,c*768;q=a[:max(0,h-y),:max(0,w-x)];I[y:y+q.shape[0],x:x+q.shape[1]]=q
n=I>0;print('have',n.mean(),time.time()-t0)
wc=np.load('cover10.npy')                       # 1/12000 degree
yy=((np.arange(h)+.5)*12000/f9).astype(int);xx=((np.arange(w)+.5)*12000/f9).astype(int);old=wc[yy][:,xx]
ow=(old==80)|(old==0);f=np.clip((I.astype(np.float32)-128+14)/40,0,1)   # MNDWI -.14 .. +.26
m=f>=.5
# bridges hide the river: close the water under every bridge line
close=np.zeros_like(m);P=lambda lo,la:(int((N-la)*f9),int((lo-W)*f9))
for i in(0,1):
    for o in json.load(open(f'br{i}.json')):
        for a,b in zip(o['pts'],o['pts'][1:]):
            r,c=line(*P(*a),*P(*b));k=(r>6)&(r<h-7)&(c>6)&(c<w-7);r,c=r[k],c[k]
            for d in range(-6,7,2): close[np.clip(r+d,0,h-1),c]=True;close[r,np.clip(c+d,0,w-1)]=True
cl=np.zeros_like(m)
for y in range(0,h,1500):   # in strips, to keep memory low
    a,b=max(0,y-20),min(h,y+1520);cl[y:y+1500]=binary_closing(m[a:b],np.ones((9,9)))[y-a:y-a+1500]
town=np.zeros((h,1),bool);town[:int((N-23.55)*f9)]=True;m|=cl&(close|ow&town)        # rows of moored launches and ferries: water before, holes now
r0=int((N-23.7055)*12000)-170;c0=int((90.4075-W)*12000)-300
Q=np.array([(470,232),(560,262),(640,310),(720,355),(800,430),(880,500),(880,560),(470,270)])/2
rr,cc=polygon((Q[:,1]+r0)*.75,(Q[:,0]+c0)*.75);m[rr,cc]=True
lb,_=label(m,np.ones((3,3)));sz=np.bincount(lb.ravel());keep=sz>70;keep[0]=False;m=keep[lb]
lb,_=label(~m);sz=np.bincount(lb.ravel());small=sz<16;small[0]=False;m|=small[lb]   # single boats
print('water',time.time()-t0)
del lb,close,cl;f=(f*255).astype(np.uint8);g=np.where(m,np.maximum(f,143),np.minimum(f,112)).astype(np.uint8);g[~n]=np.where(ow[~n],255,0);del f
print('changed to land km2',((ow&~m&n).sum()*.000136).round(),'to water',((~ow&m&n).sum()*.000136).round())
np.save('f9.npy',g);np.save('n9.npy',n);np.save('o9.npy',old);print(time.time()-t0)
from PIL import Image

def pic(sl,fn):
    o,a,N2,G=ow[sl],m[sl],n[sl],old[sl];Image.fromarray(np.stack([np.where(o&~a&N2,255,G//2),np.where(~o&a&N2,255,G//2),g[sl]],-1).astype(np.uint8)).save(fn)
pic((slice(None,None,12),slice(None,None,12)),'chg.png');y=int((N-23.3)*f9);x=int((90.5-W)*f9);pic((slice(y,y+1400),slice(x,x+1500)),'chg2.png')
