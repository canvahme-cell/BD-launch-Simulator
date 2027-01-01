import * as geo from './geo';
import { S, T, num, type Own } from './save';
import { GHATS, SHIPS } from './data';
import { week } from './net';
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), rnd = (n: number) => { const s = Math.sin(n * 91.7 + 13.3) * 43758.5453; return s - Math.floor(s); };
// ---- crew
export type Role = 'sukani' | 'driver' | 'loskor';
export interface Hand { n: number; lv: number; pay: number; look: number }
export const ROLES: [Role, string, string, string, string][] = [['sukani', 'সুকানি', 'Helmsman', 'অটোতে গতি বেশি', 'faster on auto'], ['driver', 'ড্রাইভার', 'Engine driver', 'ইঞ্জিন ঠান্ডা, তেল কম', 'cooler engine, less fuel'], ['loskor', 'লস্কর', 'Deckhand', 'ঘাটে ভেড়ানো নিখুঁত', 'neater berthing']];
const NAMES: [string, string][] = [['রহিম', 'Rahim'], ['করিম', 'Karim'], ['জসিম', 'Jasim'], ['সেলিম', 'Selim'], ['মজিদ', 'Majid'], ['হানিফ', 'Hanif'], ['বাবুল', 'Babul'], ['শাহজাহান', 'Shahjahan'], ['আলমগীর', 'Alamgir'], ['নুরু', 'Nuru'], ['দুলাল', 'Dulal'], ['ফারুক', 'Faruk'], ['মোতালেব', 'Motaleb'], ['কাশেম', 'Kashem'], ['রতন', 'Ratan']];
export const who = (h: Hand) => T(...NAMES[h.n % NAMES.length]);
export const lv = (r: Role) => S.crew[r]?.lv || 0;
/** Two people looking for work in each trade; the faces change after every trip. */
export const jobless = (r: Role): Hand[] => { const k = ROLES.findIndex(q => q[0] === r); return [0, 1].map(i => { const q = S.trips * 7 + k * 31 + i * 5, l = 1 + Math.floor(rnd(q) * 3); return { n: Math.floor(rnd(q + .5) * NAMES.length), lv: l, pay: 300 + l * 450 + Math.round(rnd(q + .7) * 20) * 10, look: Math.floor(rnd(q + .2) * 5) }; }); };
export const wages = () => ROLES.reduce((a, r) => a + (S.crew[r[0]]?.pay || 0), 0);
// ---- licence: 3rd class to begin with
export const NEAR = ['dhaka', 'fatullah', 'munshiganj', 'chandpur', 'bhola'];
export const canShip = (id: string) => SHIPS[id].L <= (S.lic === 3 ? 76 : S.lic === 2 ? 91 : 999), canGo = (id: string) => S.lic < 3 || NEAR.includes(id) || geo.W.ghats[id][1] < geo.W.ghats.chandpur[1] + 2500;
export const EXAM: Record<number, string[]> = { 2: ['berth', 'night', 'bridge', 'fog'], 1: ['race', 'rescue'] };
export const passed = (m: string) => (S.stars[m] || 0) >= 2;
/** Raises the licence when every task of the next class has two stars. */
export function promote(): boolean { if (S.lic > 1 && EXAM[S.lic - 1].every(passed)) { S.lic--; return true; } return false; }
export const CLS = () => T(['', 'প্রথম শ্রেণি', 'দ্বিতীয় শ্রেণি', 'তৃতীয় শ্রেণি'][S.lic], ['', 'First class', 'Second class', 'Third class'][S.lic]);
// ---- fares
export type Fare = 'deck' | 'sofa' | 'single' | 'vip';
export const FARES: [Fare, string, string, number][] = [['deck', 'ডেক', 'Deck', 1.15], ['sofa', 'সোফা', 'Sofa', 1.7], ['single', 'সিঙ্গেল কেবিন', 'Single cabin', 5.3], ['vip', 'ভিআইপি কেবিন', 'VIP cabin', 9]];
export const seats = (id: string, f: Fare) => { const m = SHIPS[id]; return f === 'deck' ? Math.round(m.cap * .88) : f === 'sofa' ? Math.round(m.cap * .12) : f === 'vip' ? Math.round(m.cabin * .12) : m.cabin - Math.round(m.cabin * .12); };
/** Share of places sold: good name fills them, a dear ticket empties them. */
export const sold = (f: Fare) => cl((.55 + S.rep * .08) * (1.62 - .62 * S.fares[f] ** 1.35), 0, 1);
export const price = (f: Fare, km: number) => Math.max(10, Math.round(FARES.find(q => q[0] === f)![3] * S.fares[f] * km / 5) * 5);
export const income = (id: string, km: number) => SHIPS[id].form === 'cargo' ? km * 720 : FARES.reduce((a, [f, , , k]) => a + seats(id, f) * sold(f) * k * S.fares[f] * km, 0);
export const heads = (id: string) => SHIPS[id].form === 'cargo' ? 7 : Math.round(FARES.reduce((a, [f]) => a + seats(id, f) * sold(f) * (f === 'single' || f === 'vip' ? 2 : 1), 0));
// ---- canteen
export type Food = 'ilish' | 'cha' | 'muri';
export const FOODS: [Food, string, string, number, number, number, number][] = [['ilish', 'ইলিশ-ভাত', 'Hilsa and rice', 140, 230, .16, .5], ['cha', 'চা', 'Tea', 6, 15, .6, 0], ['muri', 'ঝালমুড়ি', 'Jhalmuri', 12, 25, .35, .2]]; // cost, price, share of passengers who want it, share that spoils
export const wanted = (f: Food, pax: number, km: number, night: boolean) => Math.round(pax * FOODS.find(q => q[0] === f)![5] * Math.min(1, .1 + km / 75) * (night ? (f === 'ilish' ? 1.6 : 1.2) : 1));
export function serve(pax: number, km: number, night: boolean) { let gain = 0, out = false; const lines: string[] = []; for (const [f, bn, en, , p, , rot] of FOODS) { const w = wanted(f, pax, km, night), n = Math.min(S.stock[f], w); if (S.stock[f] && n < w * .7) out = true; gain += n * p; S.stock[f] = Math.floor((S.stock[f] - n) * (1 - rot)); if (n) lines.push(`${T(bn, en)} ${num(n)}`); } return { gain, out, text: lines.join(', ') }; }
// ---- Eid: the days either side, give or take the moon
const EIDS = ['2027-03-10', '2027-05-17', '2028-02-27', '2028-05-05', '2029-02-15', '2029-04-24'];
export const season = (d = Date.now()) => EIDS.some(e => { const q = (Date.parse(e) - d) / 864e5; return q > -7 && q < 10; });
// ---- logbook, medals, what the passengers say
export interface Entry { t: number; from: string; to: string; ship: string; km: number; pax: number; dmg: number; gain: number; stars: number; night: boolean }
export interface Done { from: string; to: string; ship: string; km: number; pax: number; dmg: number; hold: number; gain: number; stars: number; night: boolean; storm: boolean; eid: boolean; over: boolean; roof: boolean; sec: number; empty: boolean; fed: boolean; hot: boolean }
export const MEDALS: [string, string, string, string, string][] = [['first', 'প্রথম যাত্রা', 'First trip', 'একটি যাত্রা শেষ করুন', 'Finish a trip'], ['clean', 'অক্ষত হাল', 'Not a scratch', 'ধাক্কা ছাড়া যাত্রা', 'A trip without a knock'], ['night', 'রাতের মাঝি', 'Night pilot', 'রাতে ঘাটে ভিড়ুন', 'Berth at night'], ['signal', 'ঝড়ের সারেং', 'Storm master', '৩ নম্বর সংকেতে যাত্রা', 'A trip under signal 3'], ['eid', 'ঈদের সারেং', 'Eid master', 'ঈদ যাত্রা শেষ করুন', 'Finish an Eid trip'], ['neat', 'নিখুঁত হাত', 'Neat hand', 'ভেড়ানোয় ৯৫% পান', '95% berthing skill'], ['long', 'দূরের পথিক', 'Far traveller', '১৫০ কিমির বেশি এক যাত্রা', 'One trip over 150 km'], ['km1000', 'হাজার কিমি', 'A thousand km', 'মোট ১,০০০ কিমি', '1,000 km in all'], ['pax10k', 'দশ হাজার যাত্রী', 'Ten thousand', 'মোট ১০,০০০ যাত্রী', '10,000 passengers in all'], ['ghats', 'সব ঘাটের চেনা', 'Known everywhere', 'সব ঘাটে যান', 'Visit every ghat'], ['race', 'নদীর রাজা', 'King of the river', 'রেসে প্রথম হন', 'Win the race'], ['rescue', 'মাঝির বন্ধু', 'Boatmen’s friend', 'ঝড়ে ছয়জনকেই তুলুন', 'Save all six']];
const give = (id: string, ok: boolean, got: string[]) => { if (ok && !S.medals.includes(id)) { S.medals.push(id); got.push(id); } };
export function score(n: number) { const w = week(); if (S.wk.w !== w) S.wk = { w, n: 0 }; S.wk.n += Math.max(0, Math.round(n)); }
export function record(d: Done): string[] {
  S.km += d.km; for (const g of [d.from, d.to]) if (!S.seenG.includes(g)) S.seenG.push(g); S.log.unshift({ t: Date.now(), from: d.from, to: d.to, ship: d.ship, km: Math.round(d.km), pax: d.pax, dmg: Math.round(d.dmg), gain: d.gain, stars: d.stars, night: d.night }); S.log.length = Math.min(S.log.length, 40); score(d.gain); const g: string[] = [];
  give('first', true, g); give('clean', d.dmg < .1, g); give('night', d.night, g); give('signal', d.storm, g); give('eid', d.eid, g); give('neat', d.hold >= 95, g); give('long', d.km > 150, g); give('km1000', S.km >= 1000, g); give('pax10k', S.carried >= 10000, g); give('ghats', Object.keys(GHATS).every(q => S.seenG.includes(q)), g); return g;
}
export function mission(kind: string, stars: number, all: boolean): string[] { const g: string[] = []; give('race', kind === 'race' && stars === 3, g); give('rescue', kind === 'rescue' && all, g); return g; }
export const medal = (id: string) => { const m = MEDALS.find(q => q[0] === id)!; return T(m[1], m[2]); };
/** Three remarks that follow from how the trip really went. */
export function remarks(d: Done): { t: string; s: number; look: number }[] {
  const f = (S.fares.deck + S.fares.sofa + S.fares.single + S.fares.vip) / 4, o: [string, string, number, boolean, number][] = [
    ['এত জোরে ধাক্কা! বাচ্চা কেঁদে উঠেছিল', 'Such a knock! My child burst out crying', 1, d.dmg > 12, 9], ['মাঝপথে একটু ধাক্কা লেগেছিল', 'We felt a knock on the way', 3, d.dmg > 1.5 && d.dmg <= 12, 8], ['একটুও ঝাঁকুনি লাগেনি, ঘুমিয়ে এসেছি', 'Not a single jolt, I slept all the way', 5, d.dmg < .1, 6],
    ['ঘাটে ভেড়ানোটা মাখনের মতো', 'She came in like butter', 5, d.hold >= 90, 7], ['ঘাটে ভেড়ানোটা আরেকটু আস্তে হলে ভালো হতো', 'The berthing could have been gentler', 3, d.hold < 70, 7], ['ঝড়ের মধ্যেও ঠিকঠাক পৌঁছে দিয়েছেন', 'Brought us through the storm safely', 5, d.storm && d.dmg < 5, 8], ['ঝড়ের সংকেতে না ছাড়লেই পারতেন', 'You should not have sailed under that signal', 2, d.storm && d.dmg >= 5, 8],
    ['পা ফেলার জায়গা ছিল না', 'No room to put a foot down', 2, d.over || d.roof, 8], ['ভাড়া অনেক বেশি রেখেছে', 'The fare is far too high', 2, f > 1.3, 7], ['কম ভাড়ায় ভালো সেবা', 'Good service for a small fare', 5, f < .9, 6], ['ক্যান্টিনে খাবার শেষ হয়ে গিয়েছিল', 'The canteen ran out', 3, d.empty, 6], ['ক্যান্টিনের ইলিশ-ভাতটা দারুণ', 'The hilsa and rice was superb', 5, d.fed && !d.empty, 5], ['ক্যান্টিনে কিছুই ছিল না', 'There was nothing at the canteen', 3, !d.fed && !d.empty && d.km > 40, 4],
    ['ইঞ্জিন বন্ধ হয়ে ভয় পেয়েছিলাম', 'The engine stopped and we were frightened', 2, d.hot, 9], ['রাতের নদীটা খুব সুন্দর লেগেছে', 'The river at night was lovely', 5, d.night, 4], ['ঈদে বাড়ি যেতে পেরে খুব খুশি', 'So happy to be home for Eid', 5, d.eid, 6], ['সময়মতো পৌঁছেছি', 'We arrived on time', 4, true, 1], ['জানালার পাশে বসে নদী দেখলাম', 'I watched the river from the rail', 4, true, 1], ['লোকজন ভদ্র ছিল', 'The crew were polite', 4, true, 1]];
  return o.filter(q => q[3]).sort((a, b) => b[4] - a[4]).slice(0, 3).map((q, i) => ({ t: T(q[0], q[1]), s: q[2], look: (S.trips * 3 + i * 2) % 5 }));
}
export type Paint = NonNullable<Own['paint']>;
