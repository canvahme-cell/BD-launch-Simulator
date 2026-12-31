import * as THREE from 'three';
import * as geo from './geo';
import { O, wave, U } from './env';
import { boats, solidMat, wakeGeo, buildShip, freeShip, type Ship } from './ship';
import { SHIPS } from './data';
import { rng } from './mesh';
export interface Boat { kind: string; s: number; dir: number; off: number; want: number; v: number; x: number; z: number; a: number; L: number; B: number; ship?: THREE.Group; id?: string; hit: number; chk: number; rival?: boolean; done?: number; ph: number; honk: number }
const KIND: Record<string, { L: number; B: number; v: number; n: number }> = { nouka: { L: 9, B: 2, v: 1.4, n: 30 }, trawler: { L: 17, B: 4.2, v: 5, n: 9 }, bulk: { L: 58, B: 10, v: 6.5, n: 7 } };
/** Shared launch models: every vessel of one name uses the same geometry. */
export class Pool {
  m = new Map<string, Ship>();
  get(id: string) { let s = this.m.get(id); if (!s) this.m.set(id, s = buildShip(id)); return s; }
  copy(id: string) { const g = this.get(id).group.clone(); g.userData.id = id; g.userData.far = this.get(id).far.map(f => g.children[this.get(id).group.children.indexOf(f)]); return g; }
  clear(keep: Set<string>) { for (const [k, s] of this.m) if (!keep.has(k)) { freeShip(s); this.m.delete(k); } }
}
const wm = (o: number) => new THREE.ShaderMaterial({ uniforms: { ...U, uO: { value: o } } as any, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vU;varying float vK;varying vec2 vP;uniform vec2 uOff;void main(){vU=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vK=length(instanceMatrix[1].xyz);vP=w.xz+uOff;w.y+=.12;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform sampler2D tN;uniform float uT;uniform vec3 uAmb,uSunC;varying vec2 vU;varying float vK;varying vec2 vP;void main(){float n=texture2D(tN,vP/5.+uT*.03).b*.6+texture2D(tN,vP/17.).b*.6;float e=abs(vU.y),t=vU.x;float a=smoothstep(.62,.93,e)*(1.-smoothstep(.93,1.,e))*1.1+(1.-smoothstep(.12,.4,e))*.75*(1.-t);a*=smoothstep(0.,.1,t)*(1.-t)*(1.-t)*smoothstep(.2,.75,n+(1.-t)*.35)*vK;gl_FragColor=vec4(vec3(.9,.9,.84)*(uAmb*.85+uSunC*.3),min(a,.8));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
export class Traffic {
  grp = new THREE.Group(); list: Boat[] = []; im: Record<string, THREE.InstancedMesh> = {}; wake: THREE.InstancedMesh; path: geo.Path | null = null; density = 1; launches = 4;
  private r = rng(Date.now() & 0xffff); private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private s = new THREE.Vector3();
  onHonk = (_d: number, _p: number) => {};
  constructor(public pool: Pool) {
    const g = boats(); for (const k in g) { const m = new THREE.InstancedMesh(g[k], solidMat(), KIND[k].n); m.frustumCulled = false; m.count = 0; this.im[k] = m; this.grp.add(m); }
    this.wake = new THREE.InstancedMesh(wakeGeo(), wm(1), 64); this.wake.frustumCulled = false; this.wake.count = 0; this.wake.renderOrder = 3; this.grp.add(this.wake);
  }
  clear() { for (const b of this.list) b.ship?.removeFromParent(); this.list = []; }
  setPath(p: geo.Path | null) { this.clear(); this.path = p; }
  private side(s: number, dir: number) { const p = this.path!.at(s), a = p.a + Math.PI / 2 * dir; return geo.ray(p.x, p.z, a, 420, 15); }
  spawn(kind: string, s: number, id?: string, dir = this.r() < .5 ? 1 : -1): Boat | null {
    if (!this.path || s < 500 || s > this.path.len - 450) return null;
    const room = this.side(s, dir), k = id ? SHIPS[id] : KIND[kind]; if (room < k.B * 2 + 22) return null;
    // keep to the right; small craft hug the bank
    const off = dir * (kind === 'nouka' ? Math.min(room * (.45 + this.r() * .42), room - 9) : Math.min(room * (.4 + this.r() * .3), room - k.B - 8));
    const b: Boat = { kind, s, dir, off, want: off, v: id ? SHIPS[id].kn * .514 * 2.1 : KIND[kind].v * (.7 + this.r() * .5), x: 0, z: 0, a: 0, L: k.L, B: k.B, id, hit: 0, chk: this.r() * 3, ph: this.r() * 9, honk: 0 };
    if (id) { b.ship = this.pool.copy(id); this.grp.add(b.ship); } this.list.push(b); this.place(b, 0); return b;
  }
  private place(b: Boat, dt: number) { const p = this.path!.at(b.s), a = p.a, nx = -Math.sin(a), nz = Math.cos(a), x = p.x + nx * b.off, z = p.z + nz * b.off; const t = b.dir > 0 ? a : a + Math.PI; if (!dt) b.a = t; else { let d = t - b.a; d = Math.atan2(Math.sin(d), Math.cos(d)); b.a += d * Math.min(1, dt * .5); } b.x = x; b.z = z; }
  private squeeze(b: Boat) { const o = this.path!.open(b.s); if (o < 1) { const lim = 34 + o * 400; b.off = Math.max(-lim, Math.min(lim, b.off)); } }
  fill(ps: number, ids: string[], all = false) {
    const n: Record<string, number> = { nouka: 0, trawler: 0, bulk: 0, launch: 0 }; for (const b of this.list) n[b.kind]++;
    const at = () => ps + (all ? (this.r() - .35) * 4200 : (this.r() < .72 ? 1700 + this.r() * 1500 : -1500 - this.r() * 500));
    for (const k in KIND) { const w = Math.round(KIND[k].n * this.density); for (let i = n[k], t = 0; i < w && t < (all ? 60 : 1); t++) { const s = at(); if (Math.abs(s - ps) > 170 && this.spawn(k, s)) i++; } }
    if (ids.length) for (let i = n.launch, t = 0; i < this.launches && t < (all ? 16 : 1); t++) { const id = ids[this.r() * ids.length | 0], s = at(); if (Math.abs(s - ps) > 500 && !this.list.some(b => b.id === id || (b.id && Math.abs(b.s - s) < 350)) && this.spawn('launch', s, id)) i++; }
  }
  update(dt: number, t: number, me: { x: number; z: number; a: number; s: number; L: number; B: number; kn: number }, active: boolean) {
    const cnt: Record<string, number> = { nouka: 0, trawler: 0, bulk: 0 }; let w = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      if (active) {
        b.s += b.v * b.dir * dt; b.hit = Math.max(0, b.hit - dt); b.honk -= dt;
        const ds = (b.s - me.s); if (!b.rival && (Math.abs(ds) > 3600 || b.s < 300 || b.s > this.path!.len - 260)) { b.ship?.removeFromParent(); this.list.splice(i, 1); continue; }
        if ((b.chk -= dt) < 0) { b.chk = 1.5 + this.r(); const sd = Math.sign(b.off) || b.dir, room = this.side(b.s + b.dir * 60, sd); b.want = sd * Math.min(Math.abs(b.want), Math.max(5, room - b.B / 2 - 7)); }
        // give way to the player
        const dx = b.x - me.x, dz = b.z - me.z, d2 = dx * dx + dz * dz; let push = 0;
        if (d2 < 62500) { const c = Math.cos(me.a), s = Math.sin(me.a), f = dx * c + dz * s, l = -dx * s + dz * c; if (f > -me.L / 2 - b.L && Math.abs(l) < me.B / 2 + b.B / 2 + 16) { const pa = this.path!.at(b.s).a, sgn = Math.sign(l || 1) * Math.sign(Math.cos(me.a - pa) || 1); push = sgn * (b.kind === 'nouka' ? 5 : 7); const room = this.side(b.s, Math.sign(push)); if (Math.abs(b.off + push * .5) > room - b.B - 4 && Math.sign(b.off) === Math.sign(push)) push = 0; if (b.id && b.honk < 0 && me.kn > 3) { b.honk = 25; this.onHonk(Math.sqrt(d2), .9 + b.ph * .03); } } }
        b.off += (push || (b.want - b.off) * .05) * dt; this.squeeze(b); this.place(b, dt);
      }
      const y = b.kind === 'launch' ? wave(b.x, b.z) * .35 : wave(b.x, b.z) * .8, x = b.x - O.x, z = b.z - O.z, roll = Math.sin(t * .9 + b.ph) * U.uAmp.value * (b.id ? .02 : .09);
      const far = Math.hypot(x - (me.x - O.x), z - (me.z - O.z));
      if (b.ship) { b.ship.position.set(x, y, z); b.ship.rotation.set(roll, -b.a, 0, 'YXZ'); b.ship.visible = far < 5200; for (const f of b.ship.userData.far) f.visible = far < 1500; }
      else { const k = b.kind; this.e.set(roll, -b.a, Math.sin(t * 1.1 + b.ph) * U.uAmp.value * .06, 'YXZ'); this.M.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e), this.s.set(1, 1, 1)); if (cnt[k] < this.im[k].instanceMatrix.count) this.im[k].setMatrixAt(cnt[k]++, this.M); }
      if (w < 64 && b.v > 1.2 && far < 1500) { this.e.set(0, -b.a, 0); this.M.compose(this.v.set(x, 0, z), this.q.setFromEuler(this.e), this.s.set(b.L * .95, Math.min(1, b.v / 7), b.B * 1.5)); this.wake.setMatrixAt(w++, this.M); }
    }
    for (const k in this.im) { this.im[k].count = cnt[k]; this.im[k].instanceMatrix.needsUpdate = true; } this.wake.count = w; this.wake.instanceMatrix.needsUpdate = true;
  }
  /** First vessel overlapping the player's hull. */
  hit(me: { x: number; z: number; a: number; L: number; B: number }) {
    const c = Math.cos(me.a), s = Math.sin(me.a);
    for (const b of this.list) { if (b.hit > 0) continue; const dx = b.x - me.x, dz = b.z - me.z; if (dx * dx + dz * dz > (me.L + b.L) ** 2 / 3) continue; const d = b.a - me.a, cc = Math.abs(Math.cos(d)), ss = Math.abs(Math.sin(d)), hx = (b.L * cc + b.B * ss) / 2 * .88, hz = (b.L * ss + b.B * cc) / 2 * .88; if (Math.abs(dx * c + dz * s) < me.L / 2 * .95 + hx && Math.abs(-dx * s + dz * c) < me.B / 2 * .9 + hz) return { b, side: Math.sign(-dx * s + dz * c) }; }
    return null;
  }
}
