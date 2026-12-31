import { S, T, num, taka, store, clock, own } from './save';
import { GHATS, SHIPS } from './data';
import * as geo from './geo';
import { WXNAME, type Wx } from './env';
export const $ = (s: string) => document.querySelector(s) as HTMLElement;
const ui = $('#ui');
const I: Record<string, string> = {
  cam: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/>', map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', auto: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.4"/><path d="M12 4v5.6M5 16l5-2.8M19 16l-5-2.8"/>', lamp: '<path d="M4 9l9-4v14l-9-4zM17 9l4-2M17 12h4M17 15l4 2"/>', pause: '<path d="M8 5v14M16 5v14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>' };
export const ic = (k: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
export interface Acts { depart(id: string, roof: boolean): void; challenge(id: string): void; menu(): void; dockView(): void; resume(): void; quit(): void; retry(): void; buy(id: string): void; sail(i: number): void; up(k: 'engine' | 'hull' | 'cabin'): void; fix(): void; fuel(): void; tele(n: number): void; wheel(v: number | null): void; horn(on: boolean): void; cam(): void; lamp(): void; auto(): void; warp(): void; pause(): void; berth(): void; quality(): void; mute(): void; wx(w: Wx): void; trips(): { id: string; km: number; pay: number; min: number }[]; pos(): { x: number; z: number; a: number; path: geo.Path | null }; wxNow(): Wx }
let A: Acts; export const bind = (a: Acts) => { A = a; };
let tt = 0; export function toast(t: string, bad = false, ms = 3600) { const e = $('#toast'); e.innerHTML = t; e.className = 'show' + (bad ? ' bad' : ''); clearTimeout(tt); tt = window.setTimeout(() => { e.className = bad ? 'bad' : ''; }, ms); }
const on = (sel: string, f: (e: HTMLElement) => void) => ui.querySelectorAll<HTMLElement>(sel).forEach(e => { e.onclick = () => f(e); });
const base = () => `<div id="toast" role="status"></div>`;
export function menu() {
  ui.innerHTML = base() + `<div id="menu"><h1>${T('নদীর রাজা', 'Nodir Raja')}</h1><p>${T('সদরঘাটের আসল লঞ্চ, বাংলাদেশের আসল নদী। হাল এখন আপনার হাতে।', 'Real Sadarghat launches on the real rivers of Bangladesh. You have the wheel.')}</p><div class="row"><button class="go" id="play">${T('খেলা শুরু', 'Play')}</button><button id="set">${T('সেটিংস', 'Settings')}</button><button id="how">${T('কীভাবে খেলবেন', 'How to play')}</button><button id="lang">${T('English', 'বাংলা')}</button></div></div>`;
  $('#play').onclick = () => { A.dockView(); if (matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen?.().catch(() => {}); };
  $('#set').onclick = settings; $('#how').onclick = help; $('#lang').onclick = () => { S.lang = S.lang === 'bn' ? 'en' : 'bn'; store(); menu(); };
}
let tab: 'trip' | 'mission' = 'trip', pick = '', roof = false;
export const MISSIONS = [
  { id: 'berth', bn: 'ঘাটে ভেড়ানো', en: 'Come alongside', d: 'সদরঘাটে নিরাপদে লঞ্চ ভেড়ান', e: 'Bring her safely to Sadarghat', min: 2, pay: 8000 },
  { id: 'race', bn: 'বুড়িগঙ্গার রেস', en: 'Buriganga race', d: 'পোস্তগোলা থেকে ফতুল্লা, তিন লঞ্চের সঙ্গে পাল্লা', e: 'Postogola to Fatullah against three launches', min: 4, pay: 20000 },
  { id: 'fog', bn: 'কুয়াশার রাত', en: 'Night of fog', d: 'রাডার দেখে মুক্তারপুর সেতু পার হয়ে মুন্সিগঞ্জ', e: 'Pass Mukterpur bridge by radar to Munshiganj', min: 4, pay: 24000 },
  { id: 'rescue', bn: 'ঝড়ে উদ্ধার', en: 'Storm rescue', d: 'চাঁদপুর মোহনায় ডুবন্ত নৌকার মাঝিদের তুলুন', e: 'Pick up boatmen at the Chandpur confluence', min: 5, pay: 35000 },
];
export function dock() {
  const g = GHATS[S.at], me = S.fleet[S.cur], m = SHIPS[me.id], tr = A.trips(); if (!tr.some(t => t.id === pick)) pick = tr[0].id;
  const day = new Date().toDateString(), dm = MISSIONS[Math.floor(Date.now() / 864e5) % MISSIONS.length];
  const list = tab === 'trip' ? tr.map(t => `<button class="item${t.id === pick ? ' on' : ''}" data-t="${t.id}"><b>${T(GHATS[t.id].bn, GHATS[t.id].en)}</b><em>${taka(t.pay)}</em><span>${num(t.km)} ${T('কিমি', 'km')}</span><span>${T('প্রায়', 'about')} ${num(t.min)} ${T('মিনিট', 'min')}</span></button>`).join('')
    : `<button class="item" data-m="daily"><b>${T('আজকের চ্যালেঞ্জ', 'Daily challenge')}</b><em>${S.daily === day ? T('সম্পন্ন', 'Done') : taka(dm.pay * 2)}</em><span>${T(dm.bn, dm.en)}, ${T('দ্বিগুণ পুরস্কার', 'double reward')}</span></button>` + MISSIONS.map(q => `<button class="item" data-m="${q.id}"><b>${T(q.bn, q.en)}</b><em>${'★'.repeat(S.stars[q.id] || 0) || taka(q.pay)}</em><span>${T(q.d, q.e)}</span><span>${num(q.min)} ${T('মিনিট', 'min')}</span></button>`).join('');
  const need = me.hull < 99 || me.fuel < 98;
  ui.innerHTML = base() + `<div id="cash"><div class="chip big">${taka(S.money)}</div><button id="yard">${T('ডকইয়ার্ড', 'Shipyard')}</button><button id="mapb">${T('মানচিত্র', 'Map')}</button><button id="wxb">${T(...WXNAME[A.wxNow()])}</button><button id="set">${T('সেটিংস', 'Settings')}</button></div>
  <div id="dock" class="pane"><div><h2>${T(g.bn, g.en)}</h2><div class="dim">${T('এম.ভি. ' + m.bn, 'MV ' + m.en)}, ${T('সুনাম', 'reputation')} ${num(S.rep, 1)}/${num(5)}</div></div>
  <div class="tabs"><button data-tab="trip" class="${tab === 'trip' ? 'on' : ''}">${T('যাত্রী নিয়ে যাত্রা', 'Passenger trips')}</button><button data-tab="mission" class="${tab === 'mission' ? 'on' : ''}">${T('ছোট মিশন', 'Short missions')}</button></div><div class="list">${list}</div>
  ${need ? `<div class="row"><button id="fuel" ${me.fuel > 98 ? 'disabled' : ''}>${T('জ্বালানি', 'Fuel')} ${num(me.fuel)}%</button><button id="fix" ${me.hull > 99 ? 'disabled' : ''}>${T('মেরামত', 'Repair')} ${num(me.hull)}%</button></div>` : ''}
  ${tab === 'trip' ? `<div class="row sp"><button id="roof" class="${roof ? 'on' : ''}">${T('ছাদে যাত্রী +৩০%', 'Roof riders +30%')}</button><button class="go" id="go">${T('লঞ্চ ছাড়ুন', 'Cast off')}</button></div>` : ''}</div>`;
  const sc = ui.querySelector('.list') as HTMLElement;
  on('[data-t]', e => { pick = e.dataset.t!; const y = sc.scrollTop; dock(); ui.querySelector('.list')!.scrollTop = y; }); on('[data-tab]', e => { tab = e.dataset.tab as any; dock(); }); on('[data-m]', e => { if (e.dataset.m !== 'daily') A.challenge(e.dataset.m!); else if (S.daily !== day) A.challenge('daily:' + dm.id); });
  on('#go', () => A.depart(pick, roof)); on('#roof', () => { roof = !roof; dock(); if (roof) toast(T('ঝুঁকিপূর্ণ! লঞ্চ বেশি দুলবে, ধাক্কায় ক্ষতি ও সুনামহানি বেশি হবে।', 'Risky! She rolls more, and knocks cost more hull and reputation.'), true); }); on('#yard', yard); on('#mapb', map); on('#set', settings); on('#fuel', () => A.fuel()); on('#fix', () => A.fix());
  on('#wxb', () => { const k = Object.keys(WXNAME) as Wx[]; A.wx(k[(k.indexOf(A.wxNow()) + 1) % k.length]); dock(); });
}
export function hud(title: string, touch: boolean) {
  ui.innerHTML = base() + `<canvas id="radar" width="112" height="112" aria-label="radar"></canvas><div id="trip"><b>${title}</b><div class="bar"><i></i></div><div id="left"></div><div id="note" class="sm"></div></div>
  <div id="btns"><button id="bw" aria-label="${T('সময়ের গতি', 'Time speed')}">×${num(1)}</button><button id="ba" aria-label="${T('সুকানি', 'Helmsman')}">${ic('auto')}</button><button id="bc" aria-label="${T('ক্যামেরা', 'Camera')}">${ic('cam')}</button><button id="bl" aria-label="${T('সার্চলাইট', 'Searchlight')}">${ic('lamp')}</button><button id="bp" aria-label="${T('বিরতি', 'Pause')}">${ic('pause')}</button></div>
  <div id="arrow"><svg viewBox="0 0 24 24"><path d="M12 2l7 18-7-4.5L5 20z"/></svg></div>
  <div id="wheel"><svg viewBox="-50 -50 100 100"><g id="wg"><g stroke="#e8c98a" stroke-width="5">${[0, 45, 90, 135].map(a => `<path d="M0-48V48" transform="rotate(${a})"/>`).join('')}</g><circle r="33" stroke="#7a431d" stroke-width="9"/><circle r="33" stroke="#c98b4a" stroke-width="3"/><circle r="8" fill="#e8c98a" stroke="#7a431d" stroke-width="3"/><path d="M0-48v13" stroke="#c8202f" stroke-width="7"/></g></svg></div>
  <div id="tele">${[T('পূর্ণ', 'Full'), T('আধা', 'Half'), T('ধীরে', 'Slow'), T('থামুন', 'Stop'), T('ধীরে পিছে', 'Slow astern'), T('পূর্ণ পিছে', 'Full astern')].map((t, i) => `<div data-n="${[3, 2, 1, 0, -1, -3][i]}" style="text-align:center">${t}</div>`).join('')}</div>
  <button id="horn">${T('হর্ন', 'Horn')}</button><div id="spd"><b id="kn">${num(0)}</b> ${T('নট', 'knots')}<div id="river" class="sm"></div></div><button id="dockb" class="go" hidden>${T('ঘাটে ভিড়ুন', 'Berth here')}</button><div id="count" hidden></div>`;
  const w = $('#wheel'); let last = 0, acc = 0; const ang = (e: PointerEvent) => { const r = w.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  w.onpointerdown = e => { w.setPointerCapture(e.pointerId); last = ang(e); acc = 0; A.wheel(0); e.preventDefault(); }; w.onpointermove = e => { if (!w.hasPointerCapture(e.pointerId)) return; const a = ang(e); let d = a - last; d = Math.atan2(Math.sin(d), Math.cos(d)); last = a; acc = Math.max(-1.9, Math.min(1.9, acc + d)); A.wheel(acc / 1.9); }; w.onpointerup = w.onpointercancel = () => A.wheel(null);
  const t = $('#tele'), set = (e: PointerEvent) => { const r = t.getBoundingClientRect(); A.tele([3, 2, 1, 0, -1, -3][Math.max(0, Math.min(5, Math.floor((e.clientY - r.top) / r.height * 6)))]); }; t.onpointerdown = e => { t.setPointerCapture(e.pointerId); set(e); }; t.onpointermove = e => { if (t.hasPointerCapture(e.pointerId)) set(e); };
  const h = $('#horn'); h.onpointerdown = () => A.horn(true); $('#bw').onclick = A.warp; $('#ba').onclick = A.auto; $('#bc').onclick = A.cam; $('#bl').onclick = A.lamp; $('#bp').onclick = A.pause; $('#radar').onclick = map; $('#dockb').onclick = A.berth;
  if (!touch) $('#wheel').style.opacity = '.85';
}
function dlg(html: string, wide = false, close?: () => void) {
  $('.veil')?.remove(); const v = document.createElement('div'); v.className = 'veil'; v.innerHTML = `<div class="pane${wide ? ' wide' : ''}">${close ? `<button class="close" aria-label="${T('বন্ধ', 'Close')}">${ic('x')}</button>` : ''}${html}</div>`; ui.append(v);
  if (close) { const c = () => { v.remove(); close(); }; (v.querySelector('.close') as HTMLElement).onclick = c; v.onclick = e => { if (e.target === v) c(); }; } return v;
}
export const closeDlg = () => $('.veil')?.remove();
export function help() {
  const t = matchMedia('(pointer:coarse)').matches;
  dlg(`<h2>${T('কীভাবে খেলবেন', 'How to play')}</h2><p>${T('লঞ্চ ভারী, থামতে সময় লাগে। ঘাটের আগেই গতি কমান।', 'A launch is heavy and slow to stop. Ease off well before the ghat.')}</p>${(t ? [[T('হুইল', 'Wheel'), T('ঘুরিয়ে লঞ্চ ঘোরান', 'turn to steer')], [T('টেলিগ্রাফ (ডানে)', 'Telegraph (right)'), T('ইঞ্জিনের গতি', 'engine speed')], [T('স্ক্রিন টানুন', 'Drag the screen'), T('চারপাশ দেখুন', 'look around')]] : [['W / S', T('ইঞ্জিনের গতি', 'engine speed')], ['A / D', T('হাল ঘোরান', 'steer')], ['H', T('হর্ন', 'horn')], ['C', T('ক্যামেরা', 'camera')], ['G', T('সুকানি নিজে চালাবে', 'helmsman steers')], ['T', T('সময় দ্রুত', 'time faster')], ['L', T('সার্চলাইট', 'searchlight')], ['M', T('মানচিত্র', 'map')], ['B', T('ঘাটে ভেড়ানো', 'berth')]]).map(([a, b]) => `<div class="kv"><b>${a}</b><span>${b}</span></div>`).join('')}<p>${T('রাডারে হলুদ রেখা আপনার নৌপথ। চর এড়িয়ে চলুন। ঘাটের পাশে ৪ নটের নিচে এলে "ঘাটে ভিড়ুন" বোতাম আসবে।', 'The yellow line on the radar is your channel. Keep off the chars. Alongside the ghat below 4 knots, "Berth here" appears.')}</p>`, false, () => { S.seen = true; store(); if ($('#radar')) A.resume(); });
}
export function settings() {
  const back = () => { if ($('#radar')) A.resume(); }, b = (k: string, v: string, t: string, o: boolean) => `<button data-${k}="${v}" class="${o ? 'on' : ''}">${t}</button>`;
  dlg(`<h2>${T('সেটিংস', 'Settings')}</h2><h3>${T('গ্রাফিক্স', 'Graphics')}</h3><p class="dim">${T('অটো রাখলে ফোনের ক্ষমতা অনুযায়ী নিজে ঠিক হবে।', 'Auto adjusts itself to your device.')}</p><div class="set">${b('q', 'auto', T('অটো', 'Auto'), S.q === 'auto')}${b('q', 'low', T('কম', 'Low'), S.q === 'low')}${b('q', 'med', T('মাঝারি', 'Medium'), S.q === 'med')}${b('q', 'high', T('বেশি', 'High'), S.q === 'high')}</div><h3 style="margin-top:18px">${T('শব্দ', 'Sound')}</h3><div class="set">${b('s', '1', T('চালু', 'On'), !S.mute)}${b('s', '0', T('বন্ধ', 'Off'), S.mute)}</div><p class="sm dim" style="margin-top:22px">${T('মানচিত্র', 'Map')}: © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021), CC BY 4.0. ${T('সেতু', 'Bridges')}: © OpenStreetMap contributors (ODbL), Overture Maps Foundation.</p>`, false, back);
  on('[data-q]', e => { S.q = e.dataset.q as any; store(); A.quality(); settings(); }); on('[data-s]', e => { S.mute = e.dataset.s === '0'; store(); A.mute(); settings(); });
}
export function pause(ch: boolean) { dlg(`<h2>${T('বিরতি', 'Paused')}</h2><div style="display:grid;gap:10px"><button class="go" id="r1">${T('চালিয়ে যান', 'Resume')}</button>${ch ? `<button id="r5">${T('আবার শুরু', 'Restart')}</button>` : ''}<button id="r2">${T('সেটিংস', 'Settings')}</button><button id="r3">${T('কীভাবে খেলবেন', 'How to play')}</button><button id="r4">${T('ঘাটে ফিরে যান', 'Back to the ghat')}</button></div>`); $('#r1').onclick = () => { closeDlg(); A.resume(); }; $('#r2').onclick = settings; $('#r3').onclick = help; $('#r4').onclick = A.quit; on('#r5', A.retry); }
export function result(win: boolean, title: string, stars: number, rows: [string, string][], ch: boolean) {
  dlg(`<h2>${title}</h2>${win ? `<div class="stars">${'★'.repeat(stars)}<i>${'★'.repeat(3 - stars)}</i></div>` : ''}${rows.map(r => `<div class="kv"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}<div class="row" style="margin-top:18px"><button class="go" id="ok">${T('ঘাটে যান', 'To the ghat')}</button>${ch ? `<button id="re">${T('আবার খেলুন', 'Play again')}</button>` : ''}</div>`); $('#ok').onclick = A.dockView; on('#re', A.retry);
}
export function yard() {
  const me = S.fleet[S.cur], U = [['engine', T('ইঞ্জিন', 'Engine'), T('গতি +৬%', 'speed +6%'), 60000], ['hull', T('হাল প্লেট', 'Hull plating'), T('ধাক্কার ক্ষতি কম', 'less damage'), 45000], ['cabin', T('কেবিন', 'Cabins'), T('আয় +৮%', 'income +8%'), 55000]] as const;
  dlg(`<h2>${T('ডকইয়ার্ড', 'Shipyard')}</h2><p class="row sp"><b class="big" style="font-size:24px;color:var(--sun)">${taka(S.money)}</b><span>${T('এম.ভি. ' + SHIPS[me.id].bn, 'MV ' + SHIPS[me.id].en)}</span></p><div class="fleet" style="margin-bottom:18px">${U.map(([k, n, d, c]) => { const l = me.up[k], p = c * (l + 1); return `<div class="card"><b>${n} ${num(l)}/${num(3)}</b><span class="sm">${d}</span><button data-u="${k}" ${l > 2 || S.money < p ? 'disabled' : ''}>${l > 2 ? T('সম্পূর্ণ', 'Complete') : taka(p)}</button></div>`; }).join('')}</div>
  <div class="fleet">${Object.entries(SHIPS).map(([id, m]) => { const i = S.fleet.findIndex(f => f.id === id); return `<div class="card"><div class="hull" style="background:linear-gradient(90deg,${m.hull} 60%,${m.trim} 60% 85%,${m.accent} 85%)"></div><b>${T(m.bn, m.en)}</b><span class="sm">${T('ঢাকা', 'Dhaka')}–${T(GHATS[m.route].short, GHATS[m.route].en)}, ${num(m.L)} ${T('মিটার', 'm')}, ${num(m.decks)} ${T('তলা', 'decks')}, ${num(m.kn, 1)} ${T('নট', 'kn')}, ${num(m.cap + m.cabin * 2)} ${T('যাত্রী', 'people')}</span>${i >= 0 ? `<button data-s="${i}" class="${i === S.cur ? 'on' : ''}">${i === S.cur ? T('চালাচ্ছেন', 'In use') : T('এটি চালান', 'Use')}</button>` : `<button data-b="${id}" ${S.money < m.price ? 'disabled' : ''}>${T('কিনুন', 'Buy')} ${taka(m.price)}</button>`}</div>`; }).join('')}</div><p class="sm dim">${T('লঞ্চের নাম ও রুট বাস্তব। রং, মাপ, গতি ও দাম গেমের জন্য ধরা।', 'Launch names and routes are real. Colours, sizes, speeds and prices are set for the game.')}</p>`, true, dock);
  on('[data-u]', e => { A.up(e.dataset.u as any); yard(); }); on('[data-b]', e => { A.buy(e.dataset.b!); yard(); }); on('[data-s]', e => { A.sail(+e.dataset.s!); yard(); });
}
let mapImg: HTMLImageElement | null = null;
export function map() {
  const sail = !!$('#radar'), p = A.pos(); if (sail) A.pause();
  dlg(`<h2>${T('নৌপথের মানচিত্র', 'River map')}</h2><div class="map"><canvas></canvas></div>`, true, () => { if (sail) A.resume(); });
  const box = $('.map'), c = box.querySelector('canvas')!, draw = () => {
    const k = 1.25, w = mapImg!.width, h = mapImg!.height, r = Math.min(2, devicePixelRatio); c.width = w * k * r; c.height = h * k * r; c.style.width = w * k + 'px'; c.style.height = h * k + 'px';
    const g = c.getContext('2d')!; g.scale(k * r, k * r); g.imageSmoothingQuality = 'high'; g.drawImage(mapImg!, 0, 0); const X = (x: number) => x / geo.W.dx / 4, Y = (z: number) => z / geo.W.dy / 4;
    if (p.path) { g.beginPath(); for (let i = 0; i < p.path.n; i++) g.lineTo(X(p.path.p[i * 2]), Y(p.path.p[i * 2 + 1])); g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#0d2b2b'; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#ffb81c'; g.stroke(); }
    for (const b of geo.W.bridges) { g.fillStyle = '#fff'; g.fillRect(X(b.x) - 2, Y(b.z) - 2, 4, 4); }
    g.textBaseline = 'middle'; for (const id in GHATS) { const [x, z] = geo.W.ghats[id], q = id === S.at; g.beginPath(); g.arc(X(x), Y(z), q ? 6 : 4.5, 0, 7); g.fillStyle = q ? '#ffb81c' : '#c8202f'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#fff'; g.stroke(); g.font = '700 13px "Hind Siliguri"'; g.lineWidth = 3.4; g.strokeStyle = '#fffbe9'; const t = T(GHATS[id].bn, GHATS[id].en); g.strokeText(t, X(x) + 9, Y(z)); g.fillStyle = '#142a2a'; g.fillText(t, X(x) + 9, Y(z)); }
    g.save(); g.translate(X(p.x), Y(p.z)); g.rotate(p.a); g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, 6); g.lineTo(-4, 0); g.lineTo(-7, -6); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#0d2b2b'; g.lineWidth = 1.6; g.fill(); g.stroke(); g.restore(); box.scrollTo(X(p.x) * k - box.clientWidth / 2, Y(p.z) * k - box.clientHeight / 2);
  };
  if (mapImg) draw(); else { const i = new Image(); i.onload = () => { mapImg = i; draw(); }; i.src = './geo/map.webp'; }
}
export { own, clock };
