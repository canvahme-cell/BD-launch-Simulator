"""Everything surveyed within 1.05 km of every ghat (Overture Maps: OpenStreetMap, Google Open Buildings, Microsoft and others). usage: town.py <world.json> <bld|road|water|land|infra|place> k n out.json"""
import sys,json,os,time,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,shapely
from concurrent.futures import ThreadPoolExecutor
w=json.load(open(sys.argv[1]));t=sys.argv[2];k,n=int(sys.argv[3]),int(sys.argv[4]);t0=time.time();C=1/3000;R=1050
p={'bld':'theme=buildings/type=building/','road':'theme=transportation/type=segment/','water':'theme=base/type=water/','land':'theme=base/type=land_use/','infra':'theme=base/type=infrastructure/','place':'theme=places/type=place/'}[t]
cols={'bld':['geometry','num_floors','class','names'],'road':['geometry','class','names'],'water':['geometry','class','subtype'],'land':['geometry','class','names'],'infra':['geometry','class','names'],'place':['geometry','names','basic_category']}[t]
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
files=sorted(f.path for f in s3.get_file_info(fs.FileSelector('overturemaps-us-west-2/release/2026-12-16.0/'+p)))[k::n]
F=pc.field;X=lambda x:90+x/w['dx']*C;Y=lambda z:23.85-z/w['dy']*C;near=None;gs=[g[:2] for g in w['ghats'].values()];xs=[g[0] for g in gs];zs=[g[1] for g in gs]
area=(F('bbox','xmin')<X(max(xs)+R))&(F('bbox','xmax')>X(min(xs)-R))&(F('bbox','ymin')<Y(min(zs)-R))&(F('bbox','ymax')>Y(max(zs)+R))
for x,z in gs:
    e=(F('bbox','xmin')<X(x+R))&(F('bbox','xmax')>X(x-R))&(F('bbox','ymin')<Y(z-R))&(F('bbox','ymax')>Y(z+R));near=e if near is None else near|e
P=lambda q:[[round((x-90)/C*w['dx'],1),round((23.85-y)/C*w['dy'],1)] for x,y in q]
def one(f):
    r=[]
    for o in ds.dataset(f,filesystem=s3,format='parquet').to_table(columns=cols,filter=area&near).to_pylist():
        g=shapely.from_wkb(o.pop('geometry'));nm=(o.pop('names',None) or {}).get('primary')
        for q in getattr(g,'geoms',[g]):
            e=dict(o,t=q.geom_type[:2],pts=P(q.exterior.coords if q.geom_type=='Polygon' else q.coords))
            if nm: e['name']=nm
            r.append(e)
    return r
res=[]
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(one,files): res+=r
json.dump(res,open(sys.argv[5],'w'),ensure_ascii=False);print(t,k,len(files),len(res),round(time.time()-t0))
