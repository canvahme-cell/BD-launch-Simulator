import * as THREE from 'three';
import * as geo from './geo';
import { COMMON, U, O } from './env';
import { Geo, canvas, rng, FONT } from './mesh';
import { GHATS } from './data';
import { solidMat, glow, nightMats, person } from './ship';
import { fabric, life } from './span';
const LIT = /* glsl */`vec3 lit(vec3 c,vec3 n){float d=dot(n,uSun);return c*(uAmb*(.75+.3*n.y)+uSunC*(max(d,0.)*.75+max(d+.4,0.)*.12)*.55);}`;
const TAIL = `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;
// ---- plants
function blob(g: Geo, x: number, y: number, z: number, r: number, sy: number, col: string, r0: () => number) {
  const I = new THREE.IcosahedronGeometry(1, 1), p = I.attributes.position, off = new Map<string, number>(), v: number[][] = [];
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(2)).join(); if (!off.has(k)) off.set(k, .78 + r0() * .42); const s = off.get(k)! * r; v.push([x + p.getX(i) * s, y + p.getY(i) * s * sy, z + p.getZ(i) * s]); }
  for (let i = 0; i < v.length; i += 3) g.tri(v[i], v[i + 1], v[i + 2], col);
}
function frond(g: Geo, y: number, a: number, len: number, up: number, drop: number, w: number, col: string) {
  const c = Math.cos(a), s = Math.sin(a), n = 3, pt = (t: number, k: number) => { const r = len * t, h = y + up * t - drop * t * t, ww = w * Math.sin(Math.min(1, t + .12) * 2.8) * k; return [c * r - s * ww, h - Math.abs(ww) * .35, s * r + c * ww]; };
  for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n; g.quad(pt(t, 0), pt(u, 0), pt(u, 1), pt(t, 1), col); g.quad(pt(t, -1), pt(u, -1), pt(u, 0), pt(t, 0), col); }
}
function plants() {
  const r = rng(5), out: Geo[] = [];
  let g = new Geo(); g.cyl(0, -.5, 0, .38, .22, 4.6, '#5b4630', 5); for (const [x, y, z, s] of [[0, 7.4, 0, 3.1], [2, 6.1, .8, 2.3], [-1.8, 6, -1, 2.4], [.2, 5.8, 2, 2.1]]) blob(g, x, y, z, s, .82, ['#3f6b22', '#4b7a2a', '#36601f'][r() * 3 | 0], r); out.push(g);
  g = new Geo(); g.cyl(0, -.5, 0, .24, .15, 9.4, '#8a7658', 5, [.8, .3]); for (let i = 0; i < 11; i++) { const q = new Geo(); frond(q, 8.9, i * .571 + r() * .3, 3.6 + r() * .7, 1.5 + (i % 3) * .7, 3.3, .55, i % 2 ? '#5c8a2c' : '#4b7726'); for (let k = 0; k < q.p.length; k += 3) { q.p[k] += .8; q.p[k + 2] += .3; } g.p.push(...q.p); g.n.push(...q.n); g.u.push(...q.u); g.c.push(...q.c); } out.push(g);
  g = new Geo(); for (const [x, z, h] of [[0, 0, 2.6], [1.3, .7, 2], [-1, 1, 1.7]]) { const a0 = r() * 6; g.cyl(x, -.3, z, .16, .11, h, '#8d9a4e', 5); for (let i = 0; i < 7; i++) { const q = new Geo(); frond(q, h - .4, a0 + i * .9, 2.4, 2.2, 2.6, .42, i % 2 ? '#7da63a' : '#6a9630'); for (let k = 0; k < q.p.length; k += 3) { q.p[k] += x; q.p[k + 2] += z; } g.p.push(...q.p); g.n.push(...q.n); g.u.push(...q.u); g.c.push(...q.c); } } out.push(g);
  g = new Geo(); for (let i = 0; i < 16; i++) { const a = i * .39 * 3, l = 1.2 + r() * 1.9, h = 7 + r() * 3, x = Math.cos(a) * .5, z = Math.sin(a) * .5; g.bar([x, 0, z], [x + Math.cos(a) * l * .5, h * .7, z + Math.sin(a) * l * .5], .06, '#8fa04c'); const tx = x + Math.cos(a) * l * .8, tz = z + Math.sin(a) * l * .8; g.tri([tx - .9, h * .55, tz], [tx + .9, h * .6, tz + .4], [tx + Math.cos(a) * 1.2, h + .4, tz + Math.sin(a) * 1.2], '#6f9a35'); g.tri([tx, h * .5, tz - .9], [tx + .3, h * .62, tz + .9], [tx + Math.cos(a), h + .1, tz + Math.sin(a)], '#5d8a2d'); } out.push(g);
  g = new Geo(); for (let i = 0; i < 20; i++) { const a = r() * 6.28, d = r() * 1.6, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 1.4 + r() * 1.5, l = .3 + r() * .6, tx = x + Math.cos(a) * l, tz = z + Math.sin(a) * l, w = .06, mx = x + (tx - x) * .35, mz = z + (tz - z) * .35; g.quad([x - w, -.3, z + w], [x + w, -.3, z - w], [mx + w * .8, h * .6, mz - w * .8], [mx - w * .8, h * .6, mz + w * .8], i % 2 ? '#6f8436' : '#587228'); g.tri([mx - w * .8, h * .6, mz + w * .8], [mx + w * .8, h * .6, mz - w * .8], [tx, h, tz], i % 2 ? '#93a852' : '#7c9640'); if (i % 3 === 0) { const e = .16, q = [tx + Math.cos(a) * .25, tz + Math.sin(a) * .25]; for (const [u, v] of [[1, 0], [0, 1]]) { g.tri([tx - e * u * .5, h - .1, tz - e * v * .5], [tx + e * u * .5, h - .1, tz + e * v * .5], [q[0] + e * u, h + .5, q[1] + e * v], '#e9e2cf'); g.tri([tx - e * u * .5, h - .1, tz - e * v * .5], [q[0] + e * u, h + .5, q[1] + e * v], [q[0] + Math.cos(a) * .3, h + 1.05, q[1] + Math.sin(a) * .3], '#fbf7ea'); } } } out.push(g); // kash grass
  return out.map(q => q.done(true));
}
/** Things seen along every river: brick kiln, mosque, phone mast, bamboo lift net. Local +x faces the water. */
function landmarks() {
  const k = new Geo(); k.cyl(-14, 0, 0, 2.6, 1.3, 34, '#8f3f28', 12); for (const y of [24, 28, 32]) k.cyl(-14, y, 0, 1.75 - (y - 24) * .035, 1.7 - (y - 24) * .035, 1.6, '#e8e1d0', 12); k.box(-14, 2, 0, 26, 4, 46, '#7d4a34'); k.box(-14, 4.1, 0, 20, .4, 40, '#5b3526'); for (let i = 0; i < 10; i++) k.box(6 + (i % 2) * 5, 1.1, -26 + i * 5.6, 3.6, 2.2, 4, i % 3 ? '#a4492c' : '#8c6a55');
  const m = new Geo(); m.box(-10, 3.2, 0, 13, 6.4, 18, '#eef2ea'); m.box(-10, 6.6, 0, 14, .5, 19, '#2f8a5b'); for (const [z, r] of [[0, 3], [-6, 1.8], [6, 1.8]]) for (let i = 0; i < 5; i++) { const a = i / 5 * 1.571, b = (i + 1) / 5 * 1.571; m.cyl(-10, 6.8 + Math.sin(a) * r * 1.15, z, Math.cos(a) * r, Math.max(.05, Math.cos(b) * r), (Math.sin(b) - Math.sin(a)) * r * 1.15, '#3a9a68', 12); } for (const z of [-10.5, 10.5]) { m.cyl(-3, 0, z, 1.1, .85, 17, '#f4f6ef', 8); m.cyl(-3, 13, z, 1.5, 1.5, .5, '#2f8a5b', 8); m.cyl(-3, 17, z, 1.1, .05, 2.6, '#3a9a68', 8); } for (let i = 0; i < 5; i++) m.box(-3.45, 2.6, -7 + i * 3.5, .1, 3.2, 1.7, '#27463b'); for (let i = 0; i < 8; i++) m.box(-.4 + i * 1.5, -.1 - i * .3, 0, 1.5, .4, 9, '#b9b4a4');
  const t = new Geo(); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) t.bar([-12 + a * 2.6, 0, b * 2.6], [-12 + a * .5, 46, b * .5], .13, '#c8463a'); for (let i = 0; i < 9; i++) { const s = 2.6 - i * .235, s2 = 2.6 - (i + 1) * .235, y = i * 5.1, y2 = y + 5.1, col = i % 2 ? '#e9ece8' : '#c8463a'; for (const f of [1, -1]) { t.bar([-12 - s, y, f * s], [-12 + s2, y2, f * s2], .07, col); t.bar([-12 + f * s, y, -s], [-12 + f * s2, y2, s2], .07, col); } } for (const z of [-1, 1]) t.box(-12, 43, z * 1.2, .5, 2.6, .4, '#f4f4f0');
  const n = new Geo(); for (const s of [-1, 1]) { n.bar([-7, 0, s * .8], [7, 7.5, s * 6], .09, '#a5834c'); n.bar([-6, -2, s * 1.6], [-4.5, 3.4, s * .5], .1, '#7d5f35'); } n.bar([-7, 0, -.8], [-12, 3.4, 0], .08, '#a5834c'); n.bar([-7, 0, .8], [-12, 3.4, 0], .08, '#a5834c'); n.box(-5, 2.3, 0, 2, .12, 2.4, '#8a6238'); const P = (u: number, v: number) => [-4 + u * 11, 2 + u * 5.5 - Math.sin(u * 3.1416) * Math.cos((v - .5) * 3.1416) * 3.4, (v - .5) * (2 + u * 10)]; for (let i = 0; i <= 8; i++) for (let j = 0; j < 8; j++) { n.bar(P(i / 8, j / 8), P(i / 8, (j + 1) / 8), .025, '#4f8f8a'); n.bar(P(j / 8, i / 8), P((j + 1) / 8, i / 8), .025, '#4f8f8a'); }
  // a riverside market: rows of tin roofs over stalls; a school: one long block with a veranda and a flag; a broken bank: raw earth, slumped blocks, a fallen tree
  const b = new Geo(), br = rng(77), tin = ['#8b9698', '#a8483a', '#7e8a8c', '#2f7f9a', '#b0a48a', '#6f8f7a']; for (let i = 0; i < 16; i++) { const x = -6 - (i >> 2) * 9, z = (i % 4 - 1.5) * 10 + br() * 2, w = 6 + br() * 2, c = tin[br() * 6 | 0]; b.box(x, 1.5, z, w, 3, 7.6, ['#9a8458', '#b89a64', '#c9b98e', '#7fa08c'][i * 3 % 4]); for (const s of [1, -1]) { const A = [x + s * (w / 2 + .8), 3, z - 4.4], B = [x + s * (w / 2 + .8), 3, z + 4.4], C = [x, 4.5, z + 4.4], D = [x, 4.5, z - 4.4]; b.quad(A, B, C, D, c); b.quad(D, C, B, A, c); } b.box(x + w / 2 + 1.1, .7, z, 1, .8, 6, ['#c8202f', '#e0a52a', '#3f8a4a', '#1f62a8'][i % 4]); }
  const s = new Geo(); s.box(-14, 2, 0, 9, 4, 44, '#f0e3c0'); s.box(-14, 6, 0, 9, 3.6, 44, '#f0e3c0'); for (const y of [4, 8]) s.box(-12.6, y, 0, 13, .3, 45, '#a8483a'); for (let i = 0; i < 12; i++) { s.box(-7, 3.9, -21 + i * 3.8, .35, 7.8, .35, '#fff'); for (const y of [1.6, 5.7]) s.box(-9.4, y, -19 + i * 3.8, .12, 1.7, 1.7, '#3a5a66'); } s.cyl(4, 0, 0, .1, .07, 9, '#dfe3e0', 6); s.quad([4, 7, 0], [4, 7, 2.6], [4, 8.6, 2.6], [4, 8.6, 0], '#0a6a4a'); s.quad([4, 7, 2.6], [4, 7, 0], [4, 8.6, 0], [4, 8.6, 2.6], '#0a6a4a'); s.cyl(4.02, 7.8, 1.2, .5, .5, .01, '#c8202f', 10, [0, 0]);
  const e = new Geo(), er = rng(31); let pz = -62, px = 0; for (let i = 0; i < 31; i++) { const z2 = pz + 4, x2 = Math.sin(i * .9) * 2.2 + (er() - .5) * 2.4, c = ['#6b5336', '#5d472e', '#775d3e'][i % 3]; e.quad([px + 1.1, -1.4, pz], [px - .2, 2.15, pz], [x2 - .2, 2.15, z2], [x2 + 1.1, -1.4, z2], c); e.quad([x2 + 1.1, -1.4, z2], [x2 - .2, 2.15, z2], [px - .2, 2.15, pz], [px + 1.1, -1.4, pz], c); e.quad([px - .2, 2.16, pz], [px - 3, 2.3, pz], [x2 - 3, 2.3, z2], [x2 - .2, 2.16, z2], '#5c7434'); e.quad([x2 - .2, 2.16, z2], [x2 - 3, 2.3, z2], [px - 3, 2.3, pz], [px - .2, 2.16, pz], '#5c7434'); if (er() < .55) e.box(px + 2 + er() * 3, -.1 + er() * .5, pz + 2, 1.5 + er() * 2, 1.1, 1.5 + er() * 2, c, er() * 3); px = x2; pz = z2; } for (const z of [-28, 17, 44]) { e.bar([-1, 1.9, z], [9, .3, z + 3], .22, '#4f3d28'); for (let i = 0; i < 9; i++) { const t = .55 + i * .05, a = i * 2.4; e.bar([-1 + 10 * t, 1.9 - 1.6 * t, z + 3 * t], [-1 + 10 * t + 1.4, 1.5 - 1.6 * t + Math.sin(a) * 2, z + 3 * t + Math.cos(a) * 2], .3, '#3f5f26'); } }
  return [k, m, t, n, b, s, e].map(q => q.done());
}
function inst(base: THREE.BufferGeometry, cap: number, attrs: Record<string, number>) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  for (const k in attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * attrs[k]), attrs[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; return g;
}
/** Share of the ghat crowd that is drawn. */
export const lod = { crowd: 1 };
const SWAY = `float gu=.5+.5*sin(uT*.55-(i0.x+i0.z)*.012);float sw=(uChop*.8+.1)*(.45+.75*gu);float hy=max(p.y-1.,0.);float ph=i0.x*.13+i0.z*.17;p.x+=sw*(hy*hy*.012+sin(uT*1.4+ph)*.035*hy);p.z+=sw*cos(uT*1.1+ph)*.03*hy;p+=sw*.1*sin(uT*4.3+vec3(ph,ph*1.7,ph*2.1)+position.zxy*2.3)*smoothstep(1.,3.,length(position.xz)+hy*.25);`;
export class Scenery {
  grp = new THREE.Group(); near: THREE.Mesh[] = []; far!: THREE.Mesh; bld!: THREE.Mesh; hut!: THREE.Mesh; town!: THREE.Points;
  radius = 2800; nearR = 330; private job: Generator<void, void> | null = null; private at = new THREE.Vector2(1e9, 0); private anchor = new THREE.Vector2(); private keep = 1;
  deco: THREE.InstancedMesh[] = []; private dn = [0, 0, 0, 0, 0, 0, 0];
  avoid: { x: number; z: number; r: number }[] = [];
  buf: { far: Float32Array; farB: Float32Array; nf: number; n: Float32Array[]; nb: Float32Array[]; nn: number[]; b: Float32Array; bd: Float32Array; nb2: number; h: Float32Array; hd: Float32Array; nh: number; t: Float32Array; nt: number };
  static CAP = { far: 24000, near: 1500, b: 3400, h: 1300, t: 700 };
  constructor(r: THREE.WebGLRenderer) {
    const pl = plants(), C = Scenery.CAP;
    // bake an impostor atlas once, so distant trees cost two triangles each
    const rt = new THREE.WebGLRenderTarget(1024, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 });
    const sc = new THREE.Scene(), bm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, vertexShader: `varying vec3 vC,vN;varying float vY;void main(){vC=color;vN=normal;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 vC,vN;varying float vY;void main(){vec3 n=normalize(vN);float k=.62+.34*n.y+.22*n.x;gl_FragColor=vec4(sqrt(vC*k*(.7+.04*vY)),1.);}` });
    const cam = new THREE.OrthographicCamera(-24, 24, 12, 0, -20, 20);
    pl.slice(0, 4).forEach((g, i) => { const m = new THREE.Mesh(g, bm); m.position.x = -18 + i * 12; sc.add(m); });
    r.setRenderTarget(rt); r.setClearColor('#3a5226', 0); r.clear(); r.render(sc, cam); r.setRenderTarget(null); r.setClearColor(0, 1);
    pl.forEach((g) => {
      const m = new THREE.Mesh(inst(g, C.near, { i0: 4, i1: 3 }), new THREE.ShaderMaterial({ uniforms: U as any, vertexColors: true, side: THREE.DoubleSide,
        vertexShader: `attribute vec4 i0;attribute vec3 i1;uniform float uT,uChop;varying vec3 vC,vN,vW;void main(){vec3 p=position*i0.w;float c=cos(i1.x),s=sin(i1.x);mat2 r=mat2(c,-s,s,c);p.xz=r*p.xz;${SWAY}vN=normal;vN.xz=r*vN.xz;vC=color*i1.z*(.7+.04*position.y);vec4 w=modelMatrix*vec4(p+i0.xyz,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: COMMON + LIT + `varying vec3 vC,vN,vW;void main(){vec3 E=vW-cameraPosition;float d=length(E);vec3 n=normalize(vN);if(!gl_FrontFacing)n=mix(-n,n,.6);gl_FragColor=vec4(fogged(lit(vC,n),E/d,d),1.);${TAIL}
        }` })); m.frustumCulled = false; this.near.push(m); this.grp.add(m);
    });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-6, 0, 0, 6, 0, 0, 6, 12, 0, -6, 12, 0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]);
    this.far = new THREE.Mesh(inst(q, C.far, { i0: 4, i1: 3 }), new THREE.ShaderMaterial({ uniforms: { ...U, tA: { value: rt.texture } } as any, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 i0;attribute vec3 i1;uniform float uT,uChop;varying vec2 vU;varying vec3 vW;varying float vK;void main(){vec4 b=modelMatrix*vec4(i0.xyz,1.);vec2 e=normalize(cameraPosition.xz-b.xz);vec3 p=position*i0.w;p.x*=i1.x;float gu=.5+.5*sin(uT*.55-(i0.x+i0.z)*.012);p.x+=(sin(uT*1.4+i0.x*.13+i0.z*.17)*.05+.05)*(uChop*.8+.1)*(.45+.75*gu)*p.y;b.xyz+=vec3(e.y*p.x,p.y,-e.x*p.x);vW=b.xyz;vU=vec2((uv.x+i1.y)*.25,uv.y);vK=i1.z;gl_Position=projectionMatrix*viewMatrix*b;}`,
      fragmentShader: COMMON + `uniform sampler2D tA;varying vec2 vU;varying vec3 vW;varying float vK;void main(){vec4 t=texture2D(tA,vU);if(t.a<.42)discard;vec3 E=vW-cameraPosition;float d=length(E);vec3 c=t.rgb/max(t.a,.5);c*=c*vK;c*=uAmb*.88+uSunC*(.17+.2*max(-dot(E/d,uSun),0.));gl_FragColor=vec4(fogged(c,E/d,d),1.);${TAIL}
      }` })); this.far.frustumCulled = false; this.grp.add(this.far);
    // buildings: one box, everything else is drawn by the shader
    const bx = new Geo(); bx.box(0, .5, 0, 1, 1, 1, '#ffffff'); bx.box(.2, 1.02, .15, .3, .05, .3, '#d8d0c0'); bx.box(-.25, 1.02, -.2, .16, .06, .16, '#303436');
    const bv = (h: string) => `attribute vec3 i0;attribute vec4 i1;attribute float i2;varying vec3 vN,vW,vC;varying vec2 vF;varying float vS;void main(){vec3 p=position*i1.xyz;float c=cos(i1.w),s=sin(i1.w);mat2 r=mat2(c,-s,s,c);vF=vec2(abs(normal.x)>.5?p.z:p.x,p.y);${h}p.xz=r*p.xz;vN=normal;vN.xz=r*vN.xz;vC=color;vS=i2;vec4 w=modelMatrix*vec4(p+i0,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
    this.bld = new THREE.Mesh(inst(bx.done(), C.b, { i0: 3, i1: 4, i2: 1 }), new THREE.ShaderMaterial({ uniforms: U as any, vertexColors: true, vertexShader: bv(''),
      fragmentShader: COMMON + LIT + /* glsl */`varying vec3 vN,vW,vC;varying vec2 vF;varying float vS;void main(){vec3 E=vW-cameraPosition;float d=length(E);
        float k=fract(vS*7.31);vec3 b=k<.22?vec3(.56,.5,.4):k<.4?vec3(.42,.2,.14):k<.55?vec3(.5,.52,.5):k<.68?vec3(.3,.42,.46):k<.82?vec3(.6,.42,.3):vec3(.62,.6,.55);vec3 c=b*vC;vec3 em=vec3(0.);
        if(abs(vN.y)<.5){vec2 q=vF/vec2(2.6+4.*fract(vS*13.7),3.1);vec2 g=fract(q),id=floor(q);vec2 fw=clamp(fwidth(q)*.75,.012,.5);
          float w=smoothstep(.2-fw.x,.2+fw.x,g.x)*smoothstep(.8+fw.x,.8-fw.x,g.x)*smoothstep(.3-fw.y,.3+fw.y,g.y)*smoothstep(.8+fw.y,.8-fw.y,g.y);w=mix(w,.27,smoothstep(.22,.5,max(fw.x,fw.y)));
          float fr=(smoothstep(.15,.2,g.x)-smoothstep(.8,.85,g.x))*smoothstep(.24,.28,g.y)*smoothstep(.88,.84,g.y)*(1.-smoothstep(.05,.2,fw.x));c=mix(c,c*1.25+.04,fr*(1.-w)*.8);
          float r=h21(id+vS*91.);c=mix(c,vec3(.07,.09,.1),w*.88);c*=1.-.35*smoothstep(.12,.04,g.y)*exp(-d/900.);if(k>.3&&k<.75)c=mix(c,vec3(.72,.7,.62),smoothstep(.16,.1,g.y)*.7);c*=.85+.15*vn(vF*.35+vS*40.);
          float h2=h21(id+vS*37.);em=(r<.72?vec3(1.,.66,.3):r<.9?vec3(1.,.84,.6):vec3(.7,.86,1.))*w*step(.6,h2)*(.35+.65*fract(h2*23.))*uNight*.8;c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.,.95,.86),uNight*.6)*(1.-.45*uNight);em+=c*vec3(1.,.6,.28)*uNight*.55*exp(-vF.y*.28);}
        gl_FragColor=vec4(fogged(lit(c,normalize(vN))+em,E/d,d),1.);${TAIL}
      }` })); this.bld.frustumCulled = false; this.grp.add(this.bld);
    const hg = new Geo(); hg.box(0, .3, 0, 1, .6, .8, '#ffffff'); const a = [-.6, .55, .55], b = [.6, .55, .55], c = [.6, 1, 0], e = [-.6, 1, 0]; hg.quad(a, b, c, e, '#ff0000'); hg.quad([.6, .55, -.55], [-.6, .55, -.55], e, c, '#ff0000'); hg.tri([.5, .6, .4], [.5, .6, -.4], [.5, .97, 0], '#ffffff'); hg.tri([-.5, .6, -.4], [-.5, .6, .4], [-.5, .97, 0], '#ffffff');
    this.hut = new THREE.Mesh(inst(hg.done(), C.h, { i0: 3, i1: 4, i2: 1 }), new THREE.ShaderMaterial({ uniforms: U as any, vertexColors: true, side: THREE.DoubleSide, vertexShader: bv(''),
      fragmentShader: COMMON + LIT + `varying vec3 vN,vW,vC;varying vec2 vF;varying float vS;void main(){vec3 E=vW-cameraPosition;float d=length(E);bool roof=vC.g<.5;float k=fract(vS*5.7);
        vec3 c=roof?(k<.45?vec3(.42,.45,.46):k<.75?vec3(.36,.17,.1):vec3(.2,.34,.42)):(k<.5?vec3(.4,.32,.22):vec3(.3,.42,.4));float s=sin(vF.x*9.);c*=1.-.14*s*exp(-d/90.);vec3 em=vec3(0.);
        if(!roof){float w=step(.35,fract(vF.x/2.6))*step(fract(vF.x/2.6),.65)*step(.5,vF.y)*step(vF.y,1.9);c=mix(c,vec3(.08),w*.8);em=vec3(1.,.6,.25)*w*uNight*step(.4,k);}
        gl_FragColor=vec4(fogged(lit(c,normalize(vN))+em,E/d,d),1.);${TAIL}
      }` })); this.hut.frustumCulled = false; this.grp.add(this.hut);
    this.deco = landmarks().map((g, i) => { const m = new THREE.InstancedMesh(g, solidMat(), [16, 30, 14, 40, 24, 24, 26][i]); m.count = 0; m.frustumCulled = false; this.grp.add(m); return m; });
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(C.t * 3), 3).setUsage(THREE.DynamicDrawUsage)); tg.setDrawRange(0, 0);
    this.town = new THREE.Points(tg, new THREE.PointsMaterial({ map: glow(), size: 9, color: '#ffbe70', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.town.frustumCulled = false; this.town.renderOrder = 5; this.grp.add(this.town);
    this.buf = { far: new Float32Array(C.far * 4), farB: new Float32Array(C.far * 3), nf: 0, n: pl.map(() => new Float32Array(C.near * 4)), nb: pl.map(() => new Float32Array(C.near * 3)), nn: [0, 0, 0, 0, 0], b: new Float32Array(C.b * 3), bd: new Float32Array(C.b * 5), nb2: 0, h: new Float32Array(C.h * 3), hd: new Float32Array(C.h * 5), nh: 0, t: new Float32Array(C.t * 3), nt: 0 };
  }
  private *build(x: number, z: number) {
    const B = this.buf, C = Scenery.CAP, W = geo.W, D = geo.tex.image.data as unknown as Uint8Array, N = geo.N, wx = geo.win.x, wz = geo.win.z, R = this.radius;
    B.nf = B.nb2 = B.nh = B.nt = 0; B.nn.fill(0); this.dn.fill(0); let want = 0;
    const ci = Math.floor((x - wx) / W.dx), cj = Math.floor((z - wz) / W.dy), rj = Math.ceil(R / W.dy), ri = Math.ceil(R / W.dx), gx = Math.floor(wx / W.dx + .5), gz = Math.floor(wz / W.dy + .5);
    const wet = (i: number, j: number) => i < 0 || j < 0 || i >= N || j >= N || D[(j * N + i) * 4] > 128;
    // surveyed buildings around the ghats come first; the random ones stay outside that circle
    const zones: { x: number; z: number }[] = [], taken = new Set<number>(), cell = (X: number, Z: number) => Math.floor(X / 9) * 40009 + Math.floor(Z / 9);
    for (const id in geo.real) { const [hx, hz, nx, nz] = W.ghats[id], q = geo.real[id]; if (Math.hypot(hx - x, hz - z) > R + 500 || q.length < 60) continue; zones.push({ x: hx, z: hz }); const city = id === 'dhaka' || id === 'fatullah', town = city || id === 'barishal' || id === 'patuakhali' || id === 'chandpur' || id === 'munshiganj' || id === 'jhalokati', halt = !!GHATS[id].halt, tl = halt ? 22 : GHATS[id].size === 3 ? 165 : 75;
      for (let i = 0; i < q.length; i += 6) { const X = hx + q[i] / 10, Z = hz + q[i + 1] / 10, w = q[i + 2] / 10, dd = q[i + 3] / 10, dx = X - hx, dz = Z - hz, al = dx * nz - dz * nx, out = dx * nx + dz * nz; if ((Math.abs(al) < tl && out > (halt ? -30 : -48)) || (Math.abs(al) < (halt ? 30 : 210) && out > -16 && out < 60) || geo.water0(X, Z) > .4) continue; const r = rng(q[i] * 7 + q[i + 1] | 0), area = w * dd, fl = q[i + 5] || (area < 45 || !town ? 1 : city ? 2 + (r() * Math.min(6, area / 55) | 0) : 1 + (r() * Math.min(5, area / 70) | 0));
        for (let u = -w / 2; u <= w / 2; u += 6) for (let v = -dd / 2; v <= dd / 2; v += 6) { const c = Math.cos(q[i + 4] / 100), s = Math.sin(q[i + 4] / 100); taken.add(cell(X + c * u - s * v, Z + s * u + c * v)); }
        if (fl > 1 || (town && area > 130)) { if (B.nb2 < C.b) { const k = B.nb2++; B.b.set([X - x, 1.9, Z - z], k * 3); B.bd.set([w, fl * 3.1 + .6, dd, -q[i + 4] / 100, r()], k * 5); if (B.nt < C.t * .7 && r() < .12) B.t.set([X - x, 6, Z - z], B.nt++ * 3); } }
        else if (B.nh < C.h) { const k = B.nh++, lng = w >= dd; B.h.set([X - x, 2, Z - z], k * 3); B.hd.set([lng ? w : dd, 4.4 + r() * 1.6, (lng ? dd : w) * 1.15, -q[i + 4] / 100 + (lng ? 0 : Math.PI / 2), r()], k * 5); if (B.nt < C.t * .8 && r() < .15) B.t.set([X - x, 4, Z - z], B.nt++ * 3); } } yield; }
    // surveyed mosques, kilns, markets and schools, and the banks the river has taken since 2021
    const put = (kind: number, X: number, Z: number, a: number, y: number) => { const im = this.deco[kind], n = this.dn[kind]; if (n >= im.instanceMatrix.count) return; im.setMatrixAt(n, new THREE.Matrix4().makeRotationY(-a).setPosition(X - x, y, Z - z)); this.dn[kind]++; for (let u = -18; u <= 18; u += 9) for (let v = -18; v <= 18; v += 9) taken.add(cell(X + u, Z + v)); }, K = W.marks || [], E = W.ero || [];
    for (let i = 0; i < K.length; i += 3) { const X = K[i], Z = K[i + 1]; if (Math.abs(X - x) > R || Math.abs(Z - z) > R || geo.water0(X, Z) > .25 || this.avoid.some(a => Math.hypot(X - a.x, Z - a.z) < a.r + 20)) continue; const gx2 = geo.water0(X + 90, Z) - geo.water0(X - 90, Z), gz2 = geo.water0(X, Z + 90) - geo.water0(X, Z - 90); put([1, 0, 4, 5][K[i + 2]], X, Z, Math.abs(gx2) + Math.abs(gz2) > .1 ? Math.atan2(gz2, gx2) : (X * 7 + Z) % 6, 2); }
    for (let i = 0; i < E.length; i += 3) { const a = E[i + 2] / 100; let X = E[i], Z = E[i + 1]; if (Math.abs(X - x) > 1500 || Math.abs(Z - z) > 1500) continue; for (let q = 0; q < 24 && geo.water0(X, Z) < .42; q++) { X += Math.cos(a) * 5; Z += Math.sin(a) * 5; } if (geo.water0(X, Z) < .7 && !this.avoid.some(q => Math.hypot(X - q.x, Z - q.z) < q.r + 40)) { const im = this.deco[6], n = this.dn[6]; if (n < im.instanceMatrix.count) { im.setMatrixAt(n, new THREE.Matrix4().makeRotationY(-a).setPosition(X - x, 0, Z - z)); this.dn[6]++; } } }
    yield;
    const inReal = (X: number, Z: number) => zones.some(q => Math.hypot(X - q.x, Z - q.z) < 500);
    // rows from the middle outwards, so nearby scenery always wins the space
    for (let q = 0; q <= rj * 2; q++) {
      const j = cj + (q & 1 ? -(q + 1 >> 1) : q >> 1); if (j < 9 || j > N - 10) continue;
      for (let i = Math.max(9, ci - ri); i <= Math.min(N - 10, ci + ri); i++) {
        const o = (j * N + i) * 4;
        if (D[o] > 28 && D[o] < 135 && B.nn[4] < C.near - 20) { const dx = (i - ci) * W.dx, dz = (j - cj) * W.dy; if (dx * dx + dz * dz < this.nearR ** 2 * 1.2) { const r = rng((gx + i) * 40503 ^ (gz + j) * 86969), X0 = wx + i * W.dx, Z0 = wz + j * W.dy; for (let k = 0; k < 4; k++) { const ux = X0 + r() * W.dx, uz = Z0 + r() * W.dy, m = 3 + r() * 6 | 0; if (r() > this.keep) continue; for (let q2 = 0; q2 < m; q2++) { const X = ux + (r() - .5) * 9, Z = uz + (r() - .5) * 9, f = geo.water0(X, Z); if (f > .43 || f < .1 || B.nn[4] >= C.near || this.avoid.some(a => Math.hypot(X - a.x, Z - a.z) < a.r)) continue; const c = B.nn[4]++; B.n[4].set([X - x, geo.height(f) - .1, Z - z, .6 + r() * .75], c * 4); B.nb[4].set([r() * 6.28, 0, .8 + r() * .4], c * 3); } } } } // reeds and kash in clumps along every bank
        if (D[o] > 40) continue;
        const t = D[o + 1] / 85, bu = D[o + 2] / 85; if (t < 1 && bu < 1) continue;
        const dx = (i - ci) * W.dx, dz = (j - cj) * W.dy, d = Math.hypot(dx, dz); if (d > R) continue;
        const e = d < 700 ? 8 : d < 1500 ? 5 : 3, sh = wet(i + e, j) || wet(i - e, j) || wet(i, j + e) || wet(i, j - e) || wet(i + e - 1, j + e - 1) || wet(i - e + 1, j - e + 1) || wet(i + e - 1, j - e + 1) || wet(i - e + 1, j + e - 1) || (e > 3 && (wet(i + 2, j) || wet(i - 2, j) || wet(i, j + 2) || wet(i, j - 2)));
        if (!sh && (d > 420 || t < 2)) { if (!(bu > 1 && e > 3)) continue; if (d > 900) continue; }
        const r = rng((gx + i) * 73856093 ^ (gz + j) * 19349663), cxw = wx + i * W.dx, czw = wz + j * W.dy;
        if (this.avoid.some(a => Math.abs(cxw + 17 - a.x) < a.r && Math.abs(czw + 18 - a.z) < a.r && Math.hypot(cxw + 17 - a.x, czw + 18 - a.z) < a.r)) continue;
        if (bu >= 1 && r() < bu * (bu > 1.5 ? .42 : .58) && !inReal(cxw, czw)) {
          const city = czw < 24500 && cxw < 52000, X = cxw + 17 + (r() - .5) * 12, Z = czw + 18 + (r() - .5) * 12, big = bu > 1.5;
          if (geo.water0(X, Z) < .12) {
            if ((city && big) || (big && r() < .35)) { if (B.nb2 < C.b) { const k = B.nb2++, fl = city ? 3 + Math.floor(r() ** 1.5 * 9) : 1 + Math.floor(r() * 4); B.b.set([X - x, 2, Z - z], k * 3); B.bd.set([11 + r() * 13, fl * 3.1 + .6, 10 + r() * 12, (r() - .5) * .3 + .5, r()], k * 5); if (B.nt < C.t && r() < .3) B.t.set([X - x + 12, 7, Z - z + 12], B.nt++ * 3); } }
            else if (B.nh < C.h) { const k = B.nh++; B.h.set([X - x, 2.1, Z - z], k * 3); B.hd.set([9 + r() * 7, 5 + r() * 1.6, 7 + r() * 3, r() * 3, r()], k * 5); if (B.nt < C.t && r() < .22) B.t.set([X - x + 8, 5, Z - z + 5], B.nt++ * 3); }
          }
        }
        if (sh && e <= 8 && ((gx + i) % 3 === 0) && ((gz + j) % 3 === 0)) { const h = rng((gx + i) * 912931 ^ (gz + j) * 1299709), v = h(), rural = bu < 1.2; // landmarks
          const kind = rural && czw < 62000 && v < .02 ? 0 : v > .975 ? 2 : rural && v > .85 ? 3 : -1; if (kind >= 0) { const im = this.deco[kind], a = Math.atan2(geo.water0(cxw, czw + 60) - geo.water0(cxw, czw - 60), geo.water0(cxw + 60, czw) - geo.water0(cxw - 60, czw)), out = kind === 3 ? 34 : -14, X = cxw + 17 + Math.cos(a) * out, Z = czw + 18 + Math.sin(a) * out, f = geo.water0(X, Z), n = this.dn[kind]; if (n < im.instanceMatrix.count && (kind === 3 ? f < .8 && f > .3 : f < .2)) { im.setMatrixAt(n, new THREE.Matrix4().makeRotationY(-a).setPosition(X - x, kind === 3 ? 0 : 1.9, Z - z)); this.dn[kind]++; } } }
        if (t >= 1) {
          const n = d < 700 ? 1.4 + t * 2.1 : d < 1700 ? 1 + t * .95 : t * .8, big = d > 1700 ? 1.45 : 1;
          for (let k = 0; k < n; k++) {
            const a = r(), b2 = r(), kd = r(), s = (.72 + r() * .62), tint = .78 + r() * .45, rot = r() * 6.28; if (r() > this.keep) continue;
            const X = cxw + a * W.dx, Z = czw + b2 * W.dy, f = geo.water0(X, Z); if (f > .3 || taken.has(cell(X, Z)) || geo.road(X, Z)) continue;
            const ty = kd < .5 ? 0 : kd < .78 ? 1 : kd < .88 ? 2 : 3, y = geo.height(f) - .15; want++;
            if (d < this.nearR && B.nn[ty] < C.near) { const c = B.nn[ty]++; B.n[ty].set([X - x, y, Z - z, s], c * 4); B.nb[ty].set([rot, 0, tint], c * 3); }
            else if (B.nf < C.far) { const c = B.nf++; B.far.set([X - x, y, Z - z, s * big], c * 4); B.farB.set([(rot > 3.14 ? 1 : -1) * big, ty, tint], c * 3); }
          }
        }
      }
      if (q % 2) yield;
    }
    const up = (m: THREE.Mesh, k: string, a: Float32Array, n: number, st = 0, off = 0) => { const at = m.geometry.attributes[k] as THREE.BufferAttribute; if (!st) (at.array as Float32Array).set(a.subarray(0, n * at.itemSize)); else for (let i = 0; i < n; i++) for (let j = 0; j < at.itemSize; j++) (at.array as Float32Array)[i * at.itemSize + j] = a[i * st + off + j]; at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n; };
    this.near.forEach((m, i) => { up(m, 'i0', B.n[i], B.nn[i]); up(m, 'i1', B.nb[i], B.nn[i]); m.visible = B.nn[i] > 0; });
    up(this.far, 'i0', B.far, B.nf); up(this.far, 'i1', B.farB, B.nf);
    up(this.bld, 'i0', B.b, B.nb2); up(this.bld, 'i1', B.bd, B.nb2, 5, 0); up(this.bld, 'i2', B.bd, B.nb2, 5, 4); up(this.hut, 'i0', B.h, B.nh); up(this.hut, 'i1', B.hd, B.nh, 5, 0); up(this.hut, 'i2', B.hd, B.nh, 5, 4);
    const tp = this.town.geometry.attributes.position as THREE.BufferAttribute; (tp.array as Float32Array).set(B.t.subarray(0, B.nt * 3)); tp.needsUpdate = true; this.town.geometry.setDrawRange(0, B.nt);
    this.deco.forEach((m, i) => { m.count = this.dn[i]; m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; }); this.anchor.set(x, z);
  }
  reset() { this.job = null; this.at.set(1e9, 0); }
  update(x: number, z: number, all = false) {
    if (!this.job && Math.hypot(x - this.at.x, z - this.at.y) > 90) { this.at.set(x, z); this.job = this.build(x, z); }
    if (this.job) { const t = performance.now(); while (all || performance.now() - t < 1.4) if (this.job.next().done) { this.job = null; break; } }
    this.grp.position.set(this.anchor.x - O.x, 0, this.anchor.y - O.z);
    const p = this.town.material as THREE.PointsMaterial; p.opacity = U.uNight.value * .8; this.town.visible = p.opacity > .02;
  }
}
// ---- ghats
export interface Ghat { id: string; x: number; z: number; nx: number; nz: number; grp: THREE.Group; crowd: THREE.InstancedMesh; len: number; lo: number; hi: number; way?: { x: number[]; w: number; top: number; land: number; z0: number; z1: number; zl: number } }
/** Local point (along quay, up, out over the river) to world. */
export const local = (g: { x: number; z: number; nx: number; nz: number }, a: number, out: number) => ({ x: g.x + g.nz * a + g.nx * out, z: g.z - g.nx * a + g.nz * out });
export function board(text: string, sub: string, bg: string) {
  return canvas(1024, 192, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffe7a6'; c.lineWidth = 8; c.strokeRect(9, 9, w - 18, h - 18); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `800 92px ${FONT}`; c.fillText(text, w / 2, 80, w - 50); c.font = `600 40px ${FONT}`; c.fillStyle = '#ffe7a6'; c.fillText(sub, w / 2, 154, w - 50); });
}
/** Each terminal after what is known of the place: news reports, the district pages and the surveyed map. */
function terminal(S: Geo, id: string) {
  const shed = (x: number, z: number, w: number, d: number, h: number, roof: string, wall: string, open = false) => { if (!open) { S.box(x, 2 + h / 2, z, w, h, d, wall); for (let a = -w / 2 + 2; a < w / 2 - 1; a += 3.4) S.box(x + a, 3.1, z + d / 2 + .05, 1.7, 1.6, .1, '#2c3a40'); } else for (let a = -w / 2; a <= w / 2 + .1; a += w / Math.max(1, Math.round(w / 5))) for (const s of [-1, 1]) S.box(x + a, 2 + h / 2, z + s * d / 2, .2, h, .2, '#d8dcd6'); const y = 2 + h, r = d * .24, q = (a: number[], b: number[], c: number[], e: number[]) => { S.quad(a, b, c, e, roof); S.quad(e, c, b, a, roof); }; q([x - w / 2 - .7, y, z + d / 2 + .8], [x + w / 2 + .7, y, z + d / 2 + .8], [x + w / 2 + .7, y + r, z], [x - w / 2 - .7, y + r, z]); q([x + w / 2 + .7, y, z - d / 2 - .8], [x - w / 2 - .7, y, z - d / 2 - .8], [x - w / 2 - .7, y + r, z], [x + w / 2 + .7, y + r, z]); };
  const block = (x: number, z: number, w: number, d: number, fl: number, wall: string, trim: string, step = 6.4) => { const h = fl * 4.1; S.box(x, 2 + h / 2, z, w, h, d, wall); for (let y = 0; y < fl; y++) { S.box(x, 2 + y * 4.1 + 4, z + d / 2 + .9, w + 1.2, .35, 2.4, trim); S.box(x, 2 + y * 4.1 + 4.6, z + d / 2 + 2, w + 1.2, .8, .1, y < fl - 1 ? '#e8ece6' : trim); for (let a = -w / 2 + 3; a < w / 2; a += step) { S.box(x + a, 2 + y * 4.1 + 2, z + d / 2 + 1.8, .45, 4, .45, '#fbf6e6'); S.box(x + a + step / 2, 2 + y * 4.1 + 1.8, z + d / 2 + .06, step * .56, 2.4, .1, '#38505a'); } } S.box(x, 2 + h + .3, z, w + 2, .6, d + 1.6, '#b9b4a4'); return h; };
  const stalls = (n: number, w: number, z = -13) => { for (let i = 0; i < n; i++) { const a = (i / n - .5) * w, c = ['#c8202f', '#1f62a8', '#e0a52a', '#2f8a5b', '#d9d5c6'][i % 5]; S.box(a, 4.4, z, 3, .1, 2.8, c, .1 * (i % 5) - .2); for (const s of [-1, 1]) S.box(a + s * 1.2, 3.2, z, .08, 2.4, .08, '#8a6a44'); S.box(a, 2.5, z + .4, 2.3, .9, 1, '#9a6b3e'); for (let k = 0; k < 4; k++) S.box(a - .8 + k * .5, 3.05, z + .4, .3, .24, .5, ['#e0a52a', '#c8202f', '#f0ead8', '#2f8a5b'][(i + k) % 4]); } };
  const plaza = (w: number, d = 26) => S.box(0, 1.9, -7 - d / 2, w, .3, d, '#8b877c'), ccBlocks = (a0: number, a1: number) => { for (let r = 0; r < 5; r++) for (let a = a0; a < a1; a += 1.25) S.box(a + (r % 2) * .6, 1.7 - r * .42, -5 + r * 1.9, 1.1, .5, 1.7, ['#a5a398', '#97968c', '#b0ada1'][(a * 7 + r | 0) % 3 >>> 0]); };
  const ferry = (a: number) => { S.box(a, .6, 12, 34, 1.6, 15, '#55585a'); S.box(a, 1.45, 12, 34, .15, 15.2, '#7c7a70'); S.box(a, 1.7, -4, 8, .3, 20, '#6d6f70'); for (const s of [-4, 4]) S.box(a + s, 2.3, -4, .15, 1, 20, '#e8c23a'); for (let i = 0; i < 4; i++) { const z = -18 - i * 11, c = ['#c8202f', '#1f62a8', '#e0a52a', '#2f8a5b'][i]; S.box(a, 3.7, z, 2.5, 2.6, 7, c); S.box(a, 3.1, z + 4.4, 2.3, 2, 1.7, '#e8e6de'); S.box(a, 3.7, z + 5.3, 2, .8, .1, '#22343c'); } };
  const lampPosts = (w: number) => { for (let a = -w / 2; a <= w / 2; a += 18) { S.bar([a, 2, -9], [a, 8.5, -9], .1, '#7d8788'); S.box(a, 8.5, -8.2, .25, .15, 1.6, '#e8e6de'); } };
  let th = 4.4, tz = -28; lampPosts(id === 'dhaka' ? 300 : 90);
  if (id === 'dhaka') { // two long storeys and a third set back, red bands; Ahsan Manzil upstream, Lalkuthi downstream
    plaza(330); th = block(0, -30, 262, 17, 3, '#efe6cc', '#b5282f'); for (const s of [-1, 1]) block(s * 112, -29, 30, 21, 4, '#e6d8b6', '#b5282f', 5); stalls(22, 300, -13);
    const mx = -470, mz = -46, P = '#c4647a', W = '#f1dcd8'; S.box(mx, 6.4, mz, 74, 9, 20, P); S.box(mx, 7, mz + 10.3, 75, .5, .5, W); S.box(mx, 11.1, mz, 76, .6, 21.6, W); for (let a = -34; a <= 34; a += 4.2) { S.box(mx + a, 6.2, mz + 10.5, .7, 9, .7, W); for (const y of [4.3, 8.7]) S.box(mx + a + 2.1, y, mz + 10.06, 1.9, 2.8, .15, '#5a3038'); } S.box(mx, 13.5, mz, 17, 6, 17, P); S.cyl(mx, 16.4, mz, 6.6, 6.6, 3.4, P, 14); for (let i = 0; i < 7; i++) { const a = i / 7 * 1.571, b = (i + 1) / 7 * 1.571; S.cyl(mx, 19.8 + Math.sin(a) * 8, mz, Math.cos(a) * 6.8, Math.max(.1, Math.cos(b) * 6.8), (Math.sin(b) - Math.sin(a)) * 8, '#d98c98', 16); } S.cyl(mx, 27.6, mz, .3, .05, 3, W, 6); for (let i = 0; i < 9; i++) S.box(mx, 2 + (8 - i) * .5, mz + 11 + i * 1.1, 13 + i * 1.3, .5, 1.2, W); S.box(mx, 1.9, mz + 22, 96, .3, 26, '#5f8a3f');
    const lx = 306, lz = -26; S.box(lx, 6.6, lz, 38, 9.2, 18, '#a8322c'); for (const s of [-1, 0, 1]) { S.cyl(lx + s * 15, 2, lz + 9, 2.4, 2.2, 12.4, '#b43a32', 8); S.cyl(lx + s * 15, 14.4, lz + 9, 2.7, .2, 4.4, '#d9c9a4', 8); } for (let a = -16; a <= 16; a += 4) for (const y of [4.3, 8.8]) S.box(lx + a, y, lz + 9.1, 1.5, 2.6, .2, '#f0dfc0'); }
  else if (id === 'barishal') { // after photographs: one long two-storey range under red tiles, its veranda to the river
    plaza(150); th = block(0, -31, 128, 13, 2, '#eef0ea', '#8a8f86', 5.4); for (const s of [1, -1]) { const y = 2 + th + .5, a = [-66, y, -31 + s * 9], b = [66, y, -31 + s * 9], c = [66, y + 3.6, -31], d = [-66, y + 3.6, -31]; if (s > 0) S.quad(a, b, c, d, '#b5482f'); else S.quad(b, a, d, c, '#a23f29'); } stalls(16, 140); for (let i = 0; i < 7; i++) S.box(-24 + i * 8, 4.2, -21.3, 5, 1.3, .2, ['#c8202f', '#1f62a8', '#2f8a5b'][i % 3]); }
  else if (id === 'chandpur') { // the new terminal still a concrete skeleton, passengers use tin sheds in front
    plaza(140); for (const [cx, fl] of [[-46, 4], [0, 3], [46, 2]]) { for (let y = 0; y <= fl; y++) S.box(cx, 2 + y * 3.7, -48, 32, .4, 16, '#a9a69b'); for (let a = -15; a <= 15; a += 5) for (const z of [-55, -48, -41]) { S.box(cx + a, 2 + fl * 1.85, z, .55, fl * 3.7, .55, '#b5b2a6'); for (const o of [-.15, .15]) S.bar([cx + a + o, 2 + fl * 3.7, z], [cx + a + o * 2, 3.8 + fl * 3.7, z], .03, '#8a4a2a'); } for (let i = 0; i < 9; i++) S.bar([cx - 16 + i * 4, 2, -39], [cx - 16 + i * 4, 2 + fl * 3.7, -39], .06, '#c0a060'); } for (const a of [-32, 0, 32]) shed(a, -25, 28, 10, 3.8, a ? '#8b9698' : '#b0483a', '', true); th = 6; tz = -31; stalls(14, 130); }
  else if (id === 'bhola') { plaza(90, 20); shed(0, -24, 34, 10, 4, '#a8483a', '#d8d2bd', true); shed(-30, -25, 18, 9, 3.6, '#7e8a8c', '#7fa08c'); ccBlocks(-70, 70); ferry(-128); for (let i = 0; i < 6; i++) S.box(76 + i * 3.3, 1.5 - i * .32, 4 + i * 1.2, 3, .3, 4, '#8d8a80', .1 * i); for (const a of [74, 82, 90]) S.cyl(a, -2, 7, .35, .35, 5 + (a % 3), '#9a978b', 7); th = 5.6; stalls(12, 110); }
  else if (id === 'patuakhali') { plaza(100); th = block(0, -30, 44, 14, 2, '#e9e4cf', '#2f8a5b', 5.5); for (let i = 0; i < 9; i++) S.cyl(-74 + i * 18, -.55, 2 + (i % 3), 13, 7, 1.15, i % 2 ? '#c6b68c' : '#bba97c', 12); stalls(12, 95); }
  else if (id === 'amtali') { plaza(80); th = block(0, -28, 24, 11, 1, '#e6dfc6', '#1f62a8', 4.8); shed(26, -25, 20, 9, 3.6, '#7e8a8c', '#c9b98e'); ccBlocks(-60, 60); ferry(-172); stalls(9, 80); }
  else if (id === 'kalapara') { plaza(76); th = block(0, -28, 22, 10, 1, '#dfe8d8', '#8a3b2c', 4.8); shed(-25, -25, 18, 9, 3.6, '#7e8a8c', '#a9c3b0'); shed(25, -25, 16, 8, 3.4, '#a8483a', '', true); ccBlocks(-55, 55); stalls(9, 74); }
  else if (id === 'betua') { // a riverside outing as much as a ghat
    plaza(120, 22); shed(0, -24, 22, 9, 3.8, '#2f7f9a', '#efe9d6'); ccBlocks(-110, 110); for (let i = 0; i < 9; i++) { const a = -88 + i * 22; if (Math.abs(a) < 14) continue; S.cyl(a, 2, -13, .09, .09, 3, '#d8dcd6', 6); S.cyl(a, 4.6, -13, 2.3, .1, 1.1, ['#e0503a', '#f0c23a', '#3a8fc0', '#3a9a68'][i % 4], 10); for (const s of [-1.4, 1.4]) S.box(a + s, 2.5, -13, .5, .12, 2, '#9a6b3e'); S.cyl(a + 9, 2, -17, 1.1, 1.2, .8, '#b5563a', 8); S.cyl(a + 9, 2.8, -17, .9, .1, 1.6, '#4f8a35', 7); } th = 5.4; stalls(10, 100, -20); }
  else if (id === 'munshiganj') { plaza(90); th = block(0, -29, 30, 12, 1, '#efe6cc', '#8a3b2c', 5); shed(-32, -26, 22, 10, 3.8, '#a8483a', '#cfd8d2'); shed(32, -26, 22, 10, 3.8, '#7e8a8c', '', true); stalls(11, 90); }
  else if (id === 'fatullah') { // oil depots stand behind this quay
    plaza(90); th = block(0, -29, 26, 11, 1, '#e4ded0', '#1f62a8', 5); for (const [cx, cz, n] of [[-238, -210, 5], [-318, -132, 6]]) for (let i = 0; i < n; i++) { const a = cx + (i % 3) * 24, z = cz - (i / 3 | 0) * 24; S.cyl(a, 1.9, z, 9.5, 9.5, 11, i % 2 ? '#dfe3e0' : '#c9d0cc', 18); S.cyl(a, 12.9, z, 9.5, .4, 1.6, '#b4bbb8', 18); for (let k = 0; k < 6; k++) S.box(a + Math.cos(k * .3) * 9.7, 3 + k * 1.8, z + Math.sin(k * .3) * 9.7, .9, .15, 1.6, '#e8c23a'); } stalls(9, 80); }
  else { // monpura, hatiya, rangabali: bare island bank, tin sheds, bamboo and sandbags
    S.box(0, 1.8, -16, 60, .3, 14, '#a48f63'); shed(0, -23, 15, 8, 3.2, '#8b9698', '#b89a64'); shed(20, -25, 11, 7, 3, '#a8483a', '#9a8458'); shed(-19, -25, 12, 7, 3, '#7e8a8c', '#a98d5a', id === 'hatiya'); if (id === 'hatiya') ccBlocks(-46, 46); else for (let i = 0; i < 44; i++) S.box(-48 + i * 2.2, 1.2 - (i % 3) * .5, -4 + (i % 3) * 1.7, 2.2, .6, 1.1, i % 2 ? '#d2c6a2' : '#c0b38c', .2 * (i % 4)); for (let a = -40; a <= 40; a += 10) S.bar([a, -2, -1], [a + 1, 4.4, -1.5], .13, '#a5834c'); th = 4; tz = -24; stalls(6, 56); }
  return { th, tz };
}
/** What the player has built here: a ticket counter, then a waiting room, then floodlights and flags. */
export function makeDesk(l: number): THREE.Group {
  const S = new Geo(), grp = new THREE.Group(); if (!l) return grp; const y = 1.9;
  S.box(14, y, -8, 7, .2, 4.4, '#b9b4a4'); S.box(14, y + .1, -9.6, 6.6, 2.9, .2, '#0f6b4f'); for (const s of [-3.2, 3.2]) S.box(14 + s, y + .1, -8.4, .2, 2.9, 2.6, '#0f6b4f'); S.box(14, y + .1, -7.2, 6.6, 1.1, .5, '#e3a51a'); S.box(14, y + 3, -8, 7.6, .22, 4.6, '#c8202f'); for (let i = 0; i < 3; i++) S.box(11.8 + i * 2.2, y + 1.3, -7.5, 1.5, 1.1, .1, '#cfe6ea');
  if (l > 1) { S.box(-15, y, -8.5, 14, .2, 6, '#c9c3b2'); for (const a of [-6.6, -2.2, 2.2, 6.6]) for (const z of [-11.2, -5.8]) S.box(-15 + a, y + .1, z, .26, 3.4, .26, '#e9e4d4'); S.box(-15, y + 3.5, -8.5, 15, .25, 7, '#2f7f9a'); S.box(-15, y + .1, -11.4, 14, 2.6, .15, '#efe6cc'); for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { S.box(-21 + i * 1.5, y + .5, -9.6 + r * 2.3, 1, .1, .8, '#d9822b'); S.box(-21 + i * 1.5, y + .6, -10 + r * 2.3, 1, .7, .08, '#d9822b'); } }
  if (l > 2) for (let i = 0; i < 6; i++) { const a = -30 + i * 12; S.cyl(a, y, -4.6, .09, .07, 7, '#d8dcd6', 6); S.box(a, y + 6.9, -4.3, 1.1, .2, .5, '#fff6d8'); S.tri([a, y + 6.4, -4.6], [a, y + 5.2, -4.6], [a + 1.8, y + 5.8, -4.6], i % 2 ? '#c8202f' : '#0f6b4f'); S.tri([a, y + 5.2, -4.6], [a, y + 6.4, -4.6], [a + 1.8, y + 5.8, -4.6], i % 2 ? '#c8202f' : '#0f6b4f'); }
  const m = new THREE.Mesh(S.done(), solidMat()); m.receiveShadow = m.castShadow = true; grp.add(m);
  if (l > 2) { const p: number[] = []; for (let i = 0; i < 6; i++) p.push(-30 + i * 12, y + 6.8, -4.1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const lm = new THREE.PointsMaterial({ map: glow(), size: 16, color: '#eaf4ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), q = new THREE.Points(g, lm); q.renderOrder = 5; q.onBeforeRender = () => { lm.opacity = U.uNight.value; }; grp.add(q); }
  return grp;
}
/** The quay is never still: one in three walks to and fro, the rest shift from foot to foot. */
export function crowdMat() { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.uT = U.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat hh=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*437.5),ph=uT*(.16+.1*hh)+hh*40.,wk=step(.66,hh),fc=cos(ph)<0.?-1.:1.;if(wk>.5)objectNormal.xz*=fc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nif(wk>.5){float st=sin(uT*7.+hh*30.);transformed.xz*=fc;if(position.y<.8)transformed.x+=fc*sign(position.z)*st*.3*(1.-position.y/.8);transformed.x+=sin(ph)*4.5;transformed.y+=abs(st)*.04;}else{transformed.x+=sin(uT*(.6+hh)+hh*30.)*.05*position.y;transformed.z+=cos(uT*(.5+hh)+hh*9.)*.04*position.y;}'); }; return m; }
/** Cycle rickshaws, tea stools and umbrellas, porters' carts and coils of rope: what stands about behind every pontoon. */
function clutter(S: Geo, w: number, seed: number, big: number) {
  const r = rng(seed), hood = ['#c8202f', '#1f62a8', '#2f8a5b', '#e0a52a', '#8a3a9a'];
  for (let i = 0; i < 4 + big * 3; i++) { const a = (r() - .5) * w * .85, z = i % 3 ? -8.2 - r() * .8 : -17.5 - r() * 2.5, f = r() < .5 ? 1 : -1, y = 2.05, c = hood[r() * 5 | 0], P = (x: number, h: number, q: number) => [a + x * f, y + h, z + q], wheel = (x: number, q: number) => { for (let k = 0; k < 10; k++) { const t = k * .6283, u = t + .6283; S.bar(P(x + Math.cos(t) * .42, .42 + Math.sin(t) * .42, q), P(x + Math.cos(u) * .42, .42 + Math.sin(u) * .42, q), .035, '#1c1c1c'); if (k < 5) S.bar(P(x + Math.cos(t) * .4, .42 + Math.sin(t) * .4, q), P(x - Math.cos(t) * .4, .42 - Math.sin(t) * .4, q), .01, '#b8bcbc'); } };
    wheel(-.55, .5); wheel(-.55, -.5); wheel(1.25, 0); S.bar(P(-.5, .6, 0), P(.9, .75, 0), .04, c); S.bar(P(1.25, .42, 0), P(1.05, 1.15, 0), .035, '#444'); S.bar(P(1.05, 1.15, -.3), P(1.05, 1.15, .3), .03, '#888'); S.box(a + .55 * f, y + .98, z, .3, .1, .22, '#222'); S.box(a - .55 * f, y + .85, z, .8, .3, 1, c); S.box(a - .6 * f, y + 1.05, z, .6, .12, .9, '#f0e6cc'); for (let k = 0; k < 5; k++) { const t = 1.1 + k * .42, u = t + .42; S.quad(P(-.5 + Math.cos(t) * .75, 1.15 + Math.sin(t) * .8, -.55), P(-.5 + Math.cos(t) * .75, 1.15 + Math.sin(t) * .8, .55), P(-.5 + Math.cos(u) * .75, 1.15 + Math.sin(u) * .8, .55), P(-.5 + Math.cos(u) * .75, 1.15 + Math.sin(u) * .8, -.55), k % 2 ? c : '#f2c14a'); S.quad(P(-.5 + Math.cos(t) * .75, 1.15 + Math.sin(t) * .8, .55), P(-.5 + Math.cos(t) * .75, 1.15 + Math.sin(t) * .8, -.55), P(-.5 + Math.cos(u) * .75, 1.15 + Math.sin(u) * .8, -.55), P(-.5 + Math.cos(u) * .75, 1.15 + Math.sin(u) * .8, .55), k % 2 ? c : '#f2c14a'); } }
  for (let i = 0; i < 3 + big * 2; i++) { const a = (r() - .5) * w * .8, z = -10.2 - r() * 1.6, c = hood[i % 5]; S.cyl(a, 2.05, z, .05, .05, 2.3, '#cfd4d0', 5); S.cyl(a, 4.2, z, 1.6, .08, .6, c, 9); S.box(a, 2.55, z, 1.2, .9, .7, '#8a5a34'); S.cyl(a - .3, 3, z, .17, .13, .34, '#c9ced0', 8); S.cyl(a + .25, 3, z, .09, .09, .2, '#c8202f', 6); for (let k = 0; k < 3; k++) S.cyl(a - 1.3 + k * 1.3, 2.05, z + 1.1, .2, .17, .42, ['#1f62a8', '#c8202f', '#2f8a5b'][k], 7); }
  for (let i = 0; i < 2 + big; i++) { const a = (r() - .5) * w * .7, z = 11 + r() * 3; for (let k = 0; k < 3; k++) S.cyl(a, 1.55 + k * .12, z, .55 - k * .05, .55 - k * .05, .1, '#cdb98a', 10); S.box(a + 2.4, 1.95, z, 1.9, .1, 1, '#9a6b3e', .3); for (const q of [-.7, .7]) S.cyl(a + 2.4 + q, 1.55, z, .22, .22, .3, '#222', 8); for (let k = 0; k < 4; k++) S.box(a + 1.8 + (k % 2) * .9, 2.2 + (k >> 1) * .42, z, .8, .4, .7, ['#d8c49a', '#b98a4e', '#c9b27c', '#e3d6b0'][k], .3); }
}
export function makeGhat(id: string, lo = 0, hi = 0): Ghat {
  const [x, z, nx, nz] = geo.W.ghats[id], g = GHATS[id], S = new Geo(), big = g.size, half = big === 3 ? 190 : 42 + big * 14, from = Math.min(-half, lo), to = Math.max(half, hi), grp = new THREE.Group();
  for (let a = from; a < to - 1; a += 38) { // pontoons
    const c = a + 19; S.box(c, .55, 13, 36.6, 1.7, 14, '#3f4a4d'); S.box(c, 1.45, 13, 36.8, .16, 14.2, '#77796f');
    for (let i = -1; i <= 1; i++) { S.box(c + i * 13, 3.2, 8, .22, 3.5, .22, '#d8dcd6'); S.box(c + i * 13, 3.2, 17, .22, 3.5, .22, '#d8dcd6'); }
    S.box(c, 5.05, 12.4, 36, .14, 11.8, id === 'barishal' ? '#8d979b' : id === 'patuakhali' ? '#a9aca6' : id === 'dhaka' ? '#b08a3e' : '#2f7f63'); S.box(c, 5.0, 18.3, 36, .5, .1, '#c8202f'); for (let i = 0; i < 6; i++) S.cyl(c - 15 + i * 6, 1.5, 19.3, .22, .22, .75, '#e5b021', 6);
    for (let i = 0; i < 5; i++) S.cyl(c - 15 + i * 7.4, .3, 20.2, .62, .62, .9, '#171717', 7);
    if (id === 'barishal') { S.box(c, 5, -3, 6, .16, 21, '#2f8fd0'); for (const s of [-2.6, 2.6]) for (let k = 0; k < 6; k++) { const z = -12 + k * 3.7; S.box(c + s, 3.3, z, .16, 3.4, .16, '#1f6fc0'); if (k < 5) { S.bar([c + s, 4.8, z], [c + s, 1.8, z + 1.85], .07, '#1f6fc0'); S.bar([c + s, 1.8, z + 1.85], [c + s, 4.8, z + 3.7], .07, '#1f6fc0'); } } }
    S.box(c, 1.6, -3, 5, .22, 20, '#8a8c84'); for (const s of [-2.5, 2.5]) S.box(c + s, 2.2, -3, .12, 1.1, 20, '#e8c23a');
  }
  for (let i = 0; i < big * 7; i++) { const a = (i / (big * 7) - .5) * half * 1.7; S.box(a, 2.1, 15 + (i % 3), 1.1, 1, 1, ['#a8743c', '#3c7f8d', '#b8483c'][i % 3], i); S.cyl(a + 1.7, 1.55, 14 + (i % 2) * 2, .45, .5, .7, '#d8c49a', 7); }
  const { th, tz } = terminal(S, id); clutter(S, big === 3 ? 280 : ['monpura', 'hatiya', 'rangabali'].includes(id) ? 52 : 84, x | 0, big);
  const m = new THREE.Mesh(S.done(), solidMat()); m.receiveShadow = m.castShadow = true; grp.add(m);
  const tx = board(g.bn + (id === 'dhaka' ? '' : ' লঞ্চ ঘাট'), id === 'dhaka' ? 'ঢাকা নদী বন্দর  •  SADARGHAT' : g.en.toUpperCase(), '#0f5b46'), sm = new THREE.MeshLambertMaterial({ map: tx, emissiveMap: tx, emissive: '#fff', emissiveIntensity: 0 }); nightMats.push(sm);
  const wS = big === 3 ? 44 : ['monpura', 'hatiya', 'rangabali'].includes(id) ? 13 : 20, sg = new THREE.Mesh(new THREE.PlaneGeometry(wS, wS * .1875), sm); sg.position.set(0, 2 + th + wS * .094 + .7, tz + 9.4); grp.add(sg);
  const s2 = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.44), sm); s2.position.set(0, 6.4, 18.4); grp.add(s2);
  const lp: number[] = []; for (let a = from + 8; a < to; a += 19) lp.push(a, 4.8, 17); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const lm = new THREE.PointsMaterial({ map: glow(), size: 11, color: '#fff0cc', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const pts = new THREE.Points(lg, lm); pts.renderOrder = 5; pts.onBeforeRender = () => { lm.opacity = U.uNight.value; }; grp.add(pts);
  const n = [0, 100, 180, 380][big], cr = new THREE.InstancedMesh(person(), crowdMat(), n), r = rng(x | 0), M = new THREE.Matrix4(), c = new THREE.Color(); cr.onBeforeRender = () => { cr.count = Math.round(n * lod.crowd); };
  for (let i = 0; i < n; i++) { const q = r() < .65, a = (r() - .5) * half * 1.9; M.makeRotationY(r() * 6.28).setPosition(a, q ? 1.55 : 2.05, q ? 8 + r() * 11 : -21 + r() * 9); cr.setMatrixAt(i, M); cr.setColorAt(i, c.setHSL(r(), .55, .3 + r() * .4)); }
  grp.add(cr); grp.rotation.y = Math.atan2(nx, nz);
  const gang: number[] = []; for (let a = from; a < to - 1; a += 38) gang.push(a + 19); return { id, x, z, nx, nz, grp, crowd: cr, len: half, lo: from, hi: to + 0, way: { x: gang, w: 5, top: 1.55, land: 2.05, z0: -13, z1: 6.5, zl: -15 } };
}
export function freeGroup(o: THREE.Object3D) { o.traverse(q => { const m = q as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mt = m.material as any; if (mt && mt !== solidMat()) { mt.map && mt.map !== glow() && mt.map.dispose(); const i = nightMats.indexOf(mt); if (i >= 0) nightMats.splice(i, 1); mt.dispose(); } }); o.removeFromParent(); }
// ---- bridges, at surveyed positions
export interface Span { b: geo.Bridge; grp: THREE.Group; piers: { x: number; z: number }[] }
export const pierList = (b: geo.Bridge) => { const p: { x: number; z: number; t: number }[] = [], sp = /পায়রা/.test(b.name || '') ? 130 : 58, c = Math.cos(b.a), s = Math.sin(b.a); // a wide navigation span sits over the channel
  const half = Math.max(56, sp / 2), add = (t: number) => p.push({ x: b.x + c * t, z: b.z + s * t, t }); for (let t = -half; t > -b.l - sp * 2; t -= sp) add(t); p.reverse(); for (let t = half; t < b.r + sp * 2; t += sp) add(t); return p; };
export function makeBridge(b: geo.Bridge): Span {
  const S = new Geo(), pr = pierList(b), a0 = pr[0].t - 60, a1 = pr[pr.length - 1].t + 60, H = 18.5, L = a1 - a0, payra = /পায়রা/.test(b.name || ''), grp = new THREE.Group(), w = b.rail ? 9 : 17; fabric(S, pr, a0, a1, H, w, !!b.rail, payra);
  const on = life(L, H, w, !!b.rail, (a0 + a1) / 2); grp.add(on); grp.userData.people = on.userData.people;
  const m = new THREE.Mesh(S.done(), solidMat()); m.castShadow = true; grp.add(m);
  if (b.name) for (const s of [1, -1]) { const nm = b.name.replace(/.*\((.*)\)/, '$1').replace('Patuakhali Bridge', 'পটুয়াখালী সেতু'), q = new THREE.Mesh(new THREE.PlaneGeometry(19, 3.6), new THREE.MeshLambertMaterial({ map: board(nm, 'সর্বোচ্চ উচ্চতা সীমা মেনে চলুন', '#0f4f7a') })); q.position.set(0, H - .9, s * (w / 2 + .35)); if (s < 0) q.rotation.y = Math.PI; grp.add(q); }
  const lp: number[] = []; for (let t = a0; t < a1; t += 29) for (const s of [1, -1]) lp.push(t, H + 9, s * (w / 2 - 1.8)); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); const lm = new THREE.PointsMaterial({ map: glow(), size: 13, color: '#ffc47a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), pts = new THREE.Points(lg, lm); pts.onBeforeRender = () => { lm.opacity = U.uNight.value; }; pts.renderOrder = 5; grp.add(pts);
  grp.rotation.y = -b.a; return { b, grp, piers: pr };
}

/** The place kept for our launch: a glowing outline on the water, flags on the pontoon and a board over it. */
export function berthMark(L: number, B: number, text: string): { grp: THREE.Group; pulse(t: number, near: number): void } {
  const grp = new THREE.Group(), g = new Geo(), w = B / 2 + 3, x0 = -L / 2 - 2, x1 = L / 2 - 1, dash = (ax: number, az: number, bx: number, bz: number) => { const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 5)); for (let i = 0; i < n; i++) { const p = (i + .2) / n, q = (i + .8) / n; const X = ax + (bx - ax) * (p + q) / 2, Z = az + (bz - az) * (p + q) / 2, d = l * (q - p); g.box(X, .5, Z, ax === bx ? .8 : d, .12, ax === bx ? d : .8, '#ffc62e'); } };
  dash(x0, w, x1, w); dash(x0, -w, x1, -w); dash(x0, -w, x0, w); for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const x = x0 - 7 - i * 9; g.quad([x, .5, 0], [x - 5, .5, s * 6], [x - 3, .5, s * 6], [x + 2.4, .5, 0], '#ffc62e'); g.quad([x + 2.4, .5, 0], [x - 3, .5, s * 6], [x - 5, .5, s * 6], [x, .5, 0], '#ffc62e'); }
  const m = new THREE.MeshBasicMaterial({ color: '#ffc62e', transparent: true, opacity: .8, depthWrite: false, fog: false }), line = new THREE.Mesh(g.done(), m); line.renderOrder = 6; grp.add(line);
  const P = new Geo(), px = L / 2 + 8.5; for (const s of [1, -1]) { P.cyl(px, 1.5, s * (w + .6), .12, .1, 9.5, '#f4f4ee', 6); for (let i = 0; i < 5; i++) P.cyl(px, 1.6 + i * 1.9, s * (w + .6), .16, .16, .9, '#c8202f', 6); P.quad([px, 9, s * (w + .6)], [px, 9, s * (w + .6) - s * 3], [px, 11, s * (w + .6) - s * 3], [px, 11, s * (w + .6)], '#ffc62e'); P.quad([px, 9, s * (w + .6) - s * 3], [px, 9, s * (w + .6)], [px, 11, s * (w + .6)], [px, 11, s * (w + .6) - s * 3], '#ffc62e'); } grp.add(new THREE.Mesh(P.done(), solidMat()));
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const k = c.getContext('2d')!; k.fillStyle = '#ffc62e'; k.beginPath(); k.roundRect(0, 0, 1024, 150, 30); k.fill(); k.beginPath(); k.moveTo(462, 148); k.lineTo(562, 148); k.lineTo(512, 192); k.fill(); k.fillStyle = '#2b1a00'; k.textAlign = 'center'; k.textBaseline = 'middle'; let z = 84; do k.font = `700 ${z--}px "Baloo Da 2","Hind Siliguri",sans-serif`; while (k.measureText(text).width > 940); k.fillText(text, 512, 80);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, fog: false })); sp.position.set(px - 4, 17, 0); sp.renderOrder = 9; grp.add(sp);
  return { grp, pulse(t, near) { m.opacity = .5 + .35 * Math.sin(t * 3.2); const q = Math.min(6, Math.max(1, near / 105)); sp.scale.set(24 * q, 4.5 * q, 1); sp.position.y = 13 + 4 * q + Math.sin(t * 2) * .5; } };
}
