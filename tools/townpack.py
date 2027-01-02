"""What town.py fetched -> public/geo/t/<ghat>.json. usage: townpack.py <world.json> <dir with town.py output> <out dir> [ghat...]
b: seven numbers a building: x z (tenths of a metre from the ghat), width, depth (tenths), angle (1/100 rad), floors (0 = tin hut), kind + 10 x facing (1/10 rad) + 1000 x room before the door (1/3 m).
kinds: 0 plain 1 shop 2 mosque 3 school 4 clinic 5 office 6 temple 7 works. r: roads [class, x, z, ...]; w: ponds; g: open grounds; p: [what, x, z, angle, name]; m: the walk from the ghat to the bazaar.
Floors are estimated unless surveyed. Which building is a shop is estimated from the roads, the markets and the listed shops near it."""
import sys,json,math,re,os,heapq,collections,random
from shapely.geometry import Polygon,Point,LineString
from shapely.strtree import STRtree
W=json.load(open(sys.argv[1]))['ghats'];D,O=sys.argv[2:4];only=sys.argv[4:];L=lambda f:json.load(open(f'{D}/{f}.json'))
B=sum((L(f'bld{k}') for k in range(8)),[]);RD,WA,LA,INF,PL=(L(k+'0') for k in('road','water','land','infra','place'));OS=L('osm');os.makedirs(O,exist_ok=True)
RET=re.compile('store|shop|restaurant|eatery|cafe|pharmacy|market|beauty|hardware|salon|mall|food|bakery')
def what(c,n,rel=None):
    c=c or '';n=n or '';l=n.lower()
    if c in('marketplace','public_market','farmers_market') or re.search(r'\b(bazar|bazaar|hat|haat)$|বাজার$|হাট$|হাঁট$',l): return 'bazar'
    if c=='muslim_place_of_worship' or rel=='muslim' or 'mosque' in l or 'masjid' in l or 'মসজিদ' in n: return 'mosque'
    if c=='hindu_place_of_worship' or rel=='hindu' or 'mandir' in l or 'mondir' in l or 'মন্দির' in n: return 'temple'
    if c in('school','college','high_school','elementary_school','college_university','place_of_learning','university','kindergarten','middle_school') or re.search('school|college|madrasa|বিদ্যালয়|কলেজ|মাদ্রাসা|স্কুল',l): return 'school'
    if c in('hospital','clinic','diagnostics_imaging_or_lab_service','health_care') or 'hospital' in l or 'হাসপাতাল' in n: return 'clinic'
    if 'police' in c: return 'police'
    if 'bank' in c: return 'bank'
    if 'fire_station' in c: return 'fire'
    if c in('government_office','government','townhall','post_office'): return 'office'
    if 'fuel' in c or 'gas_station' in c: return 'fuel'
    if c in('tower','communication_tower','mobile_phone_tower'): return 'mast'
    if c=='water_tower': return 'tank'
    if c in('chimney','kiln'): return 'chimney'
    if RET.search(c) or c in('hairdresser','electronics','convenience','shoes','supermarket','books'): return 'retail'
BN={'Choto Baishdia Bondor Bazar':'ছোট বাইশদিয়া বন্দর বাজার','Choto Baishdia Bondor Mondir':'ছোট বাইশদিয়া বন্দর মন্দির','Kalapara New Market':'কলাপাড়া নিউ মার্কেট','Chowmohoni Bazar':'চৌমুহনী বাজার','Guli Awlia Bazar':'গুলি আউলিয়া বাজার','Uzirpur Bazar':'উজিরপুর বাজার','Char Alaxander Bazar':'চর আলেকজান্ডার বাজার','Gaurango Bazar':'গৌরাঙ্গ বাজার','Dopdopia Fish Bazar':'দপদপিয়া মাছ বাজার','Fishing Market':'মাছ বাজার','Fatullah Bazar':'ফতুল্লা বাজার','Rekabi Bazar':'রিকাবী বাজার','Fatullah D.I.T Gorur Haat':'ফতুল্লা গরুর হাট','Panjabi  Bazar':'পাঞ্জাবি বাজার','মাছ বাজার - Mach Bazar':'মাছ বাজার','Chawck Bazar':'চকবাজার','Patuakhali Chok Bazar/ পটুয়াখালী চক বাজার':'পটুয়াখালী চক বাজার','Narsingpur Bazar, Shariatpur - Bhedarganj Hwy':'নরসিংহপুর বাজার','Norosinhapur Bazar, Shakhipur':'নরসিংহপুর বাজার','এম, এ আউয়াল নূরানী হাফেজিয়া  সুন্নিয়া মাদ্রাসা':'এম এ আউয়াল নূরানী মাদ্রাসা'}
NOT=re.compile(r'debat|scout|department|coaching|\bict\b|আইসিটি|ইদগাহ|eid ?gah|কবরস্থান|mazar|শহীদ মিনার|ময়দান|রোড, |road,|explore|association|club|lecturer|নীল বাস|neno|shajer|business admin|online|mobile|মোবাইল|ayaan|স্বপ্ন বাজার|debating|ভালোবাসা|shop|মেডিসিন|medicine|চেম্বার|launch ghat|পশু|relief|alumni|batch|ব্যাচ|বিক্রয়|শাখা|student|ছাত্র|hwy$.^|tsc',re.I)
PUB=re.compile(r'সরকার|উপজেলা|সদর|জেলা|স্বাস্থ্য|gov|upazila|sadar|health complex|medical college|চক্ষু|memorial|cmh',re.I)
def board(k,n):
    """The name to paint: public places keep theirs, private ones get a general word. None: this is not such a place at all."""
    n=(n or '').replace('\\n','').replace('-Main page','').strip();n=BN.get(n,n)
    if any(ord(c)>0x1d000 for c in n) or (n and NOT.search(n)): return None
    n=re.split(r'[,।/]| - ',n)[0].strip() if k!='temple' else n.split(',')[0].strip()
    if k=='mosque' and re.search('একাডেমী|barir|বাড়ি',n,re.I): return ''
    if k in('clinic','bank','police','fire','office') and not PUB.search(n): return ''
    if n in('Bazar','বাজার') or len(n)>52: return ''
    return n
KIND=dict(mosque=2,school=3,clinic=4,police=5,bank=5,fire=5,office=5,temple=6);S=dict(motorway=4,trunk=4,primary=4,secondary=3,tertiary=3,unclassified=2,residential=2,living_street=2,service=1,track=1,path=1,footway=1,pedestrian=2)
tot=0
for g,(gx,gz,nx,nz,*_) in W.items():
    if only and g not in only: continue
    rnd=random.Random(g);here=lambda e,r=1000:min(math.hypot(x-gx,z-gz) for x,z in (e['pts'] if len(e['pts'])<400 else e['pts'][::9]))<r;rel=lambda p:[(x-gx,z-gz) for x,z in p]
    bl=[]
    for b in B:
        if not here(b): continue
        P=Polygon(rel(b['pts']));c=P.centroid;d=math.hypot(c.x,c.y)
        if d>1000 or P.area<14 or any(k!=g and math.hypot(c.x+gx-v[0],c.y+gz-v[1])<d for k,v in W.items()): continue # a house between two ghats is the nearer one's
        q=list(P.minimum_rotated_rectangle.exterior.coords);e=[(q[i+1][0]-q[i][0],q[i+1][1]-q[i][1]) for i in(0,1)];l=[math.hypot(*v) for v in e];k=math.sqrt(min(1,P.area/(l[0]*l[1])))
        bl.append(dict(d=d,c=(c.x,c.y),w=l[0]*k,h=l[1]*k,a=math.atan2(e[0][1],e[0][0]),ar=P.area,fl=b['num_floors'] or 0,k=what(b.get('class'),b.get('name')),cl=b.get('class')))
    city=len(bl)>4500;town=len(bl)>1250
    roads=[(S.get(r['class'] or '',0),rel(r['pts'])) for r in RD if r['t']=='Li' and r['class']!='standard_gauge' and here(r,950)];roads=[(c,LineString(p).simplify(1.2)) for c,p in roads if c]
    clip=Point(0,0).buffer(1000);roads=[(c,q) for c,l in roads for q in getattr(l.intersection(clip),'geoms',[l.intersection(clip)]) if q.geom_type=='LineString' and q.length>6]
    # the way from the pontoon to the nearest road
    o=(-nx*17,-nz*17);lands=[(c,l) for c,l in roads if l.distance(Point(o))<420]
    if lands:
        c,l=min(lands,key=lambda q:q[1].distance(Point(o))+(40 if q[0]<2 else 0));q=l.interpolate(l.project(Point(o)))
        if q.distance(Point(o))>5: roads.append((2,LineString([o,(-nx*34,-nz*34),(q.x,q.y)] if q.distance(Point(-nx*34,-nz*34))>6 else [o,(q.x,q.y)])))
    else: roads.append((2,LineString([o,(-nx*240,-nz*240)]))) # nothing surveyed near: a village path straight inland
    T=STRtree([l for _,l in roads])
    poi={}
    for e in PL:
        if here(e): k=what(e.get('basic_category'),e.get('name'));k and board(k,e.get('name')) is not None and poi.setdefault((k,round(e['pts'][0][0]/25),round(e['pts'][0][1]/25)),(k,*rel(e['pts'])[0],e.get('name')))
    for k0,nm,rl,x,z in OS.get(g,[]):
        k=what(k0,nm,rl)
        if k and board(k,nm) is not None and math.hypot(x-gx,z-gz)<1000 and not any(p[0]==k and math.hypot(p[1]+gx-x,p[2]+gz-z)<60 for p in poi.values()): poi[(k,x,z)]=(k,x-gx,z-gz,nm)
    for e in INF:
        k=what(e['class'],None)
        if k in('mast','tank') and here(e): p=rel(e['pts']);poi[(k,*p[0])]=(k,*p[0],None)
        if e['class']=='storage_tank' and here(e) and e['t']=='Po': p=rel(e['pts']);poi[('silo',*p[0])]=('silo',sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p),None)
    def same(p,q): return p[0]==q[0] and p[0] not in('retail','silo') and (math.hypot(p[1]-q[1],p[2]-q[2])<110 or (board(p[0],p[3]) and board(p[0],p[3])==board(q[0],q[3])))
    o2=[]
    for p in sorted(poi.values(),key=lambda p:not board(p[0],p[3])):
        if not any(same(p,q) for q in o2): o2.append(p)
    poi=[p for p in o2 if not any(k!=g and math.hypot(p[1]+gx-v[0],p[2]+gz-v[1])<math.hypot(p[1],p[2]) for k,v in W.items())];core=[(x,z,1.2,120) for k,x,z,_ in poi if k=='bazar']+[(x,z,.34,55) for k,x,z,_ in poi if k=='retail']+[(0,0,1,190)]
    score=lambda x,z:sum(w*math.exp(-((x-u)**2+(z-v)**2)/r/r) for u,v,w,r in core)
    BT=STRtree([Point(b['c']) for b in bl]) if bl else None
    for k,x,z,_ in poi:
        if k in KIND and BT is not None:
            c=[bl[i] for i in BT.query(Point(x,z).buffer(45))];c=[b for b in c if not b['k'] and b['ar']>(60 if k in('mosque','temple') else 90)]
            if c: b=min(c,key=lambda b:math.hypot(b['c'][0]-x,b['c'][1]-z)-min(20,b['ar']/30));b['k']=k;b['own']=1
    for b in bl:
        i=T.nearest(Point(b['c']));c,l=roads[i];q=l.interpolate(l.project(Point(b['c'])));dx,dz=q.x-b['c'][0],q.y-b['c'][1];b['rd']=math.hypot(dx,dz);b['f']=math.atan2(dz,dx);s=score(*b['c'])+(.35 if c>2 else .1 if c>1 and town else 0)
        # nothing stands in the road: a house the survey puts there steps back, and a shop opens as far as the verge allows
        half=abs(math.cos(b['f']-b['a']))*b['w']/2+abs(math.sin(b['f']-b['a']))*b['h']/2;room=b['rd']-half-{1:1.0,2:1.7,3:2.8,4:4.0}[c]
        if room<1.3 and b['rd']>.5: mv=min(6,1.3-room);b['c']=(b['c'][0]-math.cos(b['f'])*mv,b['c'][1]-math.sin(b['f'])*mv);b['rd']+=mv;room+=mv
        b['room']=max(0,min(9,round(room*3)))
        reach=max(b['w'],b['h'])/2+(13 if c>2 else 8);b['s']=s if b['rd']<reach else s*.55 if b['d']<170 and b['rd']<45 else 0
        b['kind']=KIND.get(b['k'],0) or (7 if b['cl'] in('industrial','warehouse') or b['ar']>1100 else 1 if b['s']>.42 and b['ar']<650 else 0)
        if not b['fl']: a=b['ar'];b['fl']=(2+int(rnd.random()*min(6,a/55)) if city and a>=45 else 1+int(rnd.random()*min(4,a/80)) if town and a>=60 else 1+int(rnd.random()*2.2) if a>150 and rnd.random()<.45 else 0) if not(b['kind']==7) else 0
    bl.sort(key=lambda b:b['d']-(260 if b['kind'] in(2,3,4,5,6) else 120 if b['kind'] else 0)-(b['fl']>4)*120);bl=bl[:3300 if city else 2400]
    # the walk: along the roads to where the market is thickest
    nodes=collections.defaultdict(dict);key=lambda p:(round(p[0]/3),round(p[1]/3));at={}
    for c,l in roads:
        pts=[l.interpolate(t) for t in [i*12 for i in range(int(l.length/12)+1)]+[l.length]]+[Point(p) for p in l.coords];pts.sort(key=l.project)
        for p,q in zip(pts,pts[1:]):
            a,b2=key((p.x,p.y)),key((q.x,q.y));at[a]=(p.x,p.y);at[b2]=(q.x,q.y)
            if a!=b2: w=p.distance(q)*(1.25 if c<2 else 1);nodes[a][b2]=min(w,nodes[a].get(b2,9e9));nodes[b2][a]=nodes[a][b2]
    ks=list(at);KT=STRtree([Point(at[k]) for k in ks])
    for i,k in enumerate(ks): # crossings that share no vertex
        for j in KT.query(Point(at[k]).buffer(5)):
            if j!=i: d=math.hypot(at[k][0]-at[ks[j]][0],at[k][1]-at[ks[j]][1])+.5;nodes[k].setdefault(ks[j],d);nodes[ks[j]].setdefault(k,d)
    s0=min(ks,key=lambda k:math.hypot(at[k][0]-o[0],at[k][1]-o[1]));dist={s0:0};prev={};hq=[(0,s0)]
    while hq:
        d,k=heapq.heappop(hq)
        if d>dist[k]: continue
        for q,w in nodes[k].items():
            if d+w<dist.get(q,9e9): dist[q]=d+w;prev[q]=k;heapq.heappush(hq,(d+w,q))
    shop=STRtree([Point(b['c']) for b in bl if b['kind']==1]) if any(b['kind']==1 for b in bl) else None;best=None
    for k,d in dist.items():
        if 120<d<1000:
            path=[k]
            v=(len(shop.query(Point(at[k]).buffer(70))) if shop is not None else 0)+min(d,500)/25+(30 if any(p[0]=='bazar' and math.hypot(p[1]-at[k][0],p[2]-at[k][1])<50 for p in poi) else 0)
            if best is None or v>best[0]: best=(v,k)
    k=best[1] if best else max(dist,key=dist.get);walk=[at[k]]
    while k in prev: k=prev[k];walk.append(at[k])
    walk=walk[::-1];walk=list(LineString(walk).simplify(1.5).coords) if len(walk)>1 else [o,(-nx*200,-nz*200)]
    i1=lambda v:round(v*10);P=[]
    for k,x,z,nm in poi:
        if k=='retail' or (k in('office','fire') and not board(k,nm)): continue
        if BT is not None and k in KIND and any(b.get('own') and b['k']==k and math.hypot(b['c'][0]-x,b['c'][1]-z)<65 for b in bl): b=min((b for b in bl if b.get('own') and b['k']==k),key=lambda b:math.hypot(b['c'][0]-x,b['c'][1]-z));P.append([k,i1(b['c'][0]),i1(b['c'][1]),round(b['f']*100),board(k,nm) or '',1])
        else: l=roads[T.nearest(Point(x,z))][1];q=l.interpolate(l.project(Point(x,z)));P.append([k,i1(x),i1(z),round(math.atan2(q.y-z,q.x-x)*100),board(k,nm) or '',0])
    P.sort(key=lambda p:math.hypot(p[1],p[2]));seen=collections.Counter();P2=[]
    for p in P:
        seen[p[0]]+=1
        if seen[p[0]]<=dict(bazar=5,school=12,mosque=14,temple=6,silo=24,chimney=6).get(p[0],6): P2.append(p)
    pond=[]
    for e in WA:
        if e['t']=='Po' and e['subtype'] in('pond','water','lake','reservoir') and here(e,900):
            q=Polygon(rel(e['pts'])).buffer(0)
            if 60<q.area<30000 and q.geom_type=='Polygon' and math.hypot(q.centroid.x,q.centroid.y)<950: pond.append([i1(v) for p in list(q.simplify(1.5).exterior.coords)[:-1] for v in p])
    gr=[]
    for e in LA:
        if e['class'] in('pitch','playground','park','recreation_ground','grave_yard','stadium') and e['t']=='Po' and here(e,900):
            q=Polygon(rel(e['pts'])).buffer(0)
            if 200<q.area<40000 and q.geom_type=='Polygon': gr.append([e['class']]+[i1(v) for p in list(q.simplify(2).exterior.coords)[:-1] for v in p])
    out=dict(b=[v for b in bl for v in(i1(b['c'][0]),i1(b['c'][1]),i1(b['w']),i1(b['h']),round(b['a']*100),b['fl'],b['kind']+10*(round(b['f']*10)%63)+1000*b['room'])],r=[[c]+[i1(v) for p in l.coords for v in p] for c,l in roads],w=pond[:70],g=gr[:20],p=P2,m=[i1(v) for p in walk for v in p])
    f=f'{O}/{g}.json';json.dump(out,open(f,'w'),separators=(',',':'),ensure_ascii=False);tot+=os.path.getsize(f)
    print(g,len(bl),'shops',sum(b['kind']==1 for b in bl),'roads',len(roads),'ponds',len(pond),'walk',round(LineString(walk).length),dict(seen),flush=True)
print(tot//1024,'KB')
