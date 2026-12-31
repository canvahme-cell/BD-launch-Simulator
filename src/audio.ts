// All sound is synthesised, so there is nothing to download.
let ac: AudioContext | null = null, master: GainNode, eng: { o: OscillatorNode; o2: OscillatorNode; g: GainNode; f: BiquadFilterNode }, wat: GainNode, rain: GainNode, noise: AudioBuffer;
export let muted = false;
export function start() {
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
  try { ac = new AudioContext(); } catch { return; }
  master = ac.createGain(); master.gain.value = muted ? 0 : .8; const cp = ac.createDynamicsCompressor(); master.connect(cp).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type: BiquadFilterType, f: number, q: number) => { const s = ac!.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac!.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ac!.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(); return g; };
  wat = loop('bandpass', 520, .5); rain = loop('highpass', 2400, .3);
  const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 130; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(master); o.start(); o2.start(); eng = { o, o2, g, f };
}
export function setMute(m: boolean) { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .1); }
export function tick(power: number, kn: number, wet: number, on: boolean) {
  if (!ac) return; const t = ac.currentTime, r = 26 + power * 26;
  eng.o.frequency.setTargetAtTime(r, t, .5); eng.o2.frequency.setTargetAtTime(r * 1.51, t, .5); eng.f.frequency.setTargetAtTime(90 + power * 150, t, .4);
  eng.g.gain.setTargetAtTime(on ? .09 + power * .13 : 0, t, .3); wat.gain.setTargetAtTime(on ? .015 + Math.min(1, kn / 12) * .1 : .012, t, .4); rain.gain.setTargetAtTime(wet * .1, t, .8);
}
export function horn(vol = 1, pitch = 1, len = 1.5) {
  if (!ac || vol < .01) return; const t = ac.currentTime, g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1300; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2 * vol, t + .12); g.gain.setValueAtTime(.2 * vol, t + len); g.gain.exponentialRampToValueAtTime(.0008, t + len + .7);
  f.connect(g).connect(master); for (const [h, k] of [[116.5, 1], [146.8, .8], [174.6, .7], [117.6, .8], [233, .3]]) { const o = ac.createOscillator(), a = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(h * pitch * .94, t); o.frequency.linearRampToValueAtTime(h * pitch, t + .2); a.gain.value = k; o.connect(a).connect(f); o.start(t); o.stop(t + len + .8); }
}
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
export const scrape = (v: number) => burst('bandpass', 480 + Math.random() * 500, 300, .06 + v * .13, .5);
export function ding(up = true) { if (!ac) return; const t = ac.currentTime; (up ? [660, 880, 1175] : [520, 440]).forEach((h, i) => { const o = ac!.createOscillator(), g = ac!.createGain(); o.frequency.value = h; g.gain.setValueAtTime(.0001, t + i * .1); g.gain.linearRampToValueAtTime(.13, t + i * .1 + .02); g.gain.exponentialRampToValueAtTime(.001, t + i * .1 + .45); o.connect(g).connect(master); o.start(t + i * .1); o.stop(t + i * .1 + .5); }); }
/** For the music and the loudspeaker. */
export const bus = () => ac ? { ac, master, noise } : null;
export function siren() { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; for (let i = 0; i < 4; i++) { o.frequency.setValueAtTime(620, t + i * .6); o.frequency.linearRampToValueAtTime(1050, t + i * .6 + .3); o.frequency.linearRampToValueAtTime(620, t + i * .6 + .6); } g.gain.setValueAtTime(.09, t); g.gain.setValueAtTime(.09, t + 2); g.gain.linearRampToValueAtTime(0, t + 2.4); o.connect(g).connect(master); o.start(t); o.stop(t + 2.5); }
