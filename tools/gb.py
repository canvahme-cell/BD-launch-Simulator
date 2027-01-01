"""Building footprints within 520 m of every ghat, for ghatpack.py. usage: gb.py <world0.json> k n out.json"""
import sys,json,os,time,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,shapely
from concurrent.futures import ThreadPoolExecutor
w=json.load(open(sys.argv[1]));k,n=int(sys.argv[2]),int(sys.argv[3]);t0=time.time();C=1/3000;R=520
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
files=sorted(f.path for f in s3.get_file_info(fs.FileSelector('overturemaps-us-west-2/release/2026-12-16.0/theme=buildings/type=building/')))[k::n]
F=pc.field;X=lambda x:90+x/w['dx']*C;Y=lambda z:23.85-z/w['dy']*C;xs=[g[0] for g in w['ghats'].values()];zs=[g[1] for g in w['ghats'].values()]
area=(F('bbox','xmin')<X(max(xs)+R))&(F('bbox','xmax')>X(min(xs)-R))&(F('bbox','ymin')<Y(min(zs)-R))&(F('bbox','ymax')>Y(max(zs)+R));near=None
for x,z,*_ in w['ghats'].values():
    e=(F('bbox','xmin')<X(x+R))&(F('bbox','xmax')>X(x-R))&(F('bbox','ymin')<Y(z-R))&(F('bbox','ymax')>Y(z+R));near=e if near is None else near|e
def one(f):
    r=[]
    for o in ds.dataset(f,filesystem=s3,format='parquet').to_table(columns=['geometry','num_floors'],filter=area&near).to_pylist():
        g=shapely.from_wkb(o['geometry']);g=g if g.geom_type=='Polygon' else max(g.geoms,key=lambda q:q.area)
        r.append(dict(pts=[[round((x-90)/C*w['dx'],1),round((23.85-y)/C*w['dy'],1)] for x,y in g.exterior.coords],num_floors=o['num_floors']))
    return r
res=[]
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(one,files): res+=r
json.dump(res,open(sys.argv[4],'w'));print(k,len(files),len(res),round(time.time()-t0))
