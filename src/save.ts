import { SHIPS } from './data';
export interface Own { id: string; hull: number; fuel: number; up: { engine: number; hull: number; cabin: number } }
export interface Save { v: 1; money: number; rep: number; trips: number; carried: number; at: string; cur: number; fleet: Own[]; stars: Record<string, number>; daily: string; lang: 'bn' | 'en'; q: 'auto' | 'low' | 'med' | 'high'; mute: boolean; avatar: number; day: number; hour: number; start: number; seen: boolean }
export const own = (id: string): Own => ({ id, hull: 100, fuel: 100, up: { engine: 0, hull: 0, cabin: 0 } });
const fresh = (): Save => ({ v: 1, money: 100000, rep: 3.5, trips: 0, carried: 0, at: 'dhaka', cur: 0, fleet: [own('eagle4')], stars: {}, daily: '', lang: 'bn', q: 'auto', mute: false, avatar: 0, day: 24, hour: 7.5, start: -1, seen: false });
export let S: Save = fresh();
const KEY = 'nodir-raja';
export function load() { try { const t = JSON.parse(localStorage.getItem(KEY) || 'null'); if (t && t.v === 1) { S = { ...fresh(), ...t }; S.fleet = S.fleet.filter(f => SHIPS[f.id]); if (!S.fleet.length) S.fleet = [own('eagle4')]; if (!S.fleet[S.cur]) S.cur = 0; } } catch { /* storage may be blocked */ } }
export function store() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* play on without saving */ } }
export const T = (bn: string, en: string) => S.lang === 'bn' ? bn : en;
const D = '০১২৩৪৫৬৭৮৯';
/** Number in the current language, with Indian-style grouping. */
export const num = (n: number, dp = 0) => { const s = n.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }); return S.lang === 'bn' ? s.replace(/\d/g, c => D[+c]) : s; };
export const taka = (n: number) => '৳' + num(Math.round(n));
export const clock = (h: number) => { h = (h + 24) % 24; const m = Math.floor(h % 1 * 60), s = `${Math.floor(h)}:${String(m).padStart(2, '0')}`; return S.lang === 'bn' ? s.replace(/\d/g, c => D[+c]) : s; };
export const mmss = (t: number) => { t = Math.max(0, Math.ceil(t)); const s = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; return S.lang === 'bn' ? s.replace(/\d/g, c => D[+c]) : s; };
