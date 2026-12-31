import '@fontsource/hind-siliguri/bengali-500.css'; import '@fontsource/hind-siliguri/bengali-600.css'; import '@fontsource/hind-siliguri/latin-500.css'; import '@fontsource/hind-siliguri/latin-600.css';
import '@fontsource/baloo-da-2/bengali-700.css'; import '@fontsource/baloo-da-2/bengali-800.css'; import '@fontsource/baloo-da-2/latin-700.css'; import '@fontsource/baloo-da-2/latin-800.css';
import './style.css';
import * as THREE from 'three';
import * as geo from './geo';
import * as ui from './ui';
import * as snd from './audio';
import { Env, O, U, wave, waveTexture, type Wx } from './env';
import { makeWater, makeLand } from './ground';
import { shipMaterials, nightLevel, wakeGeo, boats, solidMat, type Ship } from './ship';
import { MIR, WakeSim, Mirror, reflectable, type Hull } from './wake';
import { Fx } from './fx';
import { Scenery, makeGhat, makeBridge, freeGroup, local, pierList, type Ghat, type Span } from './props';
import { Geo } from './mesh';
import { Cast, peopleNight, type Actor } from './people';
import { Avatar, inside } from './walk';
import { hull, box, meet, knock, mass, inertia, type Body, type Contact } from './collide';
import { Pip } from './pip';
import { guide } from './nav';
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
const simW = new WakeSim(R), mirror = new Mirror(R), fx = new Fx(scene); for (const l of [spot, env.sun, env.hemi]) l.layers.enable(1); reflectable(traffic.grp); traffic.wake.layers.disable(1);
/** Two stepped gangplanks and mooring ropes from the bow to the pontoon. */
const plankFor = (L: number, B: number) => { const g = new Geo(); for (const s of [1, -1]) { const x0 = L / 2 - 8, x1 = L / 2 + 3.2, z = s * B * .27, n = 9; for (let i = 0; i < n; i++) { const t = (i + .5) / n; g.box(x0 + (x1 - x0) * t, 3.75 - 2 * t, z, (x1 - x0) / n + .06, .14, 1.3, i % 2 ? '#9a6b3e' : '#8a5c33'); } for (const q of [-.62, .62]) { g.bar([x0, 4.75, z + q], [x1, 2.75, z + q], .035, '#d9c08a'); for (let i = 0; i <= 3; i++) { const t = i / 3; g.bar([x0 + (x1 - x0) * t, 3.75 - 2 * t, z + q], [x0 + (x1 - x0) * t, 4.75 - 2 * t, z + q], .03, '#d9c08a'); } } g.bar([L / 2 - 3, 4.4, s * B * .2], [L / 2 + 2.5, 2.1, s * (B * .5 + 5)], .05, '#cdbb8c'); } return g.done(); };
let myPlank: THREE.Mesh | null = null;
let lampTold = false; const beamM = new THREE.ShaderMaterial({ uniforms: { uK: { value: .1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `varying float vT,vE;void main(){vT=position.x/170.;vec4 m=modelViewMatrix*vec4(position,1.);vE=abs(dot(normalize(normalMatrix*normal),normalize(m.xyz)));gl_Position=projectionMatrix*m;}`, fragmentShader: `uniform float uK;varying float vT,vE;void main(){float a=(1.-vT)*(1.-vT)*smoothstep(0.,.012,vT)*vE*vE*uK;gl_FragColor=vec4(vec3(1.,.94,.78)*a,a);}` });
const beam = new THREE.Mesh(new THREE.CylinderGeometry(24, .35, 170, 28, 1, true).translate(0, 85, 0).rotateZ(-Math.PI / 2), beamM); beam.frustumCulled = false; beam.renderOrder = 7; beam.visible = false; scene.add(beam);
// ---- state
interface Stack { a0: number; a1: number; lim: number; ids: { id: string; al: number; out: number; flip: boolean }[] }
type Mode = 'menu' | 'dock' | 'sail' | 'berth' | 'end';
interface Trip { kind: string; to: string; from: string; path: geo.Path; title: string; pax: number; pay: number; roof: boolean; t: number; limit: number; dmg: number; start: number; end: number; total: number; daily: boolean; rivals: Boat[]; save: { x: number; z: number; m: THREE.Object3D; got: boolean }[]; hold: number; told: number; again: () => void }
const G = { mode: 'menu' as Mode, paused: false, x: 0, z: 0, a: 0, kn: 0, rud: 0, helm: 0, tele: 0, lat: 0, s: 0, auto: false, warp: 1, lamp: false, cam: 0, yaw: 0, pit: .2, zoom: 1, trip: null as Trip | null, ghost: 0, tw: 0, from: { x: 0, z: 0, a: 0 }, shake: 0, cast: 0 as number, spin: 0, heel: 0, heelV: 0, pitch: 0, pitchV: 0, la: 0, lp: .085, la1: 0, lp1: .085, dockable: false, clear: 100, clL: 260, clR: 260 };
let ship: Ship, ghats = new Map<string, Ghat>(), spans = new Map<number, Span>(), moored = new Map<string, { m: THREE.Group[]; st: Stack[] }>(), wheelIn: number | null = null; const keys = new Set<string>();
const paths = new Map<string, geo.Path>(), routeTo = (id: string) => { let p = paths.get(id); if (!p) paths.set(id, p = new geo.Path(geo.W.routes[id])); return p; };
function pathBetween(a: string, b: string): geo.Path {
  if (a === 'dhaka') return routeTo(b); const pa = routeTo(a); const rev: number[] = []; for (let i = pa.n - 1; i >= 0; i--) rev.push(pa.p[i * 2], pa.p[i * 2 + 1]); if (b === 'dhaka') return new geo.Path(rev);
  const pb = routeTo(b); for (let i = pa.n - 1, k = 0; i >= 0; i--, k++) { const q = pb.near(pa.p[i * 2], pa.p[i * 2 + 1]); if (q.d < 130) { const o = rev.slice(0, k * 2); let j = 0; while (j < pb.n && pb.s[j] <= q.s + 40) j++; if (!o.length) o.push(pa.p[pa.n * 2 - 2], pa.p[pa.n * 2 - 1]); for (j = Math.min(j, pb.n - 1); j < pb.n; j++) o.push(pb.p[j * 2], pb.p[j * 2 + 1]); return new geo.Path(o); } }
  return new geo.Path(rev);
}
const me = () => S.fleet[S.cur], mod = () => SHIPS[me().id], topKn = () => mod().kn * (1 + me().up.engine * .06), GSf = (k: number) => 1.6 + 1.4 * THREE.MathUtils.smoothstep(Math.abs(k), 3.5, 9);
const SLOT: Record<string, number> = { dhaka: 100, barishal: 28 }, ROOM: Record<string, number> = { dhaka: 318, fatullah: 190, patuakhali: 180 };
/** Launches lie bow-on to the quay, side by side. `piv` is how far out one swings before going in. */
const berthOf = (id: string) => { const [x, z, nx, nz] = geo.W.ghats[id], g = { x, z, nx, nz }, a = SLOT[id] || 0, L = ship.L, out = 21.3 + L / 2, room = ROOM[id] || 400, piv = Math.min(21 + maxLen(id) + L / 2 + 8, room - L / 2 - 6); return { ...local(g, a, out), g, a, out, piv, p: local(g, a, piv), h: Math.atan2(-nz, -nx) }; };
const maxLen = (id: string) => ROOM[id] < 250 ? 74 : 96;
/** The channel between two ghats, its ends led to the point off each quay where a launch swings. */
function sail(a: string, b: string): geo.Path {
  const p = pathBetween(a, b); let q = Array.from(p.p.slice(0, p.n * 2)); const end = (id: string, pts: number[]) => { const w = berthOf(id), g = w.g, out = (i: number) => (pts[i * 2] - g.x) * g.nx + (pts[i * 2 + 1] - g.z) * g.nz; let n = pts.length / 2, far = 0; while (n > 4 && far < 460) { const o = out(n - 1), al = Math.abs((pts[n * 2 - 2] - g.x) * g.nz - (pts[n * 2 - 1] - g.z) * g.nx); far = Math.hypot(o, al); if (o > w.piv - 4 && al > 90) break; n--; } const r = pts.slice(0, n * 2), lx = r[n * 2 - 2], lz = r[n * 2 - 1], d = Math.hypot(w.p.x - lx, w.p.z - lz), m = Math.max(1, Math.round(d / 40)); for (let i = 1; i <= m; i++) r.push(lx + (w.p.x - lx) * i / m, lz + (w.p.z - lz) * i / m); return r; };
  const flip = (v: number[]) => { const o: number[] = []; for (let i = v.length - 2; i >= 0; i -= 2) o.push(v[i], v[i + 1]); return o; }; q = end(b, q); q = flip(end(a, flip(q))); return new geo.Path(q);
}
/** Launches lying at a ghat, bows to the pontoon in a row either side of the player's slot: those of this route first. */
function lineup(id: string): Stack[] {
  const [x, z, nx, nz] = geo.W.ghats[id], g = { x, z, nx, nz }, cap = maxLen(id), all = Object.keys(SHIPS).filter(k => k !== me().id && SHIPS[k].L <= cap), h = Math.round(x) % 7, rot = (a: string[]) => a.map((_, i) => a[(i * 3 + h) % a.length]).filter((v, i, r) => r.indexOf(v) === i);
  let pick = id === 'dhaka' ? ['sundarban16', 'surovi7', 'manami', 'parabat18', 'kirtankhola10', 'farhan4', 'karnaphuli13', 'tasrif', 'adventure9', 'kuakata2', 'prince10', 'parabat12'].filter(k => k !== me().id && SHIPS[k]).slice(0, tier === 0 ? 5 : tier === 1 ? 8 : 11) : (() => { const own = all.filter(k => SHIPS[k].route === id).sort((p, q) => SHIPS[q].L - SHIPS[p].L), pass = all.filter(k => SHIPS[k].route !== id && geo.W.ghats[SHIPS[k].route][1] > z - 2000), rest = all.filter(k => !own.includes(k) && !pass.includes(k)); return [...new Set([...own, ...rot(pass), ...rot(rest)])].slice(0, tier === 0 ? 2 : GHATS[id].size + 2); })();
  const c0 = SLOT[id] || 0, st: Stack = { a0: c0, a1: c0, lim: 0, ids: [] }, edge = [c0 - ship.B / 2 - 9, c0 + ship.B / 2 + 9], fail = [0, 0];
  for (const s of pick) { const { L, B } = SHIPS[s]; for (const k of (id === 'dhaka' ? [st.ids.length % 4 === 3 ? 1 : 0, 0, 1] : [st.ids.length % 2, 1 - st.ids.length % 2])) { if (fail[k] > 1) continue; const sg = k ? 1 : -1, al = edge[k] + sg * (B / 2 + .5), out = 21.4 + L / 2 + (st.ids.length * 7 % 4) * .5; if (id === 'dhaka' && Math.abs(al) > 182) { fail[k] = 9; continue; } const wet = [-1, 0, 1].every(q => [28, 60, 21 + L].every(o => { const p = local(g, al + q * B / 2, o); return geo.water(p.x, p.z) > .53; })); if (!wet) { fail[k]++; continue; } st.ids.push({ id: s, al, out, flip: false }); edge[k] = al + sg * (B / 2 + .7); st.a0 = Math.min(st.a0, al - B / 2); st.a1 = Math.max(st.a1, al + B / 2); st.lim = Math.max(st.lim, 22 + L); break; } }
  return [st];
}
// ---- the player's launch, its crew and its wake
let cast: Cast, av: Avatar, strollers: { i: number; lane: number[]; s: number; v: number; ph: number }[] = [], trail: Trail;
/** Passengers strolling the galleries: up and down their own stretch, pausing at the ends. */
function stroll(t: number) { for (const p of strollers) { const [a, b, y, z] = p.lane, len = Math.min(b - a, 16 + (p.ph % 14)), x0 = a + (p.ph * 7 % Math.max(1, b - a - len)), T0 = len / p.v, rest = 5, u = (t + p.ph) % (2 * (T0 + rest)), go = u < T0 + rest, q = Math.min(1, (go ? u : u - T0 - rest) / T0), still = q >= 1, A = cast.list[p.i]; A.pose = still ? 'stand' : 'walk'; A.amp = p.v * 6.4; A.x = x0 + (go ? q : 1 - q) * len; A.y = y; A.z = p.s * z; A.rot = still ? p.s * Math.PI / 2 : go ? 0 : Math.PI; cast.put(p.i); } }
class Trail {
  n = 70; pts: { x: number; z: number; a: number; w: number; t: number }[] = []; mesh: THREE.Mesh; p: Float32Array; u: Float32Array;
  constructor() { const g = new THREE.BufferGeometry(); this.p = new Float32Array(this.n * 6); this.u = new Float32Array(this.n * 6); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('k', new THREE.BufferAttribute(this.u, 3).setUsage(THREE.DynamicDrawUsage)); const ix: number[] = []; for (let i = 0; i < this.n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U as any, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: `attribute vec3 k;varying vec3 vK;varying vec2 vP;uniform vec2 uOff;void main(){vK=k;vec4 w=modelMatrix*vec4(position,1.);vP=w.xz+uOff;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform sampler2D tN;uniform float uT,uTrail;uniform vec3 uAmb,uSunC;varying vec3 vK;varying vec2 vP;void main(){float n=texture2D(tN,vP/4.3+uT*.02).b*.55+texture2D(tN,vP/15.-uT*.01).b*.65;float e=abs(vK.x),age=vK.y;float a=(1.-smoothstep(.25,1.,e))*(1.-age)*(1.-age);a+=smoothstep(.55,.86,e)*(1.-smoothstep(.86,1.,e))*(1.-age)*.8;a*=smoothstep(.18+age*.5,.75+age*.4,n+.28*(1.-age))*vK.z;gl_FragColor=vec4(vec3(.92,.92,.86)*(uAmb*.85+uSunC*.32),min(a,.9)*mix(uTrail*smoothstep(.02,.3,vK.y),1.,step(.99,uTrail)));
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
  if (ship) ship.group.removeFromParent(); ship = pool.get(me().id); scene.add(ship.group); ship.group.userData.people = ship.people; reflectable(ship.group); ship.group.userData.me = true; ship.people.visible = true; for (const f of ship.far) f.visible = true;
  cast ||= new Cast(tier === 0 ? 60 : 110); av = new Avatar(ship.plan); av.look = 90 + (S.avatar || 0); const act: Actor[] = [{ pose: 'stand', x: av.x, y: av.y, z: av.z, rot: 0, look: av.look }, ...ship.actors]; strollers = []; for (let i = 0; i < 20; i++) { strollers.push({ i: act.length, lane: ship.lanes[i % ship.lanes.length], s: i % 2 ? 1 : -1, v: .6 + Math.random() * .6, ph: Math.random() * 400 }); act.push({ pose: 'walk', x: 0, y: 0, z: 0, rot: 0, look: [2, 105, 203, 6, 101, 208, 9][i % 7] + i }); }
  myPlank?.removeFromParent(); myPlank = new THREE.Mesh(plankFor(ship.L, ship.B), solidMat()); ship.group.add(myPlank); base = act; dressCast(); ship.group.add(cast.mesh);
  U.uShipD.value.set(ship.L / 2 * .93, ship.H / 2, ship.B / 2); U.uShipC.value.set(mod().hull);
}
// ---- world streaming
const covered = (x: number, z: number) => { const w = geo.N * geo.W.dx, h = geo.N * geo.W.dy; return !geo.loading() && x > geo.win.x + 600 && x < geo.win.x + w - 600 && z > geo.win.z + 600 && z < geo.win.z + h - 600; };
/** Full crowds are drawn only aboard the launches nearest the camera. */
function crowds() { const a = [...[...moored.values()].flatMap(e => e.m), ...traffic.list.filter(b => b.ship).map(b => b.ship!)].map(m => ({ m, d: m.visible ? m.position.distanceTo(cam.position) : 1e9 })).sort((p, q) => p.d - q.d); a.forEach((e, i) => { e.m.userData.people.visible = i < tier + 1 && e.d < 260; }); }
function near() {
  for (const id in geo.W.ghats) { const [x, z] = geo.W.ghats[id], d = Math.hypot(x - G.x, z - G.z), h = ghats.get(id); if (!h && d < 5200 && covered(x, z)) { const st = lineup(id), g = makeGhat(id, Math.min(0, ...st.map(s => s.a0 - 4)), Math.max(0, ...st.map(s => s.a1 + 4))); ghats.set(id, g); moored.set(id, { st, m: st.flatMap(s => s.ids.map((q, i) => { const c = pool.copy(q.id), p = local(g, q.al, q.out); c.userData.p = p; c.rotation.y = -Math.atan2(-g.nz, -g.nx); void i; c.add(new THREE.Mesh(plankFor(SHIPS[q.id].L, SHIPS[q.id].B), solidMat())); scene.add(reflectable(c)); return c; })) }); scene.add(reflectable(g.grp)); } else if (h && d > 7000) { freeGroup(h.grp); ghats.delete(id); moored.get(id)?.m.forEach(m => m.removeFromParent()); moored.delete(id); } }
  geo.W.bridges.forEach((b, i) => { const d = Math.hypot(b.x - G.x, b.z - G.z), h = spans.get(i); if (!h && d < 7500) { const s = makeBridge(b); spans.set(i, s); scene.add(reflectable(s.grp)); } else if (h && d > 9000) { freeGroup(h.grp); spans.delete(i); } });
}
async function place(x: number, z: number, a: number, path: geo.Path | null) {
  G.spin = G.heel = G.heelV = G.pitch = G.pitchV = 0; touched = new Map(); scrapeT = 0; G.x = x; G.z = z; G.a = a; G.kn = G.rud = G.helm = G.lat = 0; G.tele = 0; G.dockable = false; G.auto = false; G.warp = 1; G.lamp = false; G.la = G.la1 = 0; G.lp = G.lp1 = .085; G.cast = 0; wheelIn = null; G.yaw = 0; G.pit = .2; trail.pts = [];
  O.set(Math.round(x / 500) * 500, 0, Math.round(z / 500) * 500); await geo.goto(x, z); props.reset(); props.update(x, z, true); near();
  traffic.setPath(path); if (path) { G.s = path.near(x, z).s; traffic.fill(G.s, ids(), true); }
}
const ids = () => { const t = G.trip, all = Object.keys(SHIPS).filter(k => k !== me().id); if (!t || t.kind !== 'trip') return all.slice(0, 7); const d = t.to === 'dhaka' ? t.from : t.to; const r = all.filter(k => SHIPS[k].route === d), s = all.filter(k => SHIPS[k].route !== d); return [...r, ...r, ...s].slice(0, 8); };
// ---- trips and missions
const pay = (id: string) => { const m = mod(), km = pathBetween(S.at, id).len / 1000, load = .55 + S.rep * .08; return Math.round((m.cap * load * km * 1.15 + m.cabin * load * km * 5.5) * (1 + me().up.cabin * .08) / 10) * 10; };
const mk = (o: Partial<Trip> & { path: geo.Path; to: string; title: string }): Trip => ({ kind: 'trip', from: S.at, pax: 0, pay: 0, roof: false, t: 0, limit: 0, dmg: 0, start: 0, end: o.path.len, total: o.path.len, daily: false, rivals: [], save: [], hold: 0, told: 0, again: () => {}, ...o });
async function begin(t: Trip, x: number, z: number, a: number) {
  busy(true); G.trip = t; clearSave(); await place(x, z, a, t.path); G.mode = 'sail'; G.paused = false; ui.hud(t.title, touch); G.cam = -1; setCam(0, true); blend = 0; G.zoom = 1; busy(false); t.start = G.s; t.total = t.end - t.start; showTele();
  if (!S.seen) { G.paused = true; ui.help(); }
}
const clearSave = () => { for (const s of G.trip?.save || []) s.m.removeFromParent(); };
function busy(b: boolean) { let e = $('#busy'); if (b && !e) { e = document.createElement('div'); e.id = 'busy'; e.className = 'veil'; e.style.position = 'fixed'; e.innerHTML = `<h2>${T('নদী সাজানো হচ্ছে…', 'Preparing the river…')}</h2>`; document.body.append(e); } else if (!b) e?.remove(); }
const failed = (e: unknown) => { console.error(e); busy(false); ui.toast(T('মানচিত্র আনা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'The map did not load. Check your connection and try again.'), true, 6000); };
async function depart(id: string, roof: boolean) {
  const m = me(), path = sail(S.at, id), km = path.len / 1000, need = km * .22; if (m.hull < 15) return ui.toast(T('হাল খুব খারাপ। আগে মেরামত করুন।', 'The hull is too damaged. Repair first.'), true); if (m.fuel < need) return ui.toast(T(`এই পথে ${num(need)}% জ্বালানি লাগবে। আগে জ্বালানি নিন।`, `This trip needs ${num(need)}% fuel. Fill up first.`), true);
  const b = berthOf(S.at), p = pay(id) * (roof ? 1.3 : 1), M = mod(), pax = Math.round((M.cap + M.cabin * 2) * (.55 + S.rep * .08) * (roof ? 1.3 : 1));
  await begin(mk({ to: id, path, title: T(GHATS[id].bn, GHATS[id].en), pay: Math.round(p), pax, roof, again: () => depart(id, roof) }), b.x, b.z, b.h); G.cast = 1; G.s = 0; castOff = { ...b, id: S.at }; snd.horn(1, 1, 1.4);
  ui.toast(T(`${num(pax)} জন যাত্রী উঠেছে। টেলিগ্রাফ চালালেই লঞ্চ পেছনে সরে ঘাট ছাড়বে।`, `${num(pax)} passengers aboard. Work the telegraph and she backs off the quay.`));
}
async function challenge(k: string) {
  const daily = k.startsWith('daily:'), id = k.replace('daily:', ''), q = ui.MISSIONS.find(m => m.id === id)!, base = { daily, pay: q.pay * (daily ? 2 : 1), kind: id, title: T(q.bn, q.en), again: () => challenge(k).catch(failed), pax: 60 };
  if (id === 'berth') { const p = sail('fatullah', 'dhaka'), a = p.at(p.len - 1050); env.setWx('clear', true); env.time = 17.1; await begin(mk({ ...base, path: p, to: 'dhaka', limit: 300 }), a.x, a.z, a.a); ui.toast(T('সদরঘাট সামনে। ধীরে গিয়ে সারি করা লঞ্চগুলোর পেছনে থামুন, তারপর ভিড়ুন।', 'Sadarghat ahead. Stop off the sterns of the moored launches, then berth.')); }
  if (id === 'race') { const p = routeTo('fatullah'), a = p.at(3300); env.setWx('clear', true); env.time = 7.2; const t = mk({ ...base, path: p, to: 'fatullah', end: 9000, hold: 3.5 }); await begin(t, a.x, a.z, a.a); traffic.list.filter(b => b.id || Math.abs(b.off) < 60).forEach(b => { b.ship?.removeFromParent(); }); traffic.list = traffic.list.filter(b => !(b.id || Math.abs(b.off) < 60)); ['bogdadia7', 'adventure9', 'yad1'].filter(i => i !== me().id).forEach((i, n) => { const b = traffic.spawn('launch', G.s + 20 + n * 75, i, 1); if (b) { b.rival = true; b.off = b.want = [-34, 34, -30][n]; b.v = topKn() * .514 * 3 * [.9, .95, .99][n]; t.rivals.push(b); } }); }
  if (id === 'fog') { const p = sail('dhaka', 'munshiganj'), a = p.at(p.len - 3900); env.setWx('fog', true); env.time = 5.5; await begin(mk({ ...base, path: p, to: 'munshiganj', limit: 480 }), a.x, a.z, a.a); G.lamp = true; ui.pad(0, G.lp1, true); showTele(); ui.toast(T('ঘন কুয়াশা। রাডার দেখে চলুন, মাঝে মাঝে হর্ন দিন।', 'Thick fog. Steer by radar and sound your horn.')); }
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
  busy(true); clearSave(); G.trip = null; setCam(0, true); if (env.wx === 'storm' || env.wx === 'fog') env.setWx('clear', true); const b = berthOf(S.at); await place(b.x, b.z, b.h, S.at === 'dhaka' ? sail('dhaka', 'fatullah') : sail(S.at, 'dhaka')); G.mode = 'dock'; G.paused = false; ui.dock(); busy(false);
}
queueMicrotask(() => ui.onPick(n => { setCam(n); if (!n) setAuto(false); }));
const showTele = () => { document.querySelectorAll('#tele div').forEach(e => { const n = +(e as HTMLElement).dataset.n!; e.classList.toggle('on', n === G.tele || (n === -3 && G.tele === -2)); }); $('#bw') && ($('#bw').textContent = '×' + num(G.warp), $('#bw').classList.toggle('on', G.warp > 1), $('#ba').classList.toggle('on', G.auto), $('#bl').classList.toggle('on', G.lamp)); };
const setTele = (n: number) => { G.tele = clamp(n, -3, 3); showTele(); };
function setAuto(on: boolean, hush = false) { const left = G.trip ? G.trip.end - G.s : 0; if (on && G.trip?.kind !== 'trip') return ui.toast(T('মিশনে নিজেই হাল ধরতে হবে।', 'In missions you must steer yourself.')); if (on && left < 1000 && !within()) return ui.toast(T('ঘাট কাছে, এখন নিজে চালান।', 'The ghat is near. Steer yourself.')); G.auto = on; if (!on) G.warp = 1; else { if (G.tele < 1) G.tele = 3; if (G.warp < 2) G.warp = left < 3000 ? 1 : within() ? 2 : 4; } if (!hush) ui.toast(on ? T('সুকানি হাল ধরেছেন।', 'The helmsman has the wheel.') : T('হাল এখন আপনার হাতে।', 'You have the wheel.'), false, 1800); showTele(); }
const step3 = (d: number) => { const L = [-3, -1, 0, 1, 2, 3], i = L.indexOf(G.tele); setTele(L[clamp((i < 0 ? 2 : i) + d, 0, 5)]); };
const CAMS: [string, string, string, string, number][] = [['পেছন থেকে', 'Chase', 'লঞ্চের পেছনে, চারপাশ ঘোরানো যায়', 'Behind the launch', 0], ['মাস্টার কেবিন', "Master's cabin", 'হুইলের পেছনে মাস্টারের পাশে', 'Beside the master at the wheel', 1], ['সামনের জানালা', 'Bridge window', 'মাস্টারের চোখে নদী', 'The river through his eyes', 0], ['যাত্রী ডেক', 'Passenger deck', 'ঝালমুড়ি, তাস আর আড্ডার মাঝে', 'Among the passengers', 1], ['বারান্দা', 'Gallery', 'রেলিংয়ের পাশে দাঁড়িয়ে', 'At the rail', 1], ['ছাদ', 'Roof', 'ছাদ থেকে পুরো নদী', 'Up on the roof', 1], ['ড্রোন', 'Drone', 'অনেক ওপর থেকে', 'High above', 0], ['সিনেমাটিক', 'Cinematic', 'নিজে নিজে বদলায়', 'Cuts by itself', 0], ['অ্যাভাটার', 'Avatar', 'নিজে হেঁটে লঞ্চ ঘুরুন', 'Walk around aboard', 1]];
const AV = 8, within = () => !!CAMS[G.cam][4]; let blend = 0; const bp0 = new THREE.Vector3(), bq0 = new THREE.Quaternion();
/** Choose a camera. Views inside the launch hand the wheel to the helmsman. */
function setCam(n: number, quiet = false) {
  if (CAMS[n][4] && n !== 1 && G.trip && G.trip.kind !== 'trip') { ui.toast(T('মিশনে নিজেকে চালাতে হয়, তাই এই ক্যামেরা শুধু যাত্রায় চলে।', 'You steer yourself in missions, so this view is for trips only.')); return; }
  if (n === G.cam) return; bp0.copy(cam.position); bq0.copy(cam.quaternion); blend = 1; G.cam = n; G.yaw = 0; G.pit = n === 0 ? .2 : n === 6 ? .9 : n === AV ? .12 : 0; G.zoom = 1; cinT = 0; cam.near = within() ? .22 : .5; cam.updateProjectionMatrix();
  if (within() && G.trip?.kind === 'trip' && G.mode === 'sail' && !G.auto) setAuto(true, true); if (n === AV) av.reset(); joy.x = joy.y = 0; document.body.classList.toggle('avatar', n === AV); $('#pip') && ($('#pip').hidden = n !== AV); dressCast(); if (!quiet) ui.toast(T(CAMS[n][0], CAMS[n][1]), false, 1200);
}
const joy = { x: 0, y: 0 };
function walkAvatar(dt: number, run: boolean) { const A = cast.list[0]; if (!A) return; if (G.cam === AV && run) { const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), ky = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0), jx = kx || joy.x, jy = ky || joy.y, c = Math.cos(G.yaw), s = Math.sin(G.yaw), sl = keys.has('shift') ? 1 : kx || ky ? .75 / Math.hypot(kx, ky) : 1; av.step(dt, (jy * c - jx * s) * sl, (jy * s + jx * c) * sl); } else av.moving = 0; A.pose = av.moving > .1 ? 'walk' : 'stand'; A.amp = 5 + av.moving * 5; if (A.pose === 'walk') { avPh += dt * A.amp; } A.ph = avPh - U.uT.value * A.amp; A.x = av.x; A.y = av.y; A.z = av.z; A.rot = av.rot; cast.put(0); if (G.cam === AV && !av.st && Math.round(av.y) !== castLv) dressCast(); }
let avPh = 0, base: Actor[] = [], castLv = -9;
/** From inside, everyone on this deck becomes a full moving person; from outside the light crowd mesh is enough. */
function dressCast() { const near = within(), y = !near ? 0 : G.cam === AV ? av.y : [ship.bridge, ship.cabin, ship.bridge, ship.hall, ship.deckCam, ship.roof][G.cam].y - 1.6, key = near ? Math.round(y) : -1; castLv = key; ship.people.visible = !near; const cx = G.cam === AV ? av.x : G.cam === 3 ? ship.hall.x : G.cam < 3 ? ship.cabin.x : ship.deckCam.x; cast.set(near ? [...base, ...ship.crowd.filter(p => Math.abs(p.y - y) < 1.6).sort((p, q) => Math.abs(p.x - cx) - Math.abs(q.x - cx))] : base); }
ui.bind({
  depart: (i, r) => { depart(i, r).catch(failed); }, challenge: k => { challenge(k).catch(failed); }, menu: () => { G.mode = 'menu'; ui.menu(); }, dockView: () => { snd.start(); dockView().catch(failed); }, resume: () => { G.paused = false; }, quit: () => { if (G.trip?.kind === 'trip') { S.rep = Math.max(1, S.rep - .1); store(); } dockView().catch(failed); }, retry: () => G.trip!.again(),
  buy: id => { const m = SHIPS[id]; if (S.money < m.price) return; S.money -= m.price; S.fleet.push(own(id)); S.cur = S.fleet.length - 1; store(); swap(); snd.ding(); }, sail: i => { S.cur = i; store(); swap(); },
  up: k => { const c = { engine: 60000, hull: 45000, cabin: 55000 }[k] * (me().up[k] + 1); if (S.money >= c && me().up[k] < 3) { S.money -= c; me().up[k]++; store(); snd.ding(); } },
  fix: () => { const c = (100 - me().hull) * 450, k = Math.min(1, S.money / c); S.money -= c * k; me().hull += (100 - me().hull) * k; store(); ui.dock(); }, fuel: () => { const c = (100 - me().fuel) * 260, k = Math.min(1, S.money / c); S.money -= c * k; me().fuel += (100 - me().fuel) * k; store(); ui.dock(); },
  tele: n => { if (!G.auto || n < G.tele || true) setTele(n); }, wheel: v => { if (G.auto && v !== null && Math.abs(v) > .12) setAuto(false); wheelIn = v; }, horn: () => honk(), cam: () => ui.cams(CAMS.map(c => ({ t: T(c[0], c[1]), d: T(c[2], c[3]) })), G.cam, setCam), joy: (x: number, y: number) => { joy.x = x; joy.y = y; }, hop: (d: number) => { if (!av.hop(d)) ui.toast(d > 0 ? T('এটাই সবচেয়ে ওপরের তলা।', 'This is the top.') : T('এটাই নিচের তলা।', 'This is the lowest deck.'), false, 1200); }, outfit: () => { S.avatar = ((S.avatar || 0) + 1) % 4; store(); av.look = 90 + S.avatar; cast.list[0].look = av.look; cast.put(0, true); }, lamp: () => { G.lamp = !G.lamp; showTele(); ui.pad(G.la1, G.lp1, G.lamp); if (G.lamp && !lampTold) { lampTold = true; ui.toast(T('চাকতি টেনে আলো ঘোরান। মাঝে আনতে দুবার চাপুন।', 'Drag the pad to aim the light. Double-tap to centre it.'), false, 4200); } }, aim: (a: number, p: number) => { G.la1 = a; G.lp1 = p; }, auto: () => setAuto(!G.auto),
  warp: () => { if (G.trip?.kind !== 'trip') return ui.toast(T('মিশনে সময় দ্রুত করা যায় না।', 'Time cannot be sped up in missions.')); if (!G.auto) { setAuto(true); if (!G.auto) return; } G.warp = G.warp >= 32 ? 1 : G.warp * 2; showTele(); }, pause: () => { G.paused = true; if (!$('.veil')) ui.pause(G.trip?.kind !== 'trip'); }, berth: () => berth(), quality: () => setQ(), mute: () => snd.setMute(S.mute), wx: w => env.setWx(w, true),
  trips: () => Object.keys(GHATS).filter(k => k !== S.at).map(id => { const L = pathBetween(S.at, id).len; return { id, km: L / 1000, pay: pay(id), min: Math.max(1, Math.round(L / (topKn() * .514 * 3) / 60 / (L > 15000 ? 8 : 2) + 1.5)) }; }).sort((a, b) => a.km - b.km), pos: () => ({ x: G.x, z: G.z, a: G.a, path: G.trip ? G.trip.path : null }), wxNow: () => env.wx,
});
function swap() { takeShip(); const c = berthOf(S.at); G.x = c.x; G.z = c.z; G.a = c.h; }
let lastHonk = 0; function honk() { snd.start(); const n = performance.now(); if (n - lastHonk < 900) return; lastHonk = n; snd.horn(1, 1.12 - ship.L / 420, 1.1); for (const b of traffic.list) if (!b.id && Math.hypot(b.x - G.x, b.z - G.z) < 420) { const l = -(b.x - G.x) * Math.sin(G.a) + (b.z - G.z) * Math.cos(G.a); if (Math.abs(l) < 50) b.want += Math.sign(l || 1) * 22 * Math.sign(Math.cos(G.a - traffic.path!.at(b.s).a)); } }
let castOff: ReturnType<typeof berthOf> & { id: string }; const easeIO = (v: number) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
function berth() { if (!G.dockable || G.mode !== 'sail') return; const t = G.trip!, b = berthOf(t.to), al = (G.x - b.g.x) * b.g.nz - (G.z - b.g.z) * b.g.nx, out = (G.x - b.g.x) * b.g.nx + (G.z - b.g.z) * b.g.nz; t.hold = Math.round(clamp(108 - Math.max(0, Math.abs(G.kn) - 1) * 14 - Math.hypot(al - b.a, (out - b.piv) * .6) * .5 - t.dmg * 1.5, 5, 100)); G.mode = 'berth'; G.tw = 0; G.auto = false; setCam(0, true); G.from = { x: G.x, z: G.z, a: G.a }; berthTo = { x: b.x, z: b.z, a: G.a + wrap(b.h - G.a) }; snd.ding(); setTele(0); $('#dockb').hidden = true; }
let berthTo = { x: 0, z: 0, a: 0 };
function hurt(v: number, msg: string, felt = false) { const t = G.trip; if (G.mode !== 'sail' || !t) return; const d = clamp(v, felt ? .1 : .5, 24) * (1 - me().up.hull * .22) * (t.roof ? 1.35 : 1); me().hull = Math.max(0, me().hull - d); t.dmg += d; if (!felt) { G.shake = Math.min(1.2, .25 + v * .1); snd.bump(v); snd.scrape(1); G.pitchV += .03; U.uJolt.value = Math.min(1, .2 + v * .1); fx.splash(G.x + Math.cos(G.a) * ship.L * .42, G.z + Math.sin(G.a) * ship.L * .42, 14, 1.6); } if (performance.now() - hurtAt > 1500) { ui.toast(msg, true); navigator.vibrate?.(120); } hurtAt = performance.now(); if (G.warp > 1) { G.warp = 1; showTele(); } if (me().hull <= 0) finish(false, T('লঞ্চে পানি উঠেছে। উদ্ধারকারী জাহাজ আপনাকে ঘাটে নিয়ে যাচ্ছে।', 'She is taking water. A rescue ship is towing you back.')); }
let hurtAt = 0, agr = 0, scrapeT = 0; const myPoly = new Float64Array(18), polys = new WeakMap<object, Float64Array>(); let touched = new Map<object, number>();
/** What a knock feels like: sev is the closing speed in knots, weighted by how heavy the other thing is. what: 0 boat, 1 ship, 2 pontoon, 3 pier. */
function crash(sev: number, what: number, c: Contact) {
  const lv = sev < 1 ? 0 : sev < 3.2 ? 1 : sev < 7 ? 2 : 3; snd.crunch(sev, what); fx.splash(c.x, c.z, 5 + Math.min(34, sev * 5) | 0, 1 + Math.min(3, sev * .4)); G.shake = Math.min(1.7, G.shake + .06 + sev * .13); U.uJolt.value = Math.min(1, .15 + sev * .12); navigator.vibrate?.(Math.min(260, 25 + sev * 28)); if (!lv) return;
  if (what) { G.kn *= 1 - Math.min(.55, sev * .075); G.pitchV += Math.min(.06, sev * .009); G.heelV += Math.sign(G.heelV || 1) * Math.min(.12, sev * .02); }
  const nm = [T('নৌকার গায়ে', 'against a boat'), T('অন্য জাহাজের গায়ে', 'against a ship'), T('পন্টুনে', 'on the pontoon'), T('সেতুর পিলারে', 'on the bridge pier')][what], ad = [T('হালকা ঘষা', 'Light scrape'), T('জোরে ধাক্কা', 'Hard knock'), T('প্রচণ্ড ধাক্কা!', 'Heavy collision!')][lv - 1]; hurt((sev - .8) * (what === 3 ? 1.6 : 1.1), S.lang === 'bn' ? `${nm} ${ad}` : `${ad} ${nm}`, true);
}
// ---- simulation
function sim(dt: number) {
  const t = G.trip!, L = ship.L, k = GSf(G.kn); t.t += dt;
  if (t.kind === 'race' && t.hold > 0) { const a = Math.ceil(t.hold - .5); t.hold -= dt; const e = $('#count'); e.hidden = t.hold <= 0; e.textContent = a > 0 ? num(a) : T('চলো!', 'Go!'); for (const b of t.rivals) b.s -= b.v * dt; if (t.hold > .5) return; }
  if (G.cast > 0) { // back straight out of the row, then swing to the channel
    if (!G.tele && !G.auto) return; G.cast = Math.max(0, G.cast - dt / 11); const u = 1 - G.cast, b = castOff, q = t.path.at(45), k = easeIO(u / .58), k2 = easeIO((u - .5) / .5); G.x = b.x + (b.p.x - b.x) * k + (q.x - b.p.x) * k2; G.z = b.z + (b.p.z - b.z) * k + (q.z - b.p.z) * k2; G.a = wrap(b.h + wrap(q.a - b.h) * easeIO((u - .42) / .58)); G.kn = u < .6 ? -4.5 * Math.sin(Math.PI * u / .6) : 5 * (u - .6) / .4; G.s = 45 * k2; G.lat = G.spin = 0; return; }
  // helm: keys, wheel or helmsman
  let want = 0, ease = 1; const wide = 1 - clamp(Math.abs(G.rud) * 1.4, 0, 1); if (G.auto) { const ahead = G.s + 80 + Math.abs(G.kn) * k * 2.6, p = t.path.at(ahead), off = clamp((G.clear - 75) * .3, 0, 40) * wide * t.path.open(ahead), tx = p.x - Math.sin(p.a) * off, tz = p.z + Math.cos(p.a) * off; want = clamp(wrap(Math.atan2(tz - G.z, tx - G.x) - G.a) * 2.8, -1, 1);
    let bend = 0; const h0 = t.path.at(G.s).a; for (let d = 80; d < 480; d += 80) bend = Math.max(bend, Math.abs(wrap(t.path.at(G.s + d).a - h0))); ease = clamp(1.22 - bend * .8, .26, 1); } else if (wheelIn !== null) want = wheelIn; else want = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  G.helm += clamp(want - G.helm, -dt * 2.6, dt * 2.6); G.rud += (G.helm - G.rud) * Math.min(1, dt * 2.4);
  const tgt = ease * G.tele / 3 * topKn() * (G.auto && t.told < 1 ? 1.3 : 1) * (G.tele < 0 ? .5 : 1), opp = Math.sign(tgt) !== Math.sign(G.kn) && Math.abs(G.kn) > .3; G.kn += (tgt - G.kn) * (1 - Math.exp(-dt / (opp ? 4.2 : G.tele ? 6.5 : 9)));
  const flow = clamp(Math.abs(G.kn) / 4.5, 0, 1), wash = G.tele > 0 ? .3 * (1 - flow) * G.tele / 3 + .06 : 0, yr = G.rud * (flow * Math.sign(G.kn || 1) * .098 + wash * .13) * (80 / (L + 12)); G.a = wrap(G.a + yr * dt);
  const v = G.kn * .514 * k; G.lat += (yr * v * -.35 - G.lat) * Math.min(1, dt); const wind = env.wind > .7 ? (env.wind - .7) * 2.2 : 0;
  G.x += (Math.cos(G.a) * v - Math.sin(G.a) * G.lat + wind * .6) * dt; G.z += (Math.sin(G.a) * v + Math.cos(G.a) * G.lat + wind * .3) * dt;
  me().fuel = Math.max(0, me().fuel - Math.abs(v) * dt / 1000 * .2 * (.4 + Math.abs(G.tele) / 5));
  env.time = (env.time + dt * k / 3600 * (t.kind === 'trip' ? 1 : 0)) % 24;
  // banks and chars
  const c = Math.cos(G.a), s = Math.sin(G.a); for (const [f, l] of [[.46, 0], [.2, .5], [.2, -.5], [-.3, .5], [-.3, -.5], [-.48, 0]]) { const px = G.x + c * f * L - s * l * ship.B, pz = G.z + s * f * L + c * l * ship.B, w = geo.water(px, pz); if (w < .5) { const e = 25, gx = geo.water(px + e, pz) - geo.water(px - e, pz), gz = geo.water(px, pz + e) - geo.water(px, pz - e), n = Math.hypot(gx, gz) || 1, m = (.5 - w) * 9 * dt + .4 * dt; G.x += gx / n * m * 2; G.z += gz / n * m * 2; const sp = Math.abs(G.kn); if (sp > 2.2 && performance.now() - hurtAt > 700) hurt(sp * .7, T('চরে ঠেকেছে! পেছনে চালিয়ে নামুন।', 'Aground! Go astern to back off.')); G.kn *= Math.exp(-dt * 2.6); agr += dt; if (G.auto && agr > 9) { agr = 0; setAuto(false); } } }
  agr = Math.max(0, agr - dt * .5);
  // real contact: outline against outline
  hull(G.x, G.z, G.a, L, ship.B, myPoly); const sy = Math.sin(G.a), cy = Math.cos(G.a), body: Body = { x: G.x, z: G.z, a: G.a, vx: cy * v - sy * G.lat, vz: sy * v + cy * G.lat, w: yr + G.spin, m: mass(L, ship.B), i: 0, poly: myPoly }; body.i = inertia(body.m, L); G.a = wrap(G.a + G.spin * dt); G.spin *= Math.exp(-dt * .8);
  const touch = (key: object, o: Body, what: number, soft = 1) => { const ct0 = meet(myPoly, o.poly); if (!ct0) return; const share = o.m === Infinity ? 1 : o.m / (o.m + body.m), bvx = body.vx, bvz = body.vz, bw = body.w; G.x += ct0.nx * ct0.depth * share; G.z += ct0.nz * ct0.depth * share; const vn = knock(body, o, ct0, what === 3 ? .1 : .18, what === 2 ? .3 : .12);
    const df = (body.vx - bvx) * cy + (body.vz - bvz) * sy, dl = -(body.vx - bvx) * sy + (body.vz - bvz) * cy; G.kn += df / (.514 * k); G.lat += dl; G.spin = clamp(G.spin + body.w - bw, -.3, .3); G.heelV += clamp(dl * .05, -.22, .22); G.pitchV += clamp(df * -.012, -.05, .05); if (o.m !== Infinity) { o.x -= ct0.nx * ct0.depth * (1 - share); o.z -= ct0.nz * ct0.depth * (1 - share); }
    const sev = vn / (.514 * k) * soft, last = touched.get(key) ?? -9; touched.set(key, t.t); const slide = Math.abs(-(body.vx - o.vx) * ct0.nz + (body.vz - o.vz) * ct0.nx); if (slide > 1.2 && t.t > scrapeT) { scrapeT = t.t + .35; snd.scrape(Math.min(1, slide / 9)); if (Math.random() < .6) fx.splash(ct0.x, ct0.z, 2, 1); }
    if (t.t - last > .8 && sev > .25) crash(sev * (.35 + .65 * share), what, ct0); };
  const FIX = (key: Float64Array, x: number, z: number): Body => ({ x, z, a: 0, vx: 0, vz: 0, w: 0, m: Infinity, i: Infinity, poly: key }), quick = G.auto && G.warp > 2;
  for (const g of ghats.values()) { if (Math.abs(G.x - g.x) + Math.abs(G.z - g.z) > 620) continue; const e = moored.get(g.id); let pp = polys.get(g); if (!pp) { const p = local(g, (g.lo + g.hi) / 2, 13.2); polys.set(g, pp = box(p.x, p.z, Math.atan2(-g.nx, g.nz), g.hi - g.lo, 14.8)); } touch(pp, FIX(pp, G.x + (pp[0] + pp[4]) / 2 - G.x, (pp[1] + pp[5]) / 2), 2);
    for (const m of e?.m || []) { const p = m.userData.p, q = SHIPS[m.userData.id]; if (!m.visible || Math.hypot(p.x - G.x, p.z - G.z) > (L + q.L) / 2) continue; let mp = polys.get(m); if (!mp) polys.set(m, mp = hull(p.x, p.z, -m.rotation.y, q.L, q.B)); const o = FIX(mp, p.x, p.z); touch(mp, o, 1); } }
  for (const sp of spans.values()) for (const p of sp.piers) { if (Math.hypot(p.x - G.x, p.z - G.z) > L / 2 + 14) continue; let pp = polys.get(p); if (!pp) polys.set(p, pp = box(p.x, p.z, sp.b.a, 6.2, (sp.b.rail ? 9 : 17) * .8)); touch(pp, FIX(pp, p.x, p.z), 3); }
  if (!quick) for (const b of traffic.list) { if (b.kind === 'kochu' || Math.hypot(b.x - G.x, b.z - G.z) > (L + b.L) / 2) continue; const bm = mass(b.L, b.B), ca = Math.cos(b.a), sa = Math.sin(b.a), o: Body = { x: b.x, z: b.z, a: b.a, vx: ca * b.v + b.kx, vz: sa * b.v + b.kz, w: b.w, m: bm, i: inertia(bm, b.L), poly: hull(b.x, b.z, b.a, b.L, b.B) }; const x0 = o.x, z0 = o.z, vx = o.vx, vz = o.vz; touch(b, o, b.id || b.kind === 'bulk' || b.kind === 'tanker' ? 1 : 0, G.auto ? .3 : 1); if (o.vx !== vx || o.vz !== vz || o.x !== x0) traffic.bump(b, o.vx - vx, o.vz - vz, o.w, o.x - x0, o.z - z0); }
  const q = t.path.near(G.x, G.z, G.s); G.s = q.s; const left = t.end - G.s;
  if (t.kind === 'race') { for (const b of t.rivals) if (!b.done && b.s >= t.end) b.done = t.t; if (G.s >= t.end) return finish(true); }
  if (t.kind === 'rescue') { for (const r of t.save) if (!r.got && Math.hypot(r.x - G.x, r.z - G.z) < 62 + ship.L * .2 && Math.abs(G.kn) < 8) { r.got = true; r.m.visible = false; snd.ding(); const n = t.save.filter(o => o.got).length; ui.toast(T(`মাঝিরা উঠে এসেছে! ${num(n)}/${num(6)}`, `Boatmen aboard! ${n}/6`)); if (n === 6) return finish(true); } if (t.t > t.limit) return t.save.some(r => r.got) ? finish(true) : finish(false, T('সময় শেষ', 'Time is up')); return; }
  if (t.limit && t.t > t.limit) return finish(false, T('সময় শেষ', 'Time is up'));
  if (t.kind === 'trip' && left < 1500 && t.told < 1) { t.told = 1; if (G.auto && within()) { G.warp = 1; ui.toast(T('সামনে ঘাট। মাস্টার লঞ্চ ভেড়াচ্ছেন।', 'Ghat ahead. The master is bringing her in.')); } else { if (G.auto) { G.auto = false; G.warp = 1; setTele(1); } ui.toast(T('সামনে ঘাট, ক্যাপ্টেন। হাল ধরুন, গতি কমান।', 'Ghat ahead, Captain. Take the wheel and slow down.')); } snd.ding(); showTele(); }
  if (me().fuel <= 0 && t.told < 9) { t.told = 9; return finish(false, T('জ্বালানি শেষ। টাগবোট আপনাকে ঘাটে ফিরিয়ে এনেছে।', 'Out of fuel. A tug has brought you back.')); }
  const b = berthOf(t.to), rx = G.x - b.g.x, rz = G.z - b.g.z, al = rx * b.g.nz - rz * b.g.nx, out = rx * b.g.nx + rz * b.g.nz; G.dockable = t.kind !== 'race' && Math.abs(al - b.a) < 85 && out < b.piv + 75 && out > b.out && Math.abs(G.kn) < 4 && t.t > 8;
  if (G.auto && t.told && t.kind === 'trip') { G.warp = 1; const n = left < 15 ? 0 : left < 330 ? 1 : 3; if (n !== G.tele) setTele(n); if (G.dockable && (left < 22 || Math.abs(G.kn) < .8)) berth(); } // the master berths her himself
}
// ---- camera
const cp = new THREE.Vector3(), ct = new THREE.Vector3(), tv = new THREE.Vector3(), cinP = new THREE.Vector3(), camS = new THREE.Vector3(); let snap = true, cinT = 0;
function camera(dt: number, time: number) {
  const px = G.x - O.x, pz = G.z - O.z, L = ship.L, c = Math.cos(G.a), s = Math.sin(G.a), y = ship.group.position.y; let fov = 52, k = 1 - Math.exp(-dt * 5);
  if (G.mode === 'menu' || G.mode === 'dock') { const bb = berthOf(S.at), b = bb.g, w = Math.sin(time * (G.mode === 'menu' ? .05 : .07)) * (G.mode === 'menu' ? 22 : 12), q = local(b, bb.a - 8 + w, bb.out + ship.L * .5 + 66), l = local(b, bb.a - 3, bb.out - 6); cp.set(q.x - O.x, 36, q.z - O.z); ct.set(l.x - O.x, 8, l.z - O.z); if (G.mode === 'dock' && innerWidth > 560) { tv.subVectors(ct, cp).normalize(); ct.x -= tv.z * 40; ct.z += tv.x * 40; } if (snap) { cam.position.copy(cp); snap = false; } else cam.position.lerp(cp, k * .4); cam.lookAt(ct); }
  else if (G.cam === 0 || G.mode === 'berth' || G.mode === 'end') { const a = G.a + Math.PI + G.yaw, d = (L * .62 + 26) * G.zoom * (innerWidth < innerHeight ? 1.45 : 1), p = clamp(G.pit + .08, .04, 1.25); cp.set(px + Math.cos(a) * d * Math.cos(p), Math.max(2.4, ship.H * .72 + d * Math.sin(p)), pz + Math.sin(a) * d * Math.cos(p)); ct.set(px + c * L * .22, ship.H * .62, pz + s * L * .22); cam.position.copy(cp); cam.lookAt(ct); }
  else if (G.cam === AV) { // over the avatar's shoulder; pinch in for his own eyes
    const own = G.zoom < .62, h = 1.5, d0 = 2.9 * clamp(G.zoom, .6, 2.2), p = clamp(G.pit, -.7, 1.1), cx = Math.cos(G.yaw), sx = Math.sin(G.yaw), lv = ship.plan.levels[av.lv], roofed = av.lv < ship.plan.levels.length - 1; let d = own ? 0 : d0; for (let q = .4; q < d0 && !own; q += .25) if (lv.cut.slice(0, roofed ? 9 : 1).some(o => inside(av.x - cx * q * Math.cos(p), av.z - sx * q * Math.cos(p), o))) { d = Math.max(.35, q - .3); break; }
    const sh = own ? 0 : .38, ey = av.y + h + Math.sin(p) * d + (own ? .06 : .12), oy = roofed ? Math.min(ey, av.y + 2.32) : Math.max(ey, av.y + .3); tv.set(av.x - cx * d * Math.cos(p) - sx * sh, oy, av.z - sx * d * Math.cos(p) + cx * sh); if (own) tv.set(av.x + cx * .16, av.y + 1.58, av.z + sx * .16); tv.applyMatrix4(ship.group.matrixWorld); camS.lerp(tv, 1); cam.position.copy(tv); ct.set(av.x + cx * 6 - sx * sh, av.y + h - Math.tan(p) * (6 + d * .2), av.z + sx * 6 + cx * sh).applyMatrix4(ship.group.matrixWorld); cam.lookAt(ct); fov = 64; }
  else if (G.cam === 6) { const a = G.a + Math.PI + G.yaw, d = (L * 1.9 + 60) * G.zoom, p = clamp(G.pit, .3, 1.4); cam.position.set(px + Math.cos(a) * d * Math.cos(p), Math.max(14, d * Math.sin(p)), pz + Math.sin(a) * d * Math.cos(p)); ct.set(px + c * L * .35, 0, pz + s * L * .35); cam.lookAt(ct); fov = 48; }
  else if (G.cam < 6) { const o = [ship.bridge, ship.cabin, ship.bridge, ship.hall, ship.deckCam, ship.roof][G.cam], base = G.cam === 3 ? .35 : G.cam === 5 ? -.12 : 0; tv.copy(o); tv.y += Math.sin(time * 1.1) * .012; tv.z += Math.sin(time * .7) * .015; tv.applyMatrix4(ship.group.matrixWorld); cam.position.copy(tv); const a = G.yaw + base, p = clamp(-G.pit, -1.2, 1.2) - (G.cam === 3 ? .16 : .04); ct.set(o.x + Math.cos(a) * 20 * Math.cos(p), o.y + Math.sin(p) * 20, o.z + Math.sin(a) * 20 * Math.cos(p)).applyMatrix4(ship.group.matrixWorld); cam.lookAt(ct); fov = clamp(64 * G.zoom, 28, 82); }
  else { cinT -= dt * G.warp; const wx = cinP.x - G.x, wz = cinP.z - G.z; if (cinT < 0 || Math.hypot(wx, wz) > 330) { cinT = 14; const sd = Math.random() < .5 ? 1 : -1, f = 150, l = sd * (45 + Math.random() * 35); cinP.set(G.x + c * f - s * l, 3 + Math.random() * 16, G.z + s * f + c * l); } cam.position.set(cinP.x - O.x, cinP.y, cinP.z - O.z); ct.set(px, ship.H * .5, pz); cam.lookAt(ct); fov = 40; }
  if (blend > 0) { blend = Math.max(0, blend - dt / .8); const e = blend * blend * (3 - 2 * blend); if (bp0.distanceTo(cam.position) < 400) { cam.position.lerp(bp0, e); cam.quaternion.slerp(bq0, e); } bp0.x += Math.cos(G.a) * 0; }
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
  for (const b of traffic.list) { if (b.kind === 'kochu' || Math.abs(b.x - G.x) > RG || Math.abs(b.z - G.z) > RG) continue; g.fillStyle = b.rival ? '#ff7a5c' : '#fff'; const r = b.id ? 2.4 : b.L > 50 ? 2 : 1.1; g.fillRect(X(b.x) - r, Y(b.z) - r, r * 2, r * 2); }
  g.save(); g.translate(56, 56); g.rotate(G.a); g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, 4.6); g.lineTo(-6, -4.6); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#0d2b2b'; g.lineWidth = 1.5; g.fill(); g.stroke(); g.restore();
}
const put = (id: string, v: string) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; };
function hud() {
  const t = G.trip; if (!t || !$('#radar')) return; const left = Math.max(0, t.end - G.s), rv = river(G.x, G.z); put('#kn', num(Math.abs(G.kn), 1)); put('#river', T(rv[0], rv[1]) + ', ' + clock(env.time));
  ($('#trip .bar i') as HTMLElement).style.width = clamp((G.s - t.start) / t.total, 0, 1) * 100 + '%'; put('#left', t.kind === 'rescue' ? `${num(t.save.filter(r => r.got).length)}/${num(6)} ${T('উদ্ধার', 'rescued')}` : `${num(left / 1000, 1)} ${T('কিমি বাকি', 'km to go')}`);
  put('#note', t.kind === 'race' ? `${T('স্থান', 'Place')} ${num(1 + t.rivals.filter(b => b.s > G.s).length)}/${num(1 + t.rivals.length)}` : t.limit ? `${T('সময়', 'Time')} ${mmss(t.limit - t.t)}` : `${T('হাল', 'Hull')} ${num(me().hull)}%  ${T('জ্বালানি', 'Fuel')} ${num(me().fuel)}%`);
  $('#dockb').hidden = !G.dockable || G.mode !== 'sail';
  let ax: number, az: number; const nr = t.save.filter(r => !r.got).sort((a, b) => Math.hypot(a.x - G.x, a.z - G.z) - Math.hypot(b.x - G.x, b.z - G.z))[0]; if (nr) { ax = nr.x; az = nr.z; } else if (left < 350) { const b = berthOf(t.to); ax = b.p.x; az = b.p.z; } else { const p = t.path.at(G.s + 320); ax = p.x; az = p.z; }
  const gd = guide({ T, num, path: t.path, s: G.s, x: G.x, z: G.z, a: G.a, kn: G.kn, tele: G.tele, cast: G.cast, left, kind: t.kind, dockable: G.dockable, auto: G.auto, clL: G.clL, clR: G.clR, bridges: [...spans.values()].map(q => q.b), boats: traffic.list, ship: ship.L, target: nr }); put('#navt', gd.text); put('#navd', gd.sub); const ne = $('#nav'); if (ne.dataset.k !== gd.level) ne.dataset.k = gd.level; const ni = $('#navi'); if (ni.dataset.i !== gd.icon) { ni.dataset.i = gd.icon; }
  const ar = $('#arrow'), view = Math.atan2(ct.z - cam.position.z, ct.x - cam.position.x); ar.style.transform = `rotate(${wrap(Math.atan2(az - G.z, ax - G.x) - view)}rad)`; $('#wg').setAttribute('transform', `rotate(${G.helm * 109})`);
}
// ---- quality: effects and detail go first, sharpness last
let tier = 2, dprK = 1; const cap = Math.min(devicePixelRatio || 1, 2.25);
const TIERS = [{ r: 1700, n: 200, sh: 0, dpr: 1.1, hi: 0, tr: .55, l: 2, sim: 0, mir: 0 }, { r: 2500, n: 260, sh: 0, dpr: 1.4, hi: 1, tr: .8, l: 3, sim: 192, mir: .33 }, { r: 3000, n: 330, sh: 1024, dpr: 1.75, hi: 1, tr: 1, l: 4, sim: 256, mir: .4 }, { r: 3800, n: 400, sh: 2048, dpr: 2.25, hi: 1, tr: 1, l: 5, sim: 384, mir: .5 }];
function setTier(n: number) {
  tier = clamp(n, 0, 3); const q = TIERS[tier]; props.radius = q.r; props.nearR = q.n; traffic.density = q.tr; traffic.launches = q.l; const wm = water.material as THREE.ShaderMaterial; simW.resize(q.sim); mirror.on = q.mir > 0; for (const [k, v] of [['HI', q.hi], ['SIM', simW.on], ['MIRROR', mirror.on]] as const) if (!!wm.defines[k] !== !!v) { if (v) wm.defines[k] = 1; else delete wm.defines[k]; wm.needsUpdate = true; } U.uTrail.value = simW.on ? .55 : 1;
  if (R.shadowMap.enabled !== !!q.sh) { R.shadowMap.enabled = !!q.sh; scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material; if (m) m.needsUpdate = true; }); } env.sun.castShadow = !!q.sh; if (q.sh && env.sun.shadow.mapSize.x !== q.sh) { env.sun.shadow.map?.dispose(); env.sun.shadow.map = null; env.sun.shadow.mapSize.set(q.sh, q.sh); } size();
}
function setQ() { dprK = 1; gov.lock = 0; gov.fails = 0; setTier(S.q === 'low' ? 0 : S.q === 'med' ? 1 : S.q === 'high' ? 3 : touch ? 1 : 2); props.reset(); }
function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.max(.7, Math.min(cap, TIERS[tier].dpr) * dprK)); R.setSize(w, h, false); if (mirror.on) { const k = R.getPixelRatio() * TIERS[tier].mir; mirror.resize(w * k, h * k); } cam.aspect = w / h; cam.updateProjectionMatrix(); }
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
  requestAnimationFrame(frame); const raw = now - last; last = now; const dt = Math.min(.05, raw / 1000); govern(raw); step(dt); draw(); Q.frames++;
}
const pip = new Pip(R); let pipN = 0;
function draw() { mirror.render(scene, cam); R.render(scene, cam); if (G.cam === AV && G.mode === 'sail') { const L = ship.L, f = L * .34; if (pipN++ % (tier > 1 ? 3 : 5) === 0) { tv.set(f, ship.H + 5, 0).applyMatrix4(ship.group.matrixWorld); ct.set(f + 60, 4, 0).applyMatrix4(ship.group.matrixWorld); MIR.uMK.value = 0; const w = water.position.clone(); pip.shoot(scene, tv, ct); water.position.copy(w); MIR.uMK.value = 1; } const e = $('#pip'); if (e && !e.hidden) pip.show(e.getBoundingClientRect()); } }
const hulls: (Hull & { key: object })[] = [], thrust = () => G.mode === 'sail' ? G.tele / 3 : 0; let thr = 0;
function step(dt: number) {
  clockT += dt; const run = !G.paused; let sdt = run ? dt * (G.mode === 'sail' ? G.warp : 1) : 0;
  if (geo.loading()) sdt = 0; // never sail off the map while tiles arrive
  if (G.mode === 'sail' && sdt) { let r = sdt; while (r > 1e-5 && G.mode === 'sail') { const h = Math.min(.034, r); sim(h); r -= h; } }
  if (G.mode === 'berth' && run) { // swing till the bow faces the quay, then slide in between the others
    G.tw = Math.min(1, G.tw + dt / 10); const b = berthOf(G.trip!.to), k = easeIO(G.tw / .52), k2 = easeIO((G.tw - .44) / .56); G.x = G.from.x + (b.p.x - G.from.x) * k + (b.x - b.p.x) * k2; G.z = G.from.z + (b.p.z - G.from.z) * k + (b.z - b.p.z) * k2; G.a = G.from.a + (berthTo.a - G.from.a) * easeIO(G.tw / .5); G.kn = G.tw < .96 ? 1 + 2.4 * Math.sin(Math.PI * clamp((G.tw - .4) / .6, 0, 1)) : G.kn * .9; if (G.tw >= 1) { G.kn = 0; G.a = b.h; G.heelV += .012; G.pitchV += .012; snd.bump(.6); finish(true); } }
  if (geo.follow(G.x, G.z)) props.reset(); const v = G.kn * .514 * GSf(G.kn); if (Math.abs(v) > 2) geo.prefetch(G.x + Math.cos(G.a) * 5200, G.z + Math.sin(G.a) * 5200);
  if (Math.hypot(G.x - O.x, G.z - O.z) > 1500) O.set(Math.round(G.x / 500) * 500, 0, Math.round(G.z / 500) * 500);
  if ((slowT -= dt) < 0) { slowT = .5; near(); crowds(); G.clR = geo.ray(G.x + Math.cos(G.a) * 60, G.z + Math.sin(G.a) * 60, G.a + 1.2, 260, 15); G.clL = geo.ray(G.x + Math.cos(G.a) * 60, G.z + Math.sin(G.a) * 60, G.a - 1.2, 260, 15); G.clear = Math.min(geo.ray(G.x, G.z, G.a + 1.57, 260, 15), geo.ray(G.x, G.z, G.a - 1.57, 260, 15)); if (traffic.path && G.mode !== 'end') traffic.fill(G.s, G.trip && G.trip.kind !== 'trip' ? [] : ids()); }
  env.update(sdt || dt * .4, cam.position, G.x, G.z); traffic.yield = G.auto; traffic.update(sdt, clockT, { x: G.x, z: G.z, a: G.a, s: G.s, L: ship.L, B: ship.B, kn: G.kn }, run && G.mode !== 'berth');
  { const h = Math.min(dt, .05); G.heelV += (-G.heel * 5.5 - G.heelV * .75) * h; G.heel += G.heelV * h; G.pitchV += (-G.pitch * 14 - G.pitchV * 1.5) * h; G.pitch += G.pitchV * h; U.uJolt.value *= Math.exp(-h * 1.6); }
  const c = Math.cos(G.a), s = Math.sin(G.a), L = ship.L, w0 = wave(G.x + c * L * .4, G.z + s * L * .4), w1 = wave(G.x - c * L * .4, G.z - s * L * .4), a = wave(G.x - s * 8, G.z + c * 8), b = wave(G.x + s * 8, G.z - c * 8), g = ship.group;
  g.position.set(G.x - O.x, (w0 + w1) * .3, G.z - O.z); g.rotation.set((b - a) / 16 * .8 * (G.trip?.roof ? 1.8 : 1) + G.rud * Math.min(1, Math.abs(G.kn) / 10) * -.028 + Math.sin(clockT * .55) * .004 + G.heel, -G.a, (w0 - w1) / (L * .8) * .7 + G.pitch, 'YXZ'); g.updateMatrixWorld();
  for (const e of moored.values()) for (const m of e.m) { const p = m.userData.p; m.position.set(p.x - O.x, Math.sin(clockT * .5 + p.x) * .06, p.z - O.z); m.visible = m.userData.id !== me().id; const f = m.position.distanceTo(cam.position) < [110, 170, 240, 420][tier]; for (const o of m.userData.far) o.visible = f; }
  for (const q of ghats.values()) { q.grp.position.set(q.x - O.x, 0, q.z - O.z); q.crowd.visible = Math.hypot(q.x - G.x, q.z - G.z) < 700; } for (const q of spans.values()) q.grp.position.set(q.b.x - O.x, 0, q.b.z - O.z);
  for (const r of G.trip?.save || []) { r.m.position.set(r.x - O.x, wave(r.x, r.z) - .1, r.z - O.z); r.m.rotation.set(Math.sin(clockT * 1.4 + r.x) * .22, r.x, Math.sin(clockT + r.z) * .12); }
  const k = clamp(Math.abs(G.kn) / 10, 0, 1); trail.tick(run ? sdt : 0); bow.visible = G.kn > 1 && !simW.on;
  { const wt = run ? Math.min(sdt || dt, dt * 2) : 0; thr += (thrust() - thr) * Math.min(1, wt * 1.5); hulls.length = 0; hulls.push({ key: G, x: G.x, z: G.z, a: G.a, L, B: ship.B, v: Math.abs(G.kn) * .8, thr });
    if (simW.on) { const q = traffic.list.filter(b => b.v > .8 && Math.hypot(b.x - G.x, b.z - G.z) < 190).sort((a, b) => Math.hypot(a.x - G.x, a.z - G.z) - Math.hypot(b.x - G.x, b.z - G.z)); for (const b of q.slice(0, 9)) hulls.push({ key: b, x: b.x, z: b.z, a: b.a, L: b.L, B: b.B, v: b.v, thr: b.v > 2.5 ? .5 : 0 }); if (wt) simW.update(wt, G.x, G.z, hulls); else simW.update(0, G.x, G.z, hulls); }
    fx.update(wt, { x: G.x, z: G.z, a: G.a, kn: G.kn, L, B: ship.B, H: ship.H, thr }, v, env.wind, env.night, innerHeight * R.getPixelRatio() * .5 / Math.tan(cam.fov * .00873), tier > 0); }
  bow.setMatrixAt(0, new THREE.Matrix4().compose(tv.set(G.x - O.x, .05, G.z - O.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -G.a, 0)), new THREE.Vector3(L * .92, k, ship.B * 1.35))); bow.instanceMatrix.needsUpdate = true;
  { const near = cam.position.distanceTo(g.position) < 260; cast.mesh.visible = near; if (near) stroll(clockT); walkAvatar(dt, run); }
  if (myPlank) myPlank.visible = G.mode === 'menu' || G.mode === 'dock' || (G.mode === 'sail' && G.cast === 1) || (G.mode === 'end' && G.tw >= 1);
  camera(dt, clockT); land.update(cam.position.x + O.x, cam.position.z + O.z); water.position.set(cam.position.x, 0, cam.position.z); props.update(G.x, G.z);
  peopleNight.emissiveIntensity = env.night * .2; nightLevel(Math.max(env.night, env.wx === 'fog' || env.wx === 'storm' ? .55 : 0)); U.uShip.value.set(G.x - O.x, G.z - O.z, c, s);
  tv.copy(ship.lamp).applyMatrix4(g.matrixWorld); if (G.lamp) { const d = (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0), u = (keys.has('x') ? 1 : 0) - (keys.has('z') ? 1 : 0); if (d || u) { G.la1 = clamp(G.la1 + d * dt * 1.3, -2.9, 2.9); G.lp1 = clamp(G.lp1 + u * dt * .3, .015, .6); ui.pad(G.la1, G.lp1); } }
  G.la += clamp(G.la1 - G.la, -dt * 2.4, dt * 2.4); G.lp += clamp(G.lp1 - G.lp, -dt * .8, dt * .8); const la = G.a + G.la, lm = G.lamp ? 1 : 0; ship.head.rotation.set(0, -G.la, -G.lp, 'YXZ'); beam.visible = G.lamp; if (G.lamp) { beam.position.copy(tv); beam.rotation.set(0, -la, -Math.atan(G.lp), 'YXZ'); beamM.uniforms.uK.value = .05 + .2 * env.night + (env.wx === 'fog' || env.wx === 'storm' ? .16 : 0); } U.uLamp.value.set(tv.x, tv.y, tv.z, lm); U.uLampD.value.set(Math.cos(la), -G.lp, Math.sin(la)).normalize(); spot.position.copy(tv); spot.target.position.copy(tv).addScaledVector(U.uLampD.value, 60); spot.intensity = lm * 5200; spot.target.updateMatrixWorld();
  env.sun.target.position.set(G.x - O.x, 0, G.z - O.z); env.sun.position.copy(env.sun.target.position).addScaledVector(U.uSun.value, 210); env.sun.target.updateMatrixWorld();
  snd.tick(Math.abs(G.tele) / 3, Math.abs(G.kn), env.cur.rain, run && G.mode === 'sail'); if ((hudT -= dt) < 0) { hudT = .1; hud(); if (Math.random() < .5) radar(); }
}
// ---- input
const ptr = new Map<number, { x: number; y: number }>(); let pinch = 0;
cv.addEventListener('pointerdown', e => { snd.start(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; });
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) G.zoom = clamp(G.zoom * pinch / d, .5, 3); pinch = d; return; } G.yaw += dx * .005; G.pit = clamp(G.pit + dy * .004, G.cam ? -.6 : -.06, 1.35); });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { ptr.delete((e as PointerEvent).pointerId); pinch = 0; });
cv.addEventListener('wheel', e => { G.zoom = clamp(G.zoom * (1 + e.deltaY * .001), .5, 3); }, { passive: true });
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (G.mode !== 'sail') return; if (k === 'escape' || k === 'p') { if (!$('.veil')) { G.paused = true; ui.pause(G.trip?.kind !== 'trip'); } return; } if ($('.veil')) return; if (k.startsWith('arrow') || k === ' ') e.preventDefault(); if (e.repeat) return; if (G.cam === AV && ['w', 'a', 's', 'd', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { keys.add(k); return; } if (G.auto && ['a', 'd', 'arrowleft', 'arrowright'].includes(k)) setAuto(false); keys.add(k); if (k === 'w' || k === 'arrowup') step3(1); if (k === 's' || k === 'arrowdown') step3(-1); if (k === ' ') setTele(0); if (k === 'h') honk(); if (k === 'c') setCam((G.cam + 1) % CAMS.length); if (G.cam === AV && k === 'r') av.hop(1); if (G.cam === AV && k === 'f') av.hop(-1); if (k === 'l') $('#bl').click(); if (k === 'g') $('#ba').click(); if (k === 't') $('#bw').click(); if (k === 'm') ui.map(); if (k === 'b') berth(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { if (document.hidden) { store(); if (G.mode === 'sail' && !G.paused) { G.paused = true; if (!$('.veil')) ui.pause(G.trip?.kind !== 'trip'); } } });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ui.toast(T('গ্রাফিক্স থেমে গেছে। পেজটি আবার খুলুন।', 'Graphics stopped. Please reload the page.'), true, 60000); });
traffic.gate = (x, z) => { for (const q of spans.values()) if (Math.hypot(q.b.x - x, q.b.z - z) < 260) return true; return false; }; traffic.blocked = (x, z) => { for (const g of ghats.values()) { const rx = x - g.x, rz = z - g.z; if (Math.abs(rx) + Math.abs(rz) > 480) continue; const al = rx * g.nz - rz * g.nx, out = rx * g.nx + rz * g.nz; if (out < (al > g.lo - 12 && al < g.hi + 12 ? Math.max(24, ...(moored.get(g.id)?.st || []).map(s => al > s.a0 - 25 && al < s.a1 + 25 ? s.lim + 4 : 0)) : -99)) return true; } return false; };
env.onThunder = snd.thunder; traffic.onHonk = (d, p) => snd.horn(clamp(1 - d / 300, .1, .6), p, .9);
// ---- boot
(async () => {
  prog(15); await Promise.all([geo.init(), ...['800 40px "Baloo Da 2"', '700 40px "Baloo Da 2"', '600 20px "Hind Siliguri"', '500 20px "Hind Siliguri"'].map(f => document.fonts.load(f, 'লঞ্চ Aa').catch(() => []))]); prog(45);
  snd.setMute(S.mute); trail = new Trail(); if (!GHATS[S.at]) S.at = 'dhaka'; takeShip(); setQ(); const b = berthOf(S.at); const at = S.at; prog(60);
  await place(b.x, b.z, b.h, S.at === 'dhaka' ? sail('dhaka', 'fatullah') : sail(S.at, 'dhaka')); void at; prog(80); step(.016); G.mode = 'menu'; await R.compileAsync(scene, cam); step(.016); draw(); prog(100); ui.menu(); last = performance.now(); requestAnimationFrame(frame);
  const l = $('#load'); l.style.opacity = '0'; setTimeout(() => l.remove(), 650);
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js').catch(() => {});
})().catch(e => { console.error(e); $('#lt').textContent = 'গেম খোলা যায়নি। ইন্টারনেট দেখে পেজটি আবার খুলুন।'; });
(window as any).__g = { G, S, env, R, traffic, props, Q, geo, setTier, step, challenge, depart, dockView, cam, scene, draw, simW, mirror, moored, tier: () => tier, setCam, av: () => av, joy, cast: () => cast, wheel: (v: number | null) => { wheelIn = v; } };
void pierList;
