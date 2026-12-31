import type { P2 } from './mesh';
/** Where a person may walk aboard: one outline per deck, with cabins, funnels and the wheelhouse cut out. */
export interface Level { y: number; out: P2[]; cut: P2[][] }
export interface Plan { levels: Level[]; stair: { hi: number; lo: number; z: number }; spawn: [number, number, number] }
export const inside = (x: number, z: number, o: P2[]) => { let r = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const a = o[i], b = o[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
export const rect = (x: number, z: number, w: number, d: number): P2[] => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
export class Avatar {
  x = 0; y = 0; z = 0; rot = 0; lv = 0; st = 0; moving = 0; look = 90; // st: 0 free, 1 on a stair above lv
  constructor(public p: Plan) { this.reset(); }
  reset() { const [l, x, z] = this.p.spawn; this.lv = l; this.x = x; this.z = z; this.y = this.p.levels[l].y; this.st = 0; }
  ok(l: number, x: number, z: number, m = .28) { const v = this.p.levels[l]; for (const [a, b] of [[m, 0], [-m, 0], [0, m], [0, -m]]) if (!inside(x + a, z + b, v.out)) return false; return !v.cut.some(c => inside(x, z, c)); }
  /** Up or down one deck by the nearest stair. */
  hop(d: number) { const n = Math.max(0, Math.min(this.p.levels.length - 1, this.lv + d)); if (n === this.lv) return false; this.lv = n; this.st = 0; this.x = d > 0 ? this.p.stair.lo - .35 : this.p.stair.hi + .5; this.z = (Math.sign(this.z) || 1) * this.p.stair.z; this.y = this.p.levels[n].y; this.rot = d > 0 ? Math.PI : 0; return true; }
  /** fx,fz: wanted direction in ship axes, length 0..1 */
  step(dt: number, fx: number, fz: number) {
    const len = Math.min(1, Math.hypot(fx, fz)); this.moving += ((len > .08 ? len : 0) - this.moving) * Math.min(1, dt * 9); if (len < .08) return;
    const v = (len > .8 ? 2.7 : 1.5) * dt, dx = fx / len * v, dz = fz / len * v, want = Math.atan2(fz, fx); let d = want - this.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); this.rot += d * Math.min(1, dt * 10);
    const { hi, lo, z } = this.p.stair, L = this.p.levels, near = Math.abs(Math.abs(this.z) - z) < .72;
    if (this.st) { const x = this.x + dx; if (x >= hi) this.st = 0; else if (x <= lo) { this.st = 0; this.lv++; } this.x = x; const t = Math.max(0, Math.min(1, (hi - x) / (hi - lo))); this.y = this.st ? L[this.lv].y + (L[this.lv + 1].y - L[this.lv].y) * t : L[this.lv].y; this.z = Math.sign(this.z) * Math.min(z + .4, Math.max(z - .4, Math.abs(this.z + dz))); return; }
    if (near && this.lv < L.length - 1 && this.x >= hi && this.x + dx < hi) { this.st = 1; this.x += dx; return; }
    if (near && this.lv > 0 && this.x <= lo && this.x + dx > lo) { this.st = 1; this.lv--; this.x += dx; return; }
    if (this.ok(this.lv, this.x + dx, this.z + dz)) { this.x += dx; this.z += dz; } else if (this.ok(this.lv, this.x + dx, this.z)) this.x += dx; else if (this.ok(this.lv, this.x, this.z + dz)) this.z += dz;
    this.y = L[this.lv].y;
  }
}
