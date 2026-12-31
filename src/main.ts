import '@fontsource/hind-siliguri/bengali-500.css'; import '@fontsource/hind-siliguri/bengali-600.css'; import '@fontsource/hind-siliguri/latin-500.css'; import '@fontsource/hind-siliguri/latin-600.css';
import '@fontsource/baloo-da-2/bengali-700.css'; import '@fontsource/baloo-da-2/bengali-800.css'; import '@fontsource/baloo-da-2/latin-700.css'; import '@fontsource/baloo-da-2/latin-800.css';
import './style.css';
import * as THREE from 'three';
import * as geo from './geo';
import * as ui from './ui';
import * as snd from './audio';
import { Env, O, U, wave, waveTexture, type Wx } from './env';
import { makeWater, makeLand } from './ground';
import { shipMaterials, nightLevel, person, wakeGeo, boats, solidMat, type Ship } from './ship';
import { Scenery, makeGhat, makeBridge, freeGroup, local, pierList, type Ghat, type Span } from './props';
import { Pool, Traffic, type Boat } from './traffic';
import { GHATS, SHIPS, river } from './data';
import { S, T, num, taka, load, store, clock, mmss, own } from './save';
const $ = ui.$, clamp = THREE.MathUtils.clamp, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const prog = (p: number) => $('#load')?.style.setProperty('--p', p + '%');
const touch = matchMedia('(pointer:coarse)').matches;
load();
const cv = $('#gl') as HTMLCanvasElement;
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', stencil: false });
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .92; R.shadowMap.type = THREE.PCFShadowMap; R.info.autoReset = true;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(52, 1, .5, 16000);
waveTexture(); shipMaterials();
const env = new Env(scene), water = makeWater(), land = makeLand(); scene.add(land.grp, water);
const props = new Scenery(R); scene.add(props.grp);
const pool = new Pool(), traffic = new Traffic(pool); scene.add(traffic.grp);
const spot = new THREE.SpotLight('#fff0cc', 0, 420, .17, .5, 1.2); scene.add(spot, spot.target);
// ---- state
type Mode = 'menu' | 'dock' | 'sail' | 'berth' | 'end';
interface Trip { kind: string; to: string; from: string; path: geo.Path; title: string; pax: number; pay: number; roof: boolean; t: number; limit: number; dmg: number; start: number; end: number; total: number; daily: boolean; rivals: Boat[]; save: { x: number; z: number; m: THREE.Object3D; got: boolean }[]; hold: number; told: number; again: () => void }
const G = { mode: 'menu' as Mode, paused: false, x: 0, z: 0, a: 0, kn: 0, rud: 0, helm: 0, tele: 0, lat: 0, s: 0, auto: false, warp: 1, lamp: false, cam: 0, yaw: 0, pit: .2, zoom: 1, trip: null as Trip | null, ghost: 0, tw: 0, from: { x: 0, z: 0, a: 0 }, shake: 0, dockable: false, clear: 100 };
let ship: Ship, ghats = new Map<string, Ghat>(), spans = new Map<number, Span>(), moored: THREE.Group[] = [], wheelIn: number | null = null; const keys = new Set<string>();
const paths = new Map<string, geo.Path>(), routeTo = (id: string) => { let p = paths.get(id); if (!p) paths.set(id, p = new geo.Path(geo.W.routes[id])); return p; };
function pathBetween(a: string, b: string): geo.Path {
  if (a === 'dhaka') return routeTo(b); const pa = routeTo(a); const rev: number[] = []; for (let i = pa.n - 1; i >= 0; i--) rev.push(pa.p[i * 2], pa.p[i * 2 + 1]); if (b === 'dhaka') return new geo.Path(rev);
  const pb = routeTo(b); for (let i = pa.n - 1, k = 0; i >= 0; i--, k++) { const q = pb.near(pa.p[i * 2], pa.p[i * 2 + 1]); if (q.d < 130) { const o = rev.slice(0, k * 2); let j = 0; while (j < pb.n && pb.s[j] <= q.s + 40) j++; if (!o.length) o.push(pa.p[pa.n * 2 - 2], pa.p[pa.n * 2 - 1]); for (j = Math.min(j, pb.n - 1); j < pb.n; j++) o.push(pb.p[j * 2], pb.p[j * 2 + 1]); return new geo.Path(o); } }
  return new geo.Path(rev);
}
const me = () => S.fleet[S.cur], mod = () => SHIPS[me().id], topKn = () => mod().kn * (1 + me().up.engine * .06), GSf = (k: number) => 1.6 + 1.4 * THREE.MathUtils.smoothstep(Math.abs(k), 3.5, 9);
const berthOf = (id: string) => { const [x, z, nx, nz] = geo.W.ghats[id], g = { x, z, nx, nz }, a = id === 'dhaka' ? 100 : 0, out = 21 + ship.B / 2 + 1.1; return { ...local(g, a, out), g, a, out, h: Math.atan2(-nx, nz) }; };
// ---- the player's launch, its crew and its wake
let crowd: THREE.InstancedMesh, trail: Trail;
class Trail {
  n = 70; pts: { x: number; z: number; a: number; w: number; t: number }[] = []; mesh: THREE.Mesh; p: Float32Array; u: Float32Array;
  constructor() { const g = new THREE.BufferGeometry(); this.p = new Float32Array(this.n * 6); this.u = new Float32Array(this.n * 6); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('k', new THREE.BufferAttribute(this.u, 3).setUsage(THREE.DynamicDrawUsage)); const ix: number[] = []; for (let i = 0; i < this.n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U as any, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: `attribute vec3 k;varying vec3 vK;varying vec2 vP;uniform vec2 uOff;void main(){vK=k;vec4 w=modelMatrix*vec4(position,1.);vP=w.xz+uOff;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform sampler2D tN;uniform float uT;uniform vec3 uAmb,uSunC;varying vec3 vK;varying vec2 vP;void main(){float n=texture2D(tN,vP/4.3+uT*.02).b*.55+texture2D(tN,vP/15.-uT*.01).b*.65;float e=abs(vK.x),age=vK.y;float a=(1.-smoothstep(.25,1.,e))*(1.-age)*(1.-age);a+=smoothstep(.55,.86,e)*(1.-smoothstep(.86,1.,e))*(1.-age)*.8;a*=smoothstep(.18+age*.5,.75+age*.4,n+.28*(1.-age))*vK.z;gl_FragColor=vec4(vec3(.92,.92,.86)*(uAmb*.85+uSunC*.32),min(a,.9));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; scene.add(this.mesh); }
  tick(dt: number) { const c = Math.cos(G.a), s = Math.sin(G.a), sx = G.x - c * (ship.L / 2 - 1), sz = G.z - s * (ship.L / 2 - 1), k = clamp(Math.abs(G.kn) / 9, 0, 1), l = this.pts[0];
    if (!l || Math.hypot(l.x - sx, l.z - sz) > 7) { this.pts.unshift({ x: sx, z: sz, a: G.a, w: k, t: 0 }); if (this.pts.length > this.n - 1) this.pts.pop(); if (l && Math.hypot(l.x - sx, l.z - sz) > 300) this.pts.length = 1; }
    for (const p of this.pts) p.t += dt; const m = this.pts.length;
    for (let i = 0; i < this.n; i++) { const q = i === 0 || !m ? { x: sx, z: sz, a: G.a, w: k, t: 0 } : this.pts[Math.min(i - 1, m - 1)], w = ship.B * .42 + q.t * 1.5 * q.w, nx = -Math.sin(q.a) * w, nz = Math.cos(q.a) * w, age = clamp(Math.max(q.t / 26, i / (this.n - 1)), 0, 1), o = i * 6, y = .14 + wave(q.x, q.z);
      this.p[o] = q.x + nx - O.x; this.p[o + 1] = y; this.p[o + 2] = q.z + nz - O.z; this.p[o + 3] = q.x - nx - O.x; this.p[o + 4] = y; this.p[o + 5] = q.z - nz - O.z; this.u[o] = -1; this.u[o + 1] = age; this.u[o + 2] = q.w; this.u[o + 3] = 1; this.u[o + 4] = age; this.u[o + 5] = q.w; }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.k.needsUpdate = true; }
}
const bow = new THREE.InstancedMesh(wakeGeo(), traffic.wake.material as THREE.Material, 1); bow.frustumCulled = false; bow.renderOrder = 4; scene.add(bow);
function takeShip() {
  if (ship) ship.group.removeFromParent(); ship = pool.get(me().id); scene.add(ship.group); ship.group.userData.me = true;
  if (crowd) { crowd.removeFromParent(); crowd.dispose(); } const n = Math.min(170, ship.spots.length); crowd = new THREE.InstancedMesh(person(), new THREE.MeshLambertMaterial({ vertexColors: true }), n); const M = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const p = ship.spots[Math.floor(i * ship.spots.length / n)]; M.makeRotationY(p[3]).setPosition(p[0], p[1], p[2]); crowd.setMatrixAt(i, M); crowd.setColorAt(i, c.setHSL(i * .618 % 1, .6, .32 + (i % 5) * .08)); } crowd.frustumCulled = false; ship.group.add(crowd);
  U.uShipD.value.set(ship.L / 2 * .93, ship.H / 2, ship.B / 2); U.uShipC.value.set(mod().hull);
}
// ---- world streaming
function near() {
  for (const id in geo.W.ghats) { const [x, z] = geo.W.ghats[id], d = Math.hypot(x - G.x, z - G.z), h = ghats.get(id); if (!h && d < 5200) { const g = makeGhat(id); ghats.set(id, g); scene.add(g.grp); } else if (h && d > 7000) { freeGroup(h.grp); ghats.delete(id); } }
  geo.W.bridges.forEach((b, i) => { const d = Math.hypot(b.x - G.x, b.z - G.z), h = spans.get(i); if (!h && d < 7500) { const s = makeBridge(b); spans.set(i, s); scene.add(s.grp); } else if (h && d > 9000) { freeGroup(h.grp); spans.delete(i); } });
  const [dx, dz, nx, nz] = geo.W.ghats.dhaka, close = Math.hypot(dx - G.x, dz - G.z) < 5200;
  if (close && !moored.length) ['sundarban16', 'manami', 'parabat18', 'kirtankhola10', 'surovi7', 'farhan4', 'karnaphuli13', 'adventure9', 'kuakata2', 'prince10'].slice(0, tier === 0 ? 6 : 10).forEach((id, i) => { const g = pool.copy(id), m = SHIPS[id], p = local({ x: dx, z: dz, nx, nz }, 20 - i * 19.5, 21.5 + m.L / 2); g.userData.p = p; g.rotation.y = -Math.atan2(-nz, -nx); scene.add(g); moored.push(g); });
  else if (!close && moored.length) { moored.forEach(g => g.removeFromParent()); moored = []; }
}
async function place(x: number, z: number, a: number, path: geo.Path | null) {
  G.x = x; G.z = z; G.a = a; G.kn = G.rud = G.helm = G.lat = 0; G.tele = 0; G.dockable = false; G.auto = false; G.warp = 1; G.lamp = false; wheelIn = null; G.yaw = 0; G.pit = .2; trail.pts = [];
  O.set(Math.round(x / 500) * 500, 0, Math.round(z / 500) * 500); await geo.goto(x, z); props.reset(); props.update(x, z, true); near();
  traffic.setPath(path); if (path) { G.s = path.near(x, z).s; traffic.fill(G.s, ids(), true); }
}
const ids = () => { const t = G.trip, all = Object.keys(SHIPS).filter(k => k !== me().id); if (!t || t.kind !== 'trip') return all.slice(0, 7); const d = t.to === 'dhaka' ? t.from : t.to; const r = all.filter(k => SHIPS[k].route === d), s = all.filter(k => SHIPS[k].route !== d); return [...r, ...r, ...s].slice(0, 8); };
// ---- trips and missions
const pay = (id: string) => { const m = mod(), km = pathBetween(S.at, id).len / 1000, load = .55 + S.rep * .08; return Math.round((m.cap * load * km * 1.15 + m.cabin * load * km * 5.5) * (1 + me().up.cabin * .08) / 10) * 10; };
const mk = (o: Partial<Trip> & { path: geo.Path; to: string; title: string }): Trip => ({ kind: 'trip', from: S.at, pax: 0, pay: 0, roof: false, t: 0, limit: 0, dmg: 0, start: 0, end: o.path.len, total: o.path.len, daily: false, rivals: [], save: [], hold: 0, told: 0, again: () => {}, ...o });
async function begin(t: Trip, x: number, z: number, a: number) {
  busy(true); G.trip = t; clearSave(); await place(x, z, a, t.path); G.mode = 'sail'; G.paused = false; ui.hud(t.title, touch); G.cam = 0; G.zoom = 1; busy(false); t.start = G.s; t.total = t.end - t.start; showTele();
  if (!S.seen) { G.paused = true; ui.help(); }
}
const clearSave = () => { for (const s of G.trip?.save || []) s.m.removeFromParent(); };
function busy(b: boolean) { let e = $('#busy'); if (b && !e) { e = document.createElement('div'); e.id = 'busy'; e.className = 'veil'; e.style.position = 'fixed'; e.innerHTML = `<h2>${T('নদী সাজানো হচ্ছে…', 'Preparing the river…')}</h2>`; document.body.append(e); } else if (!b) e?.remove(); }
const failed = (e: unknown) => { console.error(e); busy(false); ui.toast(T('মানচিত্র আনা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'The map did not load. Check your connection and try again.'), true, 6000); };
async function depart(id: string, roof: boolean) {
  const m = me(), path = pathBetween(S.at, id), km = path.len / 1000, need = km * .22; if (m.hull < 15) return ui.toast(T('হাল খুব খারাপ। আগে মেরামত করুন।', 'The hull is too damaged. Repair first.'), true); if (m.fuel < need) return ui.toast(T(`এই পথে ${num(need)}% জ্বালানি লাগবে। আগে জ্বালানি নিন।`, `This trip needs ${num(need)}% fuel. Fill up first.`), true);
  const b = berthOf(S.at), p = pay(id) * (roof ? 1.3 : 1), M = mod(), pax = Math.round((M.cap + M.cabin * 2) * (.55 + S.rep * .08) * (roof ? 1.3 : 1)), along = path.at(200), h = Math.cos(wrap(Math.atan2(along.z - b.z, along.x - b.x) - b.h)) >= 0 ? b.h : b.h + Math.PI;
  await begin(mk({ to: id, path, title: T(GHATS[id].bn, GHATS[id].en), pay: Math.round(p), pax, roof, again: () => depart(id, roof) }), b.x, b.z, h); snd.horn(1, 1, 1.4);
  ui.toast(T(`${num(pax)} জন যাত্রী উঠেছে। টেলিগ্রাফে "ধীরে" দিয়ে লঞ্চ ছাড়ুন।`, `${num(pax)} passengers aboard. Set the telegraph to Slow to get under way.`));
}
async function challenge(k: string) {
  const daily = k.startsWith('daily:'), id = k.replace('daily:', ''), q = ui.MISSIONS.find(m => m.id === id)!, base = { daily, pay: q.pay * (daily ? 2 : 1), kind: id, title: T(q.bn, q.en), again: () => challenge(k).catch(failed), pax: 60 };
  if (id === 'berth') { const p = pathBetween('fatullah', 'dhaka'), a = p.at(p.len - 1050); env.setWx('clear', true); env.time = 17.1; await begin(mk({ ...base, path: p, to: 'dhaka', limit: 300 }), a.x, a.z, a.a); ui.toast(T('সদরঘাট সামনে। ধীরে গিয়ে সবুজ তীর বরাবর পন্টুনের পাশে থামুন।', 'Sadarghat ahead. Ease in and stop beside the pontoon.')); }
  if (id === 'race') { const p = routeTo('fatullah'), a = p.at(3300); env.setWx('clear', true); env.time = 7.2; const t = mk({ ...base, path: p, to: 'fatullah', end: 9000, hold: 3.5 }); await begin(t, a.x, a.z, a.a); traffic.list.filter(b => b.id || Math.abs(b.off) < 60).forEach(b => { b.ship?.removeFromParent(); }); traffic.list = traffic.list.filter(b => !(b.id || Math.abs(b.off) < 60)); ['bogdadia7', 'adventure9', 'yad1'].filter(i => i !== me().id).forEach((i, n) => { const b = traffic.spawn('launch', G.s + 20 + n * 75, i, 1); if (b) { b.rival = true; b.off = b.want = [-34, 34, -30][n]; b.v = topKn() * .514 * 3 * [.9, .95, .99][n]; t.rivals.push(b); } }); }
  if (id === 'fog') { const p = routeTo('munshiganj'), a = p.at(p.len - 3900); env.setWx('fog', true); env.time = 5.5; await begin(mk({ ...base, path: p, to: 'munshiganj', limit: 480 }), a.x, a.z, a.a); G.lamp = true; ui.toast(T('ঘন কুয়াশা। রাডার দেখে চলুন, মাঝে মাঝে হর্ন দিন।', 'Thick fog. Steer by radar and sound your horn.')); }
  if (id === 'rescue') { const p = routeTo('chandpur'), s0 = p.len - 5200, a = p.at(s0); env.setWx('storm', true); env.time = 15.5; const t = mk({ ...base, path: p, to: 'chandpur', limit: 330, end: p.len - 900 }); await begin(t, a.x, a.z, a.a); const g = boats().nouka; for (let i = 0; i < 6; i++) { const q2 = p.at(s0 + 550 + i * 590), o = (i % 2 ? 1 : -1) * (50 + i * 17), m = new THREE.Mesh(g, solidMat()), x = q2.x - Math.sin(q2.a) * o, z = q2.z + Math.cos(q2.a) * o; const f = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 90, 8, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb81c', transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false, fog: false })); f.position.y = 45; m.add(f); scene.add(m); t.save.push({ x, z, m, got: false }); } ui.toast(T('ছয়টি নৌকা বিপদে! হলুদ আলোর কাছে ৮ নটের নিচে গিয়ে মাঝিদের তুলুন।', 'Six boats in trouble! Come near each yellow beam below 8 knots.')); }
}
function finish(win: boolean, why = '') {
  const t = G.trip!, m = me(); G.mode = 'end'; G.auto = false; G.warp = 1; const rows: [string, string][] = []; let stars = 0;
  if (win && t.kind === 'trip') { const d = Math.max(0, 1 - t.dmg / 45), tip = Math.round(t.pay * .15 * d * (t.hold / 100)), got = Math.round(t.pay * (.55 + .45 * d)) + tip; stars = t.dmg < 3 && t.hold > 70 ? 3 : t.dmg < 15 ? 2 : 1; S.money += got; S.trips++; S.carried += t.pax; S.rep = clamp(S.rep + (stars - 1.8) * .12, 1, 5); S.at = t.to; rows.push([T('যাত্রী', 'Passengers'), num(t.pax)], [T('ভেড়ানোর নিপুণতা', 'Berthing skill'), num(t.hold) + '%'], [T('ধাক্কার ক্ষতি', 'Damage'), num(t.dmg) + '%'], [T('আয়', 'Earned'), taka(got)]); }
  else if (win) { const rank = t.kind === 'race' ? 1 + t.rivals.filter(b => b.done).length : 0; stars = t.kind === 'race' ? clamp(4 - rank, 1, 3) : t.kind === 'rescue' ? (t.save.filter(s => s.got).length > 5 ? 3 : t.save.filter(s => s.got).length > 3 ? 2 : 1) : t.dmg < 3 && t.hold > 60 ? 3 : t.dmg < 15 ? 2 : 1; const got = Math.round(t.pay * [0, .4, .7, 1][stars]); S.money += got; S.stars[t.kind] = Math.max(S.stars[t.kind] || 0, stars); if (t.daily) S.daily = new Date().toDateString(); if (rank) rows.push([T('স্থান', 'Place'), num(rank)]); if (t.kind === 'rescue') rows.push([T('উদ্ধার', 'Rescued'), num(t.save.filter(s => s.got).length) + '/' + num(6)]); rows.push([T('সময়', 'Time'), mmss(t.t)], [T('ধাক্কার ক্ষতি', 'Damage'), num(t.dmg) + '%'], [T('পুরস্কার', 'Reward'), taka(got)]); }
  else S.rep = Math.max(1, S.rep - .05);
  m.hull = Math.max(m.hull, 5); store(); snd.ding(win); ui.result(win, win ? (t.kind === 'race' && stars < 3 ? T('রেস শেষ', 'Race finished') : T('শাবাশ, ক্যাপ্টেন!', 'Well done, Captain!')) : why, stars, rows, t.kind !== 'trip' || !win);
}
async function dockView() {
  busy(true); clearSave(); G.trip = null; if (env.wx === 'storm' || env.wx === 'fog') env.setWx('clear', true); const b = berthOf(S.at); await place(b.x, b.z, b.h, S.at === 'dhaka' ? routeTo('fatullah') : pathBetween(S.at, 'dhaka')); G.mode = 'dock'; G.paused = false; ui.dock(); busy(false);
}
const showTele = () => { document.querySelectorAll('#tele div').forEach(e => { const n = +(e as HTMLElement).dataset.n!; e.classList.toggle('on', n === G.tele || (n === -3 && G.tele === -2)); }); $('#bw') && ($('#bw').textContent = '×' + num(G.warp), $('#bw').classList.toggle('on', G.warp > 1), $('#ba').classList.toggle('on', G.auto), $('#bl').classList.toggle('on', G.lamp)); };
const setTele = (n: number) => { G.tele = clamp(n, -3, 3); showTele(); };
function setAuto(on: boolean) { const left = G.trip ? G.trip.end - G.s : 0; if (on && G.trip?.kind !== 'trip') return ui.toast(T('মিশনে নিজেই হাল ধরতে হবে।', 'In missions you must steer yourself.')); if (on && left < 1000) return ui.toast(T('ঘাট কাছে, এখন নিজে চালান।', 'The ghat is near. Steer yourself.')); G.auto = on; if (!on) G.warp = 1; else if (G.tele < 1) G.tele = 3; ui.toast(on ? T('সুকানি হাল ধরেছেন।', 'The helmsman has the wheel.') : T('হাল এখন আপনার হাতে।', 'You have the wheel.'), false, 1800); showTele(); }
const step3 = (d: number) => { const L = [-3, -1, 0, 1, 2, 3], i = L.indexOf(G.tele); setTele(L[clamp((i < 0 ? 2 : i) + d, 0, 5)]); };
const CAMS = [['পেছনের ক্যামেরা', 'Chase'], ['হুইলহাউস', 'Wheelhouse'], ['যাত্রী ডেক', 'Passenger deck'], ['সিনেমাটিক', 'Cinematic']];
ui.bind({
  depart: (i, r) => { depart(i, r).catch(failed); }, challenge: k => { challenge(k).catch(failed); }, menu: () => { G.mode = 'menu'; ui.menu(); }, dockView: () => { snd.start(); dockView().catch(failed); }, resume: () => { G.paused = false; }, quit: () => { if (G.trip?.kind === 'trip') { S.rep = Math.max(1, S.rep - .1); store(); } dockView().catch(failed); }, retry: () => G.trip!.again(),
  buy: id => { const m = SHIPS[id]; if (S.money < m.price) return; S.money -= m.price; S.fleet.push(own(id)); S.cur = S.fleet.length - 1; store(); swap(); snd.ding(); }, sail: i => { S.cur = i; store(); swap(); },
  up: k => { const c = { engine: 60000, hull: 45000, cabin: 55000 }[k] * (me().up[k] + 1); if (S.money >= c && me().up[k] < 3) { S.money -= c; me().up[k]++; store(); snd.ding(); } },
  fix: () => { const c = (100 - me().hull) * 450, k = Math.min(1, S.money / c); S.money -= c * k; me().hull += (100 - me().hull) * k; store(); ui.dock(); }, fuel: () => { const c = (100 - me().fuel) * 260, k = Math.min(1, S.money / c); S.money -= c * k; me().fuel += (100 - me().fuel) * k; store(); ui.dock(); },
  tele: n => { if (!G.auto || n < G.tele || true) setTele(n); }, wheel: v => { if (G.auto && v !== null && Math.abs(v) > .12) setAuto(false); wheelIn = v; }, horn: () => honk(), cam: () => { G.cam = (G.cam + 1) % CAMS.length; G.yaw = 0; G.pit = G.cam ? 0 : .2; ui.toast(T(CAMS[G.cam][0], CAMS[G.cam][1]), false, 1200); }, lamp: () => { G.lamp = !G.lamp; showTele(); }, auto: () => setAuto(!G.auto),
  warp: () => { if (G.trip?.kind !== 'trip') return ui.toast(T('মিশনে সময় দ্রুত করা যায় না।', 'Time cannot be sped up in missions.')); if (!G.auto) { setAuto(true); if (!G.auto) return; } G.warp = G.warp >= 16 ? 1 : G.warp * 2; showTele(); }, pause: () => { G.paused = true; if (!$('.veil')) ui.pause(G.trip?.kind !== 'trip'); }, berth: () => berth(), quality: () => setQ(), mute: () => snd.setMute(S.mute), wx: w => env.setWx(w, true),
  trips: () => Object.keys(GHATS).filter(k => k !== S.at).map(id => { const L = pathBetween(S.at, id).len; return { id, km: L / 1000, pay: pay(id), min: Math.max(1, Math.round(L / (topKn() * .514 * 3) / 60 / (L > 15000 ? 8 : 2) + 1.5)) }; }).sort((a, b) => a.km - b.km), pos: () => ({ x: G.x, z: G.z, a: G.a, path: G.trip ? G.trip.path : null }), wxNow: () => env.wx,
});
function swap() { const b = berthOf(S.at); takeShip(); const c = berthOf(S.at); G.x = c.x; G.z = c.z; G.a = b.h; }
let lastHonk = 0; function honk() { snd.start(); const n = performance.now(); if (n - lastHonk < 900) return; lastHonk = n; snd.horn(1, 1.12 - ship.L / 420, 1.1); for (const b of traffic.list) if (!b.id && Math.hypot(b.x - G.x, b.z - G.z) < 420) { const l = -(b.x - G.x) * Math.sin(G.a) + (b.z - G.z) * Math.cos(G.a); if (Math.abs(l) < 50) b.want += Math.sign(l || 1) * 22 * Math.sign(Math.cos(G.a - traffic.path!.at(b.s).a)); } }
function berth() { if (!G.dockable || G.mode !== 'sail') return; const t = G.trip!, b = berthOf(t.to), h = Math.cos(wrap(G.a - b.h)) >= 0 ? b.h : b.h + Math.PI; t.hold = Math.round(clamp(100 - Math.max(0, Math.abs(G.kn) - 1) * 14 - Math.abs(wrap(G.a - h)) * 70 - t.dmg * 1.5, 5, 100)); G.mode = 'berth'; G.tw = 0; const gl = t.path.at(t.path.len); void gl; const g = b.g, al = clamp((G.x - g.x) * g.nz - (G.z - g.z) * g.nx, t.to === 'dhaka' ? 60 : -30, t.to === 'dhaka' ? 140 : 30), q = local(g, al, b.out); G.from = { x: G.x, z: G.z, a: G.a }; berthTo = { ...q, a: G.a + wrap(h - G.a) }; snd.ding(); setTele(0); $('#dockb').hidden = true; }
let berthTo = { x: 0, z: 0, a: 0 };
function hurt(v: number, msg: string) { const t = G.trip; if (G.mode !== 'sail' || !t) return; const d = clamp(v, .5, 22) * (1 - me().up.hull * .22) * (t.roof ? 1.35 : 1); me().hull = Math.max(0, me().hull - d); t.dmg += d; G.shake = Math.min(1.2, .25 + v * .1); snd.bump(v); if (performance.now() - hurtAt > 1500) { ui.toast(msg, true); navigator.vibrate?.(120); } hurtAt = performance.now(); if (G.warp > 1) { G.warp = 1; showTele(); } if (me().hull <= 0) finish(false, T('লঞ্চে পানি উঠেছে। উদ্ধারকারী জাহাজ আপনাকে ঘাটে নিয়ে যাচ্ছে।', 'She is taking water. A rescue ship is towing you back.')); }
let hurtAt = 0, agr = 0;
// ---- simulation
function sim(dt: number) {
  const t = G.trip!, L = ship.L, k = GSf(G.kn); t.t += dt;
  if (t.kind === 'race' && t.hold > 0) { const a = Math.ceil(t.hold - .5); t.hold -= dt; const e = $('#count'); e.hidden = t.hold <= 0; e.textContent = a > 0 ? num(a) : T('চলো!', 'Go!'); for (const b of t.rivals) b.s -= b.v * dt; if (t.hold > .5) return; }
  // helm: keys, wheel or helmsman
  let want = 0, ease = 1; const wide = 1 - clamp(Math.abs(G.rud) * 1.4, 0, 1); if (G.auto) { const ahead = G.s + 80 + Math.abs(G.kn) * k * 2.6, p = t.path.at(ahead), off = clamp((G.clear - 75) * .3, 0, 40) * wide * t.path.open(ahead), tx = p.x - Math.sin(p.a) * off, tz = p.z + Math.cos(p.a) * off; want = clamp(wrap(Math.atan2(tz - G.z, tx - G.x) - G.a) * 2.8, -1, 1);
    let bend = 0; const h0 = t.path.at(G.s).a; for (let d = 80; d < 480; d += 80) bend = Math.max(bend, Math.abs(wrap(t.path.at(G.s + d).a - h0))); ease = clamp(1.22 - bend * .8, .26, 1); } else if (wheelIn !== null) want = wheelIn; else want = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  G.helm += clamp(want - G.helm, -dt * 2.6, dt * 2.6); G.rud += (G.helm - G.rud) * Math.min(1, dt * 2.4);
  const tgt = ease * G.tele / 3 * topKn() * (G.tele < 0 ? .5 : 1), opp = Math.sign(tgt) !== Math.sign(G.kn) && Math.abs(G.kn) > .3; G.kn += (tgt - G.kn) * (1 - Math.exp(-dt / (opp ? 4.2 : G.tele ? 6.5 : 9)));
  const flow = clamp(Math.abs(G.kn) / 4.5, 0, 1), wash = G.tele > 0 ? .3 * (1 - flow) * G.tele / 3 + .06 : 0, yr = G.rud * (flow * Math.sign(G.kn || 1) * .098 + wash * .13) * (80 / (L + 12)); G.a = wrap(G.a + yr * dt);
  const v = G.kn * .514 * k; G.lat += (yr * v * -.35 - G.lat) * Math.min(1, dt); const wind = env.wind > .7 ? (env.wind - .7) * 2.2 : 0;
  G.x += (Math.cos(G.a) * v - Math.sin(G.a) * G.lat + wind * .6) * dt; G.z += (Math.sin(G.a) * v + Math.cos(G.a) * G.lat + wind * .3) * dt;
  me().fuel = Math.max(0, me().fuel - Math.abs(v) * dt / 1000 * .2 * (.4 + Math.abs(G.tele) / 5));
  env.time = (env.time + dt * k / 3600 * (t.kind === 'trip' ? 1 : 0)) % 24;
  // banks and chars
  const c = Math.cos(G.a), s = Math.sin(G.a); for (const [f, l] of [[.46, 0], [.2, .5], [.2, -.5], [-.3, .5], [-.3, -.5], [-.48, 0]]) { const px = G.x + c * f * L - s * l * ship.B, pz = G.z + s * f * L + c * l * ship.B, w = geo.water(px, pz); if (w < .5) { const e = 25, gx = geo.water(px + e, pz) - geo.water(px - e, pz), gz = geo.water(px, pz + e) - geo.water(px, pz - e), n = Math.hypot(gx, gz) || 1, m = (.5 - w) * 9 * dt + .4 * dt; G.x += gx / n * m * 2; G.z += gz / n * m * 2; const sp = Math.abs(G.kn); if (sp > 2.2 && performance.now() - hurtAt > 700) hurt(sp * .7, T('চরে ঠেকেছে! পেছনে চালিয়ে নামুন।', 'Aground! Go astern to back off.')); G.kn *= Math.exp(-dt * 2.6); agr += dt; if (G.auto && agr > 9) { agr = 0; setAuto(false); } } }
  agr = Math.max(0, agr - dt * .5);
  // pontoons and moored launches
  for (const g of ghats.values()) { const rx = G.x - g.x, rz = G.z - g.z; if (Math.abs(rx) + Math.abs(rz) > 480) continue; for (const f of [.45, 0, -.45]) { const px = rx + c * f * L, pz = rz + s * f * L, al = px * g.nz - pz * g.nx, out = px * g.nx + pz * g.nz, rel = Math.abs(Math.sin(G.a + Math.atan2(-g.nz, g.nx) + 0)), lim = (g.id === 'dhaka' && al < 33 && al > -170 ? 118 : 20.8) + (f ? ship.B * .28 : ship.B * .5); void rel; if (Math.abs(al) < g.len + 6 && out < lim && out > lim - 26) { const push = lim - out; G.x += g.nx * push * .6; G.z += g.nz * push * .6; const into = Math.abs((c * g.nx + s * g.nz) * v); if (into > .9 && performance.now() - hurtAt > 700) hurt(into * 2, lim > 80 ? T('নোঙর করা লঞ্চে ধাক্কা!', 'You hit a moored launch!') : T('পন্টুনে ধাক্কা লেগেছে!', 'You hit the pontoon!')); G.kn *= Math.exp(-dt * (.6 + into)); } } }
  for (const sp of spans.values()) for (const p of sp.piers) { const dx = p.x - G.x, dz = p.z - G.z, f = dx * c + dz * s, l = -dx * s + dz * c; if (Math.abs(f) < L / 2 + 3 && Math.abs(l) < ship.B / 2 + 3) { if (performance.now() - hurtAt > 700) hurt(2 + Math.abs(G.kn), T('সেতুর পিলারে ধাক্কা!', 'You hit a bridge pier!')); const m = (ship.B / 2 + 3 - Math.abs(l)) * Math.sign(l || 1); G.x += s * m * .5; G.z -= c * m * .5; G.kn *= .97; } }
  const h = traffic.hit({ x: G.x, z: G.z, a: G.a, L, B: ship.B }); if (h) { h.b.hit = 4; h.b.off += 0; if (G.auto) { h.b.hit = 6; } else { const w = h.b.kind === 'nouka' ? .5 : h.b.kind === 'trawler' ? .8 : 1.2; hurt((1 + Math.abs(G.kn) * .6) * w, T('নৌযানে ধাক্কা! আগে থেকে হর্ন দিন।', 'Collision! Sound your horn earlier.')); G.kn *= .75; const p = 4 * h.side; G.x += s * p; G.z -= c * p; } }
  const q = t.path.near(G.x, G.z, G.s); G.s = q.s; const left = t.end - G.s;
  if (t.kind === 'race') { for (const b of t.rivals) if (!b.done && b.s >= t.end) b.done = t.t; if (G.s >= t.end) return finish(true); }
  if (t.kind === 'rescue') { for (const r of t.save) if (!r.got && Math.hypot(r.x - G.x, r.z - G.z) < 62 + ship.L * .2 && Math.abs(G.kn) < 8) { r.got = true; r.m.visible = false; snd.ding(); const n = t.save.filter(o => o.got).length; ui.toast(T(`মাঝিরা উঠে এসেছে! ${num(n)}/${num(6)}`, `Boatmen aboard! ${n}/6`)); if (n === 6) return finish(true); } if (t.t > t.limit) return t.save.some(r => r.got) ? finish(true) : finish(false, T('সময় শেষ', 'Time is up')); return; }
  if (t.limit && t.t > t.limit) return finish(false, T('সময় শেষ', 'Time is up'));
  if (t.kind === 'trip' && left < 1500 && t.told < 1) { t.told = 1; if (G.auto) { G.auto = false; G.warp = 1; setTele(1); } ui.toast(T('সামনে ঘাট, ক্যাপ্টেন। হাল ধরুন, গতি কমান।', 'Ghat ahead, Captain. Take the wheel and slow down.')); snd.ding(); showTele(); }
  if (me().fuel <= 0 && t.told < 9) { t.told = 9; return finish(false, T('জ্বালানি শেষ। টাগবোট আপনাকে ঘাটে ফিরিয়ে এনেছে।', 'Out of fuel. A tug has brought you back.')); }
  const b = berthOf(t.to), rx = G.x - b.g.x, rz = G.z - b.g.z, al = rx * b.g.nz - rz * b.g.nx, out = rx * b.g.nx + rz * b.g.nz; G.dockable = t.kind !== 'race' && Math.abs(al - b.a) < (t.to === 'dhaka' ? 95 : 75) && out < b.out + 42 && out > 0 && Math.abs(G.kn) < 4 && t.t > 8;
}
// ---- camera
const cp = new THREE.Vector3(), ct = new THREE.Vector3(), tv = new THREE.Vector3(), cinP = new THREE.Vector3(); let snap = true, cinT = 0;
function camera(dt: number, time: number) {
  const px = G.x - O.x, pz = G.z - O.z, L = ship.L, c = Math.cos(G.a), s = Math.sin(G.a), y = ship.group.position.y; let fov = 52, k = 1 - Math.exp(-dt * 5);
  if (G.mode === 'menu' || G.mode === 'dock') { const b = berthOf(S.at).g, w = G.mode === 'menu' ? Math.sin(time * .05) * 24 : Math.sin(time * .07) * 12, dk = S.at === 'dhaka', q = local(b, dk ? (G.mode === 'menu' ? 150 : 215) + w : 120 + w, dk ? 165 : 100), l = local(b, dk ? (G.mode === 'menu' ? 0 : 40) : -8, dk ? 34 : 14); cp.set(q.x - O.x, 24 + (dk ? 8 : 0), q.z - O.z); ct.set(l.x - O.x, dk ? 11 : 7, l.z - O.z); if (G.mode === 'dock' && innerWidth > 560) { tv.subVectors(ct, cp).normalize(); ct.x -= tv.z * 40; ct.z += tv.x * 40; } if (snap) { cam.position.copy(cp); snap = false; } else cam.position.lerp(cp, k * .4); cam.lookAt(ct); }
  else if (G.cam === 0 || G.mode === 'berth' || G.mode === 'end') { const a = G.a + Math.PI + G.yaw, d = (L * .62 + 26) * G.zoom * (innerWidth < innerHeight ? 1.45 : 1), p = clamp(G.pit + .08, .04, 1.25); cp.set(px + Math.cos(a) * d * Math.cos(p), Math.max(2.4, ship.H * .72 + d * Math.sin(p)), pz + Math.sin(a) * d * Math.cos(p)); ct.set(px + c * L * .22, ship.H * .62, pz + s * L * .22); cam.position.copy(cp); cam.lookAt(ct); }
  else if (G.cam < 3) { const o = G.cam === 1 ? ship.bridge : ship.deckCam; tv.copy(o).applyMatrix4(ship.group.matrixWorld); cam.position.copy(tv); const a = G.a + G.yaw, p = -G.pit; ct.set(tv.x + Math.cos(a) * 50, tv.y + Math.tan(clamp(p, -1, 1)) * 50 - (G.cam === 1 ? 2 : 1), tv.z + Math.sin(a) * 50); cam.up.set(0, 1, 0); cam.lookAt(ct); fov = 62; }
  else { cinT -= dt * G.warp; const wx = cinP.x - G.x, wz = cinP.z - G.z; if (cinT < 0 || Math.hypot(wx, wz) > 330) { cinT = 14; const sd = Math.random() < .5 ? 1 : -1, f = 150, l = sd * (45 + Math.random() * 35); cinP.set(G.x + c * f - s * l, 3 + Math.random() * 16, G.z + s * f + c * l); } cam.position.set(cinP.x - O.x, cinP.y, cinP.z - O.z); ct.set(px, ship.H * .5, pz); cam.lookAt(ct); fov = 40; }
  if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 1.6); cam.position.x += Math.sin(time * 71) * G.shake * .5; cam.position.y += Math.sin(time * 83) * G.shake * .4; } void y;
  if (innerWidth < innerHeight) fov += 12; if (Math.abs(cam.fov - fov) > .1) { cam.fov = fov; cam.updateProjectionMatrix(); }
}
// ---- radar
const rb = document.createElement('canvas'); rb.width = rb.height = 56; const rbx = rb.getContext('2d')!, rim = rbx.createImageData(56, 56);
function radar() {
  const e = $('#radar') as HTMLCanvasElement; if (!e) return; const g = e.getContext('2d')!, RG = 1100, d = rim.data;
  for (let j = 0; j < 56; j++) for (let i = 0; i < 56; i++) { const w = geo.water(G.x + (i - 27.5) / 28 * RG, G.z + (j - 27.5) / 28 * RG), o = (j * 56 + i) * 4, t = clamp((w - .35) * 3.4, 0, 1); d[o] = 126 - 92 * t; d[o + 1] = 142 - 38 * t; d[o + 2] = 92 + 22 * t; d[o + 3] = 255; }
  rbx.putImageData(rim, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(rb, 0, 0, 112, 112); const X = (x: number) => 56 + (x - G.x) / RG * 56, Y = (z: number) => 56 + (z - G.z) / RG * 56, t = G.trip;
  if (t) { g.beginPath(); for (let s = G.s - 1300; s < G.s + 1500; s += 90) { if (s < 0 || s > t.path.len) continue; const p = t.path.at(s); g.lineTo(X(p.x), Y(p.z)); } g.strokeStyle = '#ffb81c'; g.lineWidth = 2; g.stroke(); for (const r of t.save) if (!r.got) { g.fillStyle = '#ffe14d'; g.beginPath(); g.arc(clamp(X(r.x), 8, 104), clamp(Y(r.z), 8, 104), 4, 0, 7); g.fill(); } const [x, z] = geo.W.ghats[t.to]; g.fillStyle = '#ff4b4b'; g.fillRect(X(x) - 4, Y(z) - 4, 8, 8); }
  for (const b of traffic.list) { if (Math.abs(b.x - G.x) > RG || Math.abs(b.z - G.z) > RG) continue; g.fillStyle = b.rival ? '#ff7a5c' : '#fff'; const r = b.id ? 2.4 : b.kind === 'bulk' ? 2 : 1.1; g.fillRect(X(b.x) - r, Y(b.z) - r, r * 2, r * 2); }
  g.save(); g.translate(56, 56); g.rotate(G.a); g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, 4.6); g.lineTo(-6, -4.6); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#0d2b2b'; g.lineWidth = 1.5; g.fill(); g.stroke(); g.restore();
}
const put = (id: string, v: string) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; };
function hud() {
  const t = G.trip; if (!t || !$('#radar')) return; const left = Math.max(0, t.end - G.s), rv = river(G.x, G.z); put('#kn', num(Math.abs(G.kn), 1)); put('#river', T(rv[0], rv[1]) + ', ' + clock(env.time));
  ($('#trip .bar i') as HTMLElement).style.width = clamp((G.s - t.start) / t.total, 0, 1) * 100 + '%'; put('#left', t.kind === 'rescue' ? `${num(t.save.filter(r => r.got).length)}/${num(6)} ${T('উদ্ধার', 'rescued')}` : `${num(left / 1000, 1)} ${T('কিমি বাকি', 'km to go')}`);
  put('#note', t.kind === 'race' ? `${T('স্থান', 'Place')} ${num(1 + t.rivals.filter(b => b.s > G.s).length)}/${num(1 + t.rivals.length)}` : t.limit ? `${T('সময়', 'Time')} ${mmss(t.limit - t.t)}` : `${T('হাল', 'Hull')} ${num(me().hull)}%  ${T('জ্বালানি', 'Fuel')} ${num(me().fuel)}%`);
  $('#dockb').hidden = !G.dockable || G.mode !== 'sail';
  let ax: number, az: number; const nr = t.save.filter(r => !r.got).sort((a, b) => Math.hypot(a.x - G.x, a.z - G.z) - Math.hypot(b.x - G.x, b.z - G.z))[0]; if (nr) { ax = nr.x; az = nr.z; } else if (left < 350) { const b = berthOf(t.to); ax = b.x; az = b.z; } else { const p = t.path.at(G.s + 320); ax = p.x; az = p.z; }
  const ar = $('#arrow'), view = Math.atan2(ct.z - cam.position.z, ct.x - cam.position.x); ar.style.transform = `rotate(${wrap(Math.atan2(az - G.z, ax - G.x) - view)}rad)`; $('#wg').setAttribute('transform', `rotate(${G.helm * 109})`);
}
// ---- quality: effects and detail go first, sharpness last
let tier = 2, dprK = 1; const cap = Math.min(devicePixelRatio || 1, 2.25);
const TIERS = [{ r: 1700, n: 200, sh: 0, dpr: 1.1, hi: 0, tr: .55, l: 2 }, { r: 2500, n: 260, sh: 0, dpr: 1.4, hi: 1, tr: .8, l: 3 }, { r: 3000, n: 330, sh: 1024, dpr: 1.75, hi: 1, tr: 1, l: 4 }, { r: 3800, n: 400, sh: 2048, dpr: 2.25, hi: 1, tr: 1, l: 5 }];
function setTier(n: number) {
  tier = clamp(n, 0, 3); const q = TIERS[tier]; props.radius = q.r; props.nearR = q.n; traffic.density = q.tr; traffic.launches = q.l; const wm = water.material as THREE.ShaderMaterial; if (!!wm.defines.HI !== !!q.hi) { if (q.hi) wm.defines.HI = 1; else delete wm.defines.HI; wm.needsUpdate = true; }
  if (R.shadowMap.enabled !== !!q.sh) { R.shadowMap.enabled = !!q.sh; scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material; if (m) m.needsUpdate = true; }); } env.sun.castShadow = !!q.sh; if (q.sh && env.sun.shadow.mapSize.x !== q.sh) { env.sun.shadow.map?.dispose(); env.sun.shadow.map = null; env.sun.shadow.mapSize.set(q.sh, q.sh); } size();
}
function setQ() { dprK = 1; gov.lock = 0; gov.fails = 0; setTier(S.q === 'low' ? 0 : S.q === 'med' ? 1 : S.q === 'high' ? 3 : touch ? 1 : 2); props.reset(); }
function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.max(.7, Math.min(cap, TIERS[tier].dpr) * dprK)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', size);
{ const s = env.sun.shadow, c = s.camera; c.left = c.bottom = -75; c.right = c.top = 75; c.near = 10; c.far = 420; s.bias = -.0006; s.normalBias = .12; }
const gov = { t: 0, n: 0, slow: 0, good: 0, lock: 0, fails: 0 };
function govern(ms: number) {
  if (ms > 250 || document.hidden) { gov.t = gov.n = 0; return; } gov.t += ms; if (++gov.n < 75) return; const a = gov.t / gov.n; gov.t = gov.n = 0; Q.ms = a; if (S.q !== 'auto') return;
  if (a > 20.5) { gov.good = 0; if (++gov.slow >= 2) { gov.slow = 0; gov.fails++; if (tier > 0) setTier(tier - 1); else if (a > 27 && dprK > .7) { dprK *= .88; size(); } } } else { gov.slow = 0; if (a < 17.4 && ++gov.good > 14 && gov.fails < 1 && tier < 3) { gov.good = 0; setTier(tier + 1); } }
}
// ---- main loop
const Q = { ms: 16, frames: 0 }; let last = 0, slowT = 0, hudT = 0, clockT = 0;
function frame(now: number) {
  requestAnimationFrame(frame); const raw = now - last; last = now; const dt = Math.min(.05, raw / 1000); govern(raw); step(dt); R.render(scene, cam); Q.frames++;
}
function step(dt: number) {
  clockT += dt; const run = !G.paused; let sdt = run ? dt * (G.mode === 'sail' ? G.warp : 1) : 0;
  if (geo.loading()) sdt = 0; // never sail off the map while tiles arrive
  if (G.mode === 'sail' && sdt) { let r = sdt; while (r > 1e-5 && G.mode === 'sail') { const h = Math.min(.034, r); sim(h); r -= h; } }
  if (G.mode === 'berth' && run) { G.tw = Math.min(1, G.tw + dt / 3.4); const k = G.tw * G.tw * (3 - 2 * G.tw); G.x = G.from.x + (berthTo.x - G.x + G.x - G.from.x) * k; G.z = G.from.z + (berthTo.z - G.from.z) * k; G.a = G.from.a + (berthTo.a - G.from.a) * k; G.kn *= .97; if (G.tw >= 1) finish(true); }
  if (geo.follow(G.x, G.z)) props.reset(); const v = G.kn * .514 * GSf(G.kn); if (Math.abs(v) > 2) geo.prefetch(G.x + Math.cos(G.a) * 5200, G.z + Math.sin(G.a) * 5200);
  if (Math.hypot(G.x - O.x, G.z - O.z) > 1500) O.set(Math.round(G.x / 500) * 500, 0, Math.round(G.z / 500) * 500);
  if ((slowT -= dt) < 0) { slowT = .5; near(); G.clear = Math.min(geo.ray(G.x, G.z, G.a + 1.57, 260, 15), geo.ray(G.x, G.z, G.a - 1.57, 260, 15)); if (traffic.path && G.mode !== 'end') traffic.fill(G.s, G.trip && G.trip.kind !== 'trip' ? [] : ids()); }
  env.update(sdt || dt * .4, cam.position, G.x, G.z); traffic.update(sdt, clockT, { x: G.x, z: G.z, a: G.a, s: G.s, L: ship.L, B: ship.B, kn: G.kn }, run && G.mode !== 'berth');
  const c = Math.cos(G.a), s = Math.sin(G.a), L = ship.L, w0 = wave(G.x + c * L * .4, G.z + s * L * .4), w1 = wave(G.x - c * L * .4, G.z - s * L * .4), a = wave(G.x - s * 8, G.z + c * 8), b = wave(G.x + s * 8, G.z - c * 8), g = ship.group;
  g.position.set(G.x - O.x, (w0 + w1) * .3, G.z - O.z); g.rotation.set((b - a) / 16 * .8 * (G.trip?.roof ? 1.8 : 1) + G.rud * Math.min(1, Math.abs(G.kn) / 10) * -.028 + Math.sin(clockT * .55) * .004, -G.a, (w0 - w1) / (L * .8) * .7, 'YXZ'); g.updateMatrixWorld();
  for (const m of moored) { const p = m.userData.p; m.position.set(p.x - O.x, Math.sin(clockT * .5 + p.x) * .06, p.z - O.z); m.visible = m.userData.id !== me().id; const f = Math.hypot(p.x - G.x, p.z - G.z) < 1400; for (const o of m.userData.far) o.visible = f; }
  for (const q of ghats.values()) { q.grp.position.set(q.x - O.x, 0, q.z - O.z); q.crowd.visible = Math.hypot(q.x - G.x, q.z - G.z) < 700; } for (const q of spans.values()) q.grp.position.set(q.b.x - O.x, 0, q.b.z - O.z);
  for (const r of G.trip?.save || []) { r.m.position.set(r.x - O.x, wave(r.x, r.z) - .1, r.z - O.z); r.m.rotation.set(Math.sin(clockT * 1.4 + r.x) * .22, r.x, Math.sin(clockT + r.z) * .12); }
  const k = clamp(Math.abs(G.kn) / 10, 0, 1); trail.tick(run ? sdt : 0); bow.visible = G.kn > 1; bow.setMatrixAt(0, new THREE.Matrix4().compose(tv.set(G.x - O.x, .05, G.z - O.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -G.a, 0)), new THREE.Vector3(L * .92, k, ship.B * 1.35))); bow.instanceMatrix.needsUpdate = true;
  camera(dt, clockT); land.update(cam.position.x + O.x, cam.position.z + O.z); water.position.set(cam.position.x, 0, cam.position.z); props.update(G.x, G.z);
  nightLevel(Math.max(env.night, env.wx === 'fog' || env.wx === 'storm' ? .55 : 0)); U.uShip.value.set(G.x - O.x, G.z - O.z, c, s);
  tv.copy(ship.lamp).applyMatrix4(g.matrixWorld); const la = G.a + (G.cam === 1 ? G.yaw : 0), lm = G.lamp ? 1 : 0; U.uLamp.value.set(tv.x, tv.y, tv.z, lm); U.uLampD.value.set(Math.cos(la), -.085, Math.sin(la)).normalize(); spot.position.copy(tv); spot.target.position.copy(tv).addScaledVector(U.uLampD.value, 60); spot.intensity = lm * 5200; spot.target.updateMatrixWorld();
  env.sun.target.position.set(G.x - O.x, 0, G.z - O.z); env.sun.position.copy(env.sun.target.position).addScaledVector(U.uSun.value, 210); env.sun.target.updateMatrixWorld();
  snd.tick(Math.abs(G.tele) / 3, Math.abs(G.kn), env.cur.rain, run && G.mode === 'sail'); if ((hudT -= dt) < 0) { hudT = .1; hud(); if (Math.random() < .5) radar(); }
}
// ---- input
const ptr = new Map<number, { x: number; y: number }>(); let pinch = 0;
cv.addEventListener('pointerdown', e => { snd.start(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; });
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) G.zoom = clamp(G.zoom * pinch / d, .5, 3); pinch = d; return; } G.yaw += dx * .005; G.pit = clamp(G.pit + dy * .004, G.cam ? -.6 : -.06, 1.1); });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { ptr.delete((e as PointerEvent).pointerId); pinch = 0; });
cv.addEventListener('wheel', e => { G.zoom = clamp(G.zoom * (1 + e.deltaY * .001), .5, 3); }, { passive: true });
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (G.mode !== 'sail') return; if (k === 'escape' || k === 'p') { if (!$('.veil')) { G.paused = true; ui.pause(G.trip?.kind !== 'trip'); } return; } if ($('.veil')) return; if (k.startsWith('arrow') || k === ' ') e.preventDefault(); if (e.repeat) return; if (G.auto && ['a', 'd', 'arrowleft', 'arrowright'].includes(k)) setAuto(false); keys.add(k); if (k === 'w' || k === 'arrowup') step3(1); if (k === 's' || k === 'arrowdown') step3(-1); if (k === ' ') setTele(0); if (k === 'h') honk(); if (k === 'c') $('#bc').click(); if (k === 'l') $('#bl').click(); if (k === 'g') $('#ba').click(); if (k === 't') $('#bw').click(); if (k === 'm') ui.map(); if (k === 'b') berth(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) { store(); if (G.mode === 'sail' && !G.paused) { G.paused = true; if (!$('.veil')) ui.pause(G.trip?.kind !== 'trip'); } } });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ui.toast(T('গ্রাফিক্স থেমে গেছে। পেজটি আবার খুলুন।', 'Graphics stopped. Please reload the page.'), true, 60000); });
env.onThunder = snd.thunder; traffic.onHonk = (d, p) => snd.horn(clamp(1 - d / 300, .1, .6), p, .9);
// ---- boot
(async () => {
  prog(15); await Promise.all([geo.init(), ...['800 40px "Baloo Da 2"', '700 40px "Baloo Da 2"', '600 20px "Hind Siliguri"', '500 20px "Hind Siliguri"'].map(f => document.fonts.load(f, 'লঞ্চ Aa').catch(() => []))]); prog(45);
  snd.setMute(S.mute); trail = new Trail(); if (!GHATS[S.at]) S.at = 'dhaka'; takeShip(); setQ(); const b = berthOf(S.at); const at = S.at; prog(60);
  await place(b.x, b.z, b.h, S.at === 'dhaka' ? routeTo('fatullah') : pathBetween(S.at, 'dhaka')); void at; prog(80); step(.016); G.mode = 'menu'; await R.compileAsync(scene, cam); step(.016); R.render(scene, cam); prog(100); ui.menu(); last = performance.now(); requestAnimationFrame(frame);
  const l = $('#load'); l.style.opacity = '0'; setTimeout(() => l.remove(), 650);
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js').catch(() => {});
})().catch(e => { console.error(e); $('#lt').textContent = 'গেম খোলা যায়নি। ইন্টারনেট দেখে পেজটি আবার খুলুন।'; });
(window as any).__g = { G, S, env, R, traffic, props, Q, geo, setTier, step, challenge, depart, dockView, cam, scene, draw: () => R.render(scene, cam), tier: () => tier, wheel: (v: number | null) => { wheelIn = v; } };
void pierList;
