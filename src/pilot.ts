// The helmsman's way back: when she lies off the route, the shortest way to the ghat that keeps to the water.
import * as geo from './geo';
const R = 190, M = R * 2 + 1, BLOCK = 133; // cells each way from the ship, about 35 m each: 6.5 km
const cls = new Uint8Array(M * M), cost = new Float64Array(M * M), from = new Int32Array(M * M), mark = new Float64Array(M * M);
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
export interface Way { p: geo.Path; s: number; join: number }
/** Null when no water joins the two within reach. `posts` are bridge piers and the like. */
export function wayBack(x: number, z: number, path: geo.Path, end: number, posts: { x: number; z: number }[]): Way | null {
  const dx = geo.W.dx, dz = geo.W.dy, x0 = x - R * dx, z0 = z - R * dz, cell = (a: number, b: number) => { const i = Math.round((a - x0) / dx), j = Math.round((b - z0) / dz); return i < 2 || j < 2 || i > M - 3 || j > M - 3 ? -1 : j * M + i; };
  // 3 land, 2 beside it, 1 a cell farther out, 0 open water
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) { const a = x0 + i * dx, b = z0 + j * dz; cls[k] = !geo.inside(a, b) || geo.water(a, b) * 255 < BLOCK ? 3 : 0; }
  for (const p of posts) { const k = cell(p.x, p.z); if (k >= 0) cls[k] = 3; }
  for (let v = 3; v > 1; v--) for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const k = j * M + i; if (cls[k] !== v) continue; for (let d = 0; d < 8; d++) { const q = k + DX[d] + DZ[d] * M; if (cls[q] < v - 1) cls[q] = v - 1; } }
  // where the route runs, and what is left of it from there
  mark.fill(-1); for (let s = 0; s <= end; s += 25) { const q = path.at(s), k = cell(q.x, q.z); if (k >= 0 && cls[k] < 3) mark[k] = s; }
  cost.fill(1e18); from.fill(-1); let at = R * M + R;
  if (cls[at] === 3) { let bd = 1e9; for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const k = (R + j) * M + R + i, d = i * i + j * j; if (cls[k] < 3 && d < bd) { bd = d; at = k; } } if (bd > 1e8) return null; }
  const heap: number[] = [], put = (k: number) => { let i = heap.length; heap.push(k); while (i) { const p = (i - 1) >> 1; if (cost[heap[p]] <= cost[k]) break; heap[i] = heap[p]; i = p; } heap[i] = k; };
  const take = () => { const o = heap[0], k = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && cost[heap[c + 1]] < cost[heap[c]]) c++; if (cost[heap[c]] >= cost[k]) break; heap[i] = heap[c]; i = c; } heap[i] = k; } return o; };
  cost[at] = 0; put(at); const done = new Uint8Array(M * M); let best = -1, bv = 1e18;
  while (heap.length) { const k = take(); if (done[k]) continue; done[k] = 1; const c = cost[k]; if (c + 0 > bv) break; if (mark[k] >= 0) { const t = c + Math.max(0, end - mark[k]); if (t < bv) { bv = t; best = k; } if (c > cost[best] + 1500) break; }
    const i = k % M, j = (k / M) | 0; if (i < 2 || j < 2 || i > M - 3 || j > M - 3) continue;
    for (let d = 0; d < 8; d++) { const q = k + DX[d] + DZ[d] * M; if (cls[q] === 3 || done[q]) continue; if (d > 3 && (cls[k + DX[d]] === 3 || cls[k + DZ[d] * M] === 3)) continue; const n = c + Math.hypot(DX[d] * dx, DZ[d] * dz) * [1, 1.7, 5][cls[q]]; if (n < cost[q]) { cost[q] = n; from[q] = k; put(q); } } }
  if (best < 0) return null;
  const ks: number[] = []; for (let k = best; k >= 0; k = from[k]) ks.push(k); ks.reverse();
  const px = (k: number) => x0 + (k % M) * dx, pz = (k: number) => z0 + ((k / M) | 0) * dz;
  const clear = (a: number, b: number) => { const ax = px(a), az = pz(a), ex = px(b) - ax, ez = pz(b) - az, n = Math.ceil(Math.hypot(ex, ez) / 16), w = Math.max(cls[a], cls[b]); for (let i = 1; i < n; i++) { const c = cell(ax + ex * i / n, az + ez * i / n); if (c < 0 || cls[c] > Math.min(w, 2)) return false; } return true; };
  // pull the line straight where the water allows, then lay it out in short steps and run it on along the route
  const pts = [x, z]; let i = 0; while (i < ks.length - 1) { let j = Math.min(ks.length - 1, i + 70); while (j > i + 1 && !clear(ks[i], ks[j])) j--; const a = pts[pts.length - 2], b = pts[pts.length - 1], ex = px(ks[j]) - a, ez = pz(ks[j]) - b, n = Math.max(1, Math.round(Math.hypot(ex, ez) / 40)); for (let u = 1; u <= n; u++) pts.push(a + ex * u / n, b + ez * u / n); i = j; }
  const join = mark[best]; for (let s = join + 40; s < Math.min(end, join + 700); s += 40) { const q = path.at(s); pts.push(q.x, q.z); } if (pts.length < 4) { const q = path.at(join + 40); pts.push(q.x, q.z); }
  for (let r = 0; r < 2; r++) for (let n = 2; n < pts.length - 2; n += 2) { const a = (pts[n - 2] + pts[n + 2] + pts[n] * 2) / 4, b = (pts[n - 1] + pts[n + 3] + pts[n + 1] * 2) / 4, c = cell(a, b); if (c < 0 || cls[c] < 2) { pts[n] = a; pts[n + 1] = b; } } // no sharp corners
  return { p: new geo.Path(pts), s: 0, join };
}
