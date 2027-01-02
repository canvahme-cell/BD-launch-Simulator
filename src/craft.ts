import * as THREE from 'three';
import { Geo } from './mesh';
import { U } from './env';
import { hull } from './ship';
/** Country boats with people at work in them. One draw call a kind: the limbs, oars and nets move in the vertex shader. */
class Rig extends Geo {
  j: number[] = []; o: number[] = [];
  /** Everything drawn by f belongs to joint k and turns about the point p. */
  part(k: number, p: number[], f: () => void) { this.fill(); f(); while (this.j.length < this.p.length / 3) { this.j.push(k); this.o.push(...p); } }
  private fill() { while (this.j.length < this.p.length / 3) { this.j.push(0); this.o.push(0, 0, 0); } }
  out() { this.fill(); const g = this.done(); g.setAttribute('aJ', new THREE.Float32BufferAttribute(this.j, 1)); g.setAttribute('aO', new THREE.Float32BufferAttribute(this.o, 3)); return g; }
}
const SKIN = '#7a4e33', HAIR = '#17120f', LUNGI = ['#3d4f7a', '#2f5a4c', '#7a3b35', '#5a4334'], TOP = ['#f2efe4', '#6f9cc4', '#b6452f', '#d9b64a', '#3f6f57', '#d8783a'], SARI = ['#c2185b', '#d9822b', '#1f8a70', '#7b3fa0', '#c8202f'];
/** One person facing f (0 = the bow). look: 0.. man, 10.. woman; arms: 0 at the sides, 1 held forward. */
function who(g: Geo, x: number, y: number, z: number, look: number, sit = false, f = 0, arms = 0) {
  const c = Math.cos(f), s = Math.sin(f), P = (a: number, h: number, b: number) => [x + a * c - b * s, y + h, z + a * s + b * c], w = look > 9, t = w ? SARI[look % 5] : TOP[look % 6], l = w ? t : LUNGI[look % 4], h = sit ? -.42 : 0, cy = (a: number, b: number, lo: number, r0: number, r1: number, n: number, col: string, k = 6) => { const q = P(a, lo, b); g.cyl(q[0], q[1], q[2], r0, r1, n, col, k); };
  if (sit) { g.box(P(.16, .2, 0)[0], y + .17, P(.16, .2, 0)[2], .62, .24, .5, l, -f); } else { cy(0, 0, 0, w ? .23 : .2, .17, .84, l); }
  cy(0, 0, .8 + h, .17, .2, .34, t); cy(0, 0, 1.13 + h, .2, .12, .2, t); cy(.01, 0, 1.33 + h, .055, .09, .12, SKIN); cy(.01, 0, 1.45 + h, .1, .09, .08, SKIN); cy(-.02, 0, 1.52 + h, .115, .05, .12, w ? t : HAIR);
  for (const q of [1, -1]) g.bar(P(0, 1.28 + h, q * .2), arms ? P(.5, 1.08 + h, q * .12) : P(.1, .78 + h, q * .27), .05, arms ? SKIN : t);
}
const hood = (g: Geo, x0: number, x1: number, r: number, a = '#b08a4e', b = '#94713c') => { for (let i = 0; i < 7; i++) { const p = i / 7 * Math.PI, q = (i + 1) / 7 * Math.PI, z = (t: number) => Math.cos(t) * r, y = (t: number) => .35 + Math.sin(t) * r * 1.45; g.quad([x0, y(p), z(p)], [x1, y(p), z(p)], [x1, y(q), z(q)], [x0, y(q), z(q)], i % 2 ? a : b); } };
/** The boatman stands aft and works one long oar over the quarter. */
const rower = (g: Rig, x: number, y: number, look: number) => { g.part(2, [x, y + .8, 0], () => who(g, x, y, 0, look, false, 0, 1)); g.part(1, [x + .55, y + 1, .1], () => { g.bar([x + .2, y + 1.5, -.05], [x - 2.3, y - 1.05, .75], .035, '#9a7446'); g.quad([x - 2, y - .75, .62], [x - 2.9, y - 1.6, .9], [x - 2.75, y - 1.66, 1.1], [x - 1.85, y - .8, .82], '#8a6238'); }); };
/** A circle of netting: ribs and rings, a little domed, weighted at the rim. */
const round = (g: Geo, x: number, y: number, z: number, R: number) => { const n = 16, pt = (i: number, r: number) => { const a = i / n * 6.2832; return [x + Math.cos(a) * r, y - (r / R) ** 2 * .8, z + Math.sin(a) * r]; }; for (let i = 0; i < n; i++) { const a = pt(i, .1), b = pt(i, R), d = pt(i + .18, R); g.tri(a, b, d, '#e9efe9'); for (const [q, w] of [[.38, .05], [.7, .05], [1, .09]]) g.quad(pt(i, R * (q - w)), pt(i, R * q), pt(i + 1, R * q), pt(i + 1, R * (q - w)), q === 1 ? '#5b6a66' : '#dfe8e2'); } };
export function craft(): Record<string, THREE.BufferGeometry> {
  // ferry across the river: full of people
  const k = new Rig(); hull(k, 11.5, 2.5, .6, 1.5, '#1f1913', '#6f5233'); k.box(1.2, .42, 0, 7.4, .07, 1.9, '#3f7d4e'); for (const [x, z] of [[-3.5, -.55], [4.1, .5]]) { k.cyl(x, .5, z, .42, .42, .14, '#f0641e', 9); k.cyl(x, .645, z, .2, .2, .02, '#3f2f20', 7); } for (const s of [1, -1]) k.box(0, .47, s * 1.2, 7.6, .07, .07, '#8a6238'); /* the black dinghy of Sadarghat: green mat, orange lifebuoys */ rower(k, -4.3, .75, 2);
  [[-2.3, .5, 11, 1, .4], [-2.2, -.5, 0, 1, 0], [-.9, .6, 3, 1, -.5], [-.8, -.55, 12, 1, .6], [.5, .45, 1, 0, .2], [.7, -.5, 4, 0, -.3], [2, .1, 14, 0, .1], [3.1, .4, 5, 1, 3], [3.1, -.4, 13, 1, 3.3]].forEach(([x, z, l, sit, f]) => k.part(9, [x, .5, z], () => who(k, x, .46, z, l, !!sit, f)));
  k.part(9, [.7, .5, -.5], () => { k.bar([.85, 1.35, -.3], [.85, 2.5, -.3], .025, '#333'); k.cyl(.85, 2.2, -.3, .75, .04, .34, '#23262b', 8); }); k.box(-3.1, .6, .1, .6, .4, .5, '#c9b27c'); k.box(4.1, .7, 0, .5, .35, .5, '#2a63b0');
  // along the bank: a hooded boat under oar
  const n = new Rig(); hull(n, 9, 1.9, .55, 1.5, '#2f7a5c', '#8a6238'); for (const s of [1, -1]) { n.box(0, .34, s * .95, 4.6, .12, .05, '#e6b422'); n.box(0, .2, s * .9, 4, .1, .05, '#c8352c'); } hood(n, -1.4, 1.5, .86, '#c8352c', '#1f62a8'); rower(n, -3, .55, 0); n.part(9, [2.3, .4, 0], () => who(n, 2.3, .35, .05, 12, true, .3)); n.part(9, [2.9, .4, .3], () => who(n, 3.1, .38, -.1, 4, true, 2.8));
  const base = (col: string) => { const g = new Rig(); hull(g, 10.5, 2.1, .6, 1.7, '#35586e', '#8a6238'); for (const s of [1, -1]) g.box(-.2, .36, s * 1.03, 5.4, .13, .05, '#e6b422'); hood(g, -3.9, -1.7, .9, col, '#35506a'); g.bar([-4.3, .6, .3], [-4.3, 3, .3], .03, '#a37a46'); g.quad([-4.3, 2.4, .3], [-5.1, 2.45, .3], [-5.1, 2.95, .3], [-4.3, 2.95, .3], '#d9242f'); g.quad([-5.1, 2.45, .3], [-4.3, 2.4, .3], [-4.3, 2.95, .3], [-5.1, 2.95, .3], '#d9242f'); return g; };
  const fish = (g: Rig, x: number, y: number, z: number, m: number) => { for (let i = 0; i < m; i++) { const a = i * 2.4, r = .1 + (i % 3) * .11, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, Y = y + (i % 4) * .05; g.part(7, [X, Y, Z], () => { g.quad([X - .17, Y, Z], [X, Y + .07, Z + .05], [X + .15, Y, Z], [X, Y + .07, Z - .05], '#dfe9ee'); g.tri([X - .17, Y, Z], [X - .27, Y + .06, Z], [X - .25, Y - .02, Z + .04], '#9fb2ba'); }); } };
  // casting: the round net is flung, sinks, and is drawn in again
  const a = base('#2b6a8c'); a.part(4, [3.1, .6, 0], () => who(a, 3.1, .6, 0, 5, false, 1.2, 1)); a.part(3, [3.3, 1.65, .5], () => round(a, 3.3, 1.65, .5, 2.9)); a.part(2, [-.6, 1.2, 0], () => who(a, -.6, .42, 0, 1, true, 0, 1)); a.cyl(1.2, .35, 0, .5, .55, .42, '#8d6a3a', 9); fish(a, 1.2, .78, 0, 7);
  // hauling: two men draw the long net over the side, fish and all
  const b = base('#7a5a2c'); b.part(5, [1, .5, 0], () => who(b, 1, .42, 0, 2, false, 1.57, 1)); b.part(5, [2.7, .6, 0], () => who(b, 2.7, .52, -.05, 4, false, 1.57, 1));
  b.part(6, [0, 0, 0], () => { for (let i = 0; i < 7; i++) for (let q = 0; q < 6; q++) { const x = .6 + i * .36, f = (v: number) => v < 2 ? [1.45 - v * .3, .55 + v * .28] : [1.0 + (v - 2) * .42 + .1, 1.06 - (v - 2) * .42], [y0, z0] = f(q), [y1, z1] = f(q + 1); void y0; b.quad([x, z0, y0], [x + .05, z0, y0], [x + .05, z1, y1], [x, z1, y1], '#dfe8e2'); b.quad([x, z0, y0], [x + .36, z0, y0], [x + .36, z0 - .05, y0], [x, z0 - .05, y0], '#cfdcd6'); } });
  for (const [x, y, z] of [[.9, 1.05, 1.1], [1.7, .8, 1.4], [2.3, 1.1, 1.05], [2.6, .6, 1.6], [1.3, .55, 1.7]]) fish(b, x, y, z, 2); b.cyl(-.5, .35, 0, .55, .6, .4, '#8d6a3a', 9); fish(b, -.5, .74, 0, 9); for (let i = 0; i < 11; i++) b.part(6, [0, 0, 0], () => b.cyl(1.6 + i * .5, -.05, 2.6 + i * 1.7 + Math.sin(i) * .4, .17, .17, .2, i % 3 ? '#f2f2ea' : '#e2632a', 6));
  // making ready: the net is spread over the boat and mended
  const c = base('#8c3b2b'); c.part(8, [2.4, .9, 0], () => who(c, 2.4, .5, .25, 0, true, 2.9, 1)); c.part(8, [.1, .9, 0], () => who(c, .1, .42, -.2, 3, true, .2, 1)); for (let i = 0; i < 9; i++) { const x = .5 + i * .2, h = .5 + Math.sin(i * 1.9) * .12 + .3 * Math.sin(i / 8 * 3.14); c.quad([x, h, -.75], [x + .07, h, -.75], [x + .16, h + .05, .7], [x + .09, h + .05, .7], '#e4ece6'); } for (let i = 0; i < 6; i++) { const z = -.6 + i * .24; c.quad([.5, .6 + .1 * Math.sin(i), z], [2.3, .62, z], [2.3, .62, z + .05], [.5, .6 + .1 * Math.sin(i), z + .05], '#cfdcd6'); } for (let i = 0; i < 7; i++) c.cyl(3.4 + (i % 3) * .3, .7 + (i / 3 | 0) * .17, -.3 + (i % 2) * .4, .13, .13, .16, i % 2 ? '#e2632a' : '#f2f2ea', 6); rower(c, -4.1, .7, 1);
  return { kheya: k.out(), nouka: n.out(), jele: a.out(), jeleb: b.out(), jelec: c.out() };
}
const ANIM = /* glsl */`attribute float aJ,iPh;attribute vec3 aO;uniform float uT;
vec3 wz(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z);}
vec3 wx(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c);}
vec3 wy(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c-v.z*s,v.y,v.x*s+v.z*c);}
vec3 work(vec3 p,float w){
  if(aJ<.5)return p;float t=uT+iPh*7.3,u=fract(t*.1);vec3 o=aO*w,q=p-o;
  if(aJ<1.5)q=wx(wz(q,.24*sin(t*1.7)),.12*cos(t*1.7));
  else if(aJ<2.5)q=wz(q,-.17*sin(t*1.7+.5)*step(0.,q.y+1.-w));
  else if(aJ<3.5){float f=smoothstep(.34,.46,u),k=mix(.07,1.,f)*(1.-smoothstep(.72,.95,u)*.9),out1=smoothstep(.34,.47,u)*(1.-smoothstep(.76,.97,u));q*=w>.5?k:1.;q.y*=mix(3.5,1.,f);q+=vec3(.6,sin(clamp((u-.34)/.14,0.,1.)*3.14)*1.1-smoothstep(.44,.56,u)*1.75*(1.-smoothstep(.8,.97,u))-.35*(1.-f),4.3)*vec3(out1,1.,out1)*w;}
  else if(aJ<4.5){float s1=smoothstep(.2,.33,u)*(1.-smoothstep(.36,.45,u)),d=smoothstep(.7,.78,u)*(1.-smoothstep(.95,1.,u));q=wy(q,-s1*1.1);q=wx(q,d*(.16+.1*sin(t*5.))*smoothstep(.2,.8,q.y+1.-w));}
  else if(aJ<5.5)q=wx(q,(.14+.16*sin(t*1.5+aO.x))*smoothstep(.1,.7,q.y+1.-w));
  else if(aJ<6.5)q.y+=w*.06*sin(t*3.+p.x*2.5+p.z*1.5);
  else if(aJ<7.5){float j=fract(t*.37+aO.x*3.7+aO.z*5.1);q=wy(q,j*9.);q.y+=w*abs(sin(t*11.+aO.x*9.))*.16*step(.62,j);}
  else if(aJ<8.5)q=wz(q,.07*sin(t*4.3+aO.x));
  else q=wy(q,.22*sin(t*.5+aO.x*3.)*sin(t*.23+aO.z));
  return q+o;}`;
let mat: THREE.MeshLambertMaterial | null = null;
export function craftMat() {
  if (mat) return mat; mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { s.uniforms.uT = U.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + ANIM).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=work(normal,0.);').replace('#include <begin_vertex>', 'vec3 transformed=work(position,1.);'); }; return mat;
}
