// Real-world map: ESA WorldCover land cover (10 m, 2021) on a 1/3000° grid, at true 1:1 scale.
// World axes: x = metres east, z = metres south of the map's north-west corner.
import * as THREE from 'three';

export interface Bridge { x: number; z: number; a: number; l: number; r: number; rail: boolean; name: string | null }
interface World { dx: number; dy: number; T: number; w: number; h: number; tiles: string[]; ghats: Record<string, number[]>; routes: Record<string, number[]>; bridges: Bridge[] }
export let real: Record<string, number[]> = {};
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
  have = new Set(W.tiles);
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
  win.tx = win.tz = -99;
  // the frame loop also calls follow(), so test the result, not who loaded it
  for (let n = 0; n < 1200; n++) { if (follow(x, z) || (win.tx === tx && win.tz === tz)) return; await new Promise(r => setTimeout(r, 25)); }
  throw Error('map did not load');
}
export const loading = () => filling;
/** Fetch tiles ahead of the ship so crossings never wait. */
export function prefetch(x: number, z: number) {
  const tx = Math.floor(x / W.dx / 256), tz = Math.floor(z / W.dy / 256);
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) tile(tx + i, tz + j);
}
const D = () => tex.image.data as unknown as Uint8Array;
/** Water fraction 0 (land) .. 1 (water), same bilinear filter as the shaders. */
export function water0(x: number, z: number): number {
  const u = (x - win.x) / W.dx - .5, v = (z - win.z) / W.dy - .5, i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i > N - 2 || j > N - 2) return 1;
  const d = D(), o = (j * N + i) * 4, a = u - i, b = v - j;
  return ((d[o] * (1 - a) + d[o + 4] * a) * (1 - b) + (d[o + N * 4] * (1 - a) + d[o + N * 4 + 4] * a) * b) / 255;
}
/** The tide moves the shoreline: added to the water fraction here and in the shaders. */
export let tide = 0; export const setTide = (v: number) => { tide = v; };
export const water = (x: number, z: number) => water0(x, z) + tide;
/** Estimated depth in metres. No survey is freely available: this grows with the distance from every bank, with bars laid over it. */
export function depth(x: number, z: number) { const w = water(x, z); if (w < .5) return 0; let o = 0; for (let i = 0; i < 6; i++) { const a = i * 1.0472; o += Math.min(1, water0(x + Math.cos(a) * 45, z + Math.sin(a) * 45)) + Math.min(1, water0(x + Math.cos(a) * 130, z + Math.sin(a) * 130)); } o /= 12; const n = Math.sin(x * .011 + z * .004) * Math.sin(z * .009 - x * .005); return Math.max(.4, Math.min(1, (w - .5) * 4) * (1.3 + 8.5 * o ** 2.4 + n * 1.5 * o)); }
export const height = (f: number) => f < .5 ? Math.min(2.4, (.5 - f) * 9) : Math.max(-5, (.5 - f) * 10);
/** Distance to the bank in a direction, up to max. */
export function ray(x: number, z: number, a: number, max: number, step = 20) {
  const c = Math.cos(a) * step, s = Math.sin(a) * step;
  for (let d = step, i = 1; d <= max; d += step, i++) if (water(x + c * i, z + s * i) < .5) return d;
  return max;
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
