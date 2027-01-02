import * as THREE from 'three';
import * as geo from './geo';
const C = (s: string) => new THREE.Color(s);
export type Wx = 'clear' | 'cloudy' | 'fog' | 'rain' | 'gale' | 'storm';
export const O = new THREE.Vector3(); // floating origin, world metres
export const U = {
  tMap: { value: geo.tex as THREE.Texture }, tFin: { value: geo.fine as THREE.Texture }, uFin: { value: new THREE.Vector4() }, uFlood: { value: 0 }, uMap: { value: new THREE.Vector4() }, uOff: { value: new THREE.Vector2() },
  uT: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: C('#fff') }, uAmb: { value: C('#888') },
  uZen: { value: C('#48f') }, uHor: { value: C('#def') }, uGlow: { value: C('#fa6') }, uFog: { value: .00012 },
  uNight: { value: 0 }, uCloud: { value: .3 }, uChop: { value: .3 }, uAmp: { value: .2 }, uWet: { value: 0 }, uFlash: { value: 0 },
  uTrail: { value: 1 }, uTide: { value: 0 }, uJolt: { value: 0 }, uSilt: { value: C('#6b6a48') }, uDeep: { value: C('#2f3d32') },
  uShip: { value: new THREE.Vector4() }, uShipD: { value: new THREE.Vector3(40, 6, 14) }, uShipC: { value: C('#1d6fae') },
  uLamp: { value: new THREE.Vector4() }, uLampD: { value: new THREE.Vector3(1, 0, 0) }, tN: { value: null as THREE.Texture | null }, uSq: { value: new THREE.Vector4(-.72, -.69, 0, 0) }, tC: { value: null as THREE.Texture | null }, uMist: { value: 0 }, uSeas: { value: 0 }, uPlane: { value: new THREE.Vector4() },
};
/** The swell, the same everywhere: crests run with the wind, are sharper than the troughs and come in sets; a long roller builds under them in heavy weather. Needs uOff, uT and uAmp. */
const SWELL = /* glsl */`float swell(vec2 q){float h=.5*sin(q.x*.062+q.y*.031-uT*.9)+.32*sin(q.x*-.041+q.y*.094-uT*1.05)+.18*sin(q.x*.17+q.y*.13-uT*1.5)+.35*smoothstep(1.,2.8,uAmp)*sin(q.x*.034+q.y*.021-uT*.62);return (h+.3*(h*h-.2))*(.78+.22*sin(q.x*.0071-q.y*.0093+uT*.13))*uAmp;}
`;
/** Height of the surface at a scene position, for every vertex shader that lies on the water: swell, calmer over shallows, laid against the player's hull so that it never stands in her hold, and the live wake. */
export const SEA = /* glsl */`uniform vec2 uOff;uniform float uT,uAmp,uTide;uniform sampler2D tMap,tSim;uniform vec4 uMap,uSim,uShip,uPlane;uniform vec3 uShipD;
`+SWELL+/* glsl */`float sea(vec2 w){float far=distance(w,cameraPosition.xz);if(far>420.)return 0.;vec2 q=w+uOff;float h=swell(q)*mix(.15,1.,smoothstep(.5,.85,texture2D(tMap,q*uMap.zw).r+uTide))*(1.-smoothstep(120.,420.,far));
  if(uPlane.w>0.){vec2 r=w-uShip.xy,l=vec2(dot(r,uShip.zw),dot(r,vec2(-uShip.w,uShip.z))),e=max(abs(l)-uShipD.xz,0.);float k=1.-smoothstep(0.,8.,length(e));if(k>0.){float c=uPlane.x+uPlane.y*l.x+uPlane.z*l.y;h=mix(h,clamp(h,c-.8,c+.25),k);}}
  return h;}
float simY(vec2 w){if(uSim.z<=0.)return 0.;vec2 s=(w-uSim.xy)*uSim.z;return all(greaterThan(s,vec2(.01)))&&all(lessThan(s,vec2(.99)))?texture2D(tSim,s).r*.8:0.;}
`;
export const COMMON = /* glsl */`
uniform sampler2D tMap,tN; uniform float uMist; uniform vec4 uMap; uniform vec2 uOff; uniform float uT,uFog,uNight,uCloud,uChop,uAmp,uWet,uFlash;
uniform vec3 uSun,uSunC,uAmb,uZen,uHor,uGlow,uSilt,uDeep;
uniform float uTide,uSeas;
uniform sampler2D tFin;uniform vec4 uFin;uniform float uFlood;float gRoad=0.;
vec4 mapLo(vec2 w){vec4 m=texture2D(tMap,w*uMap.zw);m.r+=uTide+uFlood*(.06+m.a*.5);return m;}
vec4 mapAt(vec2 w){vec4 m=texture2D(tMap,w*uMap.zw);vec2 q=(w+uFin.xy)*uFin.zw,e=min(q,1.-q);float k=smoothstep(0.,.04,min(e.x,e.y));if(k>0.){vec4 f=texture2D(tFin,q);k*=smoothstep(.02,.25,f.g);m.r=mix(m.r,f.r,k);gRoad=smoothstep(.42,.72,f.g)*k;}m.r+=uTide+uFlood*(.06+m.a*.5);return m;}
vec3 skyBase(vec3 d){
  float h=max(d.y,0.),t=pow(1.-h,5.),m=max(dot(d,uSun),0.);
  vec3 c=mix(uZen,uHor,t*.85+.15*pow(1.-h,1.6));
  c+=uGlow*(pow(m,5.)*.35+pow(m,40.)*.5)*(1.-h*.6);
  return c+uFlash*vec3(.5,.55,.7);
}
vec3 fogged(vec3 c,vec3 d,float dist){
  float f=1.-exp(-pow(dist*uFog,1.35));
  if(uMist>.01){float y=max(cameraPosition.y+d.y*dist,0.);float w=.65+.35*sin((cameraPosition.x+d.x*dist+uOff.x)*.011+uT*.05)*sin((cameraPosition.z+d.z*dist+uOff.y)*.017-uT*.04);f=max(f,uMist*w*exp(-y*.14)*(1.-exp(-dist*.007)));}
  return mix(c,skyBase(normalize(vec3(d.x,.03,d.z))),f);
}
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
/** Tiling water-surface texture: slope x, slope z, height. */
export function waveTexture() {
  const n = 256, d = new Uint8Array(n * n * 4), w: number[][] = [], H = new Float32Array(n * n);
  let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) {
    const k = 1 + Math.floor(r() ** 1.6 * 22), a = (r() - .5) * 2.4, kx = Math.round(Math.cos(a) * k), kz = Math.round(Math.sin(a) * k);
    if (kx || kz) w.push([kx, kz, r() * 6.283, .5 / Math.hypot(kx, kz) ** 1.05]);
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let h = 0, sx = 0, sy = 0;
    for (const [kx, kz, p, A] of w) {
      const ph = (kx * x + kz * y) / n * 6.2832 + p, s = Math.sin(ph), c = Math.cos(ph) * Math.exp(s * .8 - .4);
      h += A * Math.exp(s * .8 - .4); sx += A * kx * c; sy += A * kz * c;
    }
    const o = (y * n + x) * 4;
    d[o] = 128 + Math.max(-127, Math.min(127, sx * 34)); d[o + 1] = 128 + Math.max(-127, Math.min(127, sy * 34)); H[y * n + x] = h; d[o + 3] = 255;
  }
  const m = H.reduce((a, h) => a + h, 0) / H.length, sd = Math.sqrt(H.reduce((a, h) => a + (h - m) ** 2, 0) / H.length); H.forEach((h, i) => { d[i * 4 + 2] = Math.max(0, Math.min(255, (.5 + (h - m) / (6 * sd)) * 255)); });
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  U.tN.value = t;
}
/** Tiling cloud density: billowy cells broken up by finer ones. */
export function cloudTexture() {
  const n = 256, d = new Uint8Array(n * n * 4), rnd = (x: number, y: number, k: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); }, F = (v: number) => v * v * (3 - 2 * v);
  const vn = (x: number, y: number, p: number) => { const i = Math.floor(x), j = Math.floor(y), a = F(x - i), b = F(y - j), g = (q: number, w: number) => rnd((q + p) % p, (w + p) % p, p); return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
  const cell = (x: number, y: number, p: number) => { const i = Math.floor(x), j = Math.floor(y); let m = 9; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const a = (i + u + p) % p, b = (j + v + p) % p, dx = i + u + rnd(a, b, 5) - x, dy = j + v + rnd(a, b, 9) - y; m = Math.min(m, dx * dx + dy * dy); } return 1 - Math.min(1, Math.sqrt(m)); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, big = vn(u * 5, v * 5, 5) * .6 + vn(u * 10, v * 10, 10) * .4, puff = cell(u * 9, v * 9, 9) * .5 + cell(u * 19, v * 19, 19) * .3 + cell(u * 40, v * 40, 40) * .2, o = (y * n + x) * 4; d[o] = Math.min(255, (big * .62 + puff * .42) * 255); d[o + 1] = (vn(u * 32, v * 32, 32) * .5 + vn(u * 64, v * 64, 64) * .3 + cell(u * 50, v * 50, 50) * .2) * 255; d[o + 2] = big * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.tC.value = t;
}
// Colour keys by sun altitude (sine)
type K = { a: number; zen: string; hor: string; glow: string; sun: string; si: number; amb: string; ai: number };
const KEYS: K[] = [
  { a: -.35, zen: '#0a1430', hor: '#22345a', glow: '#1a2848', sun: '#9db8ea', si: .6, amb: '#5b76ac', ai: 1.05 },
  { a: -.12, zen: '#14234a', hor: '#6a4a5c', glow: '#c0502a', sun: '#ff7a40', si: .1, amb: '#51577e', ai: .8 },
  { a: .02, zen: '#2c4d86', hor: '#f0935c', glow: '#ff6a28', sun: '#ff7e3c', si: 1.5, amb: '#8d86a0', ai: 1 },
  { a: .16, zen: '#3a70b4', hor: '#f6cf9c', glow: '#ffa650', sun: '#ffbe7c', si: 2.7, amb: '#a5a9b8', ai: 1.15 },
  { a: .42, zen: '#2f78c8', hor: '#cfe3ee', glow: '#ffe0b0', sun: '#fff0d8', si: 3.2, amb: '#b2c4d6', ai: 1.3 },
  { a: 1.1, zen: '#2a72c6', hor: '#cbe2ef', glow: '#fff0d8', sun: '#fff7ea', si: 3.4, amb: '#b8cadb', ai: 1.4 },
];
const WX: Record<Wx, { cloud: number; vis: number; sun: number; grey: number; chop: number; amp: number; wind: number; rain: number; dark: number }> = {
  clear: { cloud: .32, vis: 9000, sun: 1, grey: 0, chop: .24, amp: .36, wind: .2, rain: 0, dark: 1 },
  cloudy: { cloud: .78, vis: 7000, sun: .4, grey: .55, chop: .38, amp: .62, wind: .4, rain: 0, dark: .85 },
  fog: { cloud: .6, vis: 300, sun: .22, grey: .9, chop: .1, amp: .07, wind: .05, rain: 0, dark: .95 },
  rain: { cloud: .95, vis: 2300, sun: .1, grey: .9, chop: .6, amp: 1.05, wind: .55, rain: .6, dark: .62 },
  gale: { cloud: .8, vis: 6000, sun: .38, grey: .5, chop: .9, amp: 1.5, wind: .66, rain: 0, dark: .8 },
  storm: { cloud: 1, vis: 1500, sun: .04, grey: 1, chop: 1.1, amp: 2, wind: 1, rain: 1, dark: .4 },
};
export const WXNAME: Record<Wx, [string, string]> = { clear: ['পরিষ্কার', 'Clear'], cloudy: ['মেঘলা', 'Cloudy'], fog: ['কুয়াশা', 'Fog'], rain: ['বৃষ্টি', 'Rain'], gale: ['তুফান', 'Gale'], storm: ['কালবৈশাখী', 'Storm'] };

export class Env {
  time = 17.25; wx: Wx = 'clear'; cur = { ...WX.clear }; wind = .2; night = 0; onThunder = (_d: number) => {};
  sun = new THREE.DirectionalLight('#fff', 3); hemi = new THREE.HemisphereLight('#bcd', '#5a5b3c', 1);
  /** How far a good radar set and lamp push the murk back. */
  sight = 1; sky: THREE.Mesh; rain: THREE.LineSegments; fog = new THREE.FogExp2('#cde', .0001);
  private flash = 0; private next = 5; private tmp = new THREE.Color(); private boom: number[] = [];
  constructor(scene: THREE.Scene) {
    scene.fog = this.fog;
    scene.add(this.sun, this.sun.target, this.hemi);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
      uniforms: U as any, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
      vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
      fragmentShader: COMMON + /* glsl */`varying vec3 vD;uniform sampler2D tC;uniform vec4 uSq;
      float dens(vec2 q){return texture2D(tC,q*.052).r+(texture2D(tC,q*.23+uT*.0006).g-.5)*.2;}
      void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float m=max(dot(d,uSun),0.);
        float vis=1.-smoothstep(.0,.0006,uFog-.0006);
        if(uNight>.05&&d.y>0.){vec2 q=d.xz/(d.y+.25)*90.;vec2 i=floor(q);float s=h21(i);vec2 o=fract(q)-.5-(vec2(h21(i+7.),h21(i+3.))-.5)*.7;
          c+=step(.965,s)*smoothstep(.16,.0,length(o))*uNight*(.4+.6*fract(s*91.))*smoothstep(.0,.25,d.y)*(1.-uCloud)*1.3*vis;}
        if(uNight>.6){vec3 u=normalize(cross(uSun,vec3(0.,1.,0.))),w=cross(u,uSun);vec2 q=vec2(dot(d,u),dot(d,w))*42.;float r=length(q);float disc=smoothstep(1.,.95,r)*step(0.,dot(d,uSun));float mar=texture2D(tC,q*.11+.3).b;c=mix(c,uSunC*(2.1-1.5*smoothstep(.42,.66,mar))*(1.-.25*r*r),disc*vis*(1.-uCloud*.8));c+=uSunC*(pow(m,900.)*.5+pow(m,60.)*.12)*vis*(1.-uCloud*.8);}
        else c+=uSunC*smoothstep(.9994,.99975,m)*5.*vis*(1.-uCloud*.8);
        if(d.y>.004){ vec2 q=d.xz/(d.y+.11)+vec2(uT*.0035,uT*.0012); float lo=.7-uCloud*.36,n=dens(q);float k=smoothstep(lo,lo+.17,n)*smoothstep(.004,.1,d.y);
          if(k>.002){ vec2 sd=uSun.xz/(uSun.y+.35)*.42;float o=max(0.,dens(q+sd)-lo)*1.3+max(0.,dens(q+sd*2.3)-lo)*.9+max(0.,n-lo)*.55; // light lost on its way through the cloud
            float T=exp(-o*(3.2+uCloud*2.5)); vec3 dark=mix(uZen*.55+uHor*.42,uHor*.62,uCloud); vec3 lit=dark+uSunC*T*(.3+.1*(1.-uCloud))*(1.-uCloud*.55)*(1.-uNight*.4);
            lit+=(uGlow*.8+uSunC*.14)*pow(m,6.)*(1.-smoothstep(0.,.5,k-.2))*(1.-uCloud*.6); lit+=uFlash*vec3(.8,.85,1.)*(.4+T); c=mix(c,lit,k*mix(.93,.98,uCloud)*smoothstep(0.,.16,d.y+.05)); }
          float ci=smoothstep(.45,.95,texture2D(tC,q*vec2(.02,.075)+.37).b*.7+texture2D(tC,q*vec2(.06,.2)).g*.4)*(1.-uCloud)*(1.-k)*.32*smoothstep(.02,.25,d.y);c=mix(c,uHor+uSunC*.1,ci); }
        if(uSq.z>.005){ vec2 h=normalize(d.xz+1e-5); float a=dot(h,uSq.xy),n=texture2D(tC,vec2(atan(d.z,d.x)*.55+uT*.0015,d.y*.9+.13)).r; float top=uSq.z*(.06+.62*smoothstep(-.35+.9*(1.-uSq.z),.95,a))+(n-.5)*.16; float w=smoothstep(top+.035,top-.05,d.y)*smoothstep(-.02,.02,d.y)*smoothstep(0.,.12,uSq.z); // the wall of cloud climbs out of the north-west
          vec3 dk=mix(uHor*.11+vec3(.008,.013,.022),uHor*.55,exp(-max(d.y,0.)*20.)*.75); dk*=.8+.5*n; dk+=uFlash*vec3(.7,.75,1.)*(.25+n*.6); c=mix(c,dk,w*.96); c+=uHor*.35*smoothstep(.05,0.,abs(d.y-top))*w*(1.-uSq.z)*.7; }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = 3; /* last: only where nothing hides it */ scene.add(this.sky);
    const n = 900, p = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: { ...U, uR: { value: 0 }, uW: { value: 0 } } as any, transparent: true, depthWrite: false,
      vertexShader: `attribute float e;uniform float uT,uW;varying float vA;void main(){vec3 b=vec3(46.,30.,46.);vec3 q=position*b;q.y-=uT*34.;q.x+=uT*uW*14.;q=mod(q-cameraPosition+b*.5,b)-b*.5;vA=1.-e*.8;q+=e*vec3(-uW*.45,1.1,0.);gl_Position=projectionMatrix*viewMatrix*vec4(q+cameraPosition,1.);}`,
      fragmentShader: `uniform vec3 uHor;uniform float uR,uFlash;varying float vA;void main(){gl_FragColor=vec4(uHor*1.25+uFlash+.06,vA*uR*.42);
      #include <colorspace_fragment>
      }` }));
    this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
  }
  /** A nor'wester on its way: seconds until it breaks, and how far its cloud has climbed. */
  brew = 0; wall = 0; private brew0 = 48; gust = 0; readonly wd = { x: .78, z: .62 };
  /** How rough this river runs in this season; how quiet it is in the lee of a ghat. */
  rough = 1; lee = 0; year = 1;
  gather(s = 48) { this.brew = this.brew0 = s; }
  setWx(w: Wx, now = false) { this.wx = w; this.brew = 0; if (now) { this.cur = { ...WX[w] }; this.wall = w === 'storm' ? 1 : 0; } }
  update(dt: number, cam: THREE.Vector3, wx: number, wz: number) {
    const t = WX[this.wx], c = this.cur as any, k = 1 - Math.exp(-dt / 7);
    for (const i in t) c[i] += ((t as any)[i] - c[i]) * k; if (this.brew > 0) { this.brew = Math.max(.001, this.brew - dt); const q = 1 - this.brew / this.brew0; c.wind += ((q < .6 ? .04 : .25 + (q - .6) * 1.9) - c.wind) * k * 3; c.dark += ((1 - q * .45) - c.dark) * k * 2; c.sun += ((1 - q * .85) * .8 - c.sun) * k * 2; c.chop += ((q < .6 ? .12 : .5) - c.chop) * k * 2; if (q > .35) { this.next -= dt; if (this.next < 0) { this.next = 5 + Math.random() * 6; this.flash = .55; this.boom.push(2.6 - q); } } }
    this.wall += ((this.brew > 0 ? 1 - this.brew / this.brew0 : this.wx === 'storm' ? 1 : 0) - this.wall) * Math.min(1, dt * (this.brew > 0 ? 2 : .12)); U.uSq.value.z = this.wall < .004 ? 0 : this.wall * (1 - .0 * c.cloud);
    this.gust = this.wx === 'gale' ? .55 * Math.max(0, texSin(U.uT.value)) : this.wx === 'storm' ? Math.max(0, texSin(U.uT.value)) : this.brew > 0 && this.brew < this.brew0 * .35 ? .5 * Math.max(0, texSin(U.uT.value)) : 0;
    this.wind = c.wind;
    const ha = (this.time - 6) / 12 * Math.PI, alt = Math.sin(ha) * .92, az = Math.cos(ha); // sunrise east, sunset west
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].a < alt) i++;
    const A = KEYS[i], B = KEYS[i + 1], f = THREE.MathUtils.clamp((alt - A.a) / (B.a - A.a), 0, 1), q = this.tmp;
    const mix = (o: THREE.Color, a: string, b: string) => o.set(a).lerp(q.set(b), f);
    this.night = THREE.MathUtils.clamp((.1 - alt) / .24, 0, 1);
    const night = alt < -.12, s = U.uSun.value;
    if (night) s.set(-az * .6, Math.max(.25, -alt * .9), .45).normalize(); else s.set(az, Math.max(alt, .012), .38).normalize();
    mix(U.uZen.value, A.zen, B.zen); mix(U.uHor.value, A.hor, B.hor); mix(U.uGlow.value, A.glow, B.glow); mix(U.uSunC.value, A.sun, B.sun); mix(U.uAmb.value, A.amb, B.amb);
    const lum = (o: THREE.Color) => o.r * .3 + o.g * .55 + o.b * .15;
    for (const o of [U.uZen.value, U.uHor.value]) { const l = lum(U.uHor.value) * .55 + lum(U.uZen.value) * .4; o.lerp(q.setRGB(l * .94, l, l * 1.05), c.grey * .85).multiplyScalar(c.dark); }
    if (c.vis < 2000) { const k = this.night * (1 - c.vis / 2000); U.uHor.value.lerp(q.set('#4a5a72'), k * .55); U.uZen.value.lerp(U.uHor.value, .6 * (1 - c.vis / 2000)); }
    U.uGlow.value.multiplyScalar((1 - c.grey) * (1 - this.night * .6));
    const si = (A.si + (B.si - A.si) * f) * c.sun, ai = (A.ai + (B.ai - A.ai) * f) * (.62 + .38 * c.dark);
    this.sun.color.copy(U.uSunC.value); this.sun.intensity = si; U.uSunC.value.multiplyScalar(si);
    this.hemi.color.copy(U.uAmb.value).lerp(q.set('#fff'), .12); this.hemi.intensity = ai * 1.75; U.uAmb.value.multiplyScalar(ai);
    if (this.wx === 'storm') { this.next -= dt; if (this.next < 0) { this.next = 4 + Math.random() * 11; this.flash = 1; this.boom.push(.4 + Math.random() * 2.2); } }
    this.boom = this.boom.filter(b => { if ((b - dt) <= 0) { this.onThunder(b); return false; } return true; }).map(b => b - dt);
    this.flash = Math.max(0, this.flash - dt * 3.2); U.uFlash.value = this.flash > .5 ? this.flash : this.flash * (Math.sin(this.flash * 40) > 0 ? 1 : .3);
    U.uMist.value = THREE.MathUtils.clamp(1 - Math.abs(this.time - 6.1) / 1.5, 0, 1) * .95 * (1 - c.wind) * (this.wx === 'fog' ? 0 : 1); if (this.flash > .02) { this.hemi.intensity += this.flash * 2.4; this.hemi.color.lerp(q.set('#dfe8ff'), this.flash * .6); U.uAmb.value.addScalar(this.flash * .7); }
    const see = c.vis * (this.wx === 'fog' || this.wx === 'storm' ? this.sight : 1); U.uFog.value = 1 / see * (1 + this.night * .15); this.fog.density = .82 / see; this.fog.color.copy(U.uHor.value).addScalar(this.flash * .3);
    U.uNight.value = this.night; U.uCloud.value = c.cloud; U.uChop.value = Math.min(1.15, c.chop * (.6 + .4 * this.rough)); U.uWet.value = c.rain;
    // rough water only builds where the river is wide
    const open = Math.min(1, (geo.ray(wx, wz, 0, 1400, 200) + geo.ray(wx, wz, 2.1, 1400, 200) + geo.ray(wx, wz, 4.2, 1400, 200)) / 3000);
    const wild = THREE.MathUtils.clamp(c.amp - .7, 0, 1), base = .15 + .35 * wild; // in a blow even a narrow river gets up, though never like the wide ones
    U.uAmp.value += (Math.min(4 - 3.2 * this.lee, c.amp * (base + (1 - base) * open) * Math.max(this.rough, wild * .65) * this.year * (1 - this.lee * .65)) - U.uAmp.value) * k * 2; eyeX = cam.x + O.x; eyeZ = cam.z + O.z;
    // water colour: black city water -> silt -> greener near the sea
    const city = THREE.MathUtils.clamp(1 - (wz - 16000) / 14000, 0, 1), sea = THREE.MathUtils.clamp((wz - 165000) / 30000, 0, 1);
    U.uSilt.value.set('#8a7a52').lerp(q.set('#4b4f3c'), city).lerp(q.set('#4f8279'), sea); U.uDeep.value.set('#4e4a33').lerp(q.set('#23281f'), city).lerp(q.set('#1d5257'), sea);
    { const w = U.uSeas.value, dry = Math.max(0, -w) * (1 - city), wet = Math.max(0, w) * (1 - sea); U.uSilt.value.lerp(q.set('#6d7a62'), dry * .4).lerp(q.set('#94764a'), wet * .55); U.uDeep.value.lerp(q.set('#3c4a40'), dry * .4).lerp(q.set('#5a4428'), wet * .55); } // clear green in winter, loaded with silt in the flood
    U.uT.value = (U.uT.value + dt) % 3600;
    U.uTide.value = geo.tide; U.uFlood.value = geo.flood; U.uFin.value.set(geo.win.x - geo.fwin.x, geo.win.z - geo.fwin.z, 3 / (geo.NF * geo.W.dx), 3 / (geo.NF * geo.W.dy)); U.uOff.value.set(O.x - geo.win.x, O.z - geo.win.z); U.uMap.value.set(0, 0, 1 / (geo.N * geo.W.dx), 1 / (geo.N * geo.W.dy));
    this.sky.position.copy(cam);
    this.rain.visible = c.rain > .03; const ru = (this.rain.material as THREE.ShaderMaterial).uniforms; ru.uR.value = c.rain; ru.uW.value = c.wind; ru.uT.value = U.uT.value; 
  }
}
const texSin = (t: number) => Math.sin(t * .7) * .6 + Math.sin(t * 1.9 + 1) * .4;
let eyeX = 0, eyeZ = 0;
/** Same waves as the water vertex shader (window-relative coordinates). */
export function wave(x: number, z: number) {
  const a = U.uAmp.value, t = U.uT.value, u = x - geo.win.x, v = z - geo.win.z;
  const far = Math.hypot(x - eyeX, z - eyeZ); if (far > 420 || a < .004) return 0; const s = Math.min(1, Math.max(0, (geo.water0(x, z) + geo.tide - .5) / .35)), e = Math.max(0, (far - 120) / 300), h = .5 * Math.sin(u * .062 + v * .031 - t * .9) + .32 * Math.sin(u * -.041 + v * .094 - t * 1.05) + .18 * Math.sin(u * .17 + v * .13 - t * 1.5) + .35 * THREE.MathUtils.smoothstep(a, 1, 2.8) * Math.sin(u * .034 + v * .021 - t * .62);
  return a * (h + .3 * (h * h - .2)) * (.78 + .22 * Math.sin(u * .0071 - v * .0093 + t * .13)) * (.15 + .85 * s * s * (3 - 2 * s)) * (1 - e * e * (3 - 2 * e));
}
