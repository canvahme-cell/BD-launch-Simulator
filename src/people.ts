import * as THREE from 'three';
import { Geo, rng } from './mesh';
import { U } from './env';
/** Jointed, animated people in one draw call. The vertex shader bends every limb from a pose number, so nothing is skinned on the CPU. */
export const POSE = { stand: 0, walk: 1, eat: 2, cards: 3, sell: 4, steer: 5, sit: 6, lean: 7, wave: 8 } as const;
export type Pose = keyof typeof POSE;
export interface Actor { pose: Pose; x: number; y: number; z: number; rot: number; look: number; ph?: number; amp?: number; /** place in the cast that shows them, or -1 */ i?: number; hid?: boolean; /** where they stand of their own accord */ hx?: number; hz?: number; roams?: boolean }
// part ids: 0 trunk 1 head 2/3 upper arm L/R 4/5 forearm 6/7 thigh 8/9 shin 10 food cone 11 cards 12 skirt 13 long hair or scarf
const HIP = .84, KNEE = .43, SH = 1.36, EL = 1.09;
function body() {
  const all = new Geo(), part: number[] = [], slot: number[] = [];
  const put = (p: number, c: number, f: (g: Geo) => void) => { const g = new Geo(); f(g); const n = g.p.length / 3; all.append(g, true); for (let i = 0; i < n; i++) { part.push(p); slot.push(c); } };
  const tube = (g: Geo, pts: [number, number, number, number][], n = 8, sq = 1) => { for (let k = 0; k < pts.length - 1; k++) { const [x0, y0, z0, r0] = pts[k], [x1, y1, z1, r1] = pts[k + 1]; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, P = (x: number, y: number, z: number, r: number, t: number) => [x + Math.cos(t) * r * sq, y, z + Math.sin(t) * r]; g.quad(P(x0, y0, z0, r0, b), P(x0, y0, z0, r0, a), P(x1, y1, z1, r1, a), P(x1, y1, z1, r1, b), '#ffffff'); } } };
  put(0, 0, g => tube(g, [[0, .78, 0, .01], [0, .79, 0, .165], [0, .95, 0, .16], [0, 1.15, 0, .185], [0, 1.32, 0, .205], [0, 1.4, 0, .15], [0, 1.43, 0, .06]], 10, .66));
  put(1, 2, g => { tube(g, [[0, 1.38, 0, .052], [0, 1.47, 0, .05]], 7); tube(g, [[.01, 1.45, 0, .03], [.02, 1.48, 0, .075], [.012, 1.56, 0, .096], [.005, 1.62, 0, .09], [0, 1.67, 0, .03]], 9); tube(g, [[.1, 1.53, 0, .018], [.115, 1.545, 0, .012], [.1, 1.575, 0, .004]], 4); });
  put(1, 3, g => tube(g, [[-.03, 1.5, 0, .082], [-.022, 1.58, 0, .104], [-.016, 1.65, 0, .1], [-.01, 1.7, 0, .05], [-.01, 1.71, 0, .001]], 9));
  for (const [s, u, f, t, h] of [[1, 2, 4, 6, 8], [-1, 3, 5, 7, 9]]) {
    put(u, 0, g => tube(g, [[0, SH + .03, s * .2, .03], [0, SH, s * .215, .066], [0, 1.2, s * .225, .056], [0, EL - .01, s * .23, .046]], 7));
    put(f, 2, g => { tube(g, [[0, EL + .02, s * .23, .042], [0, .95, s * .23, .034], [0, .85, s * .23, .026], [.01, .8, s * .23, .04], [.012, .74, s * .23, .03], [.012, .72, s * .23, .004]], 6); });
    put(t, 1, g => tube(g, [[0, HIP + .02, s * .09, .088], [0, .62, s * .095, .078], [0, KNEE - .02, s * .1, .06]], 7));
    put(h, 1, g => tube(g, [[0, KNEE + .03, s * .1, .06], [0, .28, s * .1, .056], [0, .11, s * .1, .046]], 7));
    put(h, 2, g => { tube(g, [[0, .12, s * .1, .036], [0, .04, s * .1, .04]], 6); g.box(.06, .035, s * .1, .22, .05, .085, '#ffffff'); });
    put(h, 3, g => g.box(.06, .006, s * .1, .25, .018, .1, '#ffffff'));
  }
  put(10, 4, g => tube(g, [[.03, .74, .23, .008], [.03, .87, .23, .05]], 7)); put(10, 5, g => tube(g, [[.03, .87, .23, .048], [.03, .895, .23, .03], [.03, .9, .23, .001]], 6));
  put(11, 4, g => { for (let i = 0; i < 5; i++) { const a = (i - 2) * .24, x = .03, y = .78, c = Math.cos(a), s = Math.sin(a), Q = (u: number, v: number) => [x + (i * .002), y + v * c + u * s, .23 + u * c - v * s]; g.quad(Q(-.028, 0), Q(.028, 0), Q(.028, .09), Q(-.028, .09), '#fff'); g.quad(Q(.028, 0), Q(-.028, 0), Q(-.028, .09), Q(.028, .09), '#fff'); } });
  put(12, 1, g => tube(g, [[0, .98, 0, .168], [0, .84, 0, .185], [0, .5, 0, .2], [0, .13, 0, .225], [0, .12, 0, .19]], 11, .78));
  put(13, 6, g => { tube(g, [[-.03, 1.36, 0, .15], [-.035, 1.46, 0, .115], [-.028, 1.58, 0, .113], [-.018, 1.67, 0, .1], [-.01, 1.72, 0, .001]], 10); g.quad([-.13, .92, -.15], [-.13, .92, .15], [-.1, 1.42, .16], [-.1, 1.42, -.16], '#fff'); g.quad([-.13, .92, .15], [-.13, .92, -.15], [-.1, 1.42, -.16], [-.1, 1.42, .16], '#fff'); });
  const g = all.done(true); g.setAttribute('aP', new THREE.Float32BufferAttribute(part, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(slot, 1)); g.deleteAttribute('uv'); return g;
}
const ANIM = /* glsl */`
vec3 rz(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z);}
vec3 ry(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c-v.z*s,v.y,v.x*s+v.z*c);}
/** Moves one vertex (w=1) or turns one normal (w=0) into the pose. */
vec3 pose(vec3 p,float w){
  float k=iP.x,t=uT*iP.z+iP.y,part=aP,sd=(part==2.||part==4.||part==6.||part==8.||part==10.||part==11.)?1.:-1.;
  float sw=sin(t),lean=0.,drop=0.,a=0.,y=0.,kb=0.,ky=0.,sa=0.,eb=.18,ey=0.,hy=.35*sin(uT*.37+iP.y*3.),hp=0.; bool sit=k==2.||k==3.||k==6.;
  float cy=smoothstep(.0,.35,fract(uT*.21+iP.y))*(1.-smoothstep(.5,.8,fract(uT*.21+iP.y)));
  if(k==1.){a=sd*sw*.52;kb=-max(0.,sin(t+(sd>0.?-1.2:1.94)))*.85;sa=-sd*sw*.42;eb=.35;hy*=.4;drop=-abs(cos(t))*.02;}
  if(sit){drop=-(.84-.12);a=1.5;y=sd*.82;ky=-sd*2.05;lean=.13;sa=.42;eb=.75;ey=-sd*.5;}
  if(k==2.){if(sd>0.){sa=.3;eb=1.35;ey=-.45;}else{sa=.35+.45*cy;eb=1.05+1.2*cy;ey=.55;}hp=.12*cy;}
  if(k==3.){if(sd>0.){sa=.55;eb=1.25;ey=-.35;}else{float q=pow(max(0.,sin(uT*.8+iP.y*6.28)),14.);sa=.45+.6*q;eb=1.1-.7*q;ey=.35;}hp=-.18;hy=.3*sin(uT*.6+iP.y*5.);}
  if(k==4.){sa=.55;eb=.95+sin(uT*15.+sd)*.12;ey=-sd*.45;hp=-.15;}
  if(k==5.){sa=.95+.1*sin(uT*.9)*sd;eb=.45;ey=-sd*.12;}
  if(k==7.){sa=.75;eb=.75;ey=-sd*.75;lean=.16;a=sd>0.?.05:-.06;}
  if(k==8.){if(sd>0.){sa=2.55+.12*sin(uT*2.+iP.y);eb=.35+.42*sin(uT*7.+iP.y*9.);}else{sa=.06;eb=.25;}hy=.15*sin(uT+iP.y);}
  if(k==0.){sa=.05+.04*sin(uT*.9+iP.y);eb=.2;}
  lean+=uJolt*(sit?.35:.55)*sin(uT*7.+iP.y);sa+=uJolt*sd*.7*(sit?.4:1.);
  float vis=1.;if(part==10.)vis=float(k==2.);if(part==11.)vis=float(k==3.);if(part==12.)vis=step(.5,iP.w);if(part==13.)vis=float(iP.w==2.);if(w>.5)p*=vis;
  if(part==12.){ if(sit){p.y=mix(p.y,.84+(p.y-.84)*.22,w);p.x=p.x*(1.+.9*w)+.16*w;p.z*=1.+1.*w;}else if(k==1.)p.x+=w*(HIP_-p.y)*sw*sw*.28*sign(p.x); }
  if(part==6.||part==7.){p-=vec3(0.,HIP_,sd*.09)*w;p=ry(rz(p,a),y)+vec3(0.,HIP_,sd*.09)*w;}
  else if(part==8.||part==9.){vec3 kn=rz(vec3(0.,KNEE_-HIP_,0.),a);p-=vec3(0.,KNEE_,sd*.09)*w;p=ry(rz(p,a+kb),ky)+kn*w;p=ry(p,y)+vec3(0.,HIP_,sd*.09)*w;}
  else if(part==2.||part==3.){p-=vec3(0.,SH_,sd*.215)*w;p=rz(p,sa)+vec3(0.,SH_,sd*.215)*w;}
  else if(part==4.||part==5.||part==10.||part==11.){vec3 el=rz(vec3(0.,EL_-SH_,sd*.015),sa);p-=vec3(0.,EL_,sd*.23)*w; if(part==10.||part==11.){p=rz(p-vec3(0.,-.29,0.)*w,-(sa+eb)+.25)+vec3(0.,-.29,0.)*w;} p=ry(rz(p,sa+eb),ey)+(el+vec3(0.,SH_,sd*.215))*w;}
  else if(part==1.||part==13.){p-=vec3(0.,1.42,0.)*w;p=ry(rz(p,hp),part==13.?hy*.7:hy)+vec3(0.,1.42,0.)*w;}
  if(part<6.||part==10.||part==11.||part==13.){p-=vec3(0.,.86,0.)*w;p=rz(p,-lean)+vec3(0.,.86,0.)*w;}
  p.y+=drop*w;return p;
}`.replace(/HIP_/g, HIP.toFixed(3)).replace(/KNEE_/g, KNEE.toFixed(3)).replace(/SH_/g, SH.toFixed(3)).replace(/EL_/g, EL.toFixed(3));
let geo: THREE.BufferGeometry | null = null; const mat = new THREE.MeshLambertMaterial({ emissive: '#ffd9a0', emissiveIntensity: 0, side: THREE.DoubleSide });
export const peopleNight = mat;
mat.onBeforeCompile = s => { s.uniforms.uT = U.uT; s.uniforms.uJolt = U.uJolt; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aP,aC;attribute vec4 iP;attribute vec3 iT,iL,iS;uniform float uT,uJolt;varying vec3 vPC;${ANIM}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=pose(normal,0.);').replace('#include <begin_vertex>', `vec3 transformed=pose(position,1.);vPC=aC<.5?iT:aC<1.5?(aP>7.5&&aP<9.5&&iP.w>.5?iS:iL):aC<2.5?iS:aC<3.5?vec3(.018,.014,.012):aC<4.5?vec3(.85,.83,.72):aC<5.5?vec3(.75,.5,.16):iT*.8+.08;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPC;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vPC;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vPC*2.2;'); };
const TOP = ['#f2efe4', '#6f9cc4', '#b6452f', '#3f6f57', '#d9b64a', '#34506e', '#c9d3cf', '#8a5a9a', '#d8783a', '#1f7a74'], SARI = ['#c2185b', '#d9822b', '#1f8a70', '#7b3fa0', '#c8202f', '#2a63b0', '#e0b030'], LOW = ['#27324a', '#4b5660', '#5a4334', '#2f5a4c', '#7a3b35', '#3d4f7a'], SKIN = ['#8f5f3f', '#7a4e33', '#a06b48', '#66422c'];
/** look: 0-99 man in trousers, 100-199 man in lungi, 200+ woman; 90-93 are the four avatars, 80 the master in uniform. */
function dress(look: number) { const v = look >= 200 ? 2 : look >= 100 ? 1 : 0, i = look % 100, av = [['#f4f1e6', '#23314d'], ['#1f7a74', '#4b3a2c'], ['#c8202f', '#1d2733'], ['#e0a52a', '#2b2b30']][i - 90]; if (look === 80) return { v: 0, t: '#f6f6f2', l: '#1c2740', s: SKIN[1] }; if (v === 0 && av) return { v, t: av[0], l: av[1], s: SKIN[i % 4] }; return { v, t: v === 2 ? SARI[i % 7] : TOP[i % 10], l: v === 2 ? SARI[(i * 3 + 1) % 7] : LOW[i % 6], s: SKIN[(i * 7) % 4] }; }
export class Cast {
  mesh: THREE.InstancedMesh; list: Actor[] = []; private a: Record<string, THREE.InstancedBufferAttribute> = {}; private M = new THREE.Matrix4();
  constructor(cap = 64) { geo ||= body(); const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (const [k, n] of [['iP', 4], ['iT', 3], ['iL', 3], ['iS', 3]] as const) g.setAttribute(k, this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n)); this.mesh = new THREE.InstancedMesh(g, mat, cap); this.mesh.frustumCulled = false; this.mesh.count = 0; }
  set(list: Actor[]) { for (const p of this.list) p.i = -1; this.list = list.slice(0, this.mesh.instanceMatrix.count); this.mesh.count = this.list.length; this.list.forEach((p, i) => { p.i = i; this.put(i, true); }); }
  put(i: number | undefined, all = false) { if (i === undefined || i < 0) return; const p = this.list[i]; if (!p) return; this.M.makeRotationY(-p.rot).setPosition(p.x, p.hid ? -99 : p.y, p.z); this.mesh.setMatrixAt(i, this.M); this.mesh.instanceMatrix.needsUpdate = true; const d = dress(p.look); this.a.iP.setXYZW(i, POSE[p.pose], p.ph ?? i * 1.7, p.amp ?? 6.2, d.v); this.a.iP.needsUpdate = true; if (all) { const c = new THREE.Color(); c.set(d.t); this.a.iT.setXYZ(i, c.r, c.g, c.b); c.set(d.l); this.a.iL.setXYZ(i, c.r, c.g, c.b); c.set(d.s); this.a.iS.setXYZ(i, c.r, c.g, c.b); for (const k of ['iT', 'iL', 'iS']) this.a[k].needsUpdate = true; } }
}
void rng;
