// Real-world map at true 1:1 scale. Water line: Sentinel-2, December 2026, 11 m cells near the routes (`fine`)
// and 34 m cells everywhere; land cover: ESA WorldCover 2021 on the same 1/3000° grid.
// World axes: x = metres east, z = metres south of the map's north-west corner.
import * as THREE from 'three';

export interface Bridge { x: number; z: number; a: number; l: number; r: number; rail: boolean; name: string | null }
interface World { dx: number; dy: number; T: number; w: number; h: number; tiles: string[]; fine: string[]; marks: number[]; ero: number[]; ghats: Record<string, number[]>; routes: Record<string, (string | number)[]>; alt: Record<string, number[]>; bridges: Bridge[] }
/** How many buildings stand near each ghat: what the local trade goes by. */
export let real: Record<string, number> = {};
/** What is surveyed within a kilometre of a ghat, as tools/townpack.py writes it. */
export type Mark = [string, number, number, number, string, number]; export interface TownData { b: number[]; r: number[][]; w: number[][]; g: unknown[]; p: Mark[]; m: number[] }
export const towns: Record<string, TownData> = {}; const asked = new Map<string, number>(); export let townN = 0; export const noTown = new Set<string>();
export function townOf(id: string): TownData | null { if (towns[id]) return towns[id]; const t = performance.now(); if (!(t - (asked.get(id) ?? -1e9) < 20000)) { asked.set(id, t); fetch(`./geo/t/${id}.json`).then(r => { if (!r.ok) throw Error(id); return r.json(); }).then(d => { const k = Object.keys(towns); if (k.length > 7) { delete towns[k[0]]; asked.delete(k[0]); } towns[id] = d; townN++; noTown.delete(id); }).catch(() => { noTown.add(id); /* the random town stands in until it comes */ }); } return null; }
export let W: World;
export const N = 768; // window texture: 3x3 tiles
type Tile = { a: Uint8Array; b: Uint8Array };
const tiles = new Map<string, Tile | Promise<Tile>>();
let have = new Set<string>();
const SEA: Tile = { a: new Uint8Array(65536).fill(16), b: new Uint8Array(65536) };

export const tex = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N);
tex.magFilter = tex.minFilter = THREE.LinearFilter;
export const win = { x: 0, z: 0, tx: -99, tz: -99 }; // world position of the window's corner

export async function init() {
  W = await (await fetch('./geo/world.json')).json(); fetch('./geo/ghats.json').then(r => r.json()).then(r => { real = r; }).catch(() => { /* fall back to the random town */ });
  have = new Set(W.tiles); haveF = new Set(W.fine);
}
const cv = document.createElement('canvas'); cv.width = cv.height = 256;
const cx = cv.getContext('2d', { willReadFrequently: true })!;
async function load(key: string): Promise<Tile> {
  const r = await fetch(`./geo/${key}.png`);
  if (!r.ok) throw Error('map tile ' + key);
  const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' });
  cx.drawImage(im, 0, 0); im.close();
  const d = cx.getImageData(0, 0, 256, 256).data, a = new Uint8Array(65536), b = new Uint8Array(65536);
  for (let i = 0; i < 65536; i++) { a[i] = Math.round(d[i * 4] / 15); b[i] = d[i * 4 + 1]; }
  return { a, b };
}
function tile(tx: number, tz: number): Tile | null {
  const k = tx + '_' + tz;
  if (!have.has(k)) return SEA;
  const t = tiles.get(k);
  if (!t) {
    const p = load(k).then(v => (tiles.set(k, v), v), e => { tiles.delete(k); throw e; });
    p.catch(() => {}); tiles.set(k, p);
    return null;
  }
  return t instanceof Promise ? null : t;
}
let filling = false;
/** Keep the 3x3 tile window centred on the player. Returns true when it moved. */
export function follow(x: number, z: number): boolean {
  const tx = Math.floor(x / W.dx / 256), tz = Math.floor(z / W.dy / 256);
  if (tx === win.tx && tz === win.tz) return false;
  // hysteresis: only move once clearly inside the next tile
  if (Math.abs(tx - win.tx) < 2 && Math.abs(tz - win.tz) < 2) {
    const u = x / W.dx / 256 - win.tx, v = z / W.dy / 256 - win.tz;
    if (u > -.08 && u < 1.08 && v > -.08 && v < 1.08) return false;
  }
  let ok = true;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!tile(tx + i, tz + j)) ok = false;
  if (!ok) { filling = true; return false; }
  filling = false;
  const out = tex.image.data as unknown as Uint8Array;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const t = tile(tx + i - 1, tz + j - 1)!;
    for (let r = 0; r < 256; r++) {
      let o = ((j * 256 + r) * N + i * 256) * 4, s = r * 256;
      for (let c = 0; c < 256; c++, s++, o += 4) {
        const b = t.b[s];
        out[o] = t.a[s] * 255 >> 4; out[o + 1] = (b & 3) * 85; out[o + 2] = (b >> 2 & 3) * 85; out[o + 3] = (b >> 4 & 3) * 85;
      }
    }
  }
  tex.needsUpdate = true;
  win.tx = tx; win.tz = tz; win.x = (tx - 1) * 256 * W.dx; win.z = (tz - 1) * 256 * W.dy;
  for (const k of tiles.keys()) { const [a, b] = k.split('_').map(Number); if (Math.abs(a - tx) > 3 || Math.abs(b - tz) > 3) tiles.delete(k); }
  return true;
}
export async function goto(x: number, z: number) {
  const tx = Math.floor(x / W.dx / 256), tz = Math.floor(z / W.dy / 256);
  win.tx = win.tz = -99; fwin.cx = fwin.cz = -1e9;
  // the frame loop also calls follow(), so test the result, not who loaded it
  for (let n = 0; n < 1200; n++) { follow(x, z); followF(x, z); if (win.tx === tx && win.tz === tz && fwin.cx > -1e8) return; await new Promise(r => setTimeout(r, 25)); }
  throw Error('map did not load');
}
export const loading = () => filling || fwin.cx < -1e8;
// ---- the fine layer: 4x4 chunks of 256 cells, 11 m each. r = water level, g = 0 no data, 1/4 plain, up to 1 on a road
export const NF = 1024, CH = 256; let haveF = new Set<string>();
export const fine = new THREE.DataTexture(new Uint8Array(NF * NF * 2), NF, NF, THREE.RGFormat); fine.magFilter = fine.minFilter = THREE.LinearFilter; fine.unpackAlignment = 2;
export const fwin = { x: 0, z: 0, cx: -1e9, cz: -1e9 };
const chunks = new Map<string, Uint8Array>(), coming = new Set<string>(), NONE = new Uint8Array(CH * CH * 2).map((_, i) => i & 1 ? 0 : 255), cf = document.createElement('canvas'); cf.width = cf.height = CH; const cfx = cf.getContext('2d', { willReadFrequently: true })!;
/** One file holds nine chunks; they are unpacked one at a time so that no frame has to wait. */
async function loadF(key: string) {
  coming.add(key); try {
    const r = await fetch(`./geo/f/${key}.png`); if (!r.ok) throw Error('map tile f/' + key); const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), [tx, tz] = key.split('_').map(Number);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { cfx.drawImage(im, -i * CH, -j * CH); const d = cfx.getImageData(0, 0, CH, CH).data, o = new Uint8Array(CH * CH * 2); for (let k = 0, p = 0; k < o.length; k += 2, p += 4) { const v = d[p], w = v & 31, q = v >> 5; o[k] = Math.min(255, w * 16); o[k + 1] = q > 2 ? 255 : q > 1 ? 190 : 72; } chunks.set((tx * 3 + i) + '_' + (tz * 3 + j), o); await new Promise(f => setTimeout(f, 0)); }
    im.close();
  } catch (e) { setTimeout(() => coming.delete(key), 1500); throw e; } coming.delete(key);
}
const chunk = (cx: number, cz: number) => { const c = chunks.get(cx + '_' + cz); if (c) return c; const k = Math.floor(cx / 3) + '_' + Math.floor(cz / 3); if (!haveF.has(k)) return NONE; if (!coming.has(k)) loadF(k).catch(() => {}); return null; };
/** Keep the fine window round the player; true when it moved. */
export function followF(x: number, z: number): boolean {
  const u = x / (W.dx / 3 * CH), v = z / (W.dy / 3 * CH), cx = Math.round(u) - 2, cz = Math.round(v) - 2; if (Math.abs(u - fwin.cx - 2) < .62 && Math.abs(v - fwin.cz - 2) < .62) return false;
  let ok = true; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (!chunk(cx + i, cz + j)) ok = false; if (!ok) return false;
  const out = fine.image.data as unknown as Uint8Array; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const c = chunk(cx + i, cz + j)!; for (let r = 0; r < CH; r++) out.set(c.subarray(r * CH * 2, (r + 1) * CH * 2), ((j * CH + r) * NF + i * CH) * 2); }
  fine.needsUpdate = true; fwin.cx = cx; fwin.cz = cz; fwin.x = cx * CH * W.dx / 3; fwin.z = cz * CH * W.dy / 3; for (const k of chunks.keys()) { const [a, b] = k.split('_').map(Number); if (Math.abs(a - cx - 1) > 7 || Math.abs(b - cz - 1) > 7) chunks.delete(k); } return true;
}
/** Fetch tiles ahead of the ship so crossings never wait. */
export function prefetch(x: number, z: number) {
  const tx = Math.floor(x / W.dx / 256), tz = Math.floor(z / W.dy / 256);
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) tile(tx + i, tz + j);
  const cx = Math.round(x / (W.dx / 3 * CH)) - 2, cz = Math.round(z / (W.dy / 3 * CH)) - 2; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) chunk(cx + i, cz + j);
}
const D = () => tex.image.data as unknown as Uint8Array;
/** Water fraction 0 (land) .. 1 (water), same bilinear filter as the shaders. */
export function water0(x: number, z: number): number {
  const p = (x - fwin.x) / W.dx * 3 - .5, q = (z - fwin.z) / W.dy * 3 - .5, m = Math.floor(p), n = Math.floor(q);
  if (m >= 0 && n >= 0 && m < NF - 1 && n < NF - 1) { const d = fine.image.data as unknown as Uint8Array, o = (n * NF + m) * 2; if (d[o + 1] && d[o + 3] && d[o + NF * 2 + 1] && d[o + NF * 2 + 3]) { const a = p - m, b = q - n; return ((d[o] * (1 - a) + d[o + 2] * a) * (1 - b) + (d[o + NF * 2] * (1 - a) + d[o + NF * 2 + 2] * a) * b) / 255; } }
  const u = (x - win.x) / W.dx - .5, v = (z - win.z) / W.dy - .5, i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i > N - 2 || j > N - 2) return 1;
  const d = D(), o = (j * N + i) * 4, a = u - i, b = v - j;
  return ((d[o] * (1 - a) + d[o + 4] * a) * (1 - b) + (d[o + N * 4] * (1 - a) + d[o + N * 4 + 4] * a) * b) / 255;
}
/** Is the map loaded here? */
export const inside = (x: number, z: number) => x > win.x + W.dx * 2 && z > win.z + W.dy * 2 && x < win.x + (N - 3) * W.dx && z < win.z + (N - 3) * W.dy;
/** The tide moves the shoreline: added to the water fraction here and in the shaders. */
export let tide = 0; export const setTide = (v: number) => { tide = v; };
/** How high the river stands this season, 0 in winter to 1 in the rains: the bare chars go under. */
export let flood = 0; export const setFlood = (v: number) => { flood = v; };
const bare = (x: number, z: number) => { const i = Math.floor((x - win.x) / W.dx), j = Math.floor((z - win.z) / W.dy); return i < 0 || j < 0 || i >= N || j >= N ? 0 : D()[(j * N + i) * 4 + 3] / 255; };
export const water = (x: number, z: number) => water0(x, z) + tide + (flood ? flood * (.06 + bare(x, z) * .5) : 0);
/** Is there a road here? */
export const road = (x: number, z: number) => { const m = Math.floor((x - fwin.x) / W.dx * 3), n = Math.floor((z - fwin.z) / W.dy * 3); return m < 0 || n < 0 || m >= NF || n >= NF ? 0 : (fine.image.data as unknown as Uint8Array)[(n * NF + m) * 2 + 1] > 150 ? 1 : 0; };
/** Estimated depth in metres. No survey is freely available: this grows with the distance from every bank, with bars laid over it. */
export function depth(x: number, z: number) { const w = water(x, z); if (w < .5) return 0; let o = 0; for (let i = 0; i < 6; i++) { const a = i * 1.0472; o += Math.min(1, water0(x + Math.cos(a) * 45, z + Math.sin(a) * 45)) + Math.min(1, water0(x + Math.cos(a) * 130, z + Math.sin(a) * 130)); } o /= 12; const n = Math.sin(x * .011 + z * .004) * Math.sin(z * .009 - x * .005); return Math.max(.4, Math.min(1, (w - .5) * 4) * (1.3 + 8.5 * o ** 2.4 + n * 1.5 * o)); }
export const height = (f: number) => f < .5 ? Math.min(2.4, (.5 - f) * 9) : Math.max(-5, (.5 - f) * 10);
/** Distance to the bank in a direction, up to max. */
export function ray(x: number, z: number, a: number, max: number, step = 20) {
  const c = Math.cos(a) * step, s = Math.sin(a) * step;
  for (let d = step, i = 1; d <= max; d += step, i++) if (water(x + c * i, z + s * i) < .5) return d;
  return max;
}

/** Routes are kept as a tree: [earlier route, its point where this one turns off, then x, z, x, z ...]. */
const full = new Map<string, number[]>(); export function route(id: string): number[] { let r = full.get(id); if (!r) { const [p, i, ...own] = W.routes[id] as [string, number, ...number[]]; full.set(id, r = p ? route(p).slice(0, i * 2).concat(own) : own); } return r; }
/** Points from one ghat to another: up one branch, along what they share, down the other. A ghat beside the way is left and reached by its second branch where that saves doubling back. */
export function between(a: string, b: string): number[] {
  const A = a === 'dhaka' ? [] : route(a), B = b === 'dhaka' ? [] : route(b), same = (p: number[], q: number[]) => { const n = Math.min(p.length, q.length); let i = 0; while (i < n && p[i] === q[i] && p[i + 1] === q[i + 1]) i += 2; return i / 2; }, rev = (p: number[], i0 = 0) => { const o: number[] = []; for (let i = p.length - 2; i >= i0 * 2; i -= 2) o.push(p[i], p[i + 1]); return o; };
  if (!A.length) return B.slice(); if (!B.length) return rev(A);
  const pa = W.routes[a][0] as string, pb = W.routes[b][0] as string, xa = pa && W.alt[a], xb = pb && W.alt[b];
  if (xa && same(route(pa), B) > xa[0] + 2) return rev(xa.slice(1)).concat(B.slice(xa[0] * 2 + 2)); if (xb && same(route(pb), A) > xb[0] + 2) return rev(A, xb[0] + 1).concat(xb.slice(1));
  const j = Math.max(1, same(A, B)); return rev(A, j).concat(B.slice(j * 2 - 2));
}
export class Path {
  s: Float64Array; len: number; n: number; br: number[] = [];
  constructor(public p: number[]) {
    this.n = p.length / 2; this.s = new Float64Array(this.n);
    for (let i = 1; i < this.n; i++) this.s[i] = this.s[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
    this.len = this.s[this.n - 1];
    for (const b of W.bridges) { const q = this.near(b.x, b.z); if (q.d < 160) this.br.push(q.s); }
  }
  at(s: number) {
    s = Math.max(0, Math.min(this.len, s));
    let i = Math.min(this.n - 2, Math.max(0, Math.floor(s / this.len * (this.n - 1))));
    while (i > 0 && this.s[i] > s) i--; while (i < this.n - 2 && this.s[i + 1] < s) i++;
    const t = (s - this.s[i]) / (this.s[i + 1] - this.s[i] || 1), p = this.p, k = i * 2, dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1];
    return { x: p[k] + dx * t, z: p[k + 1] + dz * t, a: Math.atan2(dz, dx) };
  }
  /** 0 at a bridge, 1 well clear of one: everybody funnels through the main span. */
  open(s: number) { let m = 1; for (const b of this.br) m = Math.min(m, Math.max(0, (Math.abs(b - s) - 110) / 260)); return m; }
  /** Nearest distance along the path, searched near a hint (or everywhere). */
  near(x: number, z: number, hint = -1, span = 2500) {
    let best = 1e18, bs = 0;
    for (let i = 0; i < this.n - 1; i++) {
      if (hint >= 0 && Math.abs(this.s[i] - hint) > span) continue;
      const k = i * 2, p = this.p, dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], t = Math.max(0, Math.min(1, ((x - p[k]) * dx + (z - p[k + 1]) * dz) / (dx * dx + dz * dz || 1)));
      const d = (p[k] + dx * t - x) ** 2 + (p[k + 1] + dz * t - z) ** 2;
      if (d < best) { best = d; bs = this.s[i] + t * (this.s[i + 1] - this.s[i]); }
    }
    return { s: bs, d: Math.sqrt(best) };
  }
}
