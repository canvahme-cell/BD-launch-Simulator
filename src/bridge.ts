// The instruments on the bridge: a compass card with rudder and drift, and a real radar that only knows what its beam has swept.
import { num, T } from './save';
import * as geo from './geo';
export interface Echo { x: number; z: number; r: number; k: number }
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
export class Ppi {
  on = false; range = 1500; private a = 0; private c = document.createElement('canvas'); private g: CanvasRenderingContext2D; private fade = 0;
  constructor() { this.c.width = this.c.height = 260; this.g = this.c.getContext('2d')!; }
  wipe() { this.g.fillStyle = '#02140c'; this.g.fillRect(0, 0, 260, 260); }
  next() { this.range = this.range === 750 ? 1500 : this.range === 1500 ? 3000 : 750; this.wipe(); }
  /** Turn the scanner for this frame and paint whatever its beam meets. */
  sweep(dt: number, x: number, z: number, L: number, ech: Echo[], rain: number, chop: number, res: number) {
    const g = this.g, a1 = this.a + Math.min(.5, dt * 2.7), k = 128 / this.range; if ((this.fade += dt) > .12) { g.fillStyle = `rgba(2,20,12,${Math.min(.5, this.fade * .42)})`; g.fillRect(0, 0, 260, 260); this.fade = 0; }
    for (let a = this.a; a < a1; a += .026) { const c = Math.cos(a), s = Math.sin(a), st = this.range / 50; let sh = 1; g.lineWidth = 3.2;
      for (let d = st; d < this.range && sh > .04; d += st) { const w = geo.water(x + c * d, z + s * d), q = d * k; if (w < .5) { const n = Math.random(), i = sh * (.45 + .55 * n); g.strokeStyle = `rgba(${140 * i + 30},${235 * i},${90 * i},${Math.min(1, .35 + i)})`; g.beginPath(); g.moveTo(130 + c * q, 130 + s * q); g.lineTo(130 + c * (q + st * k * 1.1), 130 + s * (q + st * k * 1.1)); g.stroke(); sh *= .74; } }
      for (let i = 0; i < 2 + chop * 5; i++) { const q = (L * .5 + Math.random() ** 2 * 260 * (.4 + chop)) * k; g.fillStyle = `rgba(90,200,110,${.12 + chop * .3})`; g.fillRect(130 + c * q, 130 + s * q, 1.4, 1.4); } if (rain > .1) for (let i = 0; i < rain * 5; i++) { const q = Math.random() * 128; g.fillStyle = 'rgba(90,190,120,.25)'; g.fillRect(130 + c * q, 130 + s * q, 1.8, 1.8); } }
    for (const e of ech) { const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz); if (d > this.range || d < L * .4) continue; let b = Math.atan2(dz, dx); while (b < this.a) b += TAU; if (b > a1) continue; let hid = 0; for (let q = .2; q < .95; q += .15) if (geo.water(x + dx * q, z + dz * q) < .45) hid++; if (hid > 2 || Math.random() < .05) continue; const q = d * k, w = Math.max(.03, .045 / res + e.r / d * .6); g.strokeStyle = e.k ? '#ffe28a' : '#d8ffb0'; g.lineWidth = 2.2 + Math.min(4, e.r * k * 1.1); g.beginPath(); g.arc(130, 130, q, b - w, b + w); g.stroke(); }
    this.a = a1; if (this.a > TAU) this.a -= TAU;
  }
  /** What the operator sees: the afterglow, rings, heading line, and the planned track. */
  paint(e: HTMLCanvasElement, a: number, mark: { x: number; z: number } | null, me: { x: number; z: number }, track: number[]) {
    if (e.width !== 260) e.width = e.height = 260; const g = e.getContext('2d')!; g.drawImage(this.c, 0, 0); g.strokeStyle = '#5fe08a50'; g.lineWidth = 1; for (const r of [43, 86, 127]) { g.beginPath(); g.arc(130, 130, r, 0, TAU); g.stroke(); } for (let i = 0; i < 36; i++) { const t = i * TAU / 36, n = i % 9 ? 122 : 116; g.beginPath(); g.moveTo(130 + Math.cos(t) * n, 130 + Math.sin(t) * n); g.lineTo(130 + Math.cos(t) * 128, 130 + Math.sin(t) * 128); g.stroke(); }
    const k = 128 / this.range; g.setLineDash([5, 5]); g.strokeStyle = '#ffb81c90'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < track.length; i += 2) g.lineTo(130 + (track[i] - me.x) * k, 130 + (track[i + 1] - me.z) * k); g.stroke(); g.setLineDash([]); g.strokeStyle = '#d8ffd0'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(130, 130); g.lineTo(130 + Math.cos(a) * 128, 130 + Math.sin(a) * 128); g.stroke();
    g.strokeStyle = '#9dffb0'; g.lineWidth = 2; g.beginPath(); g.moveTo(130, 130); g.lineTo(130 + Math.cos(this.a) * 128, 130 + Math.sin(this.a) * 128); g.stroke(); if (mark) { const x = 130 + (mark.x - me.x) * k, y = 130 + (mark.z - me.z) * k; if (Math.hypot(x - 130, y - 130) < 124) { g.strokeStyle = '#ffb81c'; g.strokeRect(x - 6, y - 6, 12, 12); } }
    g.fillStyle = '#9dffb0'; g.font = '700 17px "Hind Siliguri"'; g.textAlign = 'center'; g.fillText(this.range < 1000 ? `${num(this.range)} ${T('মি', 'm')}` : `${num(this.range / 1000, 1)} ${T('কিমি', 'km')}`, 130, 238); g.fillText(T('উ', 'N'), 130, 26);
  }
}
