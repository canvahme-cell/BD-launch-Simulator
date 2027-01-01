import rasterio,numpy as np,time
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
from places import W,S,E,N
C=1/3000
nx=round((E-W)/C);ny=round((N-S)/C)
out={}
def grab(tile,l,r,s,n):
    u=f"/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{tile}_Map.tif"
    with rasterio.open(u) as d:
        w=from_bounds(l,s,r,n,d.transform); a=d.read(1,window=w); print(tile,a.shape,flush=True); return a
t=time.time()
a=np.hstack([grab('N21E087',W,90,S,N),grab('N21E090',90,E,S,N)])
h=ny*4;w=nx*4;a=a[:h,:w];print(a.shape,(h,w),time.time()-t)
np.save('cover10.npy',a)
# --- corrections -------------------------------------------------------------
from scipy.ndimage import binary_closing
from skimage.draw import polygon
w=a==80
a[binary_closing(w,np.ones((7,7)))&(a==50)]=80            # bridges are classed as 'built' across the river
r0=int((N-23.7055)*12000)-170;c0=int((90.4075-W)*12000)-300  # Sadarghat: rows of moored launches are classed as 'built'
P=np.array([(470,232),(560,262),(640,310),(720,355),(800,430),(880,500),(880,560),(470,270)])/2
rr,cc=polygon(P[:,1]+r0,P[:,0]+c0);a[rr,cc]=80
# ------------------------------------------------------------------------------
b=a.reshape(ny,4,nx,4)
f=lambda *c:(np.isin(b,c).sum((1,3))*255//16).astype(np.uint8)
np.savez_compressed('cells.npz',water=f(80),built=f(50),tree=f(10,95),bare=f(60),wet=f(90),crop=f(40,30,20))
from PIL import Image
x=np.load('cells.npz');im=np.stack([x['built'],x['tree']//2,x['water']],-1);Image.fromarray(im).resize((nx//4,ny//4),Image.BOX).save('ov.png')
