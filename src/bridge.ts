// The instruments on the bridge: a compass card with rudder and drift, and a real radar that only knows what its beam has swept.
import { num, T } from './save';
import * as geo from './geo';
/** Something solid afloat or standing in the water. k: 0 launch, 1 cargo vessel or trawler, 2 small boat, 3 buoy, 4 pier or pontoon. */
export interface Echo { key: object; x: number; z: number; a: number; L: number; B: number; v: number; k: number }
const HUE = ['#f2ffd8', '#b9f5a0', '#8fe08a', '#ffe28a', '#5fae74'];
const TAU = Math.PI * 2, PT: [string, string][] = [['উ', 'N'], ['উপূ', 'NE'], ['পূ', 'E'], ['দপূ', 'SE'], ['দ', 'S'], ['দপ', 'SW'], ['প', 'W'], ['উপ', 'NW']];
/** World heading (0 = east) to compass degrees. */
export const deg = (a: number) => ((Math.round(a * 180 / Math.PI + 90) % 360) + 360) % 360;
export const point = (d: number) => T(...PT[Math.round(d / 45) % 8]);
/** Compass card, rudder angle, and an arrow for the way stream and wind are setting her. */
export function dash(c: HTMLCanvasElement, a: number, rud: number, dx: number, dz: number, course: number) {
  const g = c.getContext('2d')!, W = c.width, H = c.height, d = a * 180 / Math.PI + 90; g.clearRect(0, 0, W, H); g.save(); g.scale(2, 2); const w = W / 2;
  g.fillStyle = '#0b1d1ee0'; g.strokeStyle = '#d9b25a'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(1, 1, w - 2, H / 2 - 2, 12); g.fill(); g.stroke(); g.save(); g.beginPath(); g.roundRect(3, 3, w - 6, 28, 9); g.clip(); const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, '#9c8a5c'); l.addColorStop(.5, '#fbf3da'); l.addColorStop(1, '#9c8a5c'); g.fillStyle = l; g.fillRect(3, 3, w - 6, 28);
  g.textAlign = 'center'; g.textBaseline = 'middle'; for (let q = Math.floor((d - 60) / 15) * 15; q < d + 60; q += 15) { const r = (q - d) * Math.PI / 180, x = w / 2 + Math.sin(r * 1.45) * (w / 2 - 2), m = ((q % 360) + 360) % 360; if (Math.abs(r) > 1.05) continue; g.fillStyle = m === 0 ? '#c8202f' : '#22201a'; if (m % 45 === 0) { g.font = '700 13px "Hind Siliguri"'; g.fillText(point(m), x, 15); g.fillRect(x - .6, 23, 1.3, 8); } else g.fillRect(x - .5, 25, 1, 6); }
  const e = Math.atan2(Math.sin(course - a), Math.cos(course - a)); { const x = w / 2 + Math.sin(Math.max(-1.05, Math.min(1.05, e)) * 1.45) * (w / 2 - 6); g.fillStyle = '#e88a00'; g.beginPath(); g.moveTo(x - 5, 3); g.lineTo(x + 5, 3); g.lineTo(x, 9); g.fill(); } g.restore(); g.fillStyle = '#c8202f'; g.fillRect(w / 2 - .8, 3, 1.6, 28);
  g.fillStyle = '#fff6df'; g.font = '700 13px "Hind Siliguri"'; g.textAlign = 'left'; g.fillText(num(deg(a)) + '°', 8, 44); const rx = w / 2, rw = w * .2; g.fillStyle = '#ffffff26'; g.fillRect(rx - rw, 41, rw * 2, 5); g.fillStyle = rud > 0 ? '#4be08a' : '#ff6a5a'; g.fillRect(Math.min(rx, rx + rud * rw), 41, Math.abs(rud) * rw, 5); g.fillStyle = '#fff6df'; g.fillRect(rx - .7, 38, 1.4, 11);
  const s = Math.hypot(dx, dz); g.translate(w - 15, 44); g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.strokeStyle = '#fff6df55'; g.lineWidth = 1; g.stroke(); if (s > .12) { g.rotate(Math.atan2(dz, dx) - a - Math.PI / 2); const k = Math.min(1, s / 1.6); g.strokeStyle = g.fillStyle = k > .6 ? '#ff9a5a' : '#7fe0ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-7 * (.4 + .6 * k), 0); g.lineTo(4, 0); g.stroke(); g.beginPath(); g.moveTo(8, 0); g.lineTo(2, -4); g.lineTo(2, 4); g.fill(); } g.restore();
}
/** Only real things show: the beam lights up a vessel where she is as it passes over her, and the mark stays until the beam comes round and finds her moved or gone. */
export class Ppi {
  on = false; range = 1500; private a = 0; private c = document.createElement('canvas'); private g: CanvasRenderingContext2D; private seen = new Map<object, Echo & { t: number }>(); private t = 0;
  constructor() { this.c.width = this.c.height = 260; this.g = this.c.getContext('2d')!; }
  get marks() { return [...this.seen.values()]; }
  wipe() { this.g.fillStyle = '#02140c'; this.g.fillRect(0, 0, 260, 260); this.seen.clear(); }
  next() { this.range = this.range === 750 ? 1500 : this.range === 1500 ? 3000 : 750; this.wipe(); }
  /** Turn the scanner for this frame and paint whatever its beam meets. */
  sweep(dt: number, x: number, z: number, L: number, ech: Echo[], res: number) {
    this.t += dt; const g = this.g, a0 = this.a, a1 = a0 + Math.min(.5, dt * 2.7), k = 128 / this.range, st = this.range / 60; g.fillStyle = '#02140c'; g.beginPath(); g.moveTo(130, 130); g.arc(130, 130, 184, a0 - .004, a1 + .05); g.fill(); g.lineWidth = 3.4;
    for (let a = a0; a < a1; a += .026) { const c = Math.cos(a), s = Math.sin(a); let sh = 1; for (let d = st; d < this.range && sh > .05; d += st) if (geo.water(x + c * d, z + s * d) < .5) { const q = d * k, i = .25 + sh * .6; g.strokeStyle = `rgb(${120 * i + 10 | 0},${190 * i + 20 | 0},${70 * i + 12 | 0})`; g.beginPath(); g.moveTo(130 + c * q, 130 + s * q); g.lineTo(130 + c * (q + st * k * 1.15), 130 + s * (q + st * k * 1.15)); g.stroke(); sh *= .8; } }
    const real = new Set(ech.map(e => e.key)), under = (px: number, pz: number) => { let b = Math.atan2(pz - z, px - x); while (b < a0) b += TAU; return b <= a1; }; for (const [q, m] of this.seen) if (!real.has(q) || under(m.x, m.z) || this.t - m.t > 3.2) this.seen.delete(q); // the beam is back: the old mark goes, and is lit again only if she is there
    for (const e of ech) { const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz); if (d > this.range * (e.k === 2 ? Math.min(1, .75 * res) : 1) || d < L * .3 || !under(e.x, e.z)) continue; if (e.k < 4) { let hid = 0; for (let q = .1; q < .95; q += .07) if (geo.water(x + dx * q, z + dz * q) < .4) hid++; if (hid > 2) continue; } this.seen.set(e.key, { ...e, t: this.t }); } // land hides what lies behind it
    this.a = a1 > TAU ? a1 - TAU : a1;
  }
  /** What the operator sees: the afterglow, rings, heading line, and the planned track. */
  paint(e: HTMLCanvasElement, a: number, mark: { x: number; z: number } | null, me: { x: number; z: number }, track: number[]) {
    if (e.width !== 260) e.width = e.height = 260; const g = e.getContext('2d')!; g.globalAlpha = 1; g.drawImage(this.c, 0, 0); if (g.createConicGradient) { const q = g.createConicGradient(this.a, 130, 130); q.addColorStop(0, 'rgba(110,255,150,0)'); q.addColorStop(.72, 'rgba(110,255,150,0)'); q.addColorStop(1, 'rgba(110,255,150,.26)'); g.fillStyle = q; g.beginPath(); g.arc(130, 130, 128, 0, TAU); g.fill(); } g.strokeStyle = '#5fe08a50'; g.lineWidth = 1; for (const r of [43, 86, 127]) { g.beginPath(); g.arc(130, 130, r, 0, TAU); g.stroke(); } for (let i = 0; i < 36; i++) { const t = i * TAU / 36, n = i % 9 ? 122 : 116; g.beginPath(); g.moveTo(130 + Math.cos(t) * n, 130 + Math.sin(t) * n); g.lineTo(130 + Math.cos(t) * 128, 130 + Math.sin(t) * 128); g.stroke(); }
    const k = 128 / this.range; g.setLineDash([5, 5]); g.strokeStyle = '#ffb81c90'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < track.length; i += 2) g.lineTo(130 + (track[i] - me.x) * k, 130 + (track[i + 1] - me.z) * k); g.stroke(); g.setLineDash([]); g.strokeStyle = '#d8ffd0'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(130, 130); g.lineTo(130 + Math.cos(a) * 128, 130 + Math.sin(a) * 128); g.stroke();
    for (const m of this.seen.values()) blip(g, 130 + (m.x - me.x) * k, 130 + (m.z - me.z) * k, m, k, 1 - Math.min(.45, (this.t - m.t) * .2));
    g.strokeStyle = '#9dffb0'; g.lineWidth = 2; g.beginPath(); g.moveTo(130, 130); g.lineTo(130 + Math.cos(this.a) * 128, 130 + Math.sin(this.a) * 128); g.stroke(); if (mark) { const x = 130 + (mark.x - me.x) * k, y = 130 + (mark.z - me.z) * k; if (Math.hypot(x - 130, y - 130) < 124) { g.strokeStyle = '#ffb81c'; g.strokeRect(x - 6, y - 6, 12, 12); } }
    g.fillStyle = '#9dffb0'; g.font = '700 17px "Hind Siliguri"'; g.textAlign = 'center'; g.fillText(this.range < 1000 ? `${num(this.range)} ${T('মি', 'm')}` : `${num(this.range / 1000, 1)} ${T('কিমি', 'km')}`, 130, 238); g.fillText(T('উ', 'N'), 130, 26);
  }
}
/** A vessel on a screen: her own length, breadth and heading, never smaller than can be seen, with a line for where she will be in half a minute. */
export function blip(g: CanvasRenderingContext2D, x: number, y: number, e: Echo, k: number, al = 1, u = 1) {
  if (Math.hypot(x - g.canvas.width / 2, y - g.canvas.height / 2) > g.canvas.width * .485) return; g.save(); g.globalAlpha = al; g.translate(x, y); g.fillStyle = g.strokeStyle = HUE[e.k]; if (e.k === 3) { g.beginPath(); g.arc(0, 0, 2.3 * u, 0, TAU); g.fill(); g.restore(); return; } g.rotate(e.a);
  const l = Math.max([10, 7.5, 4, 0, 3][e.k] * u, e.L * k), w = Math.max([4.6, 3.8, 2.8, 0, 2.5][e.k] * u, e.B * k); if (e.k < 2) { if (e.v > .8) { g.globalAlpha = al * .65; g.lineWidth = 1.3 * u; g.beginPath(); g.moveTo(l / 2, 0); g.lineTo(l / 2 + Math.min(26 * u, e.v * 30 * k), 0); g.stroke(); g.globalAlpha = al; } g.beginPath(); g.moveTo(l / 2, 0); g.lineTo(l * .2, w / 2); g.lineTo(-l / 2, w / 2); g.lineTo(-l / 2, -w / 2); g.lineTo(l * .2, -w / 2); g.fill(); } else g.fillRect(-l / 2, -w / 2, l, w); g.restore();
}
