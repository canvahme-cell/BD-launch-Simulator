/** Real hull shapes against each other: separating-axis test, contact point and an impulse with spin. */
export interface Body { x: number; z: number; a: number; vx: number; vz: number; w: number; m: number; i: number; poly: Float64Array }
export interface Contact { nx: number; nz: number; depth: number; x: number; z: number }
// fraction of length, fraction of beam: pointed bow, full shoulders, slightly narrowed stern
const SHAPE = [.5, 0, .4, .27, .24, .47, -.42, .5, -.5, .38, -.5, -.38, -.42, -.5, .24, -.47, .4, -.27];
export function hull(x: number, z: number, a: number, L: number, B: number, out = new Float64Array(SHAPE.length)) { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < SHAPE.length; i += 2) { const f = SHAPE[i] * L, l = SHAPE[i + 1] * B; out[i] = x + c * f - s * l; out[i + 1] = z + s * f + c * l; } return out; }
export function box(x: number, z: number, a: number, L: number, B: number) { const c = Math.cos(a), s = Math.sin(a), o = new Float64Array(8); [[.5, .5], [-.5, .5], [-.5, -.5], [.5, -.5]].forEach(([f, l], i) => { o[i * 2] = x + c * f * L - s * l * B; o[i * 2 + 1] = z + s * f * L + c * l * B; }); return o; }
export const mass = (L: number, B: number) => L * B * B * .3;
export const inertia = (m: number, L: number) => m * L * L / 11;
const has = (p: Float64Array, x: number, z: number) => { let sg = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, k = (p[j] - p[i]) * (z - p[i + 1]) - (p[j + 1] - p[i + 1]) * (x - p[i]); if (Math.abs(k) < 1e-9) continue; if (!sg) sg = Math.sign(k); else if (Math.sign(k) !== sg) return false; } return true; };
/** Overlap of two convex outlines; the normal points from b towards a. */
export function meet(a: Float64Array, b: Float64Array): Contact | null {
  let best = 1e9, nx = 0, nz = 0;
  for (const p of [a, b]) for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; let ex = p[j + 1] - p[i + 1], ez = p[i] - p[j]; const n = Math.hypot(ex, ez) || 1; ex /= n; ez /= n; let a0 = 1e12, a1 = -1e12, b0 = 1e12, b1 = -1e12; for (let k = 0; k < a.length; k += 2) { const d = a[k] * ex + a[k + 1] * ez; if (d < a0) a0 = d; if (d > a1) a1 = d; } for (let k = 0; k < b.length; k += 2) { const d = b[k] * ex + b[k + 1] * ez; if (d < b0) b0 = d; if (d > b1) b1 = d; } const u = a1 - b0, v = b1 - a0; if (u <= 0 || v <= 0) return null; if (u < best) { best = u; nx = -ex; nz = -ez; } if (v < best) { best = v; nx = ex; nz = ez; } }
  let x = 0, z = 0, n = 0; for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < p.length; i += 2) if (has(q, p[i], p[i + 1])) { x += p[i]; z += p[i + 1]; n++; }
  if (!n) { for (const p of [a, b]) { let k = 0, m = 1e12; const sg = p === a ? 1 : -1; for (let i = 0; i < p.length; i += 2) { const d = (p[i] * nx + p[i + 1] * nz) * sg; if (d < m) { m = d; k = i; } } x += p[k]; z += p[k + 1]; n++; } }
  return { nx, nz, depth: best, x: x / n, z: z / n };
}
/** Knocks both bodies apart; returns the closing speed at the point of contact (m/s). Fixed things have m = Infinity. */
export function knock(a: Body, b: Body, c: Contact, bounce = .16, rub = .12) {
  const ax = c.x - a.x, az = c.z - a.z, bx = c.x - b.x, bz = c.z - b.z, rvx = a.vx - a.w * az - b.vx + b.w * bz, rvz = a.vz + a.w * ax - b.vz - b.w * bx, vn = -(rvx * c.nx + rvz * c.nz); if (vn <= 0) return 0;
  const ra = ax * c.nz - az * c.nx, rb = bx * c.nz - bz * c.nx, j = (1 + bounce) * vn / (1 / a.m + 1 / b.m + ra * ra / a.i + rb * rb / b.i); let tx = -c.nz, tz = c.nx; const vt = rvx * tx + rvz * tz, f = -Math.sign(vt) * Math.min(j * rub, Math.abs(vt) * .5 / (1 / a.m + 1 / b.m)); tx = tx * f + c.nx * j; tz = tz * f + c.nz * j;
  a.vx += tx / a.m; a.vz += tz / a.m; a.w += (ax * tz - az * tx) / a.i; b.vx -= tx / b.m; b.vz -= tz / b.m; b.w -= (bx * tz - bz * tx) / b.i; return vn;
}
