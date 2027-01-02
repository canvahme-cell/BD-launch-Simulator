// The working crowd of a ghat: porters under their loads, hawkers, rickshaws. One set, moved to whichever ghat is nearest.
import * as THREE from 'three';
import { Geo } from './mesh';
import { Cast, type Actor } from './people';
import { solidMat } from './ship';
import type { Ghat } from './props';
/** A porter's round: from the landing down the gangway to the launch and back. */
interface Leg { x: number; y: number; z: number }
export function rickshaw() {
  const g = new Geo(), C = ['#c8202f', '#f2c14a', '#1f8a70']; const wheel = (x: number, z: number) => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283; g.bar([x + Math.cos(a) * .36, .38 + Math.sin(a) * .36, z], [x + Math.cos(b) * .36, .38 + Math.sin(b) * .36, z], .035, '#1b1b1b'); if (i % 2) g.bar([x, .38, z], [x + Math.cos(a) * .35, .38 + Math.sin(a) * .35, z], .012, '#c9ced0'); } };
  wheel(-.6, .52); wheel(-.6, -.52); wheel(1.25, 0); g.bar([-.5, .6, 0], [.95, .75, 0], .05, C[0]); g.bar([1.25, .4, 0], [1.05, 1.15, 0], .04, '#444'); g.bar([1.05, 1.15, -.28], [1.05, 1.15, .28], .03, '#999'); g.box(.5, .98, 0, .3, .1, .22, '#222'); g.box(-.55, .8, 0, .8, .32, 1, C[0]); g.box(-.6, 1.02, 0, .6, .12, .92, '#f0e6cc'); g.box(-.15, .62, 0, .5, .05, .9, C[1]);
  for (let k = 0; k < 6; k++) { const t = 1 + k * .38, u = t + .38, P = (q: number, z: number) => [-.5 + Math.cos(q) * .78, 1.12 + Math.sin(q) * .85, z]; g.quad(P(t, -.56), P(t, .56), P(u, .56), P(u, -.56), C[k % 3]); g.quad(P(t, .56), P(t, -.56), P(u, -.56), P(u, .56), C[k % 3]); }
  g.box(.5, 1.24, 0, .28, .46, .36, '#6f9cc4'); g.cyl(.56, 1.48, 0, .09, .1, .2, '#7a4e33', 8); g.cyl(.54, 1.64, 0, .11, .05, .08, '#17120f', 8); for (const s of [.16, -.16]) { g.bar([.62, 1.4, s * 1.2], [1.02, 1.16, s * 1.4], .04, '#7a4e33'); g.bar([.5, 1.02, s * .7], [.86, .74, s], .07, '#3d4f7a'); g.bar([.86, .74, s], [.66, .34 + s * .4, s], .05, '#7a4e33'); } // the puller
  g.box(-.62, 1.3, .22, .3, .5, .34, '#c2185b'); g.cyl(-.6, 1.55, .22, .1, .09, .2, '#8f5f3f', 8); g.box(-.62, 1.3, -.22, .3, .5, .34, '#f2efe4'); g.cyl(-.6, 1.55, -.22, .1, .09, .2, '#7a4e33', 8); return g.done();
}
export class Bustle {
  grp = new THREE.Group(); g: Ghat | null = null; private cast: Cast; private load: THREE.InstancedMesh; private cart: THREE.InstancedMesh; private list: Actor[] = []; private way: { k: 0 | 1 | 2; p: Leg[]; sum: number[]; all: number; ph: number; v: number }[] = []; private M = new THREE.Matrix4(); private c = new THREE.Color(); private half = 30; private land = 2; private zl = -18; np = 0;
  constructor(tier: number) { this.np = tier ? 22 : 14; this.cast = new Cast(this.np); const sack = new Geo(); sack.box(0, 0, 0, .62, .34, .95, '#ffffff'); sack.box(0, .18, 0, .5, .08, .8, '#f2f2f2'); this.load = new THREE.InstancedMesh(sack.done(), solidMat(), this.np); this.cart = new THREE.InstancedMesh(rickshaw(), solidMat(), 6); this.load.frustumCulled = this.cart.frustumCulled = false; this.grp.add(this.cast.mesh, this.load, this.cart); this.grp.visible = false; }
  /** Settle at a ghat: `at` is where our launch lies along the quay. */
  settle(g: Ghat, at: number) {
    this.g = g; const w = g.way!, gang = w.x.slice().sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]; this.half = Math.min(44, (g.hi - g.lo) / 2 - 2); this.land = w.land; this.zl = w.zl; this.list = []; this.way = [];
    for (let i = 0; i < this.np; i++) { const k = (i % 7 < 4 ? 0 : i % 7 < 6 ? 1 : 2) as 0 | 1 | 2, sd = i % 2 ? 1 : -1, off = ((i * 37) % 11 - 5), lim = (v: number) => Math.max(g.lo + 2, Math.min(g.hi - 2, v));
      const p: Leg[] = k === 0 ? [{ x: gang + off * 1.6, y: w.land, z: w.zl - (i % 3) * 1.5 }, { x: gang + sd * w.w * .25, y: w.land, z: w.z0 }, { x: gang + sd * w.w * .25, y: w.top, z: w.z1 }, { x: lim(at + off * .9), y: w.top, z: 13 }, { x: lim(at + sd * 2.4), y: w.top, z: 19 }] : k === 1 ? [{ x: lim(at - 16 + off), y: w.top, z: 12 + (i % 3) * 1.7 }, { x: lim(at + 16 + off), y: w.top, z: 12 + (i % 3) * 1.7 }] : [{ x: gang - 14 + off, y: w.land, z: w.zl + 2 }, { x: gang + 14 + off, y: w.land, z: w.zl + 2 }];
      const sum = p.slice(1).map((q, j) => Math.hypot(q.x - p[j].x, q.z - p[j].z)), v = k === 0 ? 1.15 + (i % 4) * .08 : .5; this.way.push({ k, p, sum, all: sum.reduce((a, b) => a + b, 0), ph: i * 23.7, v }); this.list.push({ pose: 'walk', x: 0, y: -50, z: 0, rot: 0, look: k === 0 ? 100 + i * 7 % 60 : [5, 104, 8, 109, 207][i % 5] + i, ph: i * .9, amp: k ? 4.2 : 6.6 });
      this.load.setColorAt(i, this.c.set(['#d8c49a', '#b98a4e', '#e3d6b0', '#3c7f8d', '#c9a24a', '#7fa05a', '#b8483c'][i % 7])); }
    this.cast.set(this.list); this.load.count = this.np; if (this.load.instanceColor) this.load.instanceColor.needsUpdate = true; this.cart.count = this.half > 20 ? 6 : 2;
  }
  tick(t: number, O: THREE.Vector3, far: boolean) {
    this.grp.visible = !!this.g && !far; if (!this.grp.visible) return; const g = this.g!; this.grp.position.set(g.x - O.x, 0, g.z - O.z); this.grp.rotation.y = g.grp.rotation.y; const M = this.M;
    this.way.forEach((w, i) => { const rest = w.k === 1 ? 9 : 5, T0 = w.all / w.v, u = (t + w.ph) % (2 * (T0 + rest)), go = u < T0 + rest, q = Math.min(1, (go ? u : u - T0 - rest) / T0), still = q >= 1; let d = (go ? q : 1 - q) * w.all, k = 0; while (k < w.sum.length - 1 && d > w.sum[k]) d -= w.sum[k++]; const a = w.p[k], b = w.p[k + 1], f = Math.min(1, d / Math.max(.01, w.sum[k])), A = this.list[i], dx = (b.x - a.x) * (go ? 1 : -1), dz = (b.z - a.z) * (go ? 1 : -1);
      A.x = a.x + (b.x - a.x) * f; A.y = a.y + (b.y - a.y) * f; A.z = a.z + (b.z - a.z) * f; A.rot = still && w.k ? Math.PI / 2 : Math.atan2(dz, dx); A.pose = still ? w.k ? 'sell' : 'stand' : 'walk'; this.cast.put(i); const full = w.k === 1 ? 1 : w.k === 0 && go !== (i % 3 === 0) ? 1 : 0, c = Math.cos(A.rot), s = Math.sin(A.rot), on = w.k ? .38 : .02;
      M.makeRotationY(-A.rot); M.setPosition(A.x + c * on, full ? A.y + (w.k ? 1.02 : 1.86) : -60, A.z + s * on); if (w.k) M.scale(new THREE.Vector3(.7, .6, .7)); this.load.setMatrixAt(i, M); }); this.load.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.cart.count; i++) { const sp = 1.9 + (i % 3) * .35, len = this.half * 2, u = (t * sp + i * 31) % (len * 2), go = u < len, x = (go ? u : len * 2 - u) - this.half; M.makeRotationY(go ? 0 : Math.PI); M.setPosition(x, this.land, this.zl - 2.4 - (go ? 0 : 2.2)); this.cart.setMatrixAt(i, M); } this.cart.instanceMatrix.needsUpdate = true;
  }
}
