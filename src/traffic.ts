import * as THREE from 'three';
import * as geo from './geo';
import { O, wave, U } from './env';
import { boats, solidMat, wakeGeo, buildShip, freeShip, type Ship } from './ship';
import { SHIPS } from './data';
import { rng } from './mesh';
export interface Boat { kind: string; s: number; dir: number; off: number; want: number; v: number; x: number; z: number; a: number; L: number; B: number; ship?: THREE.Group; id?: string; hit: number; chk: number; rival?: boolean; done?: number; ph: number; honk: number; kx: number; kz: number; w: number; rl: number; rv: number; net?: string; keep?: number; name?: string; gone?: number; lost?: boolean; rush?: number }
const KIND: Record<string, { L: number; B: number; v: number; n: number }> = { nouka: { L: 9, B: 2, v: 1.4, n: 30 }, trawler: { L: 17, B: 4.2, v: 5, n: 9 }, bulk: { L: 58, B: 10, v: 6.5, n: 6 }, pal: { L: 12, B: 2.6, v: 2.6, n: 7 }, jele: { L: 10.5, B: 2.2, v: .5, n: 12 }, speed: { L: 7.4, B: 2.3, v: 15, n: 4 }, tanker: { L: 66, B: 11, v: 6, n: 3 }, kochu: { L: 9, B: 6, v: .55, n: 34 } };
const SMALL = new Set(['nouka', 'jele', 'pal', 'kochu']);
/** Shared launch models: every vessel of one name uses the same geometry. */
export class Pool {
  m = new Map<string, Ship>();
  get(id: string): Ship { let s = this.m.get(id); if (!s) this.m.set(id, s = buildShip(id)); return s; }
  copy(id: string) { const g = this.get(id).group.clone(); g.userData.id = id; const src = this.get(id); g.userData.people = g.children[src.group.children.indexOf(src.people)]; g.userData.people.layers.disable(1); g.userData.people.visible = false; g.userData.far = this.get(id).far.map(f => g.children[this.get(id).group.children.indexOf(f)]); return g; }
  clear(keep: Set<string>) { for (const [k, s] of this.m) if (!keep.has(k)) { freeShip(s); this.m.delete(k); } }
}
const wm = (o: number) => new THREE.ShaderMaterial({ uniforms: { ...U, uO: { value: o } } as any, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vU;varying float vK;varying vec2 vP;uniform vec2 uOff;void main(){vU=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vK=length(instanceMatrix[1].xyz);vP=w.xz+uOff;w.y+=.12;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform sampler2D tN;uniform float uT;uniform vec3 uAmb,uSunC;varying vec2 vU;varying float vK;varying vec2 vP;void main(){float n=texture2D(tN,vP/5.+uT*.03).b*.6+texture2D(tN,vP/17.).b*.6;float n3=texture2D(tN,vP/2.2-uT*.05).b,t=vU.x,e=abs(vU.y)+(n-.6)*.22;float a=smoothstep(.6,.86,e)*(1.-smoothstep(.86,1.,e))*smoothstep(.42+t*.25,.72+t*.2,n*.6+n3*.45)*.9*smoothstep(.08,.3,t)+(1.-smoothstep(.12,.4,e))*.75*(1.-t);a*=smoothstep(0.,.1,t)*(1.-t)*(1.-t)*smoothstep(.2,.75,n+(1.-t)*.35)*vK;gl_FragColor=vec4(vec3(.9,.9,.84)*(uAmb*.85+uSunC*.3),min(a,.8));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
export class Traffic {
  grp = new THREE.Group(); list: Boat[] = []; im: Record<string, THREE.InstancedMesh> = {}; wake: THREE.InstancedMesh; path: geo.Path | null = null; density = 1; launches = 4; yield = false;
  private r = rng(Date.now() & 0xffff); private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private s = new THREE.Vector3();
  onHonk = (_d: number, _p: number) => {};
  constructor(public pool: Pool) {
    const g = boats(); for (const k in g) { const m = new THREE.InstancedMesh(g[k], solidMat(), KIND[k].n); m.frustumCulled = false; m.count = 0; this.im[k] = m; this.grp.add(m); }
    this.wake = new THREE.InstancedMesh(wakeGeo(), wm(1), 64); this.wake.frustumCulled = false; this.wake.count = 0; this.wake.renderOrder = 3; this.grp.add(this.wake);
  }
  clear() { for (const b of this.list) b.ship?.removeFromParent(); this.list = []; }
  setPath(p: geo.Path | null) { this.clear(); this.path = p; }
  private side(s: number, dir: number) { const p = this.path!.at(s), a = p.a + Math.PI / 2 * dir; const r = geo.ray(p.x, p.z, a, 420, 15); for (let d = 15; d < r; d += 15) if (this.blocked(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d)) return d - 12; return r; }
  blocked = (_x: number, _z: number) => false;
  spawn(kind: string, s: number, id?: string, dir = kind === 'kochu' ? 1 : this.r() < .5 ? 1 : -1): Boat | null {
    if (!this.path || s < 500 || s > this.path.len - 450) return null;
    const room = this.side(s, dir), k = id ? SHIPS[id] : KIND[kind]; if (room < k.B * 2 + 22) return null;
    // keep to the right; small craft hug the bank
    const off = (kind === 'kochu' && this.r() < .5 ? -1 : 1) * dir * (SMALL.has(kind) ? Math.min(room * ((kind === 'kochu' ? .1 : .45) + this.r() * (kind === 'kochu' ? .85 : .42)), room - 9) : Math.min(room * (.4 + this.r() * .3), room - k.B - 8));
    const b: Boat = { kind, s, dir, off, want: off, v: id ? SHIPS[id].kn * .514 * 2.1 : KIND[kind].v * (.7 + this.r() * .5), x: 0, z: 0, a: 0, L: k.L, B: k.B, id, hit: 0, chk: this.r() * 3, ph: this.r() * 9, honk: 0, kx: 0, kz: 0, w: 0, rl: 0, rv: 0 };
    this.place(b, 0); if (!this.afloat(b.x, b.z, b.a, b.L, b.B, 5)) { b.off *= .5; b.want = b.off; this.place(b, 0); if (!this.afloat(b.x, b.z, b.a, b.L, b.B, 5)) return null; } if (id) { b.ship = this.pool.copy(id); this.grp.add(b.ship); } this.list.push(b); return b;
  }
  /** A launch steered by somebody else, over the network. */
  guest(id: string, peer: string, at: { x: number; z: number; a: number }): Boat { const k = SHIPS[id], b: Boat = { kind: 'launch', s: 0, dir: 1, off: 0, want: 0, v: 0, ...at, L: k.L, B: k.B, id, net: peer, rival: true, hit: 0, chk: 0, ph: 1, honk: 0, kx: 0, kz: 0, w: 0, rl: 0, rv: 0, ship: this.pool.copy(id) }; this.grp.add(b.ship!); this.list.push(b); return b; }
  private place(b: Boat, dt: number) { const p = this.path!.at(b.s), a = p.a, nx = -Math.sin(a), nz = Math.cos(a), x = p.x + nx * b.off, z = p.z + nz * b.off; const t = b.dir > 0 ? a : a + Math.PI; if (!dt) b.a = t; else { let d = t - b.a; d = Math.atan2(Math.sin(d), Math.cos(d)); b.a += d * Math.min(1, dt * .5); } b.x = x; b.z = z; }
  /** The whole hull, and a little water ahead of the bow, must be afloat. */
  afloat(x: number, z: number, a: number, L: number, B: number, m = 2) { const c = Math.cos(a), s = Math.sin(a), h = B / 2 + m; for (const [f, l] of [[.5 * L + m * 2, 0], [.3 * L, h], [.3 * L, -h], [-.45 * L, h], [-.45 * L, -h]]) if (geo.water(x + c * f - s * l, z + s * f + c * l) < .56) return false; return true; }
  /** If the bank has come too close, slide back towards the channel, which is always deep. */
  private keepWet(b: Boat, dt: number) { if (this.afloat(b.x, b.z, b.a, b.L, b.B)) return; const step = Math.max(dt * 5, .4); for (let i = 0; i < 90 && !this.afloat(b.x, b.z, b.a, b.L, b.B, 0); i++) { if (Math.abs(b.off) < step) { b.off = 0; const p = this.path!.at(b.s); b.a = b.dir > 0 ? p.a : p.a + Math.PI; this.place(b, 0); break; } b.off -= Math.sign(b.off) * step * (i > 12 ? 4 : 1); this.place(b, 1e-6); } if (Math.abs(b.off) > step) { b.off -= Math.sign(b.off) * step; b.want = Math.sign(b.off) * Math.min(Math.abs(b.want), Math.abs(b.off)); this.place(b, 1e-6); } }
  gate = (_x: number, _z: number) => false;
  private squeeze(b: Boat) { const o = this.path!.open(b.s); if (o < 1) { const lim = 34 + o * 400; b.off = Math.max(-lim, Math.min(lim, b.off)); } }
  fill(ps: number, ids: string[], all = false) {
    const n: Record<string, number> = { launch: 0 }; for (const k in KIND) n[k] = 0; for (const b of this.list) n[b.kind]++;
    const at = () => ps + (all ? (this.r() - .35) * 4200 : (this.r() < .72 ? 1700 + this.r() * 1500 : -1500 - this.r() * 500));
    for (const k in KIND) { const w = Math.round(KIND[k].n * this.density); for (let i = n[k], t = 0; i < w && t < (all ? 60 : 1); t++) { const s = at(); if (Math.abs(s - ps) > 170 && this.spawn(k, s)) i++; } }
    if (ids.length) for (let i = n.launch, t = 0; i < this.launches && t < (all ? 16 : 1); t++) { const id = ids[this.r() * ids.length | 0], s = at(); if (Math.abs(s - ps) > 500 && !this.list.some(b => b.id === id || (b.id && Math.abs(b.s - s) < 350)) && this.spawn('launch', s, id)) i++; }
  }
  update(dt: number, t: number, me: { x: number; z: number; a: number; s: number; L: number; B: number; kn: number }, active: boolean) {
    const cnt: Record<string, number> = {}; for (const k in KIND) cnt[k] = 0; let w = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      if (active && !b.net) {
        b.s += b.v * b.dir * dt * (b.hit > 0 ? .25 : 1) * ((b.keep || 0) > 0 ? .4 : (b.rush || 0) > 0 ? 1.35 : 1); b.rush = Math.max(0, (b.rush || 0) - dt); b.keep = Math.max(0, (b.keep || 0) - dt); b.hit = Math.max(0, b.hit - dt); b.honk -= dt; if (b.kx || b.kz || b.w) { const h = Math.min(dt, .1); this.drift(b, b.kx * h, b.kz * h); b.a += b.w * h; const e = Math.exp(-h * .8); b.kx *= e; b.kz *= e; b.w *= e; if (Math.abs(b.kx) + Math.abs(b.kz) + Math.abs(b.w) < .02) b.kx = b.kz = b.w = 0; } { const h = Math.min(dt, .05); b.rv += (-b.rl * (b.B < 5 ? 14 : 5) - b.rv * .9) * h; b.rl += b.rv * h; }
        if (b.kind !== 'kochu') for (let j = 0; j < i; j++) { const o = this.list[j]; if (o.kind === 'kochu') continue; const ds2 = Math.abs(o.s - b.s), gap = (o.B + b.B) / 2 + 4 - Math.abs(o.off - b.off); if (gap > 0 && ds2 < (o.L + b.L) / 2 + 14) { const sg = Math.sign(b.off - o.off) || 1, q = Math.min(gap, 3) * dt, bl = b.L / (o.L + b.L); b.off += sg * q * (1 - bl) * 2; o.off -= sg * q * bl * 2; } } // boats keep clear of one another
        const ds = (b.s - me.s); if (!b.rival && (Math.abs(ds) > 3600 || b.s < 300 || b.s > this.path!.len - 260)) { b.ship?.removeFromParent(); this.list.splice(i, 1); continue; }
        if ((b.chk -= dt) < 0) { b.chk = 1.5 + this.r(); const sd = Math.sign(b.off) || b.dir; let room = 1e9; for (const q of [30, 90, 170]) room = Math.min(room, this.side(b.s + b.dir * (q + b.L / 2), sd)); b.want = sd * Math.min(Math.abs(b.want), Math.max(5, room - b.B / 2 - 9)); if (this.gate(b.x, b.z)) b.want = Math.max(-30, Math.min(30, b.want)); }
        // give way to the player
        const dx = b.x - me.x, dz = b.z - me.z, d2 = dx * dx + dz * dz; let push = 0;
        if (d2 < 62500) { const c = Math.cos(me.a), s = Math.sin(me.a), f = dx * c + dz * s, l = -dx * s + dz * c; if (f > -me.L / 2 - b.L && Math.abs(l) < me.B / 2 + b.B / 2 + 16) { const pa = this.path!.at(b.s).a, sgn = Math.sign(l || 1) * Math.sign(Math.cos(me.a - pa) || 1); push = sgn * (this.yield ? 7 : Math.min(5, .5 + b.v * .55)); const room = this.side(b.s, Math.sign(push)); if (Math.abs(b.off + push * .5) > room - b.B - 4 && Math.sign(b.off) === Math.sign(push)) push = 0; if (b.id && b.honk < 0 && me.kn > 3) { b.honk = 25; this.onHonk(Math.sqrt(d2), .9 + b.ph * .03); } } }
        const lead = b.want - b.off; b.off += (push || Math.sign(lead) * Math.min(Math.abs(lead) * .25, Math.max(1.2, b.v * .4))) * dt; this.squeeze(b); this.place(b, dt); if (!b.rival) this.keepWet(b, dt);
      }
      const y = b.kind === 'launch' ? wave(b.x, b.z) * .35 : wave(b.x, b.z) * .8, x = b.x - O.x, z = b.z - O.z, roll = Math.sin(t * .9 + b.ph) * U.uAmp.value * (b.id ? .02 : b.kind === 'kochu' ? .02 : .09) + (b.kind === 'pal' ? -.06 : 0) + b.rl;
      const far = Math.hypot(x - (me.x - O.x), z - (me.z - O.z));
      if (b.ship) { b.ship.position.set(x, y, z); b.ship.rotation.set(roll, -b.a, 0, 'YXZ'); b.ship.visible = far < 5200; for (const f of b.ship.userData.far) f.visible = far < 1500; }
      else { const k = b.kind; this.e.set(roll, -b.a, Math.sin(t * 1.1 + b.ph) * U.uAmp.value * .06 + (b.kind === 'speed' ? .07 : 0), 'YXZ'); this.M.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e), this.s.set(1, 1, 1)); if (cnt[k] < this.im[k].instanceMatrix.count) this.im[k].setMatrixAt(cnt[k]++, this.M); }
      if (w < 64 && b.v > 1.2 && far < 1500) { this.e.set(0, -b.a, 0); this.M.compose(this.v.set(x, 0, z), this.q.setFromEuler(this.e), this.s.set(b.L * .95, Math.min(1, b.v / 7), b.B * 1.5)); this.wake.setMatrixAt(w++, this.M); }
    }
    for (const k in this.im) { this.im[k].count = cnt[k]; this.im[k].instanceMatrix.needsUpdate = true; } this.wake.count = w; this.wake.instanceMatrix.needsUpdate = true;
  }
  /** Another hull has struck this boat: it is shoved, spun and set rocking, then finds its way again. */
  bump(b: Boat, dvx: number, dvz: number, w: number, dx: number, dz: number) { if (b.net) return; b.kx += dvx; b.kz += dvz; b.w = Math.max(-1.1, Math.min(1.1, w)); b.hit = 3; const l = -dvx * Math.sin(b.a) + dvz * Math.cos(b.a); b.rv += Math.max(-1.3, Math.min(1.3, l * (b.B < 5 ? .3 : .05))); this.drift(b, dx, dz); }
  private drift(b: Boat, dx: number, dz: number) { const a = this.path!.at(b.s).a, c = Math.cos(a), s = Math.sin(a); b.s += dx * c + dz * s; b.off += -dx * s + dz * c; b.x += dx; b.z += dz; }
}
