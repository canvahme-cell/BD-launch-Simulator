import type { Path } from './geo';
import type * as geo from './geo';
interface In { T: (b: string, e: string) => string; num: (n: number, d?: number) => string; path: Path; s: number; x: number; z: number; a: number; kn: number; tele: number; cast: number; left: number; kind: string; dockable: boolean; auto: boolean; clL: number; clR: number; bridges: geo.Bridge[]; boats: { x: number; z: number; kind: string; B: number; L: number }[]; ship: number; target?: { x: number; z: number }; out?: number }
export interface Out { icon: 'fwd' | 'left' | 'right' | 'slow' | 'stop' | 'bridge' | 'boat' | 'ghat' | 'back'; level: 'ok' | 'warn' | 'bad'; text: string; sub: string }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Pilot's advice for this moment: the most urgent thing first. */
export function guide(g: In): Out {
  const { T, num, path } = g, sp = Math.abs(g.kn), m = (d: number) => d >= 1000 ? num(d / 1000, 1) + ' ' + T('কিমি', 'km') : num(Math.max(10, Math.round(d / 10) * 10)) + ' ' + T('মিটার', 'm'), c = Math.cos(g.a), s = Math.sin(g.a), o = (icon: Out['icon'], level: Out['level'], text: string, sub = ''): Out => ({ icon, level, text, sub });
  const next = (): string => { const b = bend(); return b ? `${m(b.d)} ${T('পরে', 'then')} ${b.r > 0 ? T('ডানে বাঁক', 'bend right') : T('বামে বাঁক', 'bend left')}` : `${T('ঘাট', 'Ghat')} ${m(g.left)}`; };
  let bc: { d: number; r: number } | null | undefined; const bend = () => { if (bc !== undefined) return bc; bc = null; for (let d = 60; d < Math.min(1800, g.left - 200); d += 60) { const r = wrap(path.at(g.s + d + 240).a - path.at(g.s + d).a); if (Math.abs(r) > .33) { bc = { d, r }; break; } } return bc; };
  if (g.kn < -.6 || g.cast > 0 && g.cast < 1) { let bk = 1e9; for (const b of g.boats) { if (b.kind === 'kochu') continue; const dx = b.x - g.x, dz = b.z - g.z, f = -(dx * c + dz * s) - g.ship / 2; if (f > -5 && f < 95 && Math.abs(-dx * s + dz * c) < 13 + b.B) bk = Math.min(bk, f); } if (bk < 1e9 && !g.auto) return o('boat', bk < 45 ? 'bad' : 'warn', T('পেছনে নৌযান, থামুন বা হর্ন দিন', 'Vessel astern, stop or sound the horn'), m(bk)); }
  if (g.cast === 1) return o('back', 'ok', T('পেছনে দিয়ে ঘাট ছাড়ুন', 'Go astern to leave'), T('"ধীরে পিছে" চাপুন', 'Ring "Slow astern"'));
  if (g.cast <= 0 && g.kn < -1 && g.s < 400 && !g.auto) return o('stop', 'ok', T('থামুন, তারপর সামনে দিন', 'Stop, then go ahead'), T('হুইল ঘুরিয়ে মুখ ফেরান', 'Turn the wheel to swing the bow'));
  if (g.cast > 0) return !g.auto ? o('back', 'ok', T('সোজা পেছনে যান', 'Straight back'), T('হুইল সোজা রাখুন', 'Keep the wheel centred')) : o('back', 'warn', T('পেছনে সরে ঘাট ছাড়ছেন', 'Backing off the quay'), T('পেছনে নজর রাখুন', 'Watch astern'));
  if (g.dockable) return o('ghat', 'ok', T('ঘাটের সামনে আছেন', 'Off your berth'), T('মাস্টার ভেড়াচ্ছেন', 'The master is berthing'));
  // something in the way
  let hit: { f: number; l: number } | null = null; for (const b of g.boats) { if (b.kind === 'kochu') continue; const dx = b.x - g.x, dz = b.z - g.z, f = dx * c + dz * s - g.ship / 2, l = -dx * s + dz * c; if (f > 0 && f < 90 + sp * 22 && Math.abs(l) < 16 + b.B && (!hit || f < hit.f)) hit = { f, l }; }
  if (hit && sp > 2) return o('boat', hit.f < 140 ? 'bad' : 'warn', T('সামনে নৌযান, হর্ন দিন', 'Vessel ahead, sound the horn'), `${m(hit.f)}, ${hit.l > 0 ? T('বামে কাটুন', 'pass to its left') : T('ডানে কাটুন', 'pass to its right')}`);
  if (Math.min(g.clL, g.clR) < 55 && sp > 1.5 && g.left > 500) return g.clL < g.clR ? o('right', g.clL < 30 ? 'bad' : 'warn', T('বামে চর, ডানে চাপুন', 'Shoal to port, keep right'), `${T('পাড়', 'Bank')} ${m(g.clL)}`) : o('left', g.clR < 30 ? 'bad' : 'warn', T('ডানে চর, বামে চাপুন', 'Shoal to starboard, keep left'), `${T('পাড়', 'Bank')} ${m(g.clR)}`);
  if (g.target) { const e = wrap(Math.atan2(g.target.z - g.z, g.target.x - g.x) - g.a), d = Math.hypot(g.target.x - g.x, g.target.z - g.z); if (d < 170 && sp > 7) return o('slow', 'warn', T('গতি কমান, কাছে মানুষ', 'Slow down, people in the water'), m(d)); return Math.abs(e) > 2.3 ? o('back', 'warn', T('ঘুরে আসুন, পেছনে নৌকা', 'Turn round, boat astern'), m(d)) : Math.abs(e) < .22 ? o('fwd', 'ok', T('সোজা চলুন, সামনে নৌকা', 'Straight on to the boat'), m(d)) : o(e > 0 ? 'right' : 'left', 'ok', e > 0 ? T('ডানে ঘুরুন', 'Turn right') : T('বামে ঘুরুন', 'Turn left'), m(d)); }
  // the ghat
  if (g.kind !== 'race' && g.left < 1500) { const lim = g.left < 200 ? 3.5 : g.left < 500 ? 6 : 99; if (sp > lim) return o(g.left < 120 ? 'stop' : 'slow', g.left < 200 ? 'bad' : 'warn', g.left < 120 ? T('ইঞ্জিন থামান, পেছনে দিন', 'Stop engines, go astern') : T('লঞ্চ স্লো করুন', 'Slow the launch'), `${T('ঘাট', 'Ghat')} ${m(g.left)}, ${T('গতি', 'aim for')} ${num(lim, lim % 1 ? 1 : 0)} ${T('নটের নিচে নিন', 'knots or less')}`); }
  const pr = path.at(g.s), off = -(g.x - pr.x) * Math.sin(pr.a) + (g.z - pr.z) * Math.cos(pr.a), ahead = path.at(g.s + 90 + sp * 12), e = wrap(Math.atan2(ahead.z - g.z, ahead.x - g.x) - g.a);
  if (g.kind !== 'race' && g.left < 140) return o('ghat', 'ok', T('আস্তে থামুন, ভেড়ার জায়গা সামনে', 'Ease to a stop off your berth'), m(g.left));
  if (Math.abs(e) > 2.2) return o('back', 'bad', T('উল্টো দিকে যাচ্ছেন, ঘুরুন', 'Wrong way, turn round'), next());
  const b = bend(); if (b && b.d < 420 && sp > 7.5 && Math.abs(b.r) > .55 && !g.auto) return o('slow', 'warn', T('বাঁকের আগে স্লো করুন', 'Slow down for the bend'), `${m(b.d)} ${T('পরে', 'ahead')}, ${b.r > 0 ? T('ডানে', 'right') : T('বামে', 'left')}`);
  if (Math.abs(e) > .3) return o(e > 0 ? 'right' : 'left', Math.abs(e) > .9 ? 'warn' : 'ok', e > 0 ? T('ডানে ঘুরুন', 'Turn right') : T('বামে ঘুরুন', 'Turn left'), next());
  for (const q of g.bridges) { const dx = q.x - g.x, dz = q.z - g.z, f = dx * c + dz * s; if (f > 0 && f < 900 && Math.hypot(dx, dz) < 950) return o('bridge', 'ok', T('সামনে সেতু, মাঝের ফাঁকে ঢুকুন', 'Bridge ahead, take the middle span'), m(f)); }
  if (g.out) return o(g.out > 0 ? 'left' : 'right', 'warn', T('বয়ার বাইরে চলে গেছেন', 'Outside the buoys'), g.out > 0 ? T('বামে এসে নৌপথে ফিরুন', 'Come left, back to the channel') : T('ডানে এসে নৌপথে ফিরুন', 'Come right, back to the channel'));
  if (Math.abs(off) > 75) return o(off > 0 ? 'left' : 'right', 'ok', off > 0 ? T('একটু বামে চাপুন', 'Ease to the left') : T('একটু ডানে চাপুন', 'Ease to the right'), `${T('নৌপথ', 'Channel')} ${m(Math.abs(off))}`);
  if (b && b.d < 700) return o(b.r > 0 ? 'right' : 'left', 'ok', b.r > 0 ? T('সামনে ডানে বাঁক', 'Bend to the right ahead') : T('সামনে বামে বাঁক', 'Bend to the left ahead'), `${m(b.d)} ${T('পরে', 'ahead')}`);
  if (g.kind !== 'race' && g.left < 1500) return o('ghat', 'ok', T('ঘাট কাছে, সোজা এগোন', 'Ghat near, straight ahead'), m(g.left));
  if (sp < 1 && g.tele < 1) return o('fwd', 'ok', T('টেলিগ্রাফে "ধীরে" দিন', 'Set the telegraph to Slow'), next());
  return o('fwd', 'ok', T('সোজা চলুন', 'Straight ahead'), next());
}
