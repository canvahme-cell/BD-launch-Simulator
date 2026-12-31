import * as THREE from 'three';
import { O } from './env';
import { glow } from './ship';
/** Welding sparks in the yard, and paper streamers when a launch is handed over. */
export class Sparks {
  n = 150; pts: THREE.Points; private p = new Float32Array(450); private c = new Float32Array(450); private v = new Float32Array(600); private w = new Float64Array(300); private i = 0; private live = 0;
  constructor() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); this.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: glow(), size: .85, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.pts.frustumCulled = false; this.pts.renderOrder = 8; this.pts.visible = false; }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, r: number, g: number, b: number) { const i = this.i = (this.i + 1) % this.n; this.w[i * 2] = x; this.w[i * 2 + 1] = z; this.p[i * 3 + 1] = y; this.v.set([vx, vy, vz, life], i * 4); this.c.set([r, g, b], i * 3); this.live = Math.max(this.live, life); }
  weld(x: number, y: number, z: number) { const R = Math.random; for (let k = 0; k < 4; k++) { const a = R() * 6.28, s = 1 + R() * 5; this.add(x, y, z, Math.cos(a) * s, R() * 5, Math.sin(a) * s, .35 + R() * .6, 2.2, 1.3 + R() * .6, .5); } this.add(x, y, z, 0, 0, 0, .06, 3, 4, 6); }
  party(x: number, y: number, z: number, s: number) { const R = Math.random, K = [[2, .3, .3], [.3, 1.6, .5], [.4, .7, 2], [2, 1.5, .2]]; for (let k = 0; k < 70; k++) { const a = R() * 6.28, q = K[k % 4]; this.add(x + (R() - .5) * s, y, z + (R() - .5) * s * .3, Math.cos(a) * 5, 7 + R() * 8, Math.sin(a) * 5, 1.6 + R() * 1.6, q[0], q[1], q[2]); } }
  update(dt: number) { this.pts.visible = this.live > 0; if (!this.pts.visible) return; this.live -= dt; for (let i = 0; i < this.n; i++) { const o = i * 4; if ((this.v[o + 3] -= dt) <= 0) { this.p[i * 3 + 1] = -99; continue; } this.v[o + 1] -= 8 * dt; this.w[i * 2] += this.v[o] * dt; this.w[i * 2 + 1] += this.v[o + 2] * dt; this.p[i * 3 + 1] += this.v[o + 1] * dt; this.p[i * 3] = this.w[i * 2] - O.x; this.p[i * 3 + 2] = this.w[i * 2 + 1] - O.z; } this.pts.geometry.attributes.position.needsUpdate = this.pts.geometry.attributes.color.needsUpdate = true; }
}
