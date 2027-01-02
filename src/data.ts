// Ghats, launches and river names. Launch names are real. src: 'news' = seen in press reports about
// that route while building this; 'known' = commonly known, not re-checked; 'photo' = seen in a photograph the player supplied. Colours, sizes, speeds and prices are game values.
import { HALTS, SOUTH, type Place } from './places';
export const GHATS: Record<string, Place> = {
  dhaka: { bn: 'সদরঘাট, ঢাকা', en: 'Sadarghat, Dhaka', short: 'ঢাকা', size: 3 },
  fatullah: { bn: 'ফতুল্লা', en: 'Fatullah', short: 'ফতুল্লা', size: 1 },
  munshiganj: { bn: 'মুন্সিগঞ্জ', en: 'Munshiganj', short: 'মুন্সিগঞ্জ', size: 1 },
  chandpur: { bn: 'চাঁদপুর', en: 'Chandpur', short: 'চাঁদপুর', size: 2 },
  bhola: { bn: 'ইলিশা, ভোলা', en: 'Ilisha, Bhola', short: 'ভোলা', size: 2 },
  barishal: { bn: 'বরিশাল', en: 'Barishal', short: 'বরিশাল', size: 2 },
  monpura: { bn: 'মনপুরা', en: 'Monpura', short: 'মনপুরা', size: 1 },
  hatiya: { bn: 'হাতিয়া', en: 'Hatiya', short: 'হাতিয়া', size: 1 },
  betua: { bn: 'বেতুয়া, চরফ্যাশন', en: 'Betua, Char Fasson', short: 'বেতুয়া', size: 1 },
  patuakhali: { bn: 'পটুয়াখালী', en: 'Patuakhali', short: 'পটুয়াখালী', size: 1 },
  amtali: { bn: 'আমতলী, বরগুনা', en: 'Amtali, Barguna', short: 'আমতলী', size: 1 },
  rangabali: { bn: 'কোড়ালিয়া, রাঙ্গাবালী', en: 'Koralia, Rangabali', short: 'রাঙ্গাবালী', size: 1 },
  kalapara: { bn: 'কলাপাড়া (খেপুপাড়া)', en: 'Kalapara (Khepupara)', short: 'কলাপাড়া', size: 1 },
  ...SOUTH, ...HALTS,
};
/** Hull and superstructure: launches share one builder and differ by `look`; the others have shapes of their own. */
export type Form = 'launch' | 'steamer' | 'cat' | 'cargo' | 'mini' | 'ferry';
export interface Model { form?: Form; look?: number; pre?: [string, string]; own?: string; bn: string; en: string; route: string; src: 'news' | 'known' | 'photo' | 'type' | 'mine'; L: number; B: number; decks: number; kn: number; cap: number; cabin: number; price: number; hull: string; trim: string; roof: string; accent: string }
const m = (bn: string, en: string, route: string, src: Model['src'], L: number, B: number, decks: number, kn: number, cap: number, cabin: number, price: number, hull: string, trim: string, accent: string, roof = '#5fb3c4'): Model => ({ bn, en, route, src, L, B, decks, kn, cap, cabin, price, hull, trim, accent, roof });
export const SHIPS: Record<string, Model> = {
  eagle4: m('ঈগল-৪', 'Eagle-4', 'chandpur', 'news', 58, 10.5, 2, 11, 380, 24, 0, '#1f5fa8', '#d3222f', '#f2b01e'),
  sonartori: m('সোনার তরী', 'Sonar Tori', 'chandpur', 'known', 62, 11, 3, 11.5, 480, 40, 450000, '#0f6b4f', '#e3a51a', '#c8202f'),
  rafraf7: m('রফরফ-৭', 'Rafraf-7', 'chandpur', 'known', 66, 11.5, 3, 12, 540, 52, 700000, '#8c1d2c', '#1f57a5', '#f2b01e'),
  bogdadia7: m('বোগদাদীয়া-৭', 'Bogdadia-7', 'chandpur', 'known', 68, 11.5, 3, 12, 580, 56, 850000, '#1b7f86', '#c8202f', '#ffd24a'),
  yad1: m('ইয়াদ-১', 'Yad-1', 'bhola', 'news', 64, 11, 3, 11.5, 520, 48, 650000, '#24508f', '#e0641c', '#2fa66a'),
  tipu6: m('টিপু-৬', 'Tipu-6', 'bhola', 'news', 70, 12, 3, 11.8, 620, 64, 950000, '#5a2a7a', '#f2b01e', '#c8202f'),
  karnaphuli13: m('কর্ণফুলী-১৩', 'Karnaphuli-13', 'bhola', 'known', 76, 12.5, 3, 12.4, 720, 90, 1400000, '#1566a3', '#c8202f', '#26a17b'),
  farhan4: m('ফারহান-৪', 'Farhan-4', 'hatiya', 'news', 74, 12.5, 3, 12, 700, 84, 1300000, '#a3282b', '#1c4f9c', '#f2b01e'),
  tasrif: m('তাসরিফ-১', 'Tasrif-1', 'hatiya', 'news', 74, 12.5, 3, 12.2, 700, 88, 1350000, '#0e7a63', '#c8202f', '#ffd24a'),
  kuakata2: m('কুয়াকাটা-২', 'Kuakata-2', 'patuakhali', 'known', 80, 13, 4, 12.4, 840, 120, 1900000, '#16508c', '#d3222f', '#f2b01e'),
  surovi7: m('সুরভী-৭', 'Surovi-7', 'barishal', 'news', 82, 13.2, 4, 12.5, 880, 130, 2100000, '#7a1f3a', '#1f57a5', '#f2b01e'),
  adventure9: m('অ্যাডভেঞ্চার-৯', 'Adventure-9', 'barishal', 'news', 86, 13.8, 4, 13, 960, 170, 2600000, '#1d2733', '#e0641c', '#36b7c9'),
  parabat12: m('পারাবত-১২', 'Parabat-12', 'barishal', 'news', 88, 14, 4, 13, 1050, 180, 2800000, '#ece9df', '#1f3f8f', '#c8202f'),
  prince10: m('প্রিন্স আওলাদ-১০', 'Prince Awlad-10', 'barishal', 'news', 88, 14, 4, 13, 1050, 190, 2900000, '#20457c', '#d8a11c', '#c8202f'),
  sundarban10: m('সুন্দরবন-১০', 'Sundarban-10', 'barishal', 'news', 90, 14.4, 4, 12.8, 1150, 200, 3100000, '#259ba3', '#c8202f', '#1f4fa8', '#7cc49a'),
  sundarban9: m('সুন্দরবন-৯', 'Sundarban-9', 'patuakhali', 'photo', 84, 13.6, 4, 12.6, 950, 140, 2300000, '#2a9aa0', '#1f4fa8', '#c8202f', '#62bfc2'),
  sundarban11: m('সুন্দরবন-১১', 'Sundarban-11', 'barishal', 'photo', 92, 14.6, 4, 13, 1200, 210, 3500000, '#27a196', '#c9202b', '#6a3a9a', '#62c4bd'),
  kirtankhola10: m('কীর্তনখোলা-১০', 'Kirtankhola-10', 'barishal', 'known', 92, 14.6, 4, 13, 1200, 210, 3400000, '#7a1f2a', '#c8202f', '#1f7a48'),
  manami: m('মানামী', 'Manami', 'barishal', 'news', 92, 14.6, 4, 13.4, 1150, 230, 3700000, '#67b2c6', '#c8202f', '#1f57a5'),
  parabat18: m('পারাবত-১৮', 'Parabat-18', 'barishal', 'news', 95, 15, 4, 13.4, 1250, 230, 4000000, '#efeee8', '#1f3f8f', '#8a55c8'),
  jahid8: m('জাহিদ-৮', 'Jahid-8', 'rangabali', 'known', 66, 11.6, 3, 12.6, 560, 60, 980000, '#1b6f86', '#c8202f', '#f2b01e'),
  pubali6: m('পূবালী-৬', 'Pubali-6', 'kalapara', 'known', 64, 11.4, 3, 11.8, 540, 56, 920000, '#0f6b4f', '#1f57a5', '#e3a51a'),
  jamal8: m('জামাল-৮', 'Jamal-8', 'kalapara', 'known', 70, 12, 3, 12.4, 640, 72, 1150000, '#8c1d2c', '#1f3f8f', '#f2b01e'),
  mahsud: { ...m('মাহসুদ', 'Mahsud', 'barishal', 'known', 72, 10.6, 2, 11, 760, 60, 2400000, '#1d2733', '#c8202f', '#d8a03a', '#cfd3cc'), form: 'steamer', pre: ['পি.এস. ', 'PS '] },
  ostrich: { ...m('অস্ট্রিচ', 'Ostrich', 'barishal', 'known', 70, 10.4, 2, 10.8, 720, 54, 2200000, '#23402f', '#f2b01e', '#c8202f', '#c7ccc4'), form: 'steamer', pre: ['পি.এস. ', 'PS '] },
  greenline3: { ...m('গ্রিন লাইন-৩', 'Green Line-3', 'barishal', 'known', 44, 11.5, 2, 21, 620, 0, 5200000, '#f2f5f2', '#1f8a4a', '#1f8a4a', '#e8efe9'), form: 'cat' },
  minil: { ...m('ছোট লঞ্চ', 'Small launch', 'munshiganj', 'type', 34, 7.2, 2, 10, 170, 0, 160000, '#2f7f5a', '#c8202f', '#f2b01e', '#8fb8a8'), form: 'mini', pre: ['এম.এল. ', 'ML '] },
  sandy: { ...m('বালুবাহী জাহাজ', 'Sand carrier', 'munshiganj', 'type', 62, 11, 1, 8.5, 0, 0, 900000, '#7a2a1f', '#1f4f9c', '#e3a51a', '#2c6fae'), form: 'cargo' },
  roro: { ...m('রো-রো ফেরি', 'Ro-ro ferry', 'chandpur', 'type', 44, 12.6, 1, 9.5, 0, 0, 0, '#22507a', '#c8202f', '#e3a51a', '#dfe4e0'), form: 'ferry', pre: ['ফেরি ', 'Ferry '] },
  sundarban16: m('সুন্দরবন-১৬', 'Sundarban-16', 'barishal', 'news', 96, 15, 4, 13.6, 1300, 240, 4400000, '#1f9298', '#c9202b', '#5a3a9a', '#55c0c6'),
};
/** Which of the five launch looks each name wears: 0 classic, 1 open rails and tall funnels, 2 glass front and roof sign, 3 one broad funnel, 4 two-tone hull and arched canopy. */
const LOOK: Record<string, number> = { jahid8: 1, pubali6: 4, jamal8: 3, sonartori: 1, rafraf7: 4, bogdadia7: 3, yad1: 1, tipu6: 4, karnaphuli13: 3, farhan4: 2, tasrif: 1, kuakata2: 4, surovi7: 1, adventure9: 2, parabat12: 3, prince10: 4, kirtankhola10: 2, manami: 2, parabat18: 3 }; for (const k in LOOK) SHIPS[k].look = LOOK[k];
/** Names met on the river and at the quays: everything but the player's own designs and the sand carrier. */
export const STOCK = Object.keys(SHIPS).filter(k => SHIPS[k].form !== 'cargo' && SHIPS[k].form !== 'ferry');
export const mv = (m: Model): [string, string] => [(m.pre?.[0] || 'এম.ভি. ') + m.bn, (m.pre?.[1] || 'MV ') + m.en];
/** A launch drawn by the player joins the list; others who meet her see the nearest real one. */
export const enlist = (id: string, q: Model) => { SHIPS[id] = q; }; export const stock = (id: string) => SHIPS[id]?.own || id;
/** River names along the way (approximate extents, by world metres). First match wins. */
export function river(x: number, z: number): [string, string] {
  if (z < 23200 && x < 49500) return ['বুড়িগঙ্গা', 'Buriganga'];
  if (z < 34500 && x < 58500) return ['ধলেশ্বরী', 'Dhaleshwari'];
  if (z > 61500 && z < 71500 && x > 56000) return ['পদ্মা-মেঘনা মোহনা', 'Padma-Meghna confluence'];
  if (z > 118000 && z < 133500 && x < 47000) return ['কীর্তনখোলা', 'Kirtankhola'];
  if (z > 203000 && x < 29800) return ['আন্ধারমানিক', 'Andharmanik'];
  if (z > 203000 && x < 40500) return ['রাবনাবাদ চ্যানেল', 'Rabnabad channel'];
  if (z > 194000 && x > 35000 && x < 50000) return ['আগুনমুখা', 'Agunmukha'];
  if (z > 140000 && x < 34000 && z < 168000) return ['লোহালিয়া-লাউকাঠী', 'Lohalia-Laukathi'];
  if (z > 140000 && x < 47000) return ['পায়রা', 'Payra'];
  if (z > 110000 && x < 69000 && x > 47000) return ['তেঁতুলিয়া', 'Tentulia'];
  if (z > 185000) return ['বঙ্গোপসাগরের মুখ', 'Mouth of the Bay'];
  return ['মেঘনা', 'Meghna'];
}
/** How high the waves run on each river, the open Meghna in fair spring weather being 1. Game figures: narrow city water is nearly flat, the confluence and the mouths are the worst. */
const ROUGH: Record<string, number> = { Buriganga: .3, Dhaleshwari: .5, 'Padma-Meghna confluence': 1.3, Kirtankhola: .55, Andharmanik: .7, 'Rabnabad channel': 1.1, Agunmukha: 1.35, 'Lohalia-Laukathi': .4, Payra: .8, Tentulia: .95, 'Mouth of the Bay': 1.45, Meghna: 1.1 };
export const rough = (x: number, z: number) => ROUGH[river(x, z)[1]] ?? 1;
