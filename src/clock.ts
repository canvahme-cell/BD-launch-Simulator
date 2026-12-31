import { S, T, num } from './save';
/** Phases of the day: [from hour, Bangla, English, sample hour]. */
export const PHASES: [number, string, string, number][] = [[4.6, 'ভোর', 'Dawn', 5.6], [6.5, 'সকাল', 'Morning', 8], [11, 'দুপুর', 'Noon', 12.5], [15, 'বিকেল', 'Afternoon', 16.2], [17.6, 'সন্ধ্যা', 'Dusk', 18], [19, 'রাত', 'Night', 21]];
export const phase = (h: number) => { for (let i = PHASES.length - 1; i >= 0; i--) if (h >= PHASES[i][0]) return i; return 5; };
/** Bangladesh time now, whatever the phone's own zone. */
export const real = () => { const d = new Date(); return ((d.getUTCHours() + 6) % 24) + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600; };
/** Moves the clock on: either the real one, or a whole day in S.day minutes of play. */
export const next = (h: number, dt: number) => S.day ? (h + dt * 24 / (S.day * 60)) % 24 : real();
export const face = (h: number) => { const m = Math.floor(h * 60) % 1440, a = Math.floor(m / 60) % 12 || 12, two = (n: number) => num(n).padStart(2, T('০', '0')); const p = PHASES[phase(h)]; return `${T(p[1], p[2])} ${num(a)}:${two(m % 60)}`; };
