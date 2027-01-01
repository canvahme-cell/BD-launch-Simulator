"""Roads, waterways and named buildings of the delta from Overture Maps. usage: ov.py <road|water|mark> k n"""
import sys,json,os,time,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,shapely
from concurrent.futures import ThreadPoolExecutor
from places import *
w,k,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);t0=time.time()
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
p={'road':'theme=transportation/type=segment/','water':'theme=base/type=water/','mark':'theme=places/type=place/','land':'theme=base/type=land_use/','bld':'theme=buildings/type=building/'}[w]
files=sorted(f.path for f in s3.get_file_info(fs.FileSelector('overturemaps-us-west-2/release/2026-12-16.0/'+p)))[k::n]
F=pc.field;flt=(F('bbox','xmin')<E)&(F('bbox','xmax')>W)&(F('bbox','ymin')<N)&(F('bbox','ymax')>S)
if w=='road': flt&=F('class').isin(['motorway','trunk','primary','secondary','tertiary','standard_gauge','unclassified'])
if w=='bld': flt&=F('class').isin(['mosque','industrial','school','temple','hospital','factory','silo','chimney'])
if w=='land': flt&=F('class').isin(['brickfield','industrial','works','quarry','commercial','retail','aquaculture','brickworks'])
cols={'road':['geometry','class','names'],'water':['geometry','class','subtype','names'],'mark':['geometry','names','basic_category'],'land':['geometry','class','names'],'bld':['geometry','class','names']}[w]
def one(f):
    o=[]
    for b in ds.dataset(f,filesystem=s3,format='parquet').to_batches(columns=cols,filter=flt):
        for r in b.to_pylist():
            g=shapely.from_wkb(r['geometry']);nm=(r['names'] or {}).get('primary')
            if w=='mark': o.append([nm,r['basic_category'],round(g.x,5),round(g.y,5)]);continue
            if g.geom_type=='LineString': o.append([r['class'],nm,0,[[round(x,5),round(y,5)] for x,y in g.simplify(3e-5).coords]])
            elif w!='road' and g.geom_type in('Polygon','MultiPolygon'): c=g.centroid;o.append([r['class'],nm,1,[[round(c.x,5),round(c.y,5)]],g.area])
    return o
R=[]
with ThreadPoolExecutor(10) as ex:
    for r in ex.map(one,files): R+=r
json.dump(R,open(f'o_{w}{k}.json','w'),ensure_ascii=False);print(w,k,len(R),round(time.time()-t0))
