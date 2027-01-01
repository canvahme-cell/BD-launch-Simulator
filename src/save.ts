import { SHIPS, enlist, type Model } from './data';
import type { Entry, Fare, Food, Hand, Role } from './career';
import type { Wx } from './env';
import type { Freight } from './company';
import type { Booking } from './local';
export type Part = 'engine' | 'prop' | 'hull' | 'cabin' | 'deck' | 'light' | 'nav' | 'safe'; export type Up = Record<Part, number>;
export const noUp = (): Up => ({ engine: 0, prop: 0, hull: 0, cabin: 0, deck: 0, light: 0, nav: 0, safe: 0 });
export interface Own { id: string; hull: number; fuel: number; up: Up; wear: number; paint?: { hull: string; trim: string; accent: string; roof: string; name: string; deco: boolean }; out?: boolean }
export interface Save { v: 1; sold: string[]; built: (Model & { id: string })[]; money: number; rep: number; trips: number; carried: number; at: string; cur: number; fleet: Own[]; stars: Record<string, number>; daily: string; lang: 'bn' | 'en'; q: 'auto' | 'low' | 'med' | 'high'; mute: boolean; avatar: number; day: number; hour: number; start: number; seen: boolean; days: number; wx: 'auto' | Wx; crew: Partial<Record<Role, Hand>>; lic: number; fares: Record<Fare, number>; stock: Record<Food, number>; log: Entry[]; km: number; seenG: string[]; medals: string[]; wk: { w: number; n: number }; name: string; dist: string; tilt: boolean; eid: boolean; load: number; loan: number; ins: boolean; freight: Freight | null; jobs: { d: string; p: number[]; all: boolean }; ghat: Record<string, number>; tales: string[]; fish: number; trial: { t: number; id: string; p: number[] } | null; learned: boolean; tune: boolean; gr: Record<string, number>; mine: { n: string; ids: string[] }[]; price: number; svc: boolean; book: { k: string; q: Booking[] }; season: 'auto' | 'winter' | 'spring' | 'rains'; amb: boolean; run: { list: string[]; n: number; night: boolean } | null; tale: number; told: number; river: number }
export const own = (id: string): Own => ({ id, hull: 100, fuel: 100, up: noUp(), wear: 12 });
const fresh = (): Save => ({ v: 1, sold: [], built: [], money: 100000, rep: 3.5, trips: 0, carried: 0, at: 'dhaka', cur: 0, fleet: [own('eagle4')], stars: {}, daily: '', lang: 'bn', q: 'auto', mute: false, avatar: 0, day: 24, hour: 7.5, start: -1, seen: false, days: 0, wx: 'auto', crew: {}, lic: 3, fares: { deck: 1, sofa: 1, single: 1, vip: 1 }, stock: { ilish: 0, cha: 0, muri: 0 }, log: [], km: 0, seenG: [], medals: [], wk: { w: 0, n: 0 }, name: '', dist: '', tilt: false, eid: false, load: 1, loan: 0, ins: false, freight: null, jobs: { d: '', p: [0, 0, 0], all: false }, ghat: {}, tales: [], fish: 0, trial: null, learned: false, tune: false, gr: {}, mine: [], price: 1, svc: false, book: { k: '', q: [] }, season: 'auto', amb: true, run: null, tale: 0, told: 0, river: 0 });
export let S: Save = fresh();
const KEY = 'nodir-raja';
export function load() { try { const t = JSON.parse(localStorage.getItem(KEY) || 'null'); if (t && t.v === 1) { S = { ...fresh(), ...t }; if (t.lic === undefined && (t.trips > 0 || t.fleet?.length > 1)) S.lic = 1; /* captains from before licences keep every route */ for (const q of S.built) enlist(q.id, q); S.fleet = S.fleet.filter(f => SHIPS[f.id]); for (const f of S.fleet) { f.up = { ...noUp(), ...f.up }; f.wear ??= 25; } if (!S.fleet.length) S.fleet = [own('eagle4')]; if (!S.fleet[S.cur]) S.cur = 0; } } catch { /* storage may be blocked */ } }
export function store() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* play on without saving */ } }
export const T = (bn: string, en: string) => S.lang === 'bn' ? bn : en;
const D = '০১২৩৪৫৬৭৮৯';
/** Number in the current language, with Indian-style grouping. */
export const num = (n: number, dp = 0) => { const s = n.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }); return S.lang === 'bn' ? s.replace(/\d/g, c => D[+c]) : s; };
export const taka = (n: number) => '৳' + num(Math.round(n));
export const clock = (h: number) => { h = (h + 24) % 24; const m = Math.floor(h % 1 * 60), s = `${Math.floor(h)}:${String(m).padStart(2, '0')}`; return S.lang === 'bn' ? s.replace(/\d/g, c => D[+c]) : s; };
export const mmss = (t: number) => { t = Math.max(0, Math.ceil(t)); const s = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; return S.lang === 'bn' ? s.replace(/\d/g, c => D[+c]) : s; };
export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
