"""Real buildings and named places around every ghat, from Overture Maps (OpenStreetMap, ODbL and others).
usage: ghats.py <public/geo/world.json> <building|place> <part> <of> <out.json>"""
import sys,json,os,math,time,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,shapely
from concurrent.futures import ThreadPoolExecutor
w=json.load(open(sys.argv[1]));ty,k,n,out=sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5];t0=time.time()
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
p='overturemaps-us-west-2/release/2026-12-16.0/theme=%s/type=%s/'%({'building':'buildings','place':'places','land_use':'base'}[ty],ty)
files=sorted(f.path for f in s3.get_file_info(fs.FileSelector(p)))[k::n]
C=1/3000;R=520;box={}
for g,(x,z,nx,nz) in w['ghats'].items():
    lo,la=90+x/w['dx']*C,23.85-z/w['dy']*C;box[g]=(lo,la,R/w['dx']*C,R/w['dy']*C)
flt=None
for lo,la,a,b in box.values():
    e=(pc.field('bbox','xmin')<lo+a)&(pc.field('bbox','xmax')>lo-a)&(pc.field('bbox','ymin')<la+b)&(pc.field('bbox','ymax')>la-b);flt=e if flt is None else flt|e
cols={'building':['geometry','names','class','height','num_floors'],'place':['geometry','names','basic_category','confidence'],'land_use':['geometry','names','class']}[ty]
def one(f):
    r=[]
    for o in ds.dataset(f,filesystem=s3,format='parquet').to_table(columns=cols,filter=flt).to_pylist():
        g=shapely.from_wkb(o.pop('geometry'));o['pts']=[[round((x-90)/C*w['dx'],1),round((23.85-y)/C*w['dy'],1)] for x,y in (g.exterior.coords if g.geom_type=='Polygon' else g.geoms[0].exterior.coords if g.geom_type=='MultiPolygon' else [g.centroid.coords[0]])];o['name']=(o.pop('names') or {}).get('primary');r.append(o)
    return r
res=[]
with ThreadPoolExecutor(16) as ex:
    for r in ex.map(one,files): res+=r
json.dump(res,open(out,'w'),ensure_ascii=False);print(ty,k,len(files),len(res),round(time.time()-t0))
