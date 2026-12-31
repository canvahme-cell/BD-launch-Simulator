# reads only row groups whose bbox stats intersect; all route boxes in one pass
import sys,json,time,pyarrow.dataset as ds,pyarrow.compute as pc,pyarrow.fs as fs,shapely
from concurrent.futures import ThreadPoolExecutor
k,n=int(sys.argv[1]),int(sys.argv[2]);t0=time.time()
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=__import__('os').environ.get('HTTPS_PROXY'),tls_ca_file_path='/root/.ccr/ca-bundle.crt') if 'tls_ca_file_path' in (fs.S3FileSystem.__init__.__doc__ or '') else fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=__import__('os').environ.get('HTTPS_PROXY'))
p='overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment/'
files=sorted(f.path for f in s3.get_file_info(fs.FileSelector(p)))[k::n]
print(k,len(files),time.time()-t0,flush=True)
W,S,E,N=90.0,21.75,91.35,23.85
flt=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
def one(f):
    out=[]
    d=ds.dataset(f,filesystem=s3,format='parquet')
    for b in d.to_batches(columns=['geometry','names','class','subtype','road_flags','rail_flags'],filter=flt):
        for o in b.to_pylist():
            fl=(o['road_flags'] or [])+(o['rail_flags'] or [])
            br=[x for x in fl if 'is_bridge' in (x['values'] or [])]
            if not br: continue
            g=shapely.from_wkb(o['geometry'])
            if g.length*108000<120: continue
            out.append(dict(name=(o['names'] or {}).get('primary'),cls=o['class'],sub=o['subtype'],rng=[x['between'] for x in br],pts=[list(c) for c in g.coords]))
    return out
res=[]
with ThreadPoolExecutor(12) as ex:
    for r in ex.map(one,files): res+=r
json.dump(res,open(f'br{k}.json','w'));print(k,len(res),time.time()-t0)
