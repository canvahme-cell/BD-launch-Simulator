import { T, num } from './save';
import { SHIPS, mv } from './data';
import type { Boat } from './traffic';
/** What we may call out over the wireless, and how others take it. */
export const CALLS: [string, string][] = [['আমার ডান দিক দিয়ে যান', 'Pass on my right side'], ['আমার বাম দিক দিয়ে যান', 'Pass on my left side'], ['গতি কমান', 'Please slow down'], ['আপনি আগে যান, আমি থামছি', 'Go ahead, I am waiting'], ['ওভারটেক করছি, পাশ দিন', 'I am overtaking, give me room'], ['সাবধান, সামনে চর ও জাল', 'Take care, shoal and nets ahead'], ['নদীর অবস্থা কেমন?', 'How is the river ahead?'], ['জরুরি সাহায্য দরকার!', 'Mayday, I need help!']];
export const nameOf = (b: Boat) => b.name || (b.id ? T(...mv(SHIPS[b.id])) : b.kind === 'tanker' ? T('তেলের ট্যাংকার', 'Oil tanker') : T('বাল্কহেড', 'Sand carrier'));
/** Vessels with a set aboard, nearest first. */
export const heard = (list: Boat[], g: { x: number; z: number }) => list.filter(b => (b.id || b.kind === 'bulk' || b.kind === 'tanker') && !b.lost).map(b => ({ b, d: Math.hypot(b.x - g.x, b.z - g.z) })).filter(q => q.d < 2600).sort((p, q) => p.d - q.d).slice(0, 6);
export const where = (b: Boat, g: { x: number; z: number; a: number }, d: number) => { const f = (b.x - g.x) * Math.cos(g.a) + (b.z - g.z) * Math.sin(g.a), l = -(b.x - g.x) * Math.sin(g.a) + (b.z - g.z) * Math.cos(g.a); return `${Math.abs(f) > Math.abs(l) ? (f > 0 ? T('সামনে', 'ahead') : T('পেছনে', 'astern')) : l > 0 ? T('ডানে', 'right') : T('বামে', 'left')} ${num(Math.round(d / 10) * 10)} ${T('মি', 'm')}`; };
/** The other master does as asked where he can, and says so. `news` tells what lies ahead. */
export function reply(b: Boat, k: number, own: number, pathA: number, news: string): string {
  const same = Math.sign(Math.cos(own - pathA)) || 1, side = (s: number) => { b.want = s * same * Math.max(48, Math.abs(b.want)); b.keep = 0; };
  switch (k) {
    case 0: side(1); return T('বুঝেছি, আপনার ডান দিকে সরছি, ওভার।', 'Understood, moving to your right, over.');
    case 1: side(-1); return T('বুঝেছি, আপনার বাম দিকে সরছি, ওভার।', 'Understood, moving to your left, over.');
    case 2: b.keep = 40; return T('ঠিক আছে, গতি কমালাম, ওভার।', 'Right, slowing down, over.');
    case 3: b.rush = 40; b.keep = 0; return T('ধন্যবাদ ভাই, আগে যাচ্ছি, ওভার।', 'Thank you, going ahead, over.');
    case 4: b.keep = 45; b.want = (Math.sign(b.off) || 1) * Math.max(70, Math.abs(b.want)); return T('আসেন, পাশ দিলাম। সাবধানে যান, ওভার।', 'Come on through, I have given you room, over.');
    case 5: b.keep = 25; return T('সাবধান করার জন্য ধন্যবাদ, ওভার।', 'Thank you for the warning, over.');
    case 6: return news;
    default: return T('আপনার কথা পেয়েছি, ওভার।', 'Message received, over.');
  }
}
