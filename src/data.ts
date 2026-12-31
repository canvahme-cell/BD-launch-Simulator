// Ghats, launches and river names. Launch names are real. src: 'news' = seen in press reports about
// that route while building this; 'known' = commonly known, not re-checked; 'photo' = seen in a photograph the player supplied. Colours, sizes, speeds and prices are game values.
export const GHATS: Record<string, { bn: string; en: string; size: number; short: string }> = {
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
};
export interface Model { bn: string; en: string; route: string; src: 'news' | 'known' | 'photo'; L: number; B: number; decks: number; kn: number; cap: number; cabin: number; price: number; hull: string; trim: string; roof: string; accent: string }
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
  sundarban16: m('সুন্দরবন-১৬', 'Sundarban-16', 'barishal', 'news', 96, 15, 4, 13.6, 1300, 240, 4400000, '#1f9298', '#c9202b', '#5a3a9a', '#55c0c6'),
};
/** River names along the way (approximate extents, by world metres). First match wins. */
export function river(x: number, z: number): [string, string] {
  if (z < 23200 && x < 49500) return ['বুড়িগঙ্গা', 'Buriganga'];
  if (z < 34500 && x < 58500) return ['ধলেশ্বরী', 'Dhaleshwari'];
  if (z > 61500 && z < 71500 && x > 56000) return ['পদ্মা-মেঘনা মোহনা', 'Padma-Meghna confluence'];
  if (z > 118000 && z < 133500 && x < 47000) return ['কীর্তনখোলা', 'Kirtankhola'];
  if (z > 140000 && x < 34000 && z < 168000) return ['লোহালিয়া-লাউকাঠী', 'Lohalia-Laukathi'];
  if (z > 140000 && x < 47000) return ['পায়রা', 'Payra'];
  if (z > 110000 && x < 69000 && x > 47000) return ['তেঁতুলিয়া', 'Tentulia'];
  if (z > 185000) return ['বঙ্গোপসাগরের মুখ', 'Mouth of the Bay'];
  return ['মেঘনা', 'Meghna'];
}
