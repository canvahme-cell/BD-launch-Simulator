// All sound is synthesised, so there is nothing to download.
import { blow, engine, VOICES, type Engine } from './voice';
/** Chosen by ear in the sound lab: voice 6, horn 1, engine at half strength. */
const VOICE = VOICES[5], STRENGTH = .5, HORN = 0;
let ac: AudioContext | null = null, master: GainNode, bed: GainNode, eng: Engine, wat: GainNode, rain: GainNode, howl: GainNode, moan: GainNode, noise: AudioBuffer;
export let muted = false;
export function start() {
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  try { ac = new AudioContext(); } catch { return; }
  master = ac.createGain(); master.gain.value = muted ? 0 : .8; const cp = ac.createDynamicsCompressor(); master.connect(cp).connect(ac.destination);
  bed = ac.createGain(); bed.connect(master);
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type: BiquadFilterType, f: number, q: number) => { const s = ac!.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac!.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ac!.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(bed); s.start(); return g; };
  wat = loop('bandpass', 520, .5); rain = loop('highpass', 2400, .3); howl = loop('bandpass', 760, 3.5); moan = loop('bandpass', 260, 1.6);
  const amp = ac.createGain(); amp.gain.value = STRENGTH; amp.connect(bed); eng = engine(ac, amp, noise, VOICE);
}
export function setMute(m: boolean) { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .1); }
export function tick(power: number, kn: number, wet: number, on: boolean, rpm: number, inside: boolean, wind = 0) {
  if (!ac) return; const t = ac.currentTime; eng.set(t, power, on && rpm > 30, inside); wat.gain.setTargetAtTime(on ? .015 + Math.min(1, kn / 12) * .1 : .012, t, .4); rain.gain.setTargetAtTime(wet * .1, t, .8); const w = Math.max(0, wind - .4) * (inside ? .5 : 1); moan.gain.setTargetAtTime(w * .3, t, .9); howl.gain.setTargetAtTime(w * w * .5, t, .5);
}
export function horn(vol = 1, pitch = 1, len = 1.5) { if (ac && vol >= .01) blow(ac, master, bed.gain, HORN, vol, pitch, len); }
function burst(type: BiquadFilterType, f0: number, f1: number, vol: number, len: number) { if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 2); s.stop(t + len); }
export const thunder = (d: number) => burst('lowpass', 420, 50, .9 / (1 + d * .5), 3.4);
export const bump = (v: number) => burst('lowpass', 260, 60, Math.min(1, .3 + v * .12), .6);
/** Steel on steel, on wood or on concrete: a low thud, a crunch of noise and ringing plates. what: 0 wooden boat, 1 ship, 2 pontoon, 3 pier. */
export function crunch(v: number, what: number) {
  if (!ac) return; const t = ac.currentTime, p = Math.min(1, .12 + v * .11); burst('lowpass', what === 0 ? 700 : 340, 45, p, .5 + p * .8); burst('bandpass', what === 0 ? 1500 : 850, 260, p * .5, .25 + p * .5);
  if (what) for (const [h, k] of [[93, 1], [211, .55], [347, .4], [563, .3], [911, .16]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = h * (.94 + Math.random() * .12); g.gain.setValueAtTime(.16 * k * p, t); g.gain.exponentialRampToValueAtTime(.0006, t + .5 + 1.6 * p * k); o.connect(g).connect(master); o.start(t); o.stop(t + 2.4); }
}
/** Walkie-talkie: squelch, a chattering voice behind static, squelch. */
export function radio(len = 1.6) { if (!ac) return; const t = ac.currentTime, f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(); burst('bandpass', 2400, 2200, .16, .12); f.type = 'bandpass'; f.frequency.value = 1250; f.Q.value = 2.2; o.type = 'sawtooth'; g.gain.setValueAtTime(0, t); for (let i = .12; i < len; i += .11) { o.frequency.setValueAtTime(105 + Math.random() * 55, t + i); g.gain.setTargetAtTime(Math.random() < .2 ? .01 : .1 + Math.random() * .08, t + i, .02); f.frequency.setValueAtTime(700 + Math.random() * 1300, t + i); } g.gain.setTargetAtTime(0, t + len, .02); o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + len + .2); setTimeout(() => burst('bandpass', 2600, 1800, .14, .16), len * 1000); }
export function beep(h = 1050, v = .09) { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = h; g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + .11); g.gain.linearRampToValueAtTime(0, t + .13); o.connect(g).connect(master); o.start(t); o.stop(t + .15); }
/** Chain running out through the hawse pipe, then the splash. */
export function chain() { if (!ac) return; for (let i = 0; i < 26; i++) setTimeout(() => burst('bandpass', 1500 + Math.random() * 1700, 500, .1 + .1 * Math.sin(i / 25 * 3.14), .07), i * 52 + Math.random() * 18); setTimeout(() => burst('lowpass', 900, 120, .45, .9), 1150); }
export const scrape = (v: number) => burst('bandpass', 480 + Math.random() * 500, 300, .06 + v * .13, .5);
export function ding(up = true) { if (!ac) return; const t = ac.currentTime; (up ? [660, 880, 1175] : [520, 440]).forEach((h, i) => { const o = ac!.createOscillator(), g = ac!.createGain(); o.frequency.value = h; g.gain.setValueAtTime(.0001, t + i * .1); g.gain.linearRampToValueAtTime(.13, t + i * .1 + .02); g.gain.exponentialRampToValueAtTime(.001, t + i * .1 + .45); o.connect(g).connect(master); o.start(t + i * .1); o.stop(t + i * .1 + .5); }); }
/** For the music and the loudspeaker. */
export const bus = () => ac ? { ac, master, noise } : null;
export function siren() { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; for (let i = 0; i < 4; i++) { o.frequency.setValueAtTime(620, t + i * .6); o.frequency.linearRampToValueAtTime(1050, t + i * .6 + .3); o.frequency.linearRampToValueAtTime(620, t + i * .6 + .6); } g.gain.setValueAtTime(.09, t); g.gain.setValueAtTime(.09, t + 2); g.gain.linearRampToValueAtTime(0, t + 2.4); o.connect(g).connect(master); o.start(t); o.stop(t + 2.5); }
/** The engine-room telegraph: a ratchet as the lever passes a notch, then the brass gong struck twice, "kring-kring". The engine room answers a little later, lower and from below deck. */
export function gong(vol = 1, reply = false) {
  if (!ac || vol < .01) return; const t0 = ac.currentTime, out = ac.createBiquadFilter(); out.type = 'lowpass'; out.frequency.value = reply ? 2600 : 9000; out.connect(master); if (!reply) { burst('bandpass', 3200, 1500, .16 * vol, .045); setTimeout(() => burst('bandpass', 2300, 1100, .12 * vol, .05), 55); }
  const at = reply ? [0, .17] : [.05, .13, .21, .36, .44, .52], f0 = reply ? 940 : 1240; // the clapper rattles on each stroke
  at.forEach((d, i) => { for (const [r, k, len] of [[1, .5, 1], [2.02, .34, .75], [2.74, .3, .6], [4.1, .2, .4], [5.43, .14, .26], [7.9, .07, .14]]) { const o = ac!.createOscillator(), g = ac!.createGain(), t = t0 + d, e = (reply ? .8 : i === 2 || i === 5 ? .95 : .3) * len; o.frequency.value = f0 * r * (1 + (i % 2) * .0015); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.2 * k * vol * (reply ? .6 : 1), t + .003); g.gain.exponentialRampToValueAtTime(.0002, t + e); o.connect(g).connect(out); o.start(t); o.stop(t + e + .05); } });
}
/** A sea breaking on the bow. */
export const slap = (v: number) => { burst('lowpass', 420, 70, Math.min(.6, .18 + v * .3), .7); burst('bandpass', 1500, 500, Math.min(.4, .1 + v * .25), 1.1); if (v > .5) { burst('lowpass', 150, 38, Math.min(.95, v * .9), 1.1); setTimeout(() => burst('highpass', 1900, 2600, .16 * v, 1.5), 260); } };
