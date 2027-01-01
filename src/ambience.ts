// What the river sounds like near land: the murmur of the ghat, hawkers' bells, crows and morning birds, crickets, the loudspeaker, and the call to prayer far off.
import { bus } from './audio';
import { S } from './save';
let crowd: GainNode | null = null, hall: ConvolverNode | null = null, out: GainNode, wait = 0, song = 0, busyTill = 0;
const R = Math.random;
function ready() {
  const b = bus(); if (!b) return null; if (!crowd) { const { ac, master, noise } = b; out = ac.createGain(); out.gain.value = 1; out.connect(master); crowd = ac.createGain(); crowd.gain.value = 0; crowd.connect(out); for (const [f, q, v] of [[420, .9, .5], [980, 1.1, .28]]) { const s = ac.createBufferSource(), h = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = .6; h.type = 'bandpass'; h.frequency.value = f; h.Q.value = q; g.gain.value = v; l.frequency.value = .31 + f / 4000; lg.gain.value = v * .4; l.connect(lg).connect(g.gain); s.connect(h).connect(g).connect(crowd); s.start(); l.start(); }
    hall = ac.createConvolver(); const n = ac.sampleRate * 2.6 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * Math.exp(-i / n * 5.5); } hall.buffer = ir; const hg = ac.createGain(); hg.gain.value = .5; hall.connect(hg).connect(out); }
  return b;
}
function tone(type: OscillatorType, f: [number, number][], len: number, vol: number, bp = 0, q = 4, wet = false) {
  const b = bus(); if (!b) return; const { ac } = b, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f[0][1], t); for (const [u, h] of f) o.frequency.linearRampToValueAtTime(h, t + u); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.03, len * .3)); g.gain.linearRampToValueAtTime(0, t + len); let e: AudioNode = o; if (bp) { const h = ac.createBiquadFilter(); h.type = 'bandpass'; h.frequency.value = bp; h.Q.value = q; o.connect(h); e = h; } e.connect(g); g.connect(out); if (wet) g.connect(hall!); o.start(t); o.stop(t + len + .05);
}
/** near: 0..1 how close the ghat is; bank: 0..1 how close the shore is. */
export function tick(dt: number, near: number, bank: number, hour: number, wet: number, within: boolean) {
  const b = ready(); if (!b) return; const on = S.amb ? 1 : 0, k = on * (within ? .45 : 1), night = hour < 4.6 || hour > 18.9, hush = hour > 23 || hour < 4.5 ? .4 : 1; crowd!.gain.setTargetAtTime(near * near * .085 * k * hush, b.ac.currentTime, .6);
  if (!k || (wait -= dt) > 0) return; wait = .12 + R() * .3; const v = near * near * k * hush;
  if (v > .04 && R() < .6) { const p = 115 + R() * 150, l = .12 + R() * .3; tone('sawtooth', [[0, p], [l * .5, p * (1.05 + R() * .2)], [l, p * .9]], l, .028 * v, 500 + R() * 1300, 3.5); } // voices, never words
  if (v > .1 && R() < .05) for (let i = 0; i < 2; i++) tone('sine', [[0, 2350 + i * 40], [.3, 2340]], .28 + i * .14, .016 * v); // a rickshaw bell
  if (v > .1 && R() < .03) tone('triangle', [[0, 300], [.25, 420], [.6, 380], [.9, 300]], .9, .03 * v, 900, 2); // a hawker's drawn-out cry
  if (wet < .1 && !night) { const dawn = hour < 8 ? 1 : hour > 16.5 ? .6 : .3; if (bank > .15 && R() < .16 * dawn) { const h = 2300 + R() * 1900, n = 2 + R() * 4 | 0; for (let i = 0; i < n; i++) setTimeout(() => tone('sine', [[0, h], [.05, h * 1.22], [.1, h * .94]], .11, .011 * bank * k), i * (110 + R() * 30)); } if (near > .25 && R() < .025) for (let i = 0; i < 3; i++) setTimeout(() => tone('sawtooth', [[0, 560], [.12, 640], [.3, 470]], .3, .02 * near * k, 1300, 2.2), i * 420); if (bank > .3 && hour < 9 && R() < .014) for (let i = 0; i < 4; i++) setTimeout(() => tone('sine', [[0, 780 + i * 60], [.12, 800 + i * 60], [.42, 1180 + i * 70]], .46, .016 * bank * k, 0, 1, true), i * 620); }
  if (night && wet < .1 && bank > .12 && R() < .3) for (let i = 0; i < 4; i++) setTimeout(() => tone('sine', [[0, 4300], [.03, 4350]], .035, .006 * bank * k), i * 46);
}
/** A far minaret: a slow wordless line, soft, with the echo of the river over it. */
export function azan(vol: number) {
  const b = ready(); if (!b || !S.amb || song > b.ac.currentTime) return false; const { ac } = b, t0 = ac.currentTime + .4, o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(), lp = ac.createBiquadFilter(); o.type = o2.type = 'sawtooth'; o2.detune.value = 5; vib.frequency.value = 5.1; vg.gain.value = 2.2; vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
  lp.type = 'lowpass'; lp.frequency.value = 1500; const mix = ac.createGain(); mix.gain.value = .5; for (const [f, q, v] of [[680, 5, 1], [1120, 7, .55], [2400, 9, .12]]) { const h = ac.createBiquadFilter(), hg = ac.createGain(); h.type = 'bandpass'; h.frequency.value = f; h.Q.value = q; hg.gain.value = v; o.connect(h); o2.connect(h); h.connect(hg).connect(mix); } mix.connect(lp).connect(g); g.gain.value = 0; g.connect(out); g.connect(hall!);
  const B = 196, L: [number, number][][] = [[[0, .7], [7, 2.6], [5, .5], [7, 1.8]], [[0, .6], [7, .7], [8, .6], [10, 2.8], [8, .5], [7, 2]], [[7, .6], [10, .8], [12, 2.9], [10, .5], [8, .5], [7, 2.2]], [[7, .5], [8, .7], [7, .5], [5, .6], [3, .5], [1, .5], [0, 2.8]]]; let t = t0; for (const l of L) { g.gain.setTargetAtTime(vol, t, .12); for (const [s, d] of l) { const f = B * 2 ** (s / 12); o.frequency.setTargetAtTime(f, t, .07); o2.frequency.setTargetAtTime(f, t, .07); t += d; } g.gain.setTargetAtTime(0, t - .25, .2); t += 1.5; }
  for (const q of [o, o2, vib]) { q.start(t0); q.stop(t + 1); } song = t + 1; return true;
}
/** The ghat loudspeaker: a chime, then the words if the phone has a Bangla voice, otherwise only the crackle of a far speaker. */
export function announce(bn: string, en: string, vol = 1) {
  const b = ready(); if (!b || !S.amb || S.mute || b.ac.currentTime < busyTill) return; busyTill = b.ac.currentTime + 12; [784, 659, 523].forEach((h, i) => setTimeout(() => tone('sine', [[0, h], [.8, h]], .9, .05 * vol, 0, 1, true), i * 330));
  const sy = window.speechSynthesis, v = sy?.getVoices().find(q => q.lang.toLowerCase().startsWith(S.lang === 'bn' ? 'bn' : 'en')); setTimeout(() => { if (v) { const u = new SpeechSynthesisUtterance(S.lang === 'bn' ? bn : en); u.voice = v; u.lang = v.lang; u.rate = .9; u.volume = .55 * vol; try { sy.speak(u); return; } catch { /* stay with the crackle */ } } for (let i = 0; i < 16; i++) setTimeout(() => { const p = 150 + R() * 60; tone('sawtooth', [[0, p], [.1, p * 1.12], [.2, p * .92]], .2, .03 * vol, 700 + R() * 900, 3, true); }, i * 190); }, 1250);
}
