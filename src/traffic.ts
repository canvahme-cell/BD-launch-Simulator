import * as THREE from 'three';
import * as geo from './geo';
import { O, wave, U, SEA } from './env';
import { hull, meet } from './collide';
import { boats, glow, solidMat, wakeGeo, buildShip, freeShip, type Ship } from './ship';
import { SHIPS } from './data';
import { rng } from './mesh';
import { craft, craftMat } from './craft';
export interface Boat { kind: string; s: number; dir: number; off: number; want: number; v: number; x: number; z: number; a: number; L: number; B: number; ship?: THREE.Group; id?: string; hit: number; chk: number; rival?: boolean; done?: number; ph: number; honk: number; kx: number; kz: number; w: number; rl: number; rv: number; net?: string; keep?: number; name?: string; gone?: number; lost?: boolean; rush?: number; yr?: number; ev?: number; evT?: number; rm?: number; rmT?: number; sx?: number; slow?: number; moor?: boolean; jam?: boolean; back?: number; ls?: number; lo?: number; lim?: number; rest?: number; cv?: number; port?: number; wait?: number }
const KIND: Record<string, { L: number; B: number; v: number; n: number }> = { nouka: { L: 9, B: 2, v: 1.4, n: 22 }, trawler: { L: 17, B: 4.2, v: 5, n: 9 }, bulk: { L: 58, B: 10, v: 6.5, n: 6 }, pal: { L: 12, B: 2.6, v: 2.6, n: 7 }, jele: { L: 10.5, B: 2.2, v: .45, n: 6 }, jeleb: { L: 10.5, B: 2.2, v: .3, n: 6 }, jelec: { L: 10.5, B: 2.2, v: .5, n: 4 }, kheya: { L: 11.5, B: 2.5, v: 1.9, n: 16 }, speed: { L: 7.4, B: 2.3, v: 15, n: 4 }, tanker: { L: 66, B: 11, v: 6, n: 3 }, kochu: { L: 9, B: 6, v: .55, n: 34 } };
const SMALL = new Set(['nouka', 'pal', 'kochu']), FISH = new Set(['jele', 'jeleb', 'jelec']), OARS = new Set(['nouka', 'jele', 'jeleb', 'jelec', 'kheya']);
/** Nobody appears or disappears nearer than this, in metres. */
const SIGHT = 1500;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), lim = (v: number, m: number) => Math.max(-m, Math.min(m, v));
/** Shared launch models: every vessel of one name uses the same geometry. */
export class Pool {
  m = new Map<string, Ship>();
  get(id: string): Ship { let s = this.m.get(id); if (!s) this.m.set(id, s = buildShip(id)); return s; }
  copy(id: string) { const g = this.get(id).group.clone(); g.userData.id = id; const src = this.get(id); g.userData.people = g.children[src.group.children.indexOf(src.people)]; g.userData.people.layers.disable(1); g.userData.people.visible = false; g.userData.far = this.get(id).far.map(f => g.children[this.get(id).group.children.indexOf(f)]); return g; }
  clear(keep: Set<string>) { for (const [k, s] of this.m) if (!keep.has(k)) { freeShip(s); this.m.delete(k); } }
}
const wm = (o: number) => new THREE.ShaderMaterial({ uniforms: { ...U, uO: { value: o } } as any, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide,
  vertexShader: SEA + `varying vec2 vU;varying float vK;varying vec2 vP;void main(){vU=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vK=length(instanceMatrix[1].xyz);vP=w.xz+uOff;w.y+=.12+sea(w.xz)+simY(w.xz);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform sampler2D tN;uniform float uT;uniform vec3 uAmb,uSunC;varying vec2 vU;varying float vK;varying vec2 vP;void main(){float n=texture2D(tN,vP/5.+uT*.03).b*.6+texture2D(tN,vP/17.).b*.6;float n3=texture2D(tN,vP/2.2-uT*.05).b,t=vU.x,e=abs(vU.y)+(n-.6)*.22;float a=smoothstep(.6,.86,e)*(1.-smoothstep(.86,1.,e))*smoothstep(.42+t*.25,.72+t*.2,n*.6+n3*.45)*.9*smoothstep(.08,.3,t)+(1.-smoothstep(.12,.4,e))*.75*(1.-t);a*=smoothstep(0.,.1,t)*(1.-t)*(1.-t)*smoothstep(.2,.75,n+(1.-t)*.35)*vK;gl_FragColor=vec4(vec3(.9,.9,.84)*(uAmb*.85+uSunC*.3),min(a,.8));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
export class Traffic {
  grp = new THREE.Group(); list: Boat[] = []; im: Record<string, THREE.InstancedMesh> = {}; wake: THREE.InstancedMesh; path: geo.Path | null = null; density = 1; launches = 4; yield = false; private ph: Record<string, THREE.InstancedBufferAttribute> = {}; lamps: THREE.Points;
  /** Landing places along the way, where people are rowed across: distance along the path and how many boats ply there. */
  ports: { s: number; n: number }[] = [];
  private r = rng(Date.now() & 0xffff); private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private s = new THREE.Vector3();
  onHonk = (_d: number, _p: number) => {};
  constructor(public pool: Pool) {
    const g = boats(); for (const k in g) { const m = new THREE.InstancedMesh(g[k], solidMat(), KIND[k].n); m.frustumCulled = false; m.count = 0; this.im[k] = m; this.grp.add(m); }
    const c = craft(); for (const k in c) { const a = this.ph[k] = new THREE.InstancedBufferAttribute(new Float32Array(KIND[k].n), 1); c[k].setAttribute('iPh', a); const m = new THREE.InstancedMesh(c[k], craftMat(), KIND[k].n); m.frustumCulled = false; m.count = 0; this.im[k] = m; this.grp.add(m); }
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)); this.lamps = new THREE.Points(g, new THREE.PointsMaterial({ map: glow(), size: 5, color: '#ffb45e', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.lamps.frustumCulled = false; this.lamps.renderOrder = 5; this.grp.add(this.lamps); }
    this.wake = new THREE.InstancedMesh(wakeGeo(), wm(1), 64); this.wake.frustumCulled = false; this.wake.count = 0; this.wake.renderOrder = 3; this.grp.add(this.wake);
  }
  clear() { for (const b of this.list) b.ship?.removeFromParent(); this.list = []; }
  setPath(p: geo.Path | null) { this.clear(); this.path = p; }
  /** Carry on along another channel with everybody afloat staying where she is. */
  repath(p: geo.Path) { this.path = p; this.list = this.list.filter(b => { const q = p.near(b.x, b.z), o = p.at(q.s), seen = Math.hypot(b.x - this.px, b.z - this.pz) < SIGHT; if (seen && b.port === undefined) { b.rival = false; if (q.d > 460 || q.s < 320 || q.s > p.len - 280) { b.moor = true; b.s = q.s; this.fix(b); b.ls = b.s; b.lo = b.off; return true; } } if (b.port !== undefined || b.rival || q.d > 460 || q.s < 320 || q.s > p.len - 280) { if (b.ship) b.ship.removeFromParent(); return false; } b.s = q.s; b.dir = Math.cos(b.a - o.a) >= 0 ? 1 : -1; this.fix(b); b.want = b.off; b.ls = b.s; b.lo = b.off; b.ev = 0; return true; }); }
  private side(s: number, dir: number) { const p = this.path!.at(s), a = p.a + Math.PI / 2 * dir; const r = geo.ray(p.x, p.z, a, 420, 15); for (let d = 15; d < r; d += 15) if (this.blocked(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d)) return d - 12; return r; }
  blocked = (_x: number, _z: number) => false;
  spawn(kind: string, s: number, id?: string, dir = kind === 'kochu' ? 1 : this.r() < .5 ? 1 : -1): Boat | null {
    if (!this.path || s < 620 || s > this.path.len - 680) return null;
    const room = this.side(s, dir), k = id ? SHIPS[id] : KIND[kind]; if (room < k.B * 2 + 22) return null;
    // keep to the right; small craft hug the bank
    let off = (kind === 'kochu' && this.r() < .5 ? -1 : 1) * dir * (SMALL.has(kind) ? Math.min(room * ((kind === 'kochu' ? .1 : .45) + this.r() * (kind === 'kochu' ? .85 : .42)), room - 9) : Math.min(room * (.4 + this.r() * .3), room - k.B - 8));
    if (FISH.has(kind)) off = dir * room * (.1 + this.r() * .66); const b: Boat = { kind, s, dir, off, want: off, v: id ? SHIPS[id].kn * .514 * 2.1 : KIND[kind].v * (.7 + this.r() * .5), x: 0, z: 0, a: 0, L: k.L, B: k.B, id, hit: 0, chk: this.r() * 3, ph: this.r() * 9, honk: 0, kx: 0, kz: 0, w: 0, rl: 0, rv: 0 };
    this.place(b, 0); if (!this.afloat(b.x, b.z, b.a, b.L, b.B, 5)) { b.off *= .5; b.want = b.off; this.place(b, 0); if (!this.afloat(b.x, b.z, b.a, b.L, b.B, 5)) return null; } if (id) { b.ship = this.pool.copy(id); this.grp.add(b.ship); } if (FISH.has(kind)) b.a += (this.r() - .5) * 2.4; b.ls = b.s; b.lo = b.off; this.list.push(b); return b;
  }
  /** A launch steered by somebody else, over the network. */
  guest(id: string, peer: string, at: { x: number; z: number; a: number }): Boat { const k = SHIPS[id], b: Boat = { kind: 'launch', s: 0, dir: 1, off: 0, want: 0, v: 0, ...at, L: k.L, B: k.B, id, net: peer, rival: true, hit: 0, chk: 0, ph: 1, honk: 0, kx: 0, kz: 0, w: 0, rl: 0, rv: 0, ship: this.pool.copy(id) }; this.grp.add(b.ship!); this.list.push(b); return b; }
  place(b: Boat, dt = 0) { const p = this.path!.at(b.s), a = p.a, nx = -Math.sin(a), nz = Math.cos(a), x = p.x + nx * b.off, z = p.z + nz * b.off; const t = b.dir > 0 ? a : a + Math.PI; if (!dt) b.a = t; b.x = x; b.z = z; }
  /** The whole hull, and a little water ahead of the bow, must be afloat. */
  afloat(x: number, z: number, a: number, L: number, B: number, m = 2) { const c = Math.cos(a), s = Math.sin(a), h = B / 2 + m; for (const [f, l] of [[.5 * L + m * 2, 0], [.3 * L, h], [.3 * L, -h], [-.45 * L, h], [-.45 * L, -h]]) if (geo.water(x + c * f - s * l, z + s * f + c * l) < .56) return false; return true; }
  /** If the bank has come too close, ease back towards the channel, which is always deep. */
  private keepWet(b: Boat, dt: number) { if (this.afloat(b.x, b.z, b.a, b.L, b.B)) return; b.want = Math.sign(b.off) * Math.max(0, Math.min(Math.abs(b.want), Math.abs(b.off) - 5)); const p = this.path!.at(b.s), d = Math.hypot(p.x - b.x, p.z - b.z) || 1, nx = (p.x - b.x) / d, nz = (p.z - b.z) / d, one = Math.min(dt, .4) * .8, hard = b.B < 5 ? -.5 : -1; b.x += nx * one; b.z += nz * one; let g = one; if (dt < .12 && b.cv && Math.hypot(b.x - this.px, b.z - this.pz) < 1100) { if (!this.afloat(b.x, b.z, b.a, b.L, b.B, hard)) { b.cv *= Math.exp(-dt * 2.2); b.x += nx * one * .5; b.z += nz * one * .5; } this.fix(b); return; } /* in sight of the player she takes her way off and eases out; only out of sight may she be set clear */ for (let i = 0; i < 120 && !this.afloat(b.x, b.z, b.a, b.L, b.B, hard); i++) { const q = i > 12 ? 4 : .3; if ((g += q) > d) { b.x = p.x; b.z = p.z; b.a = b.dir > 0 ? p.a : p.a + Math.PI; break; } b.x += nx * q; b.z += nz * q; } this.fix(b); }
  /** Where she is along the channel and how far off its middle line: read from her real position, never the other way round. */
  private fix(b: Boat) { for (let i = 0; i < 2; i++) { const p = this.path!.at(b.s); b.s = Math.max(1, Math.min(this.path!.len - 1, b.s + (b.x - p.x) * Math.cos(p.a) + (b.z - p.z) * Math.sin(p.a))); } const p = this.path!.at(b.s); b.off = -(b.x - p.x) * Math.sin(p.a) + (b.z - p.z) * Math.cos(p.a); }
  private go(b: Boat, dx: number, dz: number) { b.x += dx; b.z += dz; this.fix(b); }
  private mo = 0; private px = 0; private pz = 0;
  /** The line she wants to keep, as an offset from the middle of the channel: her own, or one that clears the player. */
  private aim(b: Boat, dt: number, me: { x: number; z: number; a: number; s: number; L: number; B: number; kn: number; v: number }) {
    let aim = b.want + lim(b.sx || 0, 26); b.sx = 0; const dx = b.x - me.x, dz = b.z - me.z, d2 = dx * dx + dz * dz; b.evT = (b.evT || 0) - dt;
    if (d2 < 810000 && !b.net) {
      const c = Math.cos(me.a), s = Math.sin(me.a), f = dx * c + dz * s, l = -dx * s + dz * c, pa = this.path!.at(b.s).a, same = Math.sign(Math.cos(me.a - pa)) || 1, near = f < 190, lat = near ? l * same : b.off - this.mo, close = me.v - b.v * Math.cos(b.a - me.a), reach = (me.L + b.L) / 2, need = (me.B + b.B) / 2 + (b.L > 30 ? 15 : 10), ttc = (f - reach) / Math.max(.5, close);
      if (f > -reach && Math.abs(lat) < need && close > .3 && ttc < (b.L > 30 ? 34 : this.yield ? 26 : 20) && !(b.rival && f < reach)) {
        if (!b.ev || b.evT < -4) { b.ev = Math.sign(lat) || Math.sign(b.off) || b.dir; b.rmT = 0; } b.evT = 2.5;
      }
      { const fb = -dx * Math.cos(b.a) - dz * Math.sin(b.a), lb = dx * Math.sin(b.a) - dz * Math.cos(b.a), cl = (b.cv ?? b.v) - me.v * Math.cos(me.a - b.a), tt = (fb - reach) / Math.max(.3, cl), nb = (me.B + b.B) / 2; // what her own lookout sees ahead: a launch lying still or being overhauled as well
        if (fb > 0 && cl > .3 && tt > -2 && Math.abs(lb) < nb + 10 && tt < 24) { if (!b.ev || b.evT < -4) { b.ev = Math.sign(lat) || Math.sign(b.off) || b.dir; b.rmT = 0; } b.evT = 2.5; if (tt < 9 && Math.abs(lb) < nb + 3) b.slow = Math.min(b.slow || 1, b.L > 30 ? .35 : .5); } } // too late to turn clear: she takes the way off her ship
      if (b.ev && b.evT > 0) {
        if ((b.rmT = (b.rmT || 0) - dt) < 0) { b.rmT = .7; const rm = (g: number) => Math.min(this.side(b.s, g), this.side(b.s + b.dir * 60, g)) - b.B / 2 - 8; b.rm = rm(b.ev); const t0 = b.off - lat + b.ev * (need + 5); if (b.ev * t0 > b.rm && Math.abs(lat) < need * .6 && ttc > 9) { const o = rm(-b.ev); if (o > b.rm) { b.ev = -b.ev; b.rm = o; } } }
        const t1 = b.off - lat + b.ev * (need + 5); aim = b.ev > 0 ? Math.max(aim, t1) : Math.min(aim, t1); aim = b.ev > 0 ? Math.min(aim, b.rm!) : Math.max(aim, -b.rm!); if (OARS.has(b.kind) && ttc < 16) b.rush = Math.max(b.rush || 0, .5);
        if (b.id && b.honk < 0 && me.kn > 3 && d2 < 62500) { b.honk = 25; this.onHonk(Math.sqrt(d2), .9 + b.ph * .03); }
      } else if (b.evT < -6) b.ev = 0;
    }
    for (const q of [0, 120, 240]) { const o = this.path!.open(b.s + b.dir * q); if (o < 1) aim = lim(aim, 30 + o * 400); } return aim;
  }
  /** A real helm: the rudder takes time to bite, the hull turns on an arc of its own size and moves only where its bow points. */
  private steer(b: Boat, dt: number, aim: number) {
    const oar = OARS.has(b.kind), rush = (b.rush || 0) > 0, v = (oar && rush ? Math.max(b.v, 2.3) : b.v) * (b.hit > 0 ? .25 : 1) * ((b.keep || 0) > 0 ? .4 : rush && !oar ? 1.35 : 1) * ((b.wait || 0) > 0 ? 0 : b.slow || 1); b.slow = 1; b.cv = (b.cv ?? v) + (v - (b.cv ?? v)) * Math.min(1, dt * (b.L > 30 ? .5 : 1.3)); b.wait = Math.max(0, (b.wait || 0) - dt);
    const look = Math.max(b.L * 1.5, b.cv * 7, 12), e = (aim - b.off) * b.dir, evading = (b.evT || 0) > 0, p = this.path!.at(b.s + b.dir * look * .4), idle = FISH.has(b.kind) && !evading, mx = evading ? (oar ? 1.2 : .6) : .32;
    if (idle) { b.yr = (b.yr || 0) * Math.exp(-dt); const h = b.cv > .6 ? b.a : b.dir > 0 ? p.a : p.a + Math.PI; this.go(b, Math.cos(h) * b.cv * dt, Math.sin(h) * b.cv * dt); return; } // at work on the nets: she lies to the stream
    const err = wrap((b.dir > 0 ? p.a : p.a + Math.PI) + lim(Math.atan2(e, look * (evading ? .55 : 1)), mx) - b.a), rate = oar ? .32 : Math.min(.45, Math.max(.02, b.cv / Math.max(b.L * 2.1, 12))), to = lim(err * Math.min(1.1, .7 / dt), rate);
    b.yr = (b.yr || 0) + lim(to - (b.yr || 0), rate * dt * (oar ? 2.5 : .9)); b.a = wrap(b.a + b.yr * dt); const gone = b.cv * dt; this.go(b, Math.cos(b.a) * gone, Math.sin(b.a) * gone);
  }
  /** A ferryman with a boatful of people: bank to bank, a short rest at either side, and he lets a launch go by first. */
  private ferry(p: number): boolean { const o = this.ports[p], s = o.s + (this.r() - .5) * (160 + o.n * 110), dir = this.r() < .5 ? 1 : -1; if (s < 260 || s > this.path!.len - 240) return false; const a = this.side(s, 1) - 7, c = this.side(s, -1) - 7; if (a + c < 60) return false; const off = -c + (a + c) * (.08 + this.r() * .84), b: Boat = { kind: 'kheya', s, dir, off, want: off, v: KIND.kheya.v * (.85 + this.r() * .4), x: 0, z: 0, a: 0, L: 11.5, B: 2.5, hit: 0, chk: 2, ph: this.r() * 9, honk: 0, kx: 0, kz: 0, w: 0, rl: 0, rv: 0, port: p, rest: 0, lim: dir > 0 ? a : c }; this.place(b, 0); b.a = this.path!.at(s).a + Math.PI / 2 * dir; if (!this.afloat(b.x, b.z, b.a, b.L, b.B, 2)) return false; this.list.push(b); return true; }
  private row(b: Boat, dt: number, me: { x: number; z: number; a: number; L: number; B: number; v: number }) {
    if ((b.chk -= dt) < 0) { b.chk = 4; b.lim = this.side(b.s, b.dir) - 7; } if (b.rest! > 0) { b.rest! -= dt; b.cv = (b.cv || 0) * Math.exp(-dt * 2); return; }
    const p = this.path!.at(b.s), turn = wrap(p.a + Math.PI / 2 * b.dir - b.a), c = Math.cos(me.a), s = Math.sin(me.a), f = (b.x - me.x) * c + (b.z - me.z) * s, l = -(b.x - me.x) * s + (b.z - me.z) * c, to = Math.cos(b.a) * -s + Math.sin(b.a) * c; let v = Math.abs(turn) > .7 ? .25 : b.v;
    for (const q of this.list) if (q.L > 14 && v > .5) { const g = Math.cos(q.a), h = Math.sin(q.a), qf = (b.x - q.x) * g + (b.z - q.z) * h, ql = -(b.x - q.x) * h + (b.z - q.z) * g, qt = -Math.cos(b.a) * h + Math.sin(b.a) * g; if (qf > -q.L / 2 - 5 && qf < q.L / 2 + q.v * 9 && ql * qt < 0 && Math.abs(ql) > q.B / 2 + 4 && Math.abs(ql) < q.B / 2 + 24) v = 0; }
    if (f > -me.L / 2 - 8 && f < me.L / 2 + 20 + me.v * 15) { const w = me.B / 2 + 8; if (Math.abs(l) < w) v = b.v * 1.9; else if (l * to < 0 && Math.abs(l) < w + 30) v = 0; } // waits, or if caught in the way pulls hard
    if (this.blocked(b.x + Math.cos(b.a) * 9, b.z + Math.sin(b.a) * 9) || b.off * b.dir > b.lim! || !this.afloat(b.x + Math.cos(b.a) * 4, b.z + Math.sin(b.a) * 4, b.a, b.L, b.B, 1)) { if (Math.abs(turn) < .7) { b.dir = -b.dir; b.rest = 5 + this.r() * 7; b.chk = 0; return; } v = 0; }
    b.cv = (b.cv || 0) + (v - (b.cv || 0)) * Math.min(1, dt * .9); const r = lim(turn * Math.min(1, .7 / dt), .34); b.yr = (b.yr || 0) + lim(r - (b.yr || 0), dt * .5); b.a = wrap(b.a + b.yr * dt); this.go(b, Math.cos(b.a) * b.cv * dt, Math.sin(b.a) * b.cv * dt);
  }
  gate = (_x: number, _z: number) => false;
  fill(ps: number, ids: string[], all = false) {
    const n: Record<string, number> = { launch: 0 }; for (const k in KIND) n[k] = 0; for (const b of this.list) n[b.kind]++;
    for (let p = 0; p < this.ports.length; p++) { const o = this.ports[p]; if (Math.abs(o.s - ps) > 3000) continue; let have = 0; for (const b of this.list) if (b.port === p) have++; for (let t = 0; have < Math.min(KIND.kheya.n, Math.round(o.n * (.6 + this.density * .4))) && t < 14; t++) if (this.ferry(p)) have++; }
    const at = () => ps + (all ? (this.r() - .35) * 4200 : (this.r() < .72 ? 1700 + this.r() * 1500 : -1500 - this.r() * 500));
    for (const k in KIND) { if (k === 'kheya') continue; const w = Math.round(KIND[k].n * this.density); for (let i = n[k], t = 0; i < w && t < (all ? 60 : 1); t++) { const s = at(); if (Math.abs(s - ps) > 170 && this.spawn(k, s)) i++; } }
    if (ids.length) for (let i = n.launch, t = 0; i < this.launches && t < (all ? 16 : 1); t++) { const id = ids[this.r() * ids.length | 0], s = at(); if (Math.abs(s - ps) > 500 && !this.list.some(b => b.id === id || (b.id && Math.abs(b.s - s) < 350)) && this.spawn('launch', s, id)) i++; }
  }
  update(dt: number, t: number, me: { x: number; z: number; a: number; s: number; L: number; B: number; kn: number; v: number }, active: boolean) {
    const cnt: Record<string, number> = {}; for (const k in KIND) cnt[k] = 0; let w = 0, ln = 0; const lp = this.lamps.geometry.attributes.position as THREE.BufferAttribute, night = U.uNight.value > .15;
    { this.px = me.x; this.pz = me.z; const p = this.path?.at(me.s); this.mo = p ? -(me.x - p.x) * Math.sin(p.a) + (me.z - p.z) * Math.cos(p.a) : 0; }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      if (active && !b.net) {
        const ext = !b.jam && b.ls !== undefined && (b.ls !== b.s || b.lo !== b.off); if (ext) this.place(b, 0); // somebody has set her down elsewhere
        b.rush = Math.max(0, (b.rush || 0) - dt); b.keep = Math.max(0, (b.keep || 0) - dt); b.hit = Math.max(0, b.hit - dt); b.honk -= dt; if (b.kx || b.kz || b.w) { const h = Math.min(dt, .1); this.drift(b, b.kx * h, b.kz * h); b.a += b.w * h; const e = Math.exp(-h * .8); b.kx *= e; b.kz *= e; b.w *= e; if (Math.abs(b.kx) + Math.abs(b.kz) + Math.abs(b.w) < .02) b.kx = b.kz = b.w = 0; } { const h = Math.min(dt, .05); b.rv += (-b.rl * (b.B < 5 ? 14 : 5) - b.rv * .9) * h; b.rl += b.rv * h; }
        if (b.kind !== 'kochu' && b.kind !== 'kheya') for (let j = 0; j < i; j++) { const o = this.list[j]; if (o.kind === 'kochu' || o.kind === 'kheya' || o.net) continue; const d = o.s - b.s, ds2 = Math.abs(d), reach = (o.L + b.L) / 2, gap = (o.B + b.B) / 2 + 5 - Math.abs(o.off - b.off); if (gap < 0 || ds2 > reach + 70) continue; const sg = Math.sign(b.off - o.off) || 1, bl = b.L / (o.L + b.L); b.sx = (b.sx || 0) + sg * (gap + 3) * (1 - bl) * 2; o.sx = (o.sx || 0) - sg * (gap + 3) * bl * 2; if (b.dir === o.dir && ds2 < reach + 40) { if (d * b.dir > 0) { if (b.v > o.v) b.slow = .8; } else if (o.v > b.v) o.slow = .8; } if (b.L > 14 && o.L > 14 && !b.jam && !o.jam && ds2 < reach && Math.hypot(b.x - o.x, b.z - o.z) < reach) { const h = meet(hull(b.x, b.z, b.a, b.L, b.B), hull(o.x, o.z, o.a, o.L, o.B)); if (h) { const m = Math.min(h.depth, dt * 3) * .5; this.go(b, h.nx * m, h.nz * m); this.go(o, -h.nx * m, -h.nz * m); b.cv = (b.cv ?? b.v) * Math.exp(-dt); o.cv = (o.cv ?? o.v) * Math.exp(-dt); } } } // never through one another; boats steer clear of one another, and the faster one waits her turn
        const ds = (b.s - me.s); const away = Math.hypot(b.x - me.x, b.z - me.z), end = b.port === undefined && !b.rival && (b.s < 560 || b.s > this.path!.len - 620); if (end && (b.dir > 0) === (b.s > 600) && !b.moor && !b.jam) { if (b.B < 5) b.dir = -b.dir; else b.moor = true; } // at the end of her run a small boat turns back and a ship lies to; nobody is taken off the water while she can be seen
        if (!b.rival && !b.jam && away > SIGHT && (b.moor || Math.abs(ds) > 3600 || (b.port === undefined && (b.s < 300 || b.s > this.path!.len - 260)))) { b.ship?.removeFromParent(); this.list.splice(i, 1); continue; }
        if (b.jam) b.cv = b.yr = 0; else if ((b.back || 0) > 0) { b.back! -= dt; b.cv = b.yr = 0; const k = 1.7 * dt * Math.min(1, b.back! / 3), X = b.x - Math.cos(b.a) * k, Z = b.z - Math.sin(b.a) * k; if (this.afloat(X, Z, b.a + Math.PI, b.L, b.B, 0)) this.go(b, X - b.x, Z - b.z); } else if (b.moor) { b.cv = (b.cv ?? b.v) * Math.exp(-dt * .25); b.yr = (b.yr || 0) * Math.exp(-dt); if (b.cv > .15) { const X = b.x + Math.cos(b.a) * b.cv * dt, Z = b.z + Math.sin(b.a) * b.cv * dt; if (this.afloat(X, Z, b.a, b.L, b.B)) this.go(b, X - b.x, Z - b.z); else b.cv = 0; } }
        else if (b.kind === 'kheya') this.row(b, dt, me);
        else {
          if ((b.chk -= dt) < 0) { b.chk = 1.5 + this.r(); const sd = Math.sign(b.off) || b.dir; let room = 1e9; for (const q of [0, 30, 90, 170, 260]) if (q < 200 || b.v > 4) room = Math.min(room, this.side(b.s + b.dir * (q + b.L / 2), sd)); b.want = sd * Math.min(Math.abs(b.want), Math.max(5, room - b.B / 2 - 9)); if (this.gate(b.x, b.z)) b.want = lim(b.want, 30); for (const q of [6, 14]) { const g = q * b.v, c = Math.cos(b.a), s = Math.sin(b.a); if (!this.afloat(b.x + c * g, b.z + s * g, b.a, b.L, b.B, Math.min(9, b.L * .2))) { b.want = Math.sign(b.want) * Math.max(0, Math.min(Math.abs(b.want), Math.abs(b.off)) - 14); b.chk = .7; break; } } } // the lookout sees the bank coming
          if (b.kind === 'kochu') { const d = Math.hypot(b.x - me.x, b.z - me.z); if (d < 90) { const c = Math.cos(me.a), s = Math.sin(me.a), f = (b.x - me.x) * c + (b.z - me.z) * s, l = -(b.x - me.x) * s + (b.z - me.z) * c; if (Math.abs(f) < me.L / 2 + 8 && Math.abs(l) < me.B / 2 + 8) { const g = Math.sign(l || 1) * dt * .9; b.x -= s * g; b.z += c * g; } } const q = this.path!.at(b.s).a; this.go(b, Math.cos(q) * b.v * b.dir * dt, Math.sin(q) * b.v * b.dir * dt); } // weed drifts with the stream and is parted by the bow
          else this.steer(b, dt, this.aim(b, dt, me));
        }
        if (!b.rival && !b.jam && !b.moor) this.keepWet(b, dt); b.ls = b.s; b.lo = b.off;
      }
      const ca = Math.cos(b.a), sa = Math.sin(b.a), hl = b.L * .4, hb = Math.max(2, b.B * .75), flat = b.kind === 'kochu', w0 = wave(b.x + ca * hl, b.z + sa * hl), w1 = flat ? w0 : wave(b.x - ca * hl, b.z - sa * hl), w2 = flat ? 0 : wave(b.x - sa * hb, b.z + ca * hb), w3 = flat ? 0 : wave(b.x + sa * hb, b.z - ca * hb), big = b.L > 30, y = flat ? w0 : (w0 + w1 + w2 + w3) / 4 + (big ? U.uAmp.value * .12 : 0), pit = flat ? 0 : Math.atan2(w0 - w1, hl * 2) * .9, x = b.x - O.x, z = b.z - O.z, roll = lim(Math.atan2(w3 - w2, hb * 2) * (big ? 1.25 : 1), .34) + Math.sin(t * .9 + b.ph) * U.uAmp.value * .015 - (b.yr || 0) * b.v * (b.B < 5 ? .05 : .035) + (b.kind === 'pal' ? -.06 : 0) + b.rl;
      const far = Math.hypot(x - (me.x - O.x), z - (me.z - O.z));
      if (b.ship) { b.ship.position.set(x, y, z); b.ship.rotation.set(roll, -b.a, pit, 'YXZ'); b.ship.visible = far < 5200; for (const f of b.ship.userData.far) f.visible = far < 1500; }
      else { const k = b.kind; this.e.set(roll, -b.a, pit + (b.kind === 'speed' ? .07 : 0), 'YXZ'); this.M.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e), this.s.set(1, 1, 1)); if (cnt[k] < this.im[k].instanceMatrix.count) { this.ph[k]?.setX(cnt[k], b.ph); this.im[k].setMatrixAt(cnt[k]++, this.M); } if (night && ln < 90 && far < 2200 && k !== 'kochu') lp.setXYZ(ln++, x - Math.cos(b.a) * b.L * .22, y + (b.L > 30 ? 8 : 2), z - Math.sin(b.a) * b.L * .22); }
      if (w < 64 && (b.cv ?? b.v) > 1.2 && far < 1500) { this.e.set(0, -b.a, 0); this.M.compose(this.v.set(x, 0, z), this.q.setFromEuler(this.e), this.s.set(b.L * .95, Math.min(1, (b.cv ?? b.v) / 7), b.B * 1.5)); this.wake.setMatrixAt(w++, this.M); }
    }
    this.lamps.visible = ln > 0; if (ln) { this.lamps.geometry.setDrawRange(0, ln); lp.needsUpdate = true; (this.lamps.material as THREE.PointsMaterial).opacity = Math.min(1, U.uNight.value * 1.2); } for (const k in this.ph) this.ph[k].needsUpdate = true;
    for (const k in this.im) { this.im[k].count = cnt[k]; this.im[k].instanceMatrix.needsUpdate = true; } this.wake.count = w; this.wake.instanceMatrix.needsUpdate = true;
  }
  /** Another hull has struck this boat: it is shoved, spun and set rocking, then finds its way again. */
  bump(b: Boat, dvx: number, dvz: number, w: number, dx: number, dz: number) { if (b.net) return; b.kx += dvx; b.kz += dvz; b.w = Math.max(-1.1, Math.min(1.1, w)); b.hit = 3; const l = -dvx * Math.sin(b.a) + dvz * Math.cos(b.a); b.rv += Math.max(-1.3, Math.min(1.3, l * (b.B < 5 ? .3 : .05))); this.drift(b, dx, dz); }
  /** Somebody else has moved her: read her place along the channel again. */
  touch(b: Boat) { this.fix(b); b.ls = b.s; b.lo = b.off; }
  private drift(b: Boat, dx: number, dz: number) { this.go(b, dx, dz); b.ls = b.s; b.lo = b.off; }
}
