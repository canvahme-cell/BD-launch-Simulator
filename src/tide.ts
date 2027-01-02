import { S } from './save';
import { which, YEAR } from './season';
import type { Wx } from './env';
const TAU = Math.PI * 2, PER = 12.42, cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Hours since the save began (or real hours, on the real clock): tide and weather both hang on it. */
export const abs = (time: number) => S.day ? S.days * 24 + time : Date.now() / 36e5 + 6;
/** Tide state: level -1 low .. 1 high, rise > 0 on the flood, hours to the next turn. */
export function tide(h: number) { const p = (h % PER) / PER * TAU, level = Math.sin(p), rise = Math.cos(p), n = ((p / TAU - .25) % .5 + .5) % .5; return { level, rise, turn: (.5 - n) * PER }; }
/** How far south one is: 0 at Dhaka, where the tide is weak, 1 by the sea. Game figures, after the general pattern. */
export const south = (z: number) => cl((z - 12000) / 160000);
/** Shift of the shoreline in the map's water fraction. */
export const lift = (h: number, z: number) => tide(h).level * (.03 + .055 * south(z));
export const metres = (h: number, z: number) => tide(h).level * (.3 + 1.1 * south(z));
/** Current in knots, positive towards the sea. The river's own flow, less the flood tide. */
export const stream = (h: number, z: number) => .7 + YEAR[which()].flow - tide(h).rise * (.6 + 1.5 * south(z));
// ---- weather by the clock
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Weather of the two-hour block that holds this hour. */
export function forecast(h: number): Wx { const k = Math.floor(h / 2), v = hash(Math.floor(k / 2)) * .72 + hash(k * 3.7) * .28, hr = (h % 24 + 24) % 24; const se = which(); const night = hr < 9 || hr > 20;
  // cut so that it blows now and then all the year round, often in the nor'wester months, and most of all in the rains
  if (se === 'winter') return v < .4 ? 'clear' : v < .5 ? 'cloudy' : v < .64 ? 'gale' : v < .8 ? (night ? 'fog' : 'clear') : v < .88 ? 'rain' : 'storm';
  if (se === 'rains') return v < .26 ? 'clear' : v < .36 ? 'cloudy' : v < .5 ? 'gale' : v < .64 ? 'rain' : 'storm';
  return v < .36 ? 'clear' : v < .46 ? 'cloudy' : v < .62 ? 'gale' : v < .7 ? (hr < 8 || hr > 21 ? 'fog' : 'cloudy') : v < .76 ? 'rain' : 'storm'; }
/** Warning signal for the coming hours, as the port hoists it. */
export const signal = (h: number) => { const w = [0, 2, 4].map(d => forecast(h + d)); return w.includes('storm') ? 3 : w.includes('rain') || w.includes('gale') ? 2 : 0; };
