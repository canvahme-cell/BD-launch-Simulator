import * as THREE from 'three';
import * as geo from './geo';
import { O, wave } from './env';
import { Geo } from './mesh';
import { solidMat, glow } from './ship';
import type { Boat } from './traffic';
export interface Buoy { x: number; z: number; s: number; off: number; red: boolean; dx: number; dz: number; lean: number; hit: number }
const STEP = 430, MAX = 40;
const shape = (c: string, can: boolean) => { const g = new Geo(); g.cyl(0, -.5, 0, 1.25, 1.35, 1.1, c, 12); g.cyl(0, .6, 0, 1.35, .9, .3, '#e9e6da', 12); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .78; g.bar([Math.cos(a) * .8, .8, Math.sin(a) * .8], [Math.cos(a) * .3, 3.1, Math.sin(a) * .3], .06, c); } if (can) g.cyl(0, 3.1, 0, .5, .5, .8, c, 10); else g.cyl(0, 3.1, 0, .62, .03, 1, c, 10); g.cyl(0, can ? 3.9 : 3.95, 0, .13, .13, .3, '#fff6df', 6); return g.done(); };
/** Lateral marks either side of the channel. Going up from the sea: red to port, green to starboard. */
export class Aids {
  grp = new THREE.Group(); list: Buoy[] = []; private memo = new Map<number, Buoy[]>(); private path: geo.Path | null = null; private im: THREE.InstancedMesh[]; private pts: THREE.Points; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private one = new THREE.Vector3(1, 1, 1); private v = new THREE.Vector3(); private t = 0;
  constructor() { this.im = [shape('#c8202f', true), shape('#1c8a4c', false)].map(g => { const m = new THREE.InstancedMesh(g, solidMat(), MAX); m.frustumCulled = false; m.count = 0; this.grp.add(m); return m; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX * 6), 3)); this.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: glow(), size: 9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true })); this.pts.frustumCulled = false; this.pts.renderOrder = 6; this.grp.add(this.pts); }
  /** sea: +1 when the path runs down to the sea. */
  update(dt: number, path: geo.Path | null, s: number, sea: number, night: number, t: number, boats: Boat[], blocked: (x: number, z: number) => boolean, me?: { x: number; z: number; a: number; L: number; B: number; kn: number }, onHit?: (b: Buoy) => void) {
    if (path !== this.path) { this.path = path; this.memo.clear(); this.list = []; this.t = 0; }
    if (!path) { this.im[0].count = this.im[1].count = 0; this.pts.visible = false; return; }
    if ((this.t -= dt) <= 0 && !geo.loading()) { this.t = .5; const out: Buoy[] = []; for (let k = Math.max(2, Math.ceil((s - 700) / STEP)); k <= (s + 2700) / STEP; k++) { const S = k * STEP; if (S > path.len - 700) break; let m = this.memo.get(k); if (!m) { m = []; if (path.open(S) >= .95) { const p = path.at(S); for (const d of [1, -1]) { const a = p.a + d * Math.PI / 2, room = geo.ray(p.x, p.z, a, 260, 10); if (room < 78) continue; const o = Math.min(room - 14, Math.max(60, room * .5)), x = p.x + Math.cos(a) * o, z = p.z + Math.sin(a) * o; if (geo.water0(x, z) < .7 || blocked(x, z)) continue; m.push({ x, z, s: S, off: o * d, red: d * sea > 0, dx: 0, dz: 0, lean: 0, hit: 0 }); } } this.memo.set(k, m); } out.push(...m); } this.list = out; }
    const n = [0, 0], pa = this.pts.geometry.attributes.position as THREE.BufferAttribute, ca = this.pts.geometry.attributes.color as THREE.BufferAttribute; let l = 0;
    for (const b of this.list) {
      b.hit = Math.max(0, b.hit - dt); const e = Math.exp(-dt * .25); b.dx *= e; b.dz *= e; b.lean *= Math.exp(-dt * .9); const x = b.x + b.dx, z = b.z + b.dz;
      if (me) { const c = Math.cos(me.a), q = Math.sin(me.a), rx = x - me.x, rz = z - me.z, f = rx * c + rz * q, w = -rx * q + rz * c, hb = (me.B / 2 + 1.3) * (f > me.L * .3 ? 1 - (f - me.L * .3) / (me.L * .25) : 1); if (Math.abs(f) < me.L / 2 + 1 && Math.abs(w) < hb) { const push = (hb - Math.abs(w) + .1) * (Math.sign(w) || 1); b.dx += -q * push; b.dz += c * push; b.lean = Math.min(1, b.lean + dt * 4); if (!b.hit && Math.abs(me.kn) > .8) onHit?.(b); b.hit = 6; } }
      for (const o of boats) { if (o.L <= 9 || o.port !== undefined || o.net || o.kind === 'kochu') continue; const d = (b.s - o.s) * o.dir; if (d < -o.L / 2 - 8 || d > o.L / 2 + 20 + o.v * 12) continue; const g = o.off - b.off, need = o.B / 2 + 5, in0 = -Math.sign(b.off) || 1; if (Math.abs(o.want - b.off) < need) o.sx = b.off + (g * in0 > -need * .5 ? in0 : -in0) * (need + 3) - o.want; } // seen ahead: she gives the buoy room with her helm
      const i = b.red ? 0 : 1; if (n[i] >= MAX || l >= MAX * 2) continue; const y = wave(x, z) * .9; this.e.set(Math.sin(t * 1.3 + b.s) * .07 + b.lean * .6, b.s, Math.cos(t * 1.1 + b.off) * .06); this.im[i].setMatrixAt(n[i]++, this.M.compose(this.v.set(x - O.x, y, z - O.z), this.q.setFromEuler(this.e), this.one));
      const on = ((t + b.s * .013) % 3) < .7 ? 1 : 0; pa.setXYZ(l, x - O.x, y + 4.3, z - O.z); ca.setXYZ(l, b.red ? on : .1 * on, b.red ? .12 * on : on, .15 * on); l++;
    }
    for (const i of [0, 1]) { this.im[i].count = n[i]; this.im[i].instanceMatrix.needsUpdate = true; } this.pts.visible = night > .15 && l > 0; this.pts.geometry.setDrawRange(0, l); pa.needsUpdate = ca.needsUpdate = true;
  }
}
