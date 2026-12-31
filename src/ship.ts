import * as THREE from 'three';
import { Geo, canvas, FONT, rng, type P2 } from './mesh';
import { U } from './env';
import type { Actor } from './people';
import { rect, type Plan, type Level } from './walk';
import { SHIPS, GHATS, type Model } from './data';
const DH = 2.7, D0 = 2.4; // deck height, main deck above water
let folkMat: THREE.MeshLambertMaterial; let gal: THREE.Material, cab: THREE.MeshLambertMaterial, solid: THREE.Material, lampMat: THREE.PointsMaterial;
export const nightMats: THREE.MeshLambertMaterial[] = [];
/** Weathering, plate seams and sky reflection, computed from object position so every model gets it without textures. */
function dress(m: THREE.Material, gloss: string, body: string) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { tN: U.tN, uHor: U.uHor, uZen: U.uZen, uAmb: U.uAmb, uSilt: U.uSilt });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP,vON;varying float vHK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;vON=normal;vHK=step(5.,uv.x);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tN;uniform vec3 uHor,uZen,uAmb,uSilt;varying vec3 vOP,vON;varying float vHK;').replace('#include <color_fragment>', '#include <color_fragment>\n' + body)
      .replace('#include <opaque_fragment>', `{ vec3 Vw=normalize(vViewPosition);float nv=max(dot(normal,Vw),0.);vec3 Rw=inverseTransformDirection(reflect(-Vw,normal),viewMatrix);
        vec3 sk=mix(uHor,uZen,smoothstep(.0,.55,Rw.y));sk=mix(uSilt*uAmb*.9,sk,smoothstep(-.12,.06,Rw.y));outgoingLight=mix(outgoingLight,sk,clamp((.05+.7*pow(1.-nv,4.))*(${gloss}),0.,.85)); }
        vec3 Wn=inverseTransformDirection(normal,viewMatrix);outgoingLight+=diffuseColor.rgb*uAmb*max(0.,-Wn.y)*.55; // light bounced up from deck and water
        #include <opaque_fragment>`); };
}
const GRIME = `{ float side=1.-abs(vON.y);float n1=texture2D(tN,vOP.xz*.045+vOP.y*.03).b,n2=texture2D(tN,vec2(vOP.x+vOP.z*.8,vOP.y+vOP.z*.3)*.27).b,st=texture2D(tN,vec2((vOP.x+vOP.z*.7)*.19,vOP.y*.012)).b;
  diffuseColor.rgb*=.8+.24*n1+.18*n2; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.5,.4),smoothstep(.56,.86,st)*side*.45);
  if(vHK>.5){ vec2 q=vec2(vOP.x/3.1,vOP.y/1.15);q.x+=.5*step(.5,fract(q.y*.5));vec2 g=abs(fract(q)-.5),w=fwidth(q)*1.2+.008;float fade=1.-smoothstep(.04,.2,max(w.x,w.y));float seam=max(smoothstep(.5-w.x,.5,g.x),smoothstep(.5-w.y,.5,g.y));
    diffuseColor.rgb*=1.-seam*.3*fade;float rs=smoothstep(.6,.82,st+n2*.16)*smoothstep(3.2,.4,vOP.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.085,.03),rs*.6);
    float wl=vOP.y+(n2-.5)*.5;diffuseColor.rgb=mix(diffuseColor.rgb*.42+vec3(.012,.02,.008),diffuseColor.rgb,smoothstep(.1,.75,wl)); } }`;
export function shipMaterials() {
  const g = canvas(1024, 512, (c, w, h) => { c.scale(2, 2); w /= 2; h /= 2; // open gallery: posts, rails, scalloped arch
    c.clearRect(0, 0, w, h); c.fillStyle = '#fff';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, 60);
    for (let i = 1; i >= 0; i--) { c.quadraticCurveTo((i + .97) * 256 - 10, 26, (i + .5) * 256, 24); c.quadraticCurveTo((i + .03) * 256 + 10, 26, i * 256, 64); }
    c.closePath(); c.fill();
    c.fillStyle = '#d9e4e4'; for (const x of [0, 256]) c.fillRect(x - 8, 0, 16, h); c.fillRect(w - 8, 0, 8, h);
    c.fillStyle = '#eef3f2'; for (const y of [158, 184, 210, 236]) c.fillRect(0, y, w, y === 158 ? 11 : 6);
    for (let x = 32; x < w; x += 32) c.fillRect(x - 2, 160, 5, 96);
    c.strokeStyle = '#f4f7f5'; c.lineWidth = 3.2; for (let x = 16; x < w; x += 32) { if (x % 256 < 14 || x % 256 > 242) continue; c.beginPath(); c.ellipse(x, 197, 11, 17, 0, 0, 7); c.moveTo(x, 214); c.lineTo(x, 238); c.stroke(); }
    c.fillStyle = '#c9d2d0'; for (const x of [0, 256, w]) { c.fillRect(x - 13, 0, 26, 10); c.fillRect(x - 11, 120, 22, 7); c.fillRect(x - 11, 246, 22, 10); }
    c.lineWidth = 12; c.strokeStyle = '#f07a1c'; c.beginPath(); c.arc(384, 200, 24, 0, 7); c.stroke(); c.strokeStyle = '#fff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(384, 200, 24, i * 1.571 - .22, i * 1.571 + .22); c.stroke(); }
  }, true);
  gal = new THREE.MeshLambertMaterial({ map: g, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide, alphaToCoverage: true });
  const win = (lit: boolean) => canvas(2048, 512, (c, w, h) => { c.scale(2, 2); w /= 2; h /= 2;
    c.fillStyle = lit ? '#000' : '#efe9d8'; c.fillRect(0, 0, w, h);
    if (!lit) { c.fillStyle = '#d8cfb8'; c.fillRect(0, 0, w, 14); c.fillStyle = '#a9b9b4'; c.fillRect(0, 214, w, 42); }
    for (let i = 0; i < 4; i++) {
      const x = i * 256;
      if (!lit) { c.fillStyle = '#7b4a28'; c.fillRect(x + 22, 52, 76, 204); c.fillStyle = '#935c34'; c.fillRect(x + 30, 62, 60, 80); c.fillRect(x + 30, 156, 60, 90); c.fillStyle = '#e8c35a'; c.fillRect(x + 84, 148, 6, 14); c.fillStyle = '#5e3a20'; for (let y = 68; y < 138; y += 9) c.fillRect(x + 34, y, 52, 3); c.fillStyle = '#c9bfa6'; c.fillRect(x + 110, 14, 3, 200); c.fillRect(x + 246, 14, 3, 200); c.fillStyle = '#7b4a28'; c.fillRect(x + 124, 62, 108, 108); if (i % 2) { c.fillStyle = '#e7e9e6'; c.fillRect(x + 150, 180, 62, 40); c.fillStyle = '#7d8786'; c.beginPath(); c.arc(x + 170, 200, 15, 0, 7); c.fill(); for (let q = 0; q < 5; q++) c.fillRect(x + 190, 186 + q * 6, 18, 2); } c.fillStyle = '#1d5f8a'; c.fillRect(x + 48, 34, 24, 12); }
      const on = [1, 1, 0, 1][i]; const gr = c.createLinearGradient(0, 70, 0, 160);
      if (lit) { gr.addColorStop(0, on ? '#ffd58a' : '#20180c'); gr.addColorStop(1, on ? '#d98a35' : '#100c06'); } else { gr.addColorStop(0, '#3a4c57'); gr.addColorStop(1, '#6d8894'); }
      c.fillStyle = gr; c.fillRect(x + 133, 70, 90, 92);
      if (lit) { c.fillStyle = 'rgba(255,190,110,.32)'; c.fillRect(x, 14, 256, 200); }
      c.fillStyle = lit ? 'rgba(120,40,20,.6)' : ['#b8483c', '#3c7f8d', '#c99a3a', '#4a7a4c'][i]; c.fillRect(x + 133, 70, 20, 92); c.fillRect(x + 203, 70, 20, 92);
      if (!lit) { c.fillStyle = '#dfe6e4'; c.fillRect(x + 175, 70, 5, 92); }
    }
  }, true);
  cab = new THREE.MeshLambertMaterial({ map: win(false), emissiveMap: win(true), emissive: '#fff', emissiveIntensity: 0, vertexColors: true, side: THREE.DoubleSide });
  solid = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 34, specular: '#2a2a2a' }); dress(solid, '.25+vHK*.55', GRIME);
  dress(cab, 'smoothstep(.3,.08,diffuseColor.r)*2.4+.08', `diffuseColor.rgb*=mix(.5,1.,smoothstep(1.02,.45,vMapUv.y));{ float n=texture2D(tN,vec2(vOP.x+vOP.z,vOP.y)*.21).b;diffuseColor.rgb*=.82+.32*n; }`); dress(gal, '.12', `diffuseColor.rgb*=.86+.24*texture2D(tN,vec2(vOP.x+vOP.z,vOP.y)*.17).b;`);
  lampMat = new THREE.PointsMaterial({ map: glow(), size: 5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, sizeAttenuation: true, opacity: 0 });
  nightMats.push(cab);
}
let gtex: THREE.Texture; export const glow = () => gtex ||= canvas(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.18, 'rgba(255,240,210,.75)'); g.addColorStop(.5, 'rgba(255,210,150,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
export function nightLevel(n: number) { cab.emissiveIntensity = n * 2.1; lampMat.opacity = n; for (const m of nightMats) if (m !== cab) m.emissiveIntensity = n * 1.1; }
/** Plan outline, clockwise from the stern; bow rounded by an ellipse. */
function outline(x0: number, x1: number, b: number, nose: number, n = 9, stern = 1.2): P2[] {
  const o: P2[] = [], w = b / 2;
  o.push([x0, w - stern], [x0 + stern, w]);
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 - i / n * Math.PI; o.push([x1 - nose + Math.cos(a) * nose, Math.sin(a) * w]); }
  o.push([x0 + stern, -w], [x0, -w + stern]); return o;
}
/** One passenger. kind: 0 standing man, 1 woman in sari, 2 seated, 3 lying down, 4 crew. */
export function folk(g: Geo, x: number, y: number, z: number, rot: number, kind: number, r: () => number) {
  const c = Math.cos(rot), s = Math.sin(rot), P = (f: number, u: number, l: number) => [x + f * c + l * s, y + u, z - f * s + l * c], pick = (a: string[]) => a[r() * a.length | 0], skin = pick(['#7a4e33', '#8f5f3f', '#5f3b26']), k = .92 + r() * .14;
  const top = kind === 1 ? pick(['#c2185b', '#d9822b', '#1f8a70', '#7b3fa0', '#c8202f', '#2a63b0', '#e0b030']) : kind === 4 ? '#f2f3ee' : pick(['#f0ede2', '#7fa6c9', '#c9d6b8', '#4a6b8a', '#b5543c', '#e2c779', '#566b52', '#dcdfe2']), low = kind === 1 ? top : kind === 4 ? '#26334a' : pick(['#2f3a52', '#54606b', '#6b4a3a', '#2f5a4c', '#3b3a44']);
  const cyl = (f: number, u: number, l: number, a: number, b: number, h: number, col: string, n = 6) => { const q = P(f, u, l); g.cyl(q[0], q[1], q[2], a, b, h * k, col, n); };
  if (kind === 3 && r() < .8) { const q = pick(['#8c3b3b', '#2f5f7a', '#6b7a3a', '#a8763a', '#5d4a7a', '#3f7a6a']), n = 7, hw = [.2, .3, .28, .25, .24, .2, .14], hh = [.24, .34, .33, .3, .3, .22, .2]; const R = (i: number, j: number) => { const a = j / 5 * Math.PI, u = i / (n - 1); return P(.42 - u * 1.35, Math.sin(a) * hh[i] * k, Math.cos(a) * hw[i]); }; for (let i = 0; i < n - 1; i++) for (let j = 0; j < 5; j++) g.quad(R(i, j), R(i, j + 1), R(i + 1, j + 1), R(i + 1, j), i % 2 ? q : low); for (let j = 1; j < 4; j++) g.tri(P(.42, 0, 0), R(0, j), R(0, j + 1), q); const pl = P(.68, .07, 0), hd = P(.62, .1, 0); g.box(pl[0], pl[1], pl[2], .3, .13, .5, '#e8e2d2', -rot); g.cyl(hd[0], hd[1], hd[2], .1, .09, .17, skin, 7); g.cyl(hd[0] + c * .04, hd[1] + .06, hd[2] - s * .04, .1, .07, .13, '#17120f', 7); return; }
  if (kind === 3) { const a = P(-.75, .14, 0), b = P(-.1, .16, 0), d = P(.5, .17, 0), e = P(.72, .18, 0); g.bar(a, b, .12, low); g.bar(b, d, .17, top); g.bar(d, e, .11, skin); return; }
  if (kind === 2) { for (const l of [-.16, .16]) g.bar(P(-.02, .13, l), P(.42, .13, l * 1.9), .1, low); cyl(-.05, .05, 0, .23, .19, .56, top); g.bar(P(.02, .52, .22), P(.32, .24, .2), .055, skin); g.bar(P(.02, .52, -.22), P(.32, .24, -.2), .055, skin); cyl(0, .62, 0, .12, .11, .24, skin); cyl(-.03, .75, 0, .13, .08, .13, '#17120f'); return; }
  if (kind === 1) { cyl(0, 0, 0, .27, .19, .86, low, 7); cyl(0, .8, 0, .2, .19, .52, top); g.bar(P(-.02, 1.3, -.17), P(.05, .75, .22), .09, pick(['#f2d14a', '#f6f0e0', '#e85d75'])); cyl(-.03, 1.36, 0, .15, .13, .25, r() < .5 ? top : '#17120f'); cyl(.05, 1.37, 0, .105, .1, .2, skin); return; }
  for (const l of [-.1, .1]) cyl(0, 0, l, .09, .1, .8, low, 5); cyl(0, .74, 0, .18, .23, .58, top); for (const l of [-1, 1]) g.bar(P(0, 1.24 * k, l * .25), P(.16 + r() * .22, .8 + r() * .22, l * .24), .055, skin); cyl(.01, 1.36, 0, .115, .11, .25, skin); cyl(-.02, 1.5, 0, .125, .09, .12, kind === 4 ? '#f2f3ee' : '#17120f');
}
export interface Ship { plan: Plan; actors: Actor[]; crowd: Actor[]; cabin: THREE.Vector3; hall: THREE.Vector3; roof: THREE.Vector3; people: THREE.Mesh; head: THREE.Mesh; lanes: number[][]; group: THREE.Group; far: THREE.Object3D[]; L: number; B: number; H: number; spots: number[][]; lamp: THREE.Vector3; bridge: THREE.Vector3; deckCam: THREE.Vector3; mats: THREE.Material[] }
export function buildShip(id: string, look?: Partial<Pick<Model, 'hull' | 'trim' | 'accent' | 'roof'>>, name?: string): Ship {
  const m: Model = { ...SHIPS[id], ...look }, { L, B, decks } = m, S = new Geo(), HL = new Geo(), G = new Geo(), K = new Geo(), T = new Geo(), F = new Geo(), rd = rng(L * 131 + B * 17 | 0), lanes: number[][] = [], levels: Level[] = [], actors: Actor[] = [], crowd: Actor[] = [];
  const soul = (x: number, y: number, z: number, rot: number, kind: number) => { if (kind === 3) { folk(S, x, y, z, rot, kind, rd); return; } folk(F, x, y, z, rot, kind, rd); const n = crowd.length, side = Math.abs(z) > B / 2 - 1; crowd.push({ pose: kind === 2 ? (n % 5 === 3 ? 'eat' : 'sit') : kind === 4 ? 'stand' : side && n % 4 ? 'lean' : 'stand', x, y, z, rot: -rot, look: kind === 1 ? 200 + n * 5 % 60 : kind === 4 ? 80 : n % 3 === 1 ? 200 + n % 7 : n % 3 ? 100 + n % 60 : n % 60, ph: n * .37 % 6 }); };
  const cardX = L * .02, cardZ = B * .2, muriX = L * .15, muriZ = -B * .17;
  const spots: number[][] = [], lamps: number[] = [], lc: number[] = [], lamp = (x: number, y: number, z: number, r = 1, g = .8, b = .5) => { lamps.push(x, y, z); lc.push(r, g, b); };
  // ---- hull: lofted sections with raked, flared bow
  const NS = 26, lev = [-1.6, -.1, .35, 1.5, D0 + .75], sec = (y: number, t: number): number[] => {
    const k = (y + 1.6) / 4.75, xb = -L / 2 + 2.2 - k * 2.2, xf = L / 2 - 6.5 + k * 6.5, x = xb + (xf - xb) * t;
    const p = 1.7 + k * 1.1, s = Math.max(0, (x - (xf - B * 1.55)) / (B * 1.55)), a = Math.max(0, 1 - (x - xb) / 5);
    const w = B / 2 * (1 - s ** p) * (1 - a * a * (.32 - .2 * k)) * (.9 + .1 * Math.min(1, k * 2));
    return [x, y + (k > .7 ? 1.7 * Math.max(0, (t - .8) / .2) ** 1.6 : 0), w];
  };
  const hc = ['#6e1f17', '#e9e4d2', m.hull, m.hull];
  for (let j = 0; j < 4; j++) for (let i = 0; i < NS; i++) {
    const a = sec(lev[j], i / NS), b = sec(lev[j], (i + 1) / NS), c = sec(lev[j + 1], (i + 1) / NS), d = sec(lev[j + 1], i / NS);
    HL.quad(a, b, c, d, hc[j]); const f = (q: number[]) => [q[0], q[1], -q[2]]; HL.quad(f(b), f(a), f(d), f(c), hc[j]);
    if (j === 3) { S.quad([c[0], c[1] + .16, c[2] + .06], [b[0], c[1], c[2]].map((v, q) => q ? v : c[0]) as number[], d, [d[0], d[1] + .16, d[2] + .06], m.trim); }
  }
  S.append(HL, true, 9); const tr0 = new Geo(); for (let j = 0; j < 4; j++) { const a = sec(lev[j], 0), b = sec(lev[j + 1], 0); tr0.quad([a[0], a[1], -a[2]], a, b, [b[0], b[1], -b[2]], hc[j]); } S.append(tr0, false, 9);
  for (let i = 0; i < NS; i++) { const a = sec(D0, i / NS), b = sec(D0, (i + 1) / NS); S.quad([a[0], D0, a[2]], [b[0], D0, b[2]], [b[0], D0, -b[2]], [a[0], D0, -a[2]], '#7f7a6c'); }
  for (const s of [1, -1]) { // tyre fenders and rubbing strake
    for (let x = -L / 2 + 7; x < L / 2 - B * 1.3; x += 5.4) if (x < -L * .27 || x > L * .05) S.cyl(x, .8, s * (B / 2 + .12), .5, .5, .9, '#1c1c1c', 6);
    S.box(-B * .35, D0 - .1, s * (B / 2 + .06), L - B * 1.2, .22, .22, '#f3ecd8');
    S.cyl(L / 2 - 4, D0 + .1, s * 1.6, .28, .28, .8, '#2b2f31', 6); S.cyl(L / 2 - 9, D0 + .1, s * (B / 2 - 1.6), .28, .28, .8, '#2b2f31', 6);
  }
  S.box(L / 2 - 5.6, D0 + .5, 0, 1.6, 1, 2, '#3a5a46'); S.bar([L / 2 - 1.2, D0 + 1.6, 0], [L / 2 - .4, D0 + 4.4, 0], .07, '#e8e8e4');
  // ---- decks
  const x0 = -L / 2 + .4, f0 = L / 2 - B * .74; let top = D0; const nose = B * .5;
  for (let d = 0; d < decks; d++) {
    const y = D0 + d * DH, xf = f0 - Math.max(0, d - 1) * 1.1, o = outline(x0 + (d > 0 ? 0 : .8), xf, B - (d === 0 ? .1 : 0), nose), inn = d === 0 ? outline(-L * .3 - 6, -L * .3 + 8, B * .34, 1.4, 4) : outline(x0 + 4 + d * .6, xf - 3.4, B - 3.1, nose * .72, 7);
    if (d > 0) S.slab(o, y - .16, .2, '#5f9f9b', m.trim);
    if (d === 0) G.wall(o, y + .04, y + DH - .16, '#ffffff', 5.2);
    else { // glazed saloon front, open galleries along the sides
      G.wall(o, y + .04, y + DH - .16, '#ffffff', 5.2, true, 0, 2); G.wall(o, y + .04, y + DH - .16, '#ffffff', 5.2, true, 11, o.length);
      S.wall(o, y + .04, y + .95, d % 2 ? '#f6f2e6' : m.trim, 1, true, 2, 11); S.wall(outline(x0 + (d > 0 ? 0 : .8), xf - .12, B - .24, nose - .06), y + .95, y + 1.98, '#15242c', 1, true, 2, 11); S.wall(o, y + 1.98, y + DH - .16, '#f6f2e6', 1, true, 2, 11);
      for (let i = 3; i < 11; i += 2) lamp(o[i][0] * .995, y + 1.6, o[i][1] * .97);
      for (let i = 2; i < 12; i++) S.bar([o[i][0], y + .9, o[i][1]], [o[i][0], y + 2, o[i][1]], .08, '#f6f2e6');
      for (const s of [1, -1]) S.wall([[xf - nose, s * (B / 2 + .02)], [xf - nose - 5, s * (B / 2 + .02)]].slice()[s > 0 ? 'slice' : 'reverse']() as P2[], y + .06, y + 1, m.accent, 1, false);
    }
    if (d === 0) { // open main deck: families on mats among their luggage
      const mats = ['#a83a3a', '#2f7f6a', '#c98f2e', '#35609c', '#7a4a86', '#b9a36a'];
      for (let x = x0 + 7; x < xf - 6; x += 7) for (const s of [1, -1]) { S.cyl(x, y, s * B * .27, .11, .11, DH - .1, '#e6ebe8', 6); }
      for (let x = x0 + 4.5; x < xf - 4; x += 2.9) for (const s of [1, -1]) for (const q of [.13, .36]) { if (q < .2 && x > -L * .3 - 7.5 && x < -L * .3 + 9.5) continue; const z = s * B * q; if (rd() < .12 || Math.hypot(x - cardX, z - cardZ) < 2.7 || Math.hypot(x - muriX, z - muriZ) < 2.9) continue; S.box(x, y + .05, z, 2.5, .03, 1.5, mats[rd() * 6 | 0]); const n = 1 + (rd() * 2.6 | 0); if (rd() < .14) soul(x, y + .05, z, rd() < .5 ? 0 : Math.PI, 3); else for (let i = 0; i < n; i++) soul(x - .8 + i * .8, y + .03, z + (rd() - .5) * .5, rd() * 6.28, 2); if (rd() < .5) S.box(x + 1, y + .3, z + s * .45, .6, .45, .4, mats[rd() * 6 | 0], rd()); }
      lanes.push([x0 + 5, xf - 6, y + .04, B * .47 - .25]); for (let x = x0 + 5; x < xf - 3; x += 5.5) { S.bar([x, y + DH - .2, 0], [x, y + DH - .5, 0], .015, '#222'); S.cyl(x, y + DH - .62, 0, .07, .05, .13, '#fff3cf', 6); lamp(x, y + DH - .6, 0, 1, .82, .5); }
      for (let x = x0 + 3; x < xf - 2; x += 2.75) S.box(x, y + DH - .24, 0, .12, .16, B - 1.6, '#cfd6d0');
      // four friends at cards
      S.box(cardX, y + .05, cardZ, 2.5, .03, 2.3, '#a83a3a'); S.box(cardX, y + .07, cardZ, 2.1, .02, 1.9, '#c98f2e'); for (let i = 0; i < 13; i++) { const a = rd() * 6.28, r = rd() * .33; S.box(cardX + Math.cos(a) * r, y + .09 + i * .002, cardZ + Math.sin(a) * r, .07, .004, .1, i % 4 ? '#fbfaf3' : '#b3202a', rd() * 6); }
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .3; actors.push({ pose: 'cards', x: cardX + Math.cos(a) * .86, y: y + .07, z: cardZ + Math.sin(a) * .8, rot: a + Math.PI, look: [3, 104, 1, 107][i], ph: i * .27 }); } actors.push({ pose: 'lean', x: cardX + 1.7, y: y + .04, z: cardZ - .9, rot: 2.6, look: 5 });
      // jhalmuri seller with his tin, bottles and customers
      S.cyl(muriX, y + .04, muriZ, .3, .34, .5, '#b9bfc2', 10); S.cyl(muriX, y + .54, muriZ, .46, .46, .06, '#8a5a2c', 12); S.cyl(muriX - .05, y + .6, muriZ, .24, .27, .2, '#d5d9da', 10); S.cyl(muriX - .05, y + .78, muriZ, .24, .1, .09, '#e9cf94', 10); for (let i = 0; i < 6; i++) S.cyl(muriX + Math.cos(i) * .37, y + .6, muriZ + Math.sin(i) * .37, .045, .04, .2, ['#b3202a', '#d9a11c', '#2f7a3a', '#6b3a1c', '#d8d2c0', '#c85a1c'][i], 6);
      actors.push({ pose: 'sell', x: muriX + .72, y: y + .04, z: muriZ, rot: Math.PI, look: 101 }); [[-1.05, .35, -.3, 'stand', 2], [-.9, -.75, .6, 'stand', 206], [-2.3, .5, .4, 'eat', 7], [-2.2, -.55, -.2, 'eat', 203], [1.9, 1.1, 2.4, 'eat', 105], [-1.2, 1.5, -1, 'eat', 4]].forEach(([dx, dz, ro, po, lk], i) => actors.push({ pose: po as 'eat', x: muriX + (dx as number), y: y + .05, z: muriZ + (dz as number), rot: ro as number, look: lk as number, ph: i * .31 }));
    } else { lanes.push([x0 + 6, xf - nose - 2, y + .04, B / 2 - 1.15]); for (let i = 0; i < 4; i++) soul(xf - 1.2 - rd() * 1.4, y + .04, (i / 3 - .5) * B * .45, (rd() - .5) * 1.2, i % 2); }
    for (const s of [1, -1]) { // stairs at the stern
      for (let i = 0; i < 9; i++) S.box(x0 + 5.2 - i * .42, y + .16 + i * .3, s * B * .2, .44, .1, 1.3, '#7c8a88');
      for (const q of [-.68, .68]) S.bar([x0 + 5.4, y + 1, s * B * .2 + q], [x0 + 1.7, y + DH + .9, s * B * .2 + q], .045, '#e9ecea');
    }
    K.wall(inn, y + .04, y + DH - .16, d === 0 ? '#d9d2c2' : '#ffffff', 9.6);
    // painted fascia over the arches, name band on the curved front
    const e = outline(x0 - .06, xf + .07, B + .14, nose + .04);
    S.wall(e, y + DH - .52, y + DH - .14, d % 2 ? m.accent : m.trim, 1);
    if (d === 1 || (d === 0 && decks < 3)) T.wall(outline(x0, xf + .2, B + .3, nose + .1), y + DH - 1.05 + 1.1, y + DH + .98, '#ffffff', 1, true, 2, 11, true);
    for (let x = x0 + 4; x < xf - 5; x += 2.3) for (const s of [1, -1]) if (d > 0 && rd() < .5) soul(x + rd(), y + .04, s * (B / 2 - .48), (s > 0 ? -1 : 1) * Math.PI / 2 + (rd() - .5) * 1.4, rd() < .4 ? 1 : 0);
    for (let x = x0 + 3; x < xf; x += 7.5) for (const s of [1, -1]) lamp(x, y + DH - .5, s * (B / 2 - .3));
    top = y + DH; levels.push({ y: y + .04, out: o, cut: [inn] });
    if (d > 0) { for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; actors.push({ pose: i % 3 === 2 ? 'stand' : 'lean', x: x0 + 9 + i * (xf - x0 - 22) / 5 + rd() * 2, y: y + .04, z: s * (B / 2 - .5), rot: s * Math.PI / 2, look: [2, 201, 106, 204, 8][i] + d }); } for (const s of [1, -1]) { S.box(x0 + 3.5, y + .055, s * B * .2, 3.8, .03, 1.45, '#20282a'); S.bar([x0 + 5.4, y + 1, s * B * .2 - .8], [x0 + 1.8, y + 1, s * B * .2 - .8], .03, '#e9ecea'); S.bar([x0 + 5.4, y + 1, s * B * .2 + .8], [x0 + 1.8, y + 1, s * B * .2 + .8], .03, '#e9ecea'); } }
  }
  const xf = f0 - Math.max(0, decks - 2) * 1.1, roof = outline(x0, xf + .5, B + .3, nose);
  S.slab(roof, top - .14, .24, m.roof, m.trim);
  { const n0 = G.u.length; G.wall(outline(x0 + .25, xf + .1, B - .3, nose), top + .1, top + 1.12, '#ffffff', 5.2); for (let i = n0 + 1; i < G.u.length; i += 2) G.u[i] *= .4; } // roof railing
  for (let x = x0 + 5; x < xf - 9; x += 3.4) S.box(x, top + .115, 0, .09, .03, B - 1, '#6f8f8c');
  for (let i = 0; i < 6; i++) { const x = -L * .1 + i * 1.55, z = -B * .33; S.box(x, top + .5, z, 1.05, .78, .5, '#e6e8e4'); S.cyl(x, top + .38, z + .27, .01, .3, .01, '#4a5254', 8); S.box(x, top + .5, z + .27, .58, .56, .03, '#565f61'); }
  { const px = L * .03; for (let i = 0; i < 4; i++) { S.quad([px + i * 1.9, top + .5, B * .12], [px + i * 1.9 + 1.75, top + .5, B * .12], [px + i * 1.9 + 1.75, top + 1.15, -B * .1], [px + i * 1.9, top + 1.15, -B * .1], '#16264a'); } for (let i = 0; i < 5; i++) S.bar([px + i * 1.9 - .08, top + .5, B * .12], [px + i * 1.9 - .08, top + 1.15, -B * .1], .05, '#cfd6d8'); }
  S.cyl(-L * .16 + 1.8, top + .1, B * .02, .95, .95, 1.3, '#1f2527', 12); S.cyl(-L * .16 + 1.8, top + 1.4, B * .02, .95, .35, .35, '#1f2527', 12);
  S.cyl(-L * .23, top + .1, -B * .1, .06, .06, 1.2, '#999', 5); S.cyl(-L * .23, top + 1.2, -B * .1, .1, .75, .3, '#dfe3e2', 10, [.25, .1]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) S.box(x0 + 2.4 + i * 1.7, top + .5, s * B * .2, 1.2, .5, .45, ['#1f62a8', '#c8202f', '#2f8a5b'][i]);
  // rooftop: rail stubs, vents, tanks, life rafts, funnels
  for (let i = 0; i < 7; i++) { const x = x0 + 9 + i * (L * .085); S.box(x, top + .45, (i % 2 ? 1 : -1) * B * .22, 1.5, .7, 1.1, '#d9dedb'); }
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) S.box(x0 + L * (.24 + i * .13), top + .42, s * (B / 2 - .9), 2.6, .62, 1, '#e2632a');
    const fx = -L * .3; S.box(fx, top + .6, s * B * .17, 3, 1.1, 1.9, '#ecebe4'); S.cyl(fx, top + 1, s * B * .17, .8, .72, 3.1, m.trim, 12); S.cyl(fx, top + 2.4, s * B * .17, .8, .78, .7, '#f4f1e6', 12); S.cyl(fx, top + 4, s * B * .17, .74, .7, .45, '#1b1b1b', 12);
  }
  S.cyl(-L * .19, top + .1, 0, 1.2, 1.2, 1.5, '#23292b', 12);
  // ---- wheelhouse
  const wx = xf - 7.6, wh = outline(wx - 4.6, wx + 3.6, B * .52, 2.1, 7, .4), wy = top + .1;
  S.wall(wh, wy, wy + .95, '#f5f1e4', 1); S.wall(wh, wy + 2.05, wy + 2.5, m.accent, 1);
  { const o = outline(wx - 4.5, wx + 3.5, B * .52 - .2, 2, 7, .4); S.wall(o, wy + .95, wy + 2.05, '#e9dfc4', 1, true, o.length - 2, o.length + 1); S.slab(o, wy + .02, .06, '#7a5534');
    S.box(wx + 2.3, wy + .55, 0, .7, 1, B * .3, '#7b4a28'); S.box(wx + 2.15, wy + 1.12, B * .1, .3, .2, .5, '#1d3b36'); S.box(wx + 2.15, wy + 1.12, -B * .1, .3, .2, .5, '#16202a'); // console, and the wheel
    const hub = [wx + 1.55, wy + 1.15, 0]; for (let i = 0; i < 10; i++) { const a = i * .6283, b = a + .6283, p = (q: number, r: number) => [hub[0], hub[1] + Math.sin(q) * r, Math.cos(q) * r]; S.bar(p(a, .5), p(b, .5), .04, '#8a4f22'); if (i < 8) S.bar(p(i * .7854, 0), p(i * .7854, .68), .028, '#c98b4a'); }
    actors.push({ pose: 'steer', x: wx + .95, y: wy + .08, z: 0, rot: 0, look: 80 }); S.cyl(wx - 1.6, wy + .08, B * .1, .3, .3, .5, '#7a4a28', 8); S.box(wx - 3.9, wy + .5, -B * .1, 1, .8, 1.5, '#8a5a34'); S.box(wx - 3.9, wy + .93, -B * .1, .7, .03, 1, '#e9e2c9'); S.box(wx - 4.35, wy + 1.55, B * .1, .04, .5, .7, '#3a6f9a'); soul(wx + .6, wy + .08, B * .2, -.5, 4); soul(wx - 2.2, wy + .08, -B * .14, .6, 0); lamp(wx - .5, wy + 2.2, 0, 1, .85, .6); }
  for (const q of wh) S.bar([q[0], wy + .9, q[1]], [q[0], wy + 2.1, q[1]], .07, '#f5f1e4');
  S.slab(outline(wx - 5.2, wx + 4.3, B * .52 + 1.2, 2.5, 7, .4), wy + 2.5, .2, '#f3efe2', m.trim);
  for (const s of [1, -1]) { S.box(wx - .6, wy + 1.2, s * (B * .26 + 1.2), 2.6, .1, 2.2, '#8a9694'); S.bar([wx + .7, wy + 2.2, s * (B * .26 + 2.2)], [wx - 1.9, wy + 2.2, s * (B * .26 + 2.2)], .05, '#eef1ef'); for (const q of [.7, -.6, -1.9]) S.bar([wx + q, wy + 1.2, s * (B * .26 + 2.2)], [wx + q, wy + 2.2, s * (B * .26 + 2.2)], .04, '#eef1ef'); S.box(wx + .4, wy + 1.75, s * (B * .26 + 2.25), .9, .6, .05, s > 0 ? '#1d7a3c' : '#b3202a'); S.cyl(wx + 1.6, wy + 2.7, s * B * .2, .08, .3, .5, '#d9d4c4', 8, [.5, 0]); }
  const my = wy + 2.7; for (const [ex, ey] of [[x0 + 1, top + 1.3], [L / 2 - .5, D0 + 4.4]]) for (const s of [0]) { const a = [wx - 1.5, my + 5.6, s], b = [ex, ey, s]; for (let i = 0; i < 12; i++) { const p = (t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * 3.1416) * 1.1, 0]; const u = p(i / 12), v = p((i + 1) / 12); S.bar(u, v, .02, '#333'); const c = [[1, .3, .2], [.3, 1, .4], [.35, .55, 1], [1, .85, .3]][i % 4]; if (i) lamp(u[0], u[1] - .12, 0, c[0], c[1], c[2]); } } S.cyl(wx - 1.5, my, 0, .16, .1, 6.2, '#e8e6de', 6); S.bar([wx - 1.5, my + 4, -1.8], [wx - 1.5, my + 4, 1.8], .06, '#e8e6de');
  S.box(wx - .8, my + 2.6, 0, .35, .3, 2.6, '#f4f4f2'); S.cyl(wx + 2.4, my, 0, .16, .16, .6, '#444', 6); const HD = new Geo(); HD.box(0, 0, 0, .75, .7, .8, '#c9cdc6'); HD.cyl(-.5, -.15, 0, .16, .2, .3, '#888', 6); HD.quad([.39, -.3, -.34], [.39, .3, -.34], [.39, .3, .34], [.39, -.3, .34], '#fffbe6'); for (let i = 0; i < 7; i++) soul(x0 + 6 + rd() * (L * .5), top + .12, (rd() < .5 ? 1 : -1) * B * (.3 + rd() * .1), rd() * 6.28, rd() < .5 ? 2 : 0);
  S.box(wx - 1.5 - 1, my + 5.6, 0, 1.9, 1.1, .05, '#0b6b46'); S.box(wx - 1.5 - 1.05, my + 5.6, 0, .62, .62, .07, '#d9242f'); // flag
  lamp(wx - 1.5, my + 6.3, 0, 1, 1, 1); lamp(wx, wy + 1.8, B * .27, .3, 1, .4); lamp(wx, wy + 1.8, -B * .27, 1, .25, .2); lamp(-L / 2 + .2, top + .6, 0, 1, 1, .9);
  // ---- signs: roof front board, two side boards
  const title = 'এম.ভি. ' + (name || m.bn), rt = GHATS[m.route];
  const t = canvas(1024, 256, (c, w) => {
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = m.trim; c.fillRect(0, 0, w, 132); c.fillStyle = '#ffe7a6'; c.fillRect(0, 5, w, 5); c.fillRect(0, 121, w, 5);
    let z = 94; do c.font = `800 ${z--}px ${FONT}`; while (c.measureText(title).width > w * .92 && z > 30);
    c.lineWidth = 9; c.strokeStyle = 'rgba(40,0,0,.5)'; c.strokeText(title, w / 2, 73); c.fillStyle = '#fff'; c.fillText(title, w / 2, 73);
    c.fillStyle = '#fbf7ea'; c.fillRect(0, 132, w, 124); c.fillStyle = m.accent; c.fillRect(0, 238, w, 18); c.fillStyle = m.hull === '#efeee8' || m.hull === '#ece9df' ? m.trim : m.hull;
    c.font = `800 66px ${FONT}`; c.fillText(`ঢাকা  ★  ${rt.short}`, w / 2, 190);
  });
  // atlas halves: v .5-1 = name, 0-.5 = route. The curved band uses the name half.
  for (let i = 1; i < T.u.length; i += 2) T.u[i] = .485 + T.u[i] * .515;
  const board = (a: number[], b: number[], h: number, v0: number, v1: number) => T.quad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], '#ffffff', 0, v0, 1, v1);
  board([xf - .9, top + .1, B * .26], [xf - .9, top + .1, -B * .26], 1.15, .485, 1);
  board([-L * .16, D0 + DH * (decks - 1) + .04, B / 2 + .1], [L * .12, D0 + DH * (decks - 1) + .04, B / 2 + .1], 1.02, 0, .485); board([L * .12, D0 + DH * (decks - 1) + .04, -B / 2 - .1], [-L * .16, D0 + DH * (decks - 1) + .04, -B / 2 - .1], 1.02, 0, .485);
  board([-L * .22, D0 + DH + .04, B / 2 + .11], [L * .16, D0 + DH + .04, B / 2 + .11], 1.05, .485, 1); board([L * .16, D0 + DH + .04, -B / 2 - .11], [-L * .22, D0 + DH + .04, -B / 2 - .11], 1.05, .485, 1);
  board([-L * .26, .72, B / 2 + .1], [L * .04, .72, B / 2 + .1], 1.42, .485, 1); board([L * .04, .72, -B / 2 - .1], [-L * .26, .72, -B / 2 - .1], 1.42, .485, 1);
  const sign = new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: 0 }); nightMats.push(sign);
  const group = new THREE.Group(), add = (g: Geo, mat: THREE.Material, cast = false) => { const q = new THREE.Mesh(g.done(), mat); q.castShadow = cast; q.receiveShadow = cast; group.add(q); return q; };
  add(S, solid, true); const g1 = add(G, gal); add(K, cab, true); const t1 = add(T, sign);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
  lampMat.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_PointSize=min(gl_PointSize,90.);\n#include <logdepthbuf_vertex>'); };
  const pts = new THREE.Points(pg, lampMat); pts.renderOrder = 5; group.add(pts);
  folkMat ||= (() => { const q = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#4a3018', emissiveIntensity: 0 }); nightMats.push(q); return q; })();
  const people = add(F, folkMat), head = add(HD, solid); head.position.set(wx + 2.5, my + .85, 0);
  const cutR = [rect(wx - .6, 0, 9.6, B * .52 + .5), rect(-L * .19, 0, 2.4, 2.4), rect(-L * .16 + 1.8, 0, 2, 2), rect(L * .03 + 3.6, 0, 8, B * .26)]; for (const s of [1, -1]) cutR.push(rect(-L * .3, s * B * .17, 3.2, 2.1));
  levels.push({ y: top + .12, out: roof, cut: cutR });
  const plan: Plan = { levels, stair: { hi: x0 + 5.4, lo: x0 + 1.75, z: B * .2 }, spawn: [0, L * .09, 0] };
  return { plan, actors, crowd, cabin: new THREE.Vector3(wx - 3.3, wy + 1.85, B * .13), hall: new THREE.Vector3(L * .085, D0 + 1.75, .35), roof: new THREE.Vector3(x0 + 9, top + 2.3, B * .32), people, head, lanes, group, far: [g1, t1], L, B, H: top + 2, spots, lamp: new THREE.Vector3(wx + 2.5, my + .8, 0), bridge: new THREE.Vector3(wx + 4, wy + 2.2, 0), deckCam: new THREE.Vector3(f0 - 6, D0 + DH + 1.7, B / 2 - .5), mats: [sign] };
}
export function freeShip(s: Ship) { s.group.traverse(o => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); }); for (const m of s.mats) { (m as THREE.MeshLambertMaterial).map?.dispose(); m.dispose(); const i = nightMats.indexOf(m as any); if (i >= 0) nightMats.splice(i, 1); } s.group.removeFromParent(); }
// ---- small craft (instanced)
function hull(g: Geo, L: number, B: number, h: number, rise: number, col: string, inn: string, sq = 0) {
  const n = 12, f = (i: number, y: number): number[] => { const t = i / n * 2 - 1, k = Math.max(0, Math.abs(t) - sq) / (1 - sq); return [t * L / 2 * (y ? 1 : .86), y ? h + rise * k ** 2.4 : -.4, B / 2 * Math.sqrt(Math.max(0, 1 - k ** 2.6)) * (y ? 1 : .62)]; };
  for (let i = 0; i < n; i++) { const a = f(i, 0), b = f(i + 1, 0), c = f(i + 1, 1), d = f(i, 1), q = (v: number[]) => [v[0], v[1], -v[2]]; g.quad(a, b, c, d, col); g.quad(q(b), q(a), q(d), q(c), col); const e = (v: number[], s: number) => [v[0], v[1] - .28, v[2] * s * .9]; g.quad(e(d, 1), e(c, 1), e(c, -1), e(d, -1), inn); }
}
const man = (g: Geo, x: number, y: number, z: number, col: string, sit = false) => { const h = sit ? .55 : .95; g.cyl(x, y, z, .2, .17, sit ? .2 : .6, '#3b3a44', 5); g.cyl(x, y + (sit ? .15 : .55), z, .24, .17, h * .66, col, 6); g.cyl(x, y + (sit ? .8 : 1.22), z, .13, .1, .26, '#5a3a26', 6); };
export function boats(): Record<string, THREE.BufferGeometry> {
  const n = new Geo(); hull(n, 9, 1.9, .55, 1.5, '#3a2415', '#8a6238');
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI, b = (i + 1) / 7 * Math.PI, z = (t: number) => Math.cos(t) * .86, y = (t: number) => .35 + Math.sin(t) * 1.25; n.quad([-2.2, y(a), z(a)], [1, y(a), z(a)], [1, y(b), z(b)], [-2.2, y(b), z(b)], i % 2 ? '#b08a4e' : '#94713c'); }
  man(n, 3, .45, .1, '#d9d4c4'); n.bar([3.1, 1.6, .3], [4.6, -.1, 1.6], .04, '#7a5a34'); man(n, 1.7, .35, 0, '#b63a3a', true);
  const t = new Geo(); hull(t, 17, 4.2, 1.2, 2, '#1f6b8f', '#8a6238', .3); t.box(-4.4, 2.3, 0, 4, 2.2, 2.6, '#e9d9a8'); t.box(-4.4, 3.5, 0, 4.6, .16, 3.1, '#c23b2e'); t.box(-2.39, 2.7, 0, .05, .9, 1.9, '#22333b'); t.cyl(1, 1, 0, .12, .07, 5.5, '#caa36a', 6); t.bar([1, 6.2, 0], [6.8, 3, 0], .04, '#eee'); t.box(3.4, 1.3, 0, 3, .6, 2, '#2f7a58'); t.cyl(-6.6, 1.2, 0, .16, .14, 2.6, '#222', 6); man(t, 5, 1, .5, '#e0a52a'); man(t, .4, 1, -.8, '#4a7a4c');
  const b = new Geo(); hull(b, 58, 10, .75, 1.5, '#7a2a1f', '#4a4a48', .72); // sand carrier, loaded to the gunwales
  for (let i = 0; i < 3; i++) { const x = 15 - i * 13; b.cyl(x, .4, 0, 5.2, .7, 2.6, i % 2 ? '#c9b27c' : '#bfa66e', 14); }
  b.box(-22.5, 2, 0, 9, 3, 7.4, '#dcd8c8'); b.box(-22, 4.6, 0, 6, 2.3, 5.4, '#e9e6d8'); b.box(-18.97, 4.9, 0, .06, 1, 4.6, '#22333b'); b.box(-22, 5.85, 0, 7, .2, 6.4, '#2c6fae'); b.cyl(-25, 5.8, 1.6, .4, .35, 2.4, '#1b1b1b', 8); b.cyl(-20, 5.9, 0, .1, .07, 4.5, '#ddd', 6); b.cyl(26, 1.4, 0, .1, .06, 4, '#ddd', 6);
  const p = new Geo(); hull(p, 12, 2.5, .7, 1.9, '#2f1d11', '#8a6238'); p.cyl(1, .3, 0, .1, .06, 8.6, '#a37a46', 6); // patched square sail, bellied by the wind
  { const f = (u: number, v: number) => [1.1 + Math.sin(u * 3.1416) * Math.sin((.15 + v * .8) * 3.1416) * 1.5, 2 + v * 6.2, (u - .5) * (6.6 - v * 1.6)], pc = ['#b5472c', '#c4633a', '#a83c2a', '#cf8a4a']; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const a = f(i / 6, j / 6), b2 = f((i + 1) / 6, j / 6), c = f((i + 1) / 6, (j + 1) / 6), d = f(i / 6, (j + 1) / 6), col = pc[(i * 7 + j * 3) % 11 === 0 ? 3 : (i * j + i) % 5 === 0 ? 1 : j % 3 === 2 ? 2 : 0]; p.quad(a, b2, c, d, col); p.quad(b2, a, d, c, col); } p.bar([1, 8.3, -2.6], [1, 8.3, 2.6], .06, '#8a6238'); p.bar([1, 2, -3.3], [1, 2, 3.3], .06, '#8a6238'); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, b2 = (i + 1) / 6 * Math.PI, z = (q: number) => Math.cos(q) * 1.1, y = (q: number) => .4 + Math.sin(q) * 1.35; p.quad([-4, y(a), z(a)], [-.6, y(a), z(a)], [-.6, y(b2), z(b2)], [-4, y(b2), z(b2)], i % 2 ? '#b08a4e' : '#94713c'); }
  man(p, -5, .7, 0, '#e8e2d0'); p.bar([-5, 1.5, .2], [-6.6, -.4, .9], .06, '#6d4d2a'); man(p, 3.4, .5, .2, '#3c7f8d', true);
  const j = new Geo(); hull(j, 10.5, 2.1, .6, 1.7, '#20303a', '#8a6238'); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI, b2 = (i + 1) / 5 * Math.PI, z = (q: number) => Math.cos(q) * .9, y = (q: number) => .35 + Math.sin(q) * 1.1; j.quad([-3.6, y(a), z(a)], [-1.4, y(a), z(a)], [-1.4, y(b2), z(b2)], [-3.6, y(b2), z(b2)], '#2b6a8c'); }
  man(j, .6, .45, .3, '#d95f2b'); man(j, 3, .5, -.1, '#4a7a4c'); j.cyl(1.8, .35, 0, .8, .35, .55, '#3f8f86', 8); j.bar([2.9, .4, 0], [2.9, 3.2, 0], .035, '#a37a46'); j.box(2.9, 3, .3, .02, .45, .6, '#d9242f'); for (let i = 0; i < 9; i++) j.cyl(3 + i * 1.9, -.06, 2.2 + i * 1.1 + Math.sin(i) * .4, .2, .2, .2, i % 3 ? '#f2f2ea' : '#e2632a', 6);
  const s = new Geo(); hull(s, 7.4, 2.3, .8, .55, '#f2f4f2', '#c9cfca', .35); s.box(-.2, .5, 1.13, 5, .18, .05, '#c8202f'); s.box(-.2, .5, -1.13, 5, .18, .05, '#c8202f'); s.box(-3.7, .7, 0, .6, 1.1, .5, '#1c1f22'); s.quad([1.5, .8, -1], [1.5, .8, 1], [1, 1.5, .85], [1, 1.5, -.85], '#22333b'); s.quad([1.5, .8, 1], [1.5, .8, -1], [1, 1.5, -.85], [1, 1.5, .85], '#22333b'); for (const [x, z, c] of [[.4, .4, '#1f62a8'], [-.6, -.5, '#e2632a'], [-.6, .5, '#e2632a'], [-1.6, -.5, '#e2632a'], [-1.6, .5, '#e2632a']] as [number, number, string][]) man(s, x, .55, z, c, true);
  const k = new Geo(); hull(k, 66, 11, 1.7, 1.9, '#1d2f45', '#7d3b2c', .74); k.box(-24, 3.2, 0, 10, 3.2, 8.6, '#ece9dd'); k.box(-24, 6, 0, 8, 2.6, 7.4, '#f4f2e8'); k.box(-23.5, 8.6, 0, 5.4, 2.4, 6, '#f4f2e8'); k.box(-20.77, 8.9, 0, .06, 1.1, 5.2, '#1b2c35'); k.box(-23.5, 9.95, 0, 6.4, .2, 7, '#c8202f'); k.cyl(-27, 7, 0, .9, .8, 4.4, '#c8202f', 10); k.cyl(-27, 10.6, 0, .82, .8, .9, '#1b1b1b', 10); k.box(4, 1.95, 0, 44, .12, .7, '#d9b43a'); for (let i = 0; i < 7; i++) { const x = -13 + i * 5.6; for (const z of [-2.8, 2.8]) k.cyl(x, 1.45, z, .8, .8, .7, '#b8483c', 8); k.bar([x + 2.6, 1.6, -4.4], [x + 2.6, 2.3, 4.4], .1, '#c9ccc4'); } k.cyl(27, 1.6, 0, .14, .08, 6, '#ddd', 6); k.box(-19, 4.2, 4.32, 7, .8, .04, '#1f62a8'); k.box(-19, 4.2, -4.32, 7, .8, .04, '#1f62a8');
  const w = new Geo(), R = rng(11); for (let i = 0; i < 46; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 3.4, x = Math.cos(a) * r * 1.5, z = Math.sin(a) * r, l = .3 + R() * .35, t2 = R() * 6.28, c = Math.cos(t2) * l, q = Math.sin(t2) * l, up = .15 + R() * .4, col = ['#4f8a2c', '#3f7524', '#6aa03a'][i % 3]; w.quad([x - c, .06, z - q], [x + q, .1, z - c], [x + c, up, z + q], [x - q, .1, z + c], col); w.quad([x - q, .1, z + c], [x + c, up, z + q], [x + q, .1, z - c], [x - c, .06, z - q], col); if (i % 5 === 0) w.cyl(x, .1, z, .05, .14, .5, '#a48ad0', 5); }
  return { nouka: n.done(), trawler: t.done(), bulk: b.done(), pal: p.done(), jele: j.done(), speed: s.done(), tanker: k.done(), kochu: w.done() };
}
export function person() { const g = new Geo(); man(g, 0, 0, 0, '#ffffff'); return g.done(); }
export const solidMat = () => solid;
/** Spreading V of foam for vessels under way. */
export function wakeGeo() {
  const g = new THREE.BufferGeometry(), p: number[] = [], u: number[] = [], ix: number[] = [], n = 16;
  for (let i = 0; i <= n; i++) { const t = i / n; for (const s of [-1, 1]) { p.push(.5 - t * 3.6, 0, s * (.35 + t * 1.3)); u.push(t, s); } if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
