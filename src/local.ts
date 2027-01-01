// The local service: stop at every ghat, tickets from ghat to ghat, cabins booked ahead, rivals on the same run, and each ghat's own opinion of you.
import { GHATS, SHIPS, STOCK, mv } from './data';
import { TALES } from './places';
import * as C from './career';
import * as geo from './geo';
import { S, T, num, taka, store, esc } from './save';
import { $, dlg, closeDlg, toast, on } from './ui';
export interface Booking { n: [string, string]; to: string; vip: boolean; want: 0 | 1 | 2; pay: number; ok: boolean }
export interface Service { list: string[]; i: number; km: number[]; aboard: number[]; cab: number[]; rev: number; carried: number; leg: number; due: number; rival: { id: string; at: number[]; beat: number } | null; rows: [string, string][]; calls: { on: number; off: number; cash: number; took: number; wait: number; late: number } }
interface Host { km(a: string, b: string): number; onWay(a: string, b: string): { id: string; km: number }[]; fits(id: string): boolean; go(list: string[]): void; leave(): void; speed(): number; hour(): number; chart(ids: string[], done: (ids: string[]) => void): void; direct(id: string): void }
let H: Host; export const seat = (h: Host) => { H = h; };
const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), nm = (id: string) => T(GHATS[id].short, GHATS[id].en.split(',')[0]), hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; h ^= h >>> 15; h = Math.imul(h, 0x45d9f3b); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
/** What a ghat thinks of your launches, 1 to 5. Punctual calls raise it, and with it the crowd waiting for you. */
export const fame = (id: string) => S.gr[id] ?? 3; export const rate = (id: string, d: number) => { S.gr[id] = Math.round(cl(fame(id) + d, 1, 5) * 100) / 100; };
const rush = (h: number) => { h = (h + 24) % 24; return h > 15.5 && h < 21.5 ? 1.45 : h > 5.5 && h < 9.5 ? 1.25 : h > 22 || h < 4.5 ? .45 : .85; };
const town = (id: string) => { const b = (geo.real[id]?.length || 0) / 6; return (GHATS[id].halt ? 16 : 34 + GHATS[id].size * 26) * (.75 + Math.min(1, b / 320) * .7); };
/** People waiting for a launch this hour. */
export const waiting = (id: string, h = H.hour()) => Math.round(town(id) * rush(h) * (.45 + fame(id) * .19) * (.8 + hash(id + S.days + Math.floor(h / 2)) * .45) * (S.eid ? 1.8 : 1) * (1.3 - .3 * S.price ** 2) * (1 + (S.ghat[id] || 0) * .08));
const perKm = (id: string) => C.income(id, 1) / Math.max(1, C.heads(id)) * 1.18; export const fare = (ship: string, km: number) => Math.max(12, Math.round(perKm(ship) * (km + 2.5) * S.price / 5) * 5);
// ---- a run
export function begin(list: string[], ship: string): Service {
  const km = [0]; for (let i = 1; i < list.length; i++) km.push(km[i - 1] + H.km(list[i - 1], list[i])); const v = H.speed(), pool = STOCK.filter(k => k !== ship && SHIPS[k].form !== 'cat' && SHIPS[k].L < 78), id = pool[Math.floor(hash(list.join() + S.days + S.trips) * pool.length)], gap = (hash(id + S.trips) - .5) * 260, pace = .9 + hash(list[1] + S.trips) * .28;
  const due = (d: number) => d * 1000 / (v * .9) + 130, at = [gap]; for (let i = 1; i < km.length; i++) at.push(at[i - 1] + due(km[i] - km[i - 1]) * pace * (.92 + hash(list[i] + S.trips) * .16) + 25);
  const s: Service = { list, i: 0, km, aboard: list.map(() => 0), cab: list.map(() => 0), rev: 0, carried: 0, leg: 0, due: due(km[1]), rival: list.length > 2 ? { id, at, beat: 0 } : null, rows: [], calls: { on: 0, off: 0, cash: 0, took: 0, wait: 0, late: 0 } }; take(s, ship, 1); return s;
}
/** Sell tickets at the ghat we lie at, to every stop still ahead. */
function take(s: Service, ship: string, share: number) {
  const id = s.list[s.i], cap = SHIPS[ship].cap * (S.eid ? 1.25 : 1), cabins = SHIPS[ship].cabin, room = Math.max(0, cap - s.aboard.reduce((a, b) => a + b, 0)), big = s.i ? 1 : 1.25 + GHATS[id].size * .5, want = Math.round(waiting(id) * share * big), n = Math.min(want, Math.round(room)), w = s.list.map((q, j) => j > s.i ? Math.sqrt(town(q)) * (.35 + Math.min(1, (s.km[j] - s.km[s.i]) / 45)) * (j === s.list.length - 1 ? 1.7 : 1) : 0), sum = w.reduce((a, b) => a + b, 0) || 1; let got = 0, cash = 0;
  s.list.forEach((_, j) => { if (j <= s.i) return; const k = j === s.list.length - 1 ? n - got : Math.round(n * w[j] / sum), d = s.km[j] - s.km[s.i], c = Math.min(Math.round(k * (d > 35 ? .09 : .02)), Math.max(0, cabins - s.cab.reduce((a, b) => a + b, 0))); got += k; s.aboard[j] += k; s.cab[j] += c; cash += k * fare(ship, d) + c * fare(ship, d) * 4; });
  s.calls = { ...s.calls, on: got, cash, wait: want }; s.rev += cash; s.carried += got; return got;
}
/** She is fast alongside: let people off, count who was quicker, take the next ones. */
export function call(s: Service, now: number, ship: string, dmg: number) {
  const late = (now - s.leg - s.due) / s.due, id = s.list[s.i + 1]; s.i++; const off = s.aboard[s.i]; s.aboard[s.i] = s.cab[s.i] = 0; const r = s.rival, lost = !!r && r.at[s.i] < now, took = r ? (lost ? .34 + hash(r.id + id) * .22 : 0) : 0; if (r && !lost) { r.beat++; }
  s.calls = { on: 0, off, cash: 0, took: Math.round(waiting(id) * took), wait: 0, late }; rate(id, late <= 0 ? .14 : late < .2 ? .02 : -.12); if (dmg > 8) rate(id, -.06);
  if (s.i < s.list.length - 1) take(s, ship, lost ? 1 - took : 1.12); return lost;
}
export function cast(s: Service, now: number) { s.leg = now; s.due = (s.km[s.i + 1] - s.km[s.i]) * 1000 / (H.speed() * .9) + 130; }
export const lead = (s: Service, now: number) => { const r = s.rival; if (!r || s.i >= s.list.length - 1) return ''; const mine = s.leg + s.due * .88, d = Math.round((r.at[s.i + 1] - Math.max(now, mine)) / 60), q = T(SHIPS[r.id].bn, SHIPS[r.id].en); return Math.abs(d) < 1 ? T(`${q} পাশাপাশি`, `${q} is level`) : d > 0 ? T(`${q} ${num(d)} মিনিট পেছনে`, `${q} ${d} min behind`) : T(`${q} ${num(-d)} মিনিট সামনে`, `${q} ${-d} min ahead`); };
const stars = (v: number) => `<i class="st" style="--v:${Math.round(v * 20)}%" aria-label="${num(v, 1)}">★★★★★</i>`;
/** The sheet that lies at the foot of the screen while she is at a halt. */
export function sheet(s: Service, lost: boolean) {
  const id = s.list[s.i], c = s.calls, g = GHATS[id], next = s.list[s.i + 1], left = s.aboard.map((n, j) => [j, n]).filter(q => q[1] > 0), tale = TALES[id]; $('#halt')?.remove(); const e = document.createElement('div'); e.id = 'halt'; e.className = 'pane';
  e.innerHTML = `<div class="hh"><h2>${T(g.bn, g.en)}</h2>${stars(fame(id))}</div>${tale ? `<p class="dim sm">${T(...tale)}</p>` : ''}<div class="io"><div><b id="hoff">${num(0)}</b><span>${T('নামল', 'got off')}</span></div><div><b id="hon">${num(0)}</b><span>${T('উঠল', 'got on')}</span></div><div><b>${taka(c.cash)}</b><span>${T('টিকিট', 'tickets')}</span></div></div>
  <div class="sm">${c.late <= 0 ? T('সময়মতো এসেছেন, ঘাটে সুনাম বাড়ল।', 'On time: your name here grows.') : c.late < .2 ? T('সামান্য দেরি।', 'A little late.') : T('দেরি হয়েছে, কিছু যাত্রী বিরক্ত।', 'Late, and some passengers grumble.')} ${s.rival ? lost ? T(`<b class="red">${esc(SHIPS[s.rival.id].bn)} আগে এসে ${num(c.took)} জন নিয়ে গেছে।</b>`, `<b class="red">${esc(SHIPS[s.rival.id].en)} came first and took ${c.took}.</b>`) : T(`${esc(SHIPS[s.rival.id].bn)} এখনও পেছনে।`, `${esc(SHIPS[s.rival.id].en)} is still behind you.`) : ''}</div>
  <div class="tk">${left.map(([j, n]) => `<span>${nm(s.list[j])} <b>${num(n)}</b></span>`).join('')}</div><div class="row"><button class="go" id="hgo">${T('ছাড়ুন', 'Cast off')}: ${nm(next)}</button></div>`; $('#ui').append(e);
  const t0 = performance.now(), f = () => { if (!e.isConnected) return; const k = Math.min(1, (performance.now() - t0) / 3800); $('#hoff').textContent = num(Math.round(c.off * Math.min(1, k * 1.8))); $('#hon').textContent = num(Math.round(c.on * Math.max(0, k * 1.8 - .8))); if (k < 1) setTimeout(f, 90); }; f(); $('#hgo').onclick = () => { e.remove(); H.leave(); };
}
// ---- cabins booked ahead
const WHO: [string, string][] = [['রহিমা বেগম ও পরিবার', 'Rahima Begum and family'], ['প্রকৌশলী সাহেব', 'An engineer'], ['নতুন দম্পতি', 'A newly married couple'], ['কলেজের শিক্ষক', 'A college teacher'], ['কাপড়ের ব্যবসায়ী', 'A cloth merchant'], ['ডাক্তার আপা', 'A doctor'], ['বিদেশফেরত ভাই', 'A man home from abroad'], ['বৃদ্ধ চাচা ও নাতি', 'An old man and his grandson'], ['ক্রিকেট দলের ছেলেরা', 'A cricket team'], ['সাংবাদিক', 'A reporter']];
export const WANT: [string, string][] = [['সময়মতো পৌঁছানো চাই', 'wants to arrive on time'], ['ঝাঁকুনি ছাড়া ঘুম চাই', 'wants a smooth night'], ['কোনো ধাক্কা চলবে না', 'no knocks at all']];
export function bookings(to: string, ship: string): Booking[] {
  const key = `${S.days}:${S.trips}:${S.at}:${to}`; if (S.book.k === key) return S.book.q; const km = H.km(S.at, to), n = SHIPS[ship].cabin ? Math.min(5, 1 + Math.floor(hash(key) * 3 + fame(S.at) * .6)) : 0;
  S.book = { k: key, q: Array.from({ length: n }, (_, i) => { const a = hash(key + i), b = hash(i + key + 'b'), vip = b > .72; return { n: WHO[Math.floor(a * WHO.length)], to, vip, want: Math.floor(b * 9) % 3 as 0 | 1 | 2, pay: Math.round((260 + km * 9) * (vip ? 2.4 : 1) * (.85 + a * .4) / 10) * 10, ok: false }; }) }; return S.book.q;
}
export function cabins(to: string, ship: string, back: () => void) {
  const q = bookings(to, ship), free = Math.max(0, Math.min(4, Math.ceil(SHIPS[ship].cabin / 14))) - q.filter(b => b.ok).length;
  dlg(`<h2>${T('কেবিন বুকিং', 'Cabin bookings')}</h2><p class="dim">${T('যার কথা রাখবেন তার পুরো ভাড়া পাবেন। না রাখলে অর্ধেক ফেরত, সুনামও কমবে।', 'Keep your word and you are paid in full. Break it and half goes back, with some of your name.')} ${T('খালি', 'Free')}: <b>${num(free)}</b></p>${q.length ? q.map((b, i) => `<div class="rw"><span><b>${T(...b.n)}</b> <small>${b.vip ? T('ভিআইপি', 'VIP') : T('সিঙ্গেল', 'single')}, ${T(...WANT[b.want])}</small></span><em>${taka(b.pay)}</em><button data-bk="${i}" class="${b.ok ? 'on' : ''}" ${!b.ok && free < 1 ? 'disabled' : ''}>${b.ok ? T('নেওয়া হয়েছে', 'Taken') : T('নিন', 'Take')}</button></div>`).join('') : `<p>${T('এই লঞ্চে কেবিন নেই।', 'This launch has no cabins.')}</p>`}`, false, back); on('[data-bk]', e => { const b = q[+e.dataset.bk!]; b.ok = !b.ok; store(); cabins(to, ship, back); });
}
/** Settle the cabins at the end of a passage. */
export function settle(to: string, late: number, comfort: number, dmg: number): [string, number] | null { const q = S.book.q.filter(b => b.ok && b.to === to); S.book = { k: '', q: [] }; if (!q.length) return null; let sum = 0, bad = 0; for (const b of q) { const ok = [late <= .02, comfort > 78, dmg < 1][b.want]; sum += ok ? b.pay : b.pay / 2; if (!ok) bad++; } S.rep = cl(S.rep + (q.length - bad * 2) * .02, 1, 5); return [T(`কেবিন বুকিং (${num(q.length - bad)}/${num(q.length)} খুশি)`, `Cabin bookings (${q.length - bad}/${q.length} pleased)`), Math.round(sum)]; }
// ---- planning a run
let sel = new Set<string>(), selFor = '';
export function plan(to: string, ship: string, back: () => void) {
  const a = S.at, way = H.onWay(a, to), key = a + '>' + to; if (selFor !== key) { selFor = key; sel = new Set(way.map(w => w.id)); } const list = [a, ...way.filter(w => sel.has(w.id)).map(w => w.id), to], total = H.km(a, to);
  const row = (id: string, km: number, end = false) => `<button class="stop${end || sel.has(id) ? ' on' : ''}" ${end ? 'disabled' : `data-st="${id}"`}><i></i><b>${nm(id)}</b><span>${num(km)} ${T('কিমি', 'km')}</span>${stars(fame(id))}<em>${T('অপেক্ষায়', 'waiting')} ~${num(waiting(id))}</em></button>`;
  dlg(`<h2>${T('লোকাল সার্ভিস', 'Local service')}</h2><p class="dim">${nm(a)} – ${nm(to)}, ${num(total)} ${T('কিমি। যেসব ঘাটে থামবেন সেগুলো বেছে নিন।', 'km. Choose where to call.')}</p><div class="row t4"><button id="pall">${T('সব ঘাট', 'Every ghat')}</button><button id="pmid">${T('একটা বাদে একটা', 'Every other')}</button><button id="pnone">${T('শুধু শেষ ঘাট', 'Only the last')}</button></div><div class="stops">${row(a, 0, true)}${way.map(w => row(w.id, w.km)).join('')}${row(to, total, true)}</div>${way.length ? '' : `<p>${T('এই পথে এই লঞ্চের থামার মতো ঘাট নেই।', 'There is no ghat on this way where she can call.')}</p>`}
  <h3>${T('টিকিটের দাম', 'Ticket price')}</h3><div class="row t4">${([[.8, 'কম', 'Low'], [1, 'স্বাভাবিক', 'Normal'], [1.3, 'বেশি', 'High']] as [number, string, string][]).map(([v, b, e]) => `<button data-pr="${v}" class="${S.price === v ? 'on' : ''}">${T(b, e)} <small>${taka(fare(ship, total) / S.price * v)}</small></button>`).join('')}</div>
  ${S.mine.length ? `<h3>${T('আমার রুট', 'My routes')}</h3>${S.mine.map((m, i) => `<div class="rw"><span><b>${esc(m.n)}</b> <small>${m.ids.map(nm).join(' – ')}</small></span>${m.ids[0] === a ? `<button data-mg="${i}">${T('চালান', 'Run')}</button>` : `<small>${nm(m.ids[0])} ${T('থেকে শুরু', 'is its start')}</small>`}<button data-mx="${i}" aria-label="${T('মুছুন', 'Delete')}">×</button></div>`).join('')}` : ''}
  <div class="row sp"><button id="pown">${T('নিজের রুট বানান', 'Draw my own route')}</button><button class="go" id="pgo">${T('লোকাল ছাড়ুন', 'Start the run')}</button></div>`, true, back);
  const re = () => { const p = $('.veil .pane'), y = p?.scrollTop || 0; plan(to, ship, back); const q = $('.veil .pane'); if (q) q.scrollTop = y; }; on('[data-st]', e => { const k = e.dataset.st!; sel.has(k) ? sel.delete(k) : sel.add(k); re(); }); on('#pall', () => { way.forEach(w => sel.add(w.id)); re(); }); on('#pnone', () => { sel.clear(); re(); }); on('#pmid', () => { sel = new Set(way.filter((_, i) => i % 2).map(w => w.id)); re(); }); on('[data-pr]', e => { S.price = +e.dataset.pr!; store(); re(); });
  on('#pgo', () => { closeDlg(); H.go(list); }); on('[data-mg]', e => { const m = S.mine[+e.dataset.mg!]; const bad = m.ids.find(i => !H.fits(i)); if (bad) return toast(T(`${nm(bad)} ঘাটে এত বড় লঞ্চ ঢোকে না।`, `She is too long for ${nm(bad)}.`), true); closeDlg(); H.go(m.ids); }); on('[data-mx]', e => { S.mine.splice(+e.dataset.mx!, 1); store(); re(); });
  on('#pown', () => { closeDlg(); H.chart([a], ids => { if (ids.length > 1) { S.mine.unshift({ n: `${nm(ids[0])} – ${nm(ids[ids.length - 1])} (${num(ids.length - 2)})`, ids }); S.mine = S.mine.slice(0, 8); store(); } plan(to, ship, back); }); });
}
export const title = (s: Service) => T(`লোকাল: ${GHATS[s.list[s.i + 1]].short}`, `Local: ${GHATS[s.list[s.i + 1]].en}`); export const shipName = (id: string) => T(...mv(SHIPS[id]));
