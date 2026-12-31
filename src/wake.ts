import * as THREE from 'three';
import { U, O } from './env';
/** Live water simulation around the player: hulls push water up at the bow and leave a trough at the stern,
 *  the waves spread by the wave equation, and propellers churn the surface into foam.
 *  RGBA = height, velocity, foam, unused. */
export const SIM = { tSim: { value: null as THREE.Texture | null }, uSim: { value: new THREE.Vector4(0, 0, 0, 0) } }; // corner x,z (scene), 1/size, texel
Object.assign(U, SIM);
export interface Hull { x: number; z: number; a: number; L: number; B: number; v: number; thr: number }
const MAX = 10;
export class WakeSim {
  n = 0; dx = 1.5; on = false; private rt: THREE.WebGLRenderTarget[] = []; private i = 0; private cx = 0; private cz = 0; private cam = new THREE.Camera(); private sc = new THREE.Scene(); private m: THREE.ShaderMaterial; private acc = 0;
  private prev = new Map<object, { x: number; z: number }>();
  constructor(private r: THREE.WebGLRenderer) {
    const v4 = () => Array.from({ length: MAX }, () => new THREE.Vector4());
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tP: { value: null }, uN: { value: 256 }, uDx: { value: 1.5 }, uSh: { value: new THREE.Vector2() }, uB: { value: v4() }, uC: { value: v4() }, uM: { value: v4() }, uCount: { value: 0 }, uTm: { value: 0 } },
      vertexShader: `void main(){gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: /* glsl */`precision highp float;uniform sampler2D tP;uniform float uN,uDx,uTm;uniform vec2 uSh;uniform vec4 uB[${MAX}],uC[${MAX}],uM[${MAX}];uniform int uCount;
      float h2(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float mask(vec2 l,vec4 c){float q=clamp((l.x-c.x+c.y*2.1)/(c.y*2.),0.,1.),w=c.y*sqrt(max(0.,1.-q*q));return smoothstep(uDx,-uDx,abs(l.y)-w)*smoothstep(c.x+uDx,c.x-uDx,abs(l.x));}
      void main(){
        vec2 uv=(gl_FragCoord.xy+uSh)/uN;float e=1./uN;vec4 s=texture2D(tP,uv);
        vec4 a=texture2D(tP,uv+vec2(e,0.)),b=texture2D(tP,uv-vec2(e,0.)),c=texture2D(tP,uv+vec2(0.,e)),d=texture2D(tP,uv-vec2(0.,e));
        float av=(a.r+b.r+c.r+d.r)*.25;
        float v=(s.g+(av-s.r)*${(4 * .0052).toFixed(4)}*2.25/(uDx*uDx))*.9965,h=(s.r+v)*.9992;h=mix(h,av,.004);
        float f=mix(s.b,(a.b+b.b+c.b+d.b)*.25,.03)*.9989;
        vec2 w=gl_FragCoord.xy*uDx;
        for(int i=0;i<${MAX};i++){ if(i>=uCount)break; vec4 B=uB[i],C=uC[i],M=uM[i];vec2 q=w-B.xy;if(dot(q,q)>(C.x+14.)*(C.x+14.))continue;
          vec2 l=vec2(q.x*B.z+q.y*B.w,-q.x*B.w+q.y*B.z),q0=q+M.xy,l0=vec2(q0.x*B.z+q0.y*B.w,-q0.x*B.w+q0.y*B.z);
          float m1=mask(l,C),m0=mask(l0,C),dm=m1-m0,sp=min(1.,abs(C.z)/12.);
          h+=dm*M.z*(.35+.65*sp)*2.3;h*=1.-m1*.1;v*=1.-m1*.1;
          // white water where the bow cuts and along the shoulders
          float edge=mask(l*.93,C)*(1.-mask(l*1.05,C));
          f+=max(dm,0.)*sp*1.9*smoothstep(0.,.5,l.x/C.x)+edge*sp*sp*.06*smoothstep(-.7,.6,l.x/C.x)*step(.35,h2(floor(w*1.3)+floor(uTm*9.)));
          // propellers: two boiling jets thrown aft (ahead when going astern)
          vec2 p=vec2(l.x+C.x+1.5+4.*C.w,abs(l.y)-C.y*.42);float j=exp(-dot(p*vec2(.24,.5),p*vec2(.24,.5)))*abs(C.w);
          float n=h2(floor(w/uDx)+floor(uTm*22.)*7.13)-.5;
          h+=n*j*.12*M.z;v+=j*.006*M.z*sin(uTm*17.+l.y*2.);f+=j*(.17+.16*n);
          f*=1.-m1*.2; }
        vec2 k=smoothstep(vec2(0.),vec2(.07),uv)*smoothstep(vec2(0.),vec2(.07),1.-uv);float g=k.x*k.y;
        gl_FragColor=vec4(clamp(h,-2.5,2.5)*mix(.9,1.,g),clamp(v,-1.,1.)*mix(.9,1.,g),clamp(f,0.,1.6)*mix(.96,1.,g),1.);
      }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.sc.add(q);
  }
  /** n = 0 switches the simulation off (weak devices, or no float targets). */
  resize(n: number) {
    if (n && !this.r.extensions.has('EXT_color_buffer_float') && !this.r.extensions.has('EXT_color_buffer_half_float')) n = 0;
    if (n === this.n) return; this.rt.forEach(t => t.dispose()); this.rt = []; this.n = n; this.on = n > 0; this.dx = n ? 384 / n : 1; U_set(0);
    if (n) { for (let i = 0; i < 2; i++) this.rt.push(new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); this.clear(); }
  }
  clear() { if (!this.on) return; const c = this.r.getClearColor(new THREE.Color()), a = this.r.getClearAlpha(); this.r.setClearColor(0, 0); for (const t of this.rt) { this.r.setRenderTarget(t); this.r.clear(); } this.r.setRenderTarget(null); this.r.setClearColor(c, a); this.prev.clear(); }
  update(dt: number, x: number, z: number, list: (Hull & { key: object })[]) {
    if (!this.on) return; const { n, dx } = this, u = this.m.uniforms; this.acc = Math.min(this.acc + dt * 60, 3); const steps = Math.floor(this.acc); this.acc -= steps;
    const place = () => SIM.uSim.value.set((this.cx - n / 2) * dx - O.x, (this.cz - n / 2) * dx - O.z, 1 / (n * dx), dx);
    if (!steps) { place(); return; }
    const nx = Math.round(x / dx), nz = Math.round(z / dx); let sx = nx - this.cx, sz = nz - this.cz; if (Math.abs(sx) > n / 2 || Math.abs(sz) > n / 2) { this.clear(); sx = sz = 0; } this.cx = nx; this.cz = nz; place();
    const ox = (nx - n / 2) * dx, oz = (nz - n / 2) * dx, seen = new Set<object>(), near = list.filter(b => Math.abs(b.x - x) < n * dx / 2 && Math.abs(b.z - z) < n * dx / 2).slice(0, MAX), was = near.map(b => { const p = this.prev.get(b.key) || { x: b.x, z: b.z }; seen.add(b.key); if (Math.hypot(p.x - b.x, p.z - b.z) > 40) { p.x = b.x; p.z = b.z; } return p; });
    u.uN.value = n; u.uDx.value = dx; u.uCount.value = near.length; const auto = this.r.autoClear; this.r.autoClear = false;
    for (let s = 0; s < steps; s++) {
      near.forEach((b, i) => { const k = (s + 1) / steps, p = was[i], ddx = (b.x - p.x) / steps, ddz = (b.z - p.z) / steps; u.uB.value[i].set(p.x + (b.x - p.x) * k - ox, p.z + (b.z - p.z) * k - oz, Math.cos(b.a), Math.sin(b.a)); u.uC.value[i].set(b.L / 2, b.B / 2, b.v, b.thr); u.uM.value[i].set(ddx, ddz, Math.min(1, b.B / 11) * .95, 0); });
      u.uSh.value.set(s ? 0 : sx, s ? 0 : sz); u.uTm.value = (u.uTm.value + 1 / 60) % 500; u.tP.value = this.rt[this.i].texture; this.i ^= 1; this.r.setRenderTarget(this.rt[this.i]); this.r.render(this.sc, this.cam);
    }
    this.r.setRenderTarget(null); this.r.autoClear = auto; SIM.tSim.value = this.rt[this.i].texture;
    for (const k of this.prev.keys()) if (!seen.has(k)) this.prev.delete(k); near.forEach(b => this.prev.set(b.key, { x: b.x, z: b.z }));
  }
}
const U_set = (v: number) => { SIM.uSim.value.z = v; };
// ---- true reflections of ships, ghats and bridges (only what is on layer 1 is drawn again)
export const MIR = { tRef: { value: null as THREE.Texture | null }, uRM: { value: new THREE.Matrix4() }, uMK: { value: 1 } };
Object.assign(U, MIR);
export class Mirror {
  rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); cam = new THREE.PerspectiveCamera(); on = false; private p = new THREE.Plane(); private q = new THREE.Vector4(); private c = new THREE.Vector4(); private d = new THREE.Vector3();
  constructor(private r: THREE.WebGLRenderer) { this.cam.layers.set(1); MIR.tRef.value = this.rt.texture; }
  resize(w: number, h: number) { this.rt.setSize(Math.max(4, Math.round(w)), Math.max(4, Math.round(h))); }
  render(scene: THREE.Scene, main: THREE.PerspectiveCamera) {
    if (!this.on) return; const v = this.cam; main.updateMatrixWorld(); v.position.copy(main.position); v.position.y *= -1; main.getWorldDirection(this.d); this.d.y *= -1; v.up.set(0, 1, 0); v.lookAt(this.d.add(v.position)); v.updateMatrixWorld(); v.projectionMatrix.copy(main.projectionMatrix);
    MIR.uRM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // clip everything below the surface
    this.p.set(this.d.set(0, 1, 0), .15).applyMatrix4(v.matrixWorldInverse); this.c.set(this.p.normal.x, this.p.normal.y, this.p.normal.z, this.p.constant); const m = v.projectionMatrix.elements;
    this.q.set((Math.sign(this.c.x) + m[8]) / m[0], (Math.sign(this.c.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); this.c.multiplyScalar(2 / this.c.dot(this.q)); m[2] = this.c.x; m[6] = this.c.y; m[10] = this.c.z + 1; m[14] = this.c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const r = this.r, sh = r.shadowMap.autoUpdate, col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.shadowMap.autoUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(); r.render(scene, v); r.setRenderTarget(null); r.setClearColor(col, al); r.shadowMap.autoUpdate = sh;
  }
}
export const reflectable = (o: THREE.Object3D) => { o.traverse(q => q.layers.enable(1)); o.userData.people?.layers.disable(1); return o; };
