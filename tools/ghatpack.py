"""Real footprints around each ghat -> public/geo/ghats.json. usage: ghatpack.py <world.json> <out.json> <buildings.json>...
Per building: x, z (tenths of a metre from the ghat), width, depth (tenths), angle (1/100 rad), floors (0 = not surveyed)."""
import sys,json,math,shapely
w=json.load(open(sys.argv[1]));bl=[b for f in sys.argv[3:] for b in json.load(open(f))];out={};BIG='dhaka fatullah munshiganj chandpur barishal patuakhali bhola jhalokati'.split()
for g,(x,z,nx,nz,*_) in w['ghats'].items():
    r=[]
    for b in bl:
        P=shapely.Polygon(b['pts']);c=P.centroid;dx,dz=c.x-x,c.y-z;d=math.hypot(dx,dz)
        if d>500 or P.area<14: continue
        q=list(P.minimum_rotated_rectangle.exterior.coords);e=[(q[i+1][0]-q[i][0],q[i+1][1]-q[i][1]) for i in (0,1)];l=[math.hypot(*v) for v in e]
        k=math.sqrt(min(1,P.area/(l[0]*l[1])))
        r.append((d,[round(dx*10),round(dz*10),round(l[0]*k*10),round(l[1]*k*10),round(math.atan2(e[0][1],e[0][0])*100),b['num_floors'] or 0]))
    r.sort(key=lambda v:v[0]);out[g]=[v for _,q in r[:1300 if g in BIG else 320] for v in q];print(g,len(r))
json.dump(out,open(sys.argv[2],'w'),separators=(',',':'))
