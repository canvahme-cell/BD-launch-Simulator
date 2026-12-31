import * as THREE from 'three';
import { Geo, canvas, FONT, type P2 } from './mesh';
import { SHIPS, GHATS, type Model } from './data';
const DH = 2.7, D0 = 2.4; // deck height, main deck above water
let gal: THREE.Material, cab: THREE.MeshLambertMaterial, solid: THREE.Material, lampMat: THREE.PointsMaterial;
export const nightMats: THREE.MeshLambertMaterial[] = [];
export function shipMaterials() {
  const g = canvas(512, 256, (c, w, h) => { // open gallery: posts, rails, scalloped arch
    c.clearRect(0, 0, w, h); c.fillStyle = '#fff';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, 60);
    for (let i = 1; i >= 0; i--) { c.quadraticCurveTo((i + .97) * 256 - 10, 26, (i + .5) * 256, 24); c.quadraticCurveTo((i + .03) * 256 + 10, 26, i * 256, 64); }
    c.closePath(); c.fill();
    c.fillStyle = '#d9e4e4'; for (const x of [0, 256]) c.fillRect(x - 8, 0, 16, h); c.fillRect(w - 8, 0, 8, h);
    c.fillStyle = '#eef3f2'; for (const y of [158, 184, 210, 236]) c.fillRect(0, y, w, y === 158 ? 11 : 6);
    for (let x = 32; x < w; x += 32) c.fillRect(x - 2, 160, 5, 96);
  }, true);
  gal = new THREE.MeshLambertMaterial({ map: g, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide, alphaToCoverage: true });
  const win = (lit: boolean) => canvas(1024, 256, (c, w, h) => {
    c.fillStyle = lit ? '#000' : '#efe9d8'; c.fillRect(0, 0, w, h);
    if (!lit) { c.fillStyle = '#d8cfb8'; c.fillRect(0, 0, w, 14); c.fillStyle = '#a9b9b4'; c.fillRect(0, 214, w, 42); }
    for (let i = 0; i < 4; i++) {
      const x = i * 256;
      if (!lit) { c.fillStyle = '#7b4a28'; c.fillRect(x + 22, 52, 76, 204); c.fillStyle = '#935c34'; c.fillRect(x + 30, 62, 60, 80); c.fillRect(x + 30, 156, 60, 90); c.fillStyle = '#e8c35a'; c.fillRect(x + 84, 148, 6, 14); c.fillStyle = '#8a9da0'; c.fillRect(x + 126, 64, 104, 104); }
      const on = [1, 1, 0, 1][i]; const gr = c.createLinearGradient(0, 70, 0, 160);
      if (lit) { gr.addColorStop(0, on ? '#ffd58a' : '#20180c'); gr.addColorStop(1, on ? '#d98a35' : '#100c06'); } else { gr.addColorStop(0, '#3a4c57'); gr.addColorStop(1, '#6d8894'); }
      c.fillStyle = gr; c.fillRect(x + 133, 70, 90, 92);
      if (lit) { c.fillStyle = 'rgba(255,190,110,.32)'; c.fillRect(x, 14, 256, 200); }
      c.fillStyle = lit ? 'rgba(120,40,20,.6)' : ['#b8483c', '#3c7f8d', '#c99a3a', '#4a7a4c'][i]; c.fillRect(x + 133, 70, 20, 92); c.fillRect(x + 203, 70, 20, 92);
      if (!lit) { c.fillStyle = '#dfe6e4'; c.fillRect(x + 175, 70, 5, 92); }
    }
  }, true);
  cab = new THREE.MeshLambertMaterial({ map: win(false), emissiveMap: win(true), emissive: '#fff', emissiveIntensity: 0, vertexColors: true, side: THREE.DoubleSide });
  solid = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 26, specular: '#222' });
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
export interface Ship { group: THREE.Group; far: THREE.Object3D[]; L: number; B: number; H: number; spots: number[][]; lamp: THREE.Vector3; bridge: THREE.Vector3; deckCam: THREE.Vector3; mats: THREE.Material[] }
export function buildShip(id: string, look?: { hull?: string; trim?: string }, name?: string): Ship {
  const m: Model = { ...SHIPS[id], ...look }, { L, B, decks } = m, S = new Geo(), G = new Geo(), K = new Geo(), T = new Geo();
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
    S.quad(a, b, c, d, hc[j]); const f = (q: number[]) => [q[0], q[1], -q[2]]; S.quad(f(b), f(a), f(d), f(c), hc[j]);
    if (j === 3) { S.quad([c[0], c[1] + .16, c[2] + .06], [b[0], c[1], c[2]].map((v, q) => q ? v : c[0]) as number[], d, [d[0], d[1] + .16, d[2] + .06], m.trim); }
  }
  for (let j = 0; j < 4; j++) { const a = sec(lev[j], 0), b = sec(lev[j + 1], 0); S.quad([a[0], a[1], -a[2]], a, b, [b[0], b[1], -b[2]], hc[j]); }
  for (let i = 0; i < NS; i++) { const a = sec(D0, i / NS), b = sec(D0, (i + 1) / NS); S.quad([a[0], D0, a[2]], [b[0], D0, b[2]], [b[0], D0, -b[2]], [a[0], D0, -a[2]], '#7f7a6c'); }
  for (const s of [1, -1]) { // tyre fenders and rubbing strake
    for (let x = -L / 2 + 7; x < L / 2 - B * 1.3; x += 5.4) S.cyl(x, .8, s * (B / 2 + .12), .5, .5, .9, '#1c1c1c', 6);
    S.box(-B * .35, D0 - .1, s * (B / 2 + .06), L - B * 1.2, .22, .22, '#f3ecd8');
    S.cyl(L / 2 - 4, D0 + .1, s * 1.6, .28, .28, .8, '#2b2f31', 6); S.cyl(L / 2 - 9, D0 + .1, s * (B / 2 - 1.6), .28, .28, .8, '#2b2f31', 6);
  }
  S.box(L / 2 - 5.6, D0 + .5, 0, 1.6, 1, 2, '#3a5a46'); S.bar([L / 2 - 1.2, D0 + 1.6, 0], [L / 2 - .4, D0 + 4.4, 0], .07, '#e8e8e4');
  // ---- decks
  const x0 = -L / 2 + .4, f0 = L / 2 - B * .74; let top = D0; const nose = B * .5;
  for (let d = 0; d < decks; d++) {
    const y = D0 + d * DH, xf = f0 - Math.max(0, d - 1) * 1.1, o = outline(x0 + (d > 0 ? 0 : .8), xf, B - (d === 0 ? .1 : 0), nose), inn = outline(x0 + 4 + d * .6, xf - (d === 0 ? 9 : 3.4), B - 3.1, nose * .72, 7);
    if (d > 0) S.slab(o, y - .16, .2, '#5f9f9b', m.trim);
    G.wall(o, y + .04, y + DH - .16, '#ffffff', 5.2);
    K.wall(inn, y + .04, y + DH - .16, d === 0 ? '#d9d2c2' : '#ffffff', 9.6);
    // painted fascia over the arches, name band on the curved front
    const e = outline(x0 - .06, xf + .07, B + .14, nose + .04);
    S.wall(e, y + DH - .52, y + DH - .14, d % 2 ? m.accent : m.trim, 1);
    if (d === 1 || (d === 0 && decks < 3)) T.wall(outline(x0, xf + .2, B + .3, nose + .1), y + DH - 1.05 + 1.1, y + DH + .98, '#ffffff', 1, true, 2, 11, true);
    for (let x = x0 + 4; x < xf - 5; x += 2.3) for (const s of [1, -1]) if (((x * 7 + d * 3 + s) | 0) % 3) spots.push([x, y + .04, s * (B / 2 - .7), s > 0 ? -Math.PI / 2 : Math.PI / 2]);
    for (let x = x0 + 3; x < xf; x += 7.5) for (const s of [1, -1]) lamp(x, y + DH - .5, s * (B / 2 - .3));
    top = y + DH;
  }
  const xf = f0 - Math.max(0, decks - 2) * 1.1, roof = outline(x0, xf + .5, B + .3, nose);
  S.slab(roof, top - .14, .24, m.roof, m.trim);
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
  S.wall(outline(wx - 4.5, wx + 3.5, B * .52 - .2, 2, 7, .4), wy + .95, wy + 2.05, '#22333b', 1);
  for (const q of wh) S.bar([q[0], wy + .9, q[1]], [q[0], wy + 2.1, q[1]], .07, '#f5f1e4');
  S.slab(outline(wx - 5.2, wx + 4.3, B * .52 + 1.2, 2.5, 7, .4), wy + 2.5, .2, '#f3efe2', m.trim);
  const my = wy + 2.7; S.cyl(wx - 1.5, my, 0, .16, .1, 6.2, '#e8e6de', 6); S.bar([wx - 1.5, my + 4, -1.8], [wx - 1.5, my + 4, 1.8], .06, '#e8e6de');
  S.box(wx - .8, my + 2.6, 0, .35, .3, 2.6, '#f4f4f2'); S.cyl(wx + 2.4, my, 0, .16, .16, .6, '#444', 6); S.box(wx + 2.5, my + .75, 0, .7, .55, .7, '#d8d8d0');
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
  const sign = new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: 0 }); nightMats.push(sign);
  const group = new THREE.Group(), add = (g: Geo, mat: THREE.Material, cast = false) => { const q = new THREE.Mesh(g.done(), mat); q.castShadow = cast; q.receiveShadow = cast; group.add(q); return q; };
  add(S, solid, true); const g1 = add(G, gal); add(K, cab, true); const t1 = add(T, sign);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
  const pts = new THREE.Points(pg, lampMat); pts.renderOrder = 5; group.add(pts);
  return { group, far: [g1, t1], L, B, H: top + 2, spots, lamp: new THREE.Vector3(wx + 2.5, my + .8, 0), bridge: new THREE.Vector3(wx + 4, wy + 2.2, 0), deckCam: new THREE.Vector3(f0 - 6, D0 + DH + 1.7, B / 2 - .5), mats: [sign] };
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
  return { nouka: n.done(), trawler: t.done(), bulk: b.done() };
}
export function person() { const g = new Geo(); man(g, 0, 0, 0, '#ffffff'); return g.done(); }
export const solidMat = () => solid;
/** Spreading V of foam for vessels under way. */
export function wakeGeo() {
  const g = new THREE.BufferGeometry(), p: number[] = [], u: number[] = [], ix: number[] = [], n = 16;
  for (let i = 0; i <= n; i++) { const t = i / n; for (const s of [-1, 1]) { p.push(.5 - t * 3.6, 0, s * (.35 + t * 1.3)); u.push(t, s); } if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
