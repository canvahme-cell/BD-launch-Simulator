import subprocess,re,json
from concurrent.futures import ThreadPoolExecutor
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
def ls(p): return re.findall(r'<Prefix>([^<]+/)</Prefix>',subprocess.run(['curl','-s',B+'?list-type=2&delimiter=/&prefix='+p],capture_output=True,text=True).stdout)[0:]
T=[]
for z in('46/Q','45/Q'):
    for a in ls(f'sentinel-s2-l2a-cogs/{z}/'): T.append(a.strip('/'))
T=[t for t in T if re.search(r'46/Q/(A|B|C)[JKLM]$|45/Q/(Y|Z)[A-HJ]$',t)];print(T)
def sc(t):
    o=[]
    for m in(11,12):
        for s in ls(f'{t}/2026/{m}/'):
            n=s.strip('/').split('/')[-1]
            j=subprocess.run(['curl','-s',B+s+n+'.json'],capture_output=True,text=True).stdout
            try:d=json.loads(j)
            except Exception: continue
            o.append((n,d['properties'].get('eo:cloud_cover'),d.get('bbox'),s,d['properties'].get('s2:nodata_pixel_percentage')))
    return o
R=[]
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(sc,T): R+=r
json.dump(R,open('g3/scenes.json','w'))
W,S,E,N=89.85,21.75,91.35,23.85
for r in sorted(R,key=lambda r:(r[0][4:9],r[1] or 0)):
    b=r[2]
    if b and b[0]<E and b[2]>W and b[1]<N and b[3]>S and (r[1] or 0)<12: print(r[0],r[1],[round(x,2) for x in b],r[4])
