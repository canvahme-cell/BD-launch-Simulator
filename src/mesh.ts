import * as THREE from 'three';
export type P2 = [number, number];
const tc = new THREE.Color();
/** Small geometry collector: everything with one material becomes one draw call. */
export class Geo {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = [];
  tri(a: number[], b: number[], c: number[], col: string, uv?: number[]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    this.p.push(...a, ...b, ...c); this.n.push(x, y, z, x, y, z, x, y, z); tc.set(col);
    for (let i = 0; i < 3; i++) this.c.push(tc.r, tc.g, tc.b);
    this.u.push(...(uv || [0, 0, 0, 0, 0, 0]));
  }
  quad(a: number[], b: number[], c: number[], d: number[], col: string, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    this.tri(a, b, c, col, [u0, v0, u1, v0, u1, v1]); this.tri(a, c, d, col, [u0, v0, u1, v1, u0, v1]);
  }
  /** Axis box, optionally turned by ry about its centre. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: string, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry), q = (i: number, j: number, k: number) => { const a = i * w / 2, b = k * d / 2; return [x + a * c + b * s, y + j * h / 2, z - a * s + b * c]; };
    const v = [q(-1, -1, -1), q(1, -1, -1), q(1, 1, -1), q(-1, 1, -1), q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)];
    for (const [a, b, e, f] of [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]]) this.quad(v[a], v[b], v[e], v[f], col);
  }
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, col: string, n = 8, lean: P2 = [0, 0]) {
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [x + Math.cos(a) * r0, y, z + Math.sin(a) * r0], B = [x + Math.cos(b) * r0, y, z + Math.sin(b) * r0];
      const D = [x + lean[0] + Math.cos(a) * r1, y + h, z + lean[1] + Math.sin(a) * r1], E = [x + lean[0] + Math.cos(b) * r1, y + h, z + lean[1] + Math.sin(b) * r1];
      this.quad(B, A, D, E, col); if (r1 > .02) this.tri([x + lean[0], y + h, z + lean[1]], E, D, col);
    }
  }
  append(g: Geo, smooth = false, u = 0) { if (smooth) g.n = Array.from(g.done(true).attributes.normal.array as Float32Array); if (u) g.u.fill(u); for (const k of ['p', 'n', 'u', 'c'] as const) for (const v of g[k]) this[k].push(v); }
  /** Beam between two points. */
  bar(a: number[], b: number[], r: number, col: string) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), s = new THREE.Vector3(0, 1, 0).cross(d); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize().multiplyScalar(r);
    const t = d.clone().cross(s).normalize().multiplyScalar(r), k = [[1, 1], [-1, 1], [-1, -1], [1, -1]], f = (o: number[], i: number) => [o[0] + s.x * k[i][0] + t.x * k[i][1], o[1] + s.y * k[i][0] + t.y * k[i][1], o[2] + s.z * k[i][0] + t.z * k[i][1]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(f(a, i), f(a, j), f(b, j), f(b, i), col); }
  }
  /** Vertical wall along an outline (clockwise seen from above faces outward). */
  wall(o: P2[], y0: number, y1: number, col: string, per: number, closed = true, i0 = 0, i1 = o.length, fit = false) {
    let len = 0; const m = o.length; if (fit) for (let i = i0; i < i1; i++) { const a = o[i % m], b = o[(i + 1) % m]; len += Math.hypot(a[0] - b[0], a[1] - b[1]); }
    let s = 0;
    for (let i = i0; i < i1; i++) {
      if (!closed && i === m - 1) break;
      const a = o[i % m], b = o[(i + 1) % m], d = Math.hypot(a[0] - b[0], a[1] - b[1]), u0 = fit ? s / len : s / per; s += d; const u1 = fit ? s / len : s / per;
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col, u0, 0, u1, 1);
    }
  }
  slab(o: P2[], y: number, th: number, col: string, edge = col) {
    const cx = o.reduce((s, p) => s + p[0], 0) / o.length;
    for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; this.tri([cx, y + th, 0], [a[0], y + th, a[1]], [b[0], y + th, b[1]], col); this.tri([cx, y, 0], [b[0], y, b[1]], [a[0], y, a[1]], '#8d9896'); }
    this.wall(o, y, y + th, edge, 1);
  }
  done(smooth = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (smooth) { // average normals by position
      const m = new Map<string, number[]>(), k = (i: number) => this.p.slice(i, i + 3).map(v => v.toFixed(2)).join();
      for (let i = 0; i < this.p.length; i += 3) { const q = k(i), v = m.get(q) || [0, 0, 0]; v[0] += this.n[i]; v[1] += this.n[i + 1]; v[2] += this.n[i + 2]; m.set(q, v); }
      const n = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i < this.p.length; i += 3) { const v = m.get(k(i))!, l = Math.hypot(v[0], v[1], v[2]) || 1; n.setXYZ(i / 3, v[0] / l, v[1] / l, v[2] / l); }
    }
    return g;
  }
}
export function canvas(w: number, h: number, f: (c: CanvasRenderingContext2D, w: number, h: number) => void, rep = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = THREE.RepeatWrapping; return t;
}
export const rng = (s: number) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const FONT = '"Baloo Da 2","Hind Siliguri",sans-serif';
