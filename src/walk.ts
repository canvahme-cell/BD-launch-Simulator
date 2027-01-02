import type { P2 } from './mesh';
/** Where a person may walk aboard: one outline per deck, with cabins, funnels and the wheelhouse cut out. */
export interface Level { y: number; out: P2[]; cut: P2[][] }
export interface Plan { levels: Level[]; stair: { hi: number; lo: number; z: number }; spawn: [number, number, number] }
export const inside = (x: number, z: number, o: P2[]) => { let r = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const a = o[i], b = o[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
export const rect = (x: number, z: number, w: number, d: number): P2[] => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
/** Someone or something that takes up room on a deck. */
export interface Body { x: number; z: number; r: number; vx?: number; vz?: number }
const TURN = [0, .28, .56, .85, 1.15, 1.5];
/** The way a person goes round others: straight on if it is clear, else the smallest turn that is, keeping to the side already chosen. null: no way through. */
export function dodge(x: number, z: number, ux: number, uz: number, me: number, look: number, near: Body[], ok: (x: number, z: number) => boolean, side: number): { ux: number; uz: number; off: number } | null {
  for (const reach of [look, look * .45]) for (const t of TURN) for (const s of t ? [side || 1, -(side || 1)] : [1]) {
    const c = Math.cos(t * s), n = Math.sin(t * s), vx = ux * c - uz * n, vz = ux * n + uz * c; if (!ok(x + vx * .34, z + vz * .34) || (reach > .8 && t && !ok(x + vx * .7, z + vz * .7))) continue; let clear = true;
    for (const b of near) { const k = b.vx || b.vz ? .5 : 0, px = b.x + (b.vx || 0) * k - x, pz = b.z + (b.vz || 0) * k - z, al = px * vx + pz * vz; if (al <= 0 || al > reach + b.r) continue; if (Math.abs(px * vz - pz * vx) < me + b.r) { clear = false; break; } }
    if (clear) return { ux: vx, uz: vz, off: t * s }; }
  return null;
}
/** Nobody stands inside anybody: whoever is too close is eased apart. */
export function part(o: { x: number; z: number }, me: number, near: Body[], ok: (x: number, z: number) => boolean, dt: number) { for (const b of near) { const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), gap = me + b.r - d; if (gap <= 0) continue; const q = Math.min(gap, dt * 1.6), nx = d > .01 ? dx / d : 1, nz = d > .01 ? dz / d : 0; if (ok(o.x + nx * q, o.z + nz * q)) { o.x += nx * q; o.z += nz * q; } else if (ok(o.x - nz * q, o.z + nx * q)) { o.x -= nz * q; o.z += nx * q; } } }
export class Avatar {
  near: Body[] = []; side = 0; held = 0; private vx = 0; private vz = 0; private keep = 0;
  x = 0; y = 0; z = 0; rot = 0; lv = 0; st = 0; moving = 0; look = 90; // st: 0 free, 1 on a stair above lv
  constructor(public p: Plan) { this.reset(); }
  reset() { const [l, x, z] = this.p.spawn; this.lv = l; this.x = x; this.z = z; this.y = this.p.levels[l].y; this.st = 0; this.vx = this.vz = this.held = 0; }
  ok(l: number, x: number, z: number, m = .28) { const v = this.p.levels[l]; for (const [a, b] of [[m, 0], [-m, 0], [0, m], [0, -m]]) if (!inside(x + a, z + b, v.out)) return false; return !v.cut.some(c => inside(x, z, c)); }
  /** Where the stair from deck l upward meets that deck: short of the cabins, if they come that far aft. */
  foot(l: number) { const { hi, z } = this.p.stair; let h = hi; for (const c of this.p.levels[l].cut) if (inside(hi + .05, z, c)) h = Math.min(h, Math.min(...c.map(q => q[0])) - .12); return h; }
  /** Nobody is left inside a bulkhead: out to the nearest clear planks. */
  free() { if (this.ok(this.lv, this.x, this.z, .2)) return; for (let r = .2; r < 9; r += .2) for (let i = 0; i < 16; i++) { const x = this.x + Math.cos(i * .3927) * r, z = this.z + Math.sin(i * .3927) * r; if (this.ok(this.lv, x, z)) { this.x = x; this.z = z; return; } } }
  /** Up or down one deck by the nearest stair. */
  hop(d: number) { const n = Math.max(0, Math.min(this.p.levels.length - 1, this.lv + d)); if (n === this.lv) return false; this.lv = n; this.st = 0; this.x = d > 0 ? this.p.stair.lo - .35 : this.foot(n) === this.p.stair.hi ? this.p.stair.hi + .5 : this.foot(n); this.z = (Math.sign(this.z) || 1) * this.p.stair.z; this.y = this.p.levels[n].y; this.rot = d > 0 ? Math.PI : 0; this.free(); return true; }
  /** fx,fz: wanted direction in ship axes, length 0..1 */
  step(dt: number, fx: number, fz: number) {
    const len = Math.min(1, Math.hypot(fx, fz)); this.moving += ((len > .08 ? len : 0) - this.moving) * Math.min(1, dt * 9); const free = (x: number, z: number) => this.ok(this.lv, x, z); if (len < .08) { this.vx = this.vz = this.held = 0; if (!this.st) part(this, .22, this.near, free, dt); return; }
    let ux = fx / len, uz = fz / len, slow = 1; if (!this.st) { // he sees the next metre and a half, and turns a shoulder when it is tight
      const me = this.held > .5 ? .15 : .24, g = dodge(this.x, this.z, ux, uz, me, 1.5, this.near, free, this.side); this.keep -= dt; if (!g) { this.held += dt; slow = this.held > .25 ? 0 : .3; } else { if (g.off) { this.side = Math.sign(g.off); this.keep = .9; this.held = Math.max(0, this.held - dt * .5); } else { this.held = 0; if (this.keep < 0) this.side = 0; } ux = g.ux; uz = g.uz; slow = 1 - Math.abs(g.off) * .3; } }
    const sp = (len > .8 ? 2.7 : 1.5) * slow, e = Math.min(1, dt * 8); this.vx += (ux * sp - this.vx) * e; this.vz += (uz * sp - this.vz) * e; if (!slow) this.moving *= 1 - e; const dx = this.vx * dt, dz = this.vz * dt, want = Math.atan2(uz, ux); let d = want - this.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); this.rot += d * Math.min(1, dt * 10);
    const { lo, z } = this.p.stair, hi = this.foot(this.lv), L = this.p.levels, near = Math.abs(Math.abs(this.z) - z) < .72;
    if (this.st) { const x = this.x + dx; if (x >= hi) { this.st = 0; this.x = x; this.free(); this.y = L[this.lv].y; return; } else if (x <= lo) { this.st = 0; this.lv++; } this.x = x; const t = Math.max(0, Math.min(1, (hi - x) / (hi - lo))); this.y = this.st ? L[this.lv].y + (L[this.lv + 1].y - L[this.lv].y) * t : L[this.lv].y; this.z = Math.sign(this.z) * Math.min(z + .4, Math.max(z - .4, Math.abs(this.z + dz))); return; }
    if (near && this.lv < L.length - 1 && this.x >= hi && this.x + dx < hi) { this.st = 1; this.x += dx; return; }
    if (near && this.lv > 0 && this.x <= lo && this.x + dx > lo) { this.st = 1; this.lv--; this.x += dx; return; }
    if (this.ok(this.lv, this.x + dx, this.z + dz)) { this.x += dx; this.z += dz; } else if (this.ok(this.lv, this.x + dx, this.z)) this.x += dx; else if (this.ok(this.lv, this.x, this.z + dz)) this.z += dz;
    part(this, .2, this.near, free, dt); this.y = L[this.lv].y;
  }
}
