import type { Boat, Traffic } from './traffic';
interface Frame { x: number; z: number; a: number; heel: number; pitch: number; kn: number; b: { b: Boat; x: number; z: number; a: number; rl: number }[] }
interface Me { x: number; z: number; a: number; heel: number; pitch: number; kn: number }
const STEP = .1, KEEP = 450, mix = (a: number, b: number, t: number) => a + (b - a) * t, turn = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
/** The last forty-five seconds, kept as positions only. */
export class Replay {
  f: Frame[] = []; on = false; u = 0; mark = -1; shot = -1; rate = 1; clock = 0; hold = false; private acc = 0; private was: Frame | null = null;
  clear() { this.f = []; this.on = false; this.mark = -1; this.acc = 0; }
  private snap(G: Me, tr: Traffic): Frame { return { x: G.x, z: G.z, a: G.a, heel: G.heel, pitch: G.pitch, kn: G.kn, b: tr.list.filter(b => b.kind !== 'kochu' && Math.abs(b.x - G.x) + Math.abs(b.z - G.z) < 420).map(b => ({ b, x: b.x, z: b.z, a: b.a, rl: b.rl })) }; }
  rec(dt: number, G: Me, tr: Traffic) { this.acc += dt; if (this.acc < STEP) return; this.acc = 0; this.f.push(this.snap(G, tr)); if (this.f.length > KEEP) { this.f.shift(); if (this.mark >= 0) this.mark--; } }
  hit() { this.mark = this.f.length; }
  get ok() { return this.f.length > 25; }
  start(G: Me, tr: Traffic) { this.was = this.snap(G, tr); this.on = true; this.shot = -1; this.rate = 1; this.clock = 0; this.hold = false; this.u = this.mark > 0 ? Math.max(0, this.mark - 90) : 0; }
  private put(q: Frame, r: Frame, t: number, G: Me) { G.x = mix(q.x, r.x, t); G.z = mix(q.z, r.z, t); G.a = turn(q.a, r.a, t); G.heel = mix(q.heel, r.heel, t); G.pitch = mix(q.pitch, r.pitch, t); G.kn = mix(q.kn, r.kn, t); for (let i = 0; i < q.b.length; i++) { const m = q.b[i], n = r.b[i]?.b === m.b ? r.b[i] : r.b.find(o => o.b === m.b) || m; m.b.x = mix(m.x, n.x, t); m.b.z = mix(m.z, n.z, t); m.b.a = turn(m.a, n.a, t); m.b.rl = mix(m.rl, n.rl, t); } }
  /** Where she will be a little later, so that a camera on the bank can wait for her. */
  ahead(n: number) { return this.f[Math.min(this.f.length - 1, Math.floor(this.u) + n)]; }
  step(dt: number, G: Me) { this.clock += dt; if (this.hold) dt = 0; dt *= this.rate; const n = this.f.length - 1, slow = this.mark > 0 && Math.abs(this.u - this.mark) < 14 ? .35 : 1; this.u += dt / STEP * slow; if (this.u >= n) { this.u = 0; } const i = Math.floor(this.u); this.put(this.f[i], this.f[i + 1], this.u - i, G); }
  get at() { return this.u / Math.max(1, this.f.length - 1); }
  stop(G: Me) { if (this.was) this.put(this.was, this.was, 0, G); this.was = null; this.on = false; }
}
