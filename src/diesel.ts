/** Twin marine diesels, built once from single firing strokes: each cylinder thumps a little differently, the exhaust barks, the tappets tick. */
function strokes(ac: BaseAudioContext, hz: number, hard: number, seed: number): AudioBuffer {
  const sr = ac.sampleRate, n = 18, len = Math.round(sr * n / hz), b = ac.createBuffer(1, len, sr), d = b.getChannelData(0), tail = Math.round(sr * .3); let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cyl = Array.from({ length: 6 }, () => ({ a: .82 + R() * .3, d: (R() - .5) * .05, f: .95 + R() * .1, k: R() }));
  for (let i = 0; i < n; i++) { const c = cyl[i % 6], at = Math.round((i + c.d) * sr / hz), A = c.a * (.96 + R() * .08); let lp = 0, hp = 0, w0 = 0;
    for (let j = 0; j < tail; j++) { const t = j / sr, w = R() * 2 - 1; lp += (w - lp) * (.05 + .05 * hard); hp = w - w0; w0 = w; const on = 1 - Math.exp(-t * 700), thump = Math.exp(-t * 15) * Math.sin(6.2832 * (50 * t + .9 * (1 - Math.exp(-t * 34))) * c.f), body = Math.exp(-t * 24) * (.62 * Math.sin(6.2832 * 121 * c.f * t + c.k) + .4 * Math.sin(6.2832 * 187 * t + c.k * 5) + .24 * Math.sin(6.2832 * 318 * c.f * t)), bark = Math.exp(-t * (20 - 6 * hard)) * lp * (1.5 + 1.6 * hard), t2 = t - .018 - c.k * .008, tick = t2 > 0 ? Math.exp(-t2 * 210) * hp * .1 : 0;
      const q = ((at + j) % len + len) % len; d[q] += A * on * (thump + body * .8 + bark + tick); } }
  let m = 0; for (let i = 0; i < len; i++) { d[i] = Math.tanh(d[i] * 1.25); m = Math.max(m, Math.abs(d[i])); } for (let i = 0; i < len; i++) d[i] *= .9 / m; return b;
}
export interface Diesel { set(t: number, rpm: number, power: number, on: boolean, inside: boolean): void }
export function diesel(ac: BaseAudioContext, out: AudioNode, noise: AudioBuffer): Diesel {
  const LO = 8, HI = 17, lo = strokes(ac, LO, .5, 77), hi = strokes(ac, HI, 1, 4711), G = (v: number, to: AudioNode | AudioParam) => { const g = ac.createGain(); g.gain.value = v; g.connect(to as AudioNode); return g; }, F = (type: BiquadFilterType, f: number, q: number, gain: number, to: AudioNode) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; b.connect(to); return b; };
  const all = G(0, out), tone = F('lowpass', 1400, .6, 0, all), hull = F('peaking', 175, 1.1, 5, tone), pipe = F('peaking', 430, 1.4, 4, hull), src: { s: AudioBufferSourceNode; k: number; f: number; g: GainNode }[] = [];
  // two engines a hair apart in speed: they drift in and out of step, and that is the throb one feels on deck
  for (const [pan, k] of [[-.45, 1], [.45, 1.017]]) { let to: AudioNode = pipe; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(pipe); to = p; } for (const [b, f] of [[lo, LO], [hi, HI]] as const) { const g = G(0, to), s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); s.start(0, k > 1 ? .21 : 0); src.push({ s, k, f, g }); } }
  const N = (f: BiquadFilterNode) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(f); s.start(0, 1); }, rum = G(0, all), wash = G(0, all), beat = ac.createOscillator(), depth = G(0, wash.gain); N(F('lowpass', 85, .9, 0, rum)); N(F('bandpass', 260, .7, 0, wash)); beat.connect(depth); beat.start(); // the screws beat the water
  const gear = ac.createOscillator(), gg = G(0, all), turbo = ac.createOscillator(), tg = G(0, all); gear.type = 'triangle'; gear.connect(gg); gear.start(); turbo.connect(tg); turbo.start();
  return { set(t, rpm, power, on, inside) {
    const hz = Math.max(4, rpm / 60 * 2.6), x = Math.max(0, Math.min(1, (hz - 7) / 7)), run = on && rpm > 30 ? 1 : 0, S = (p: AudioParam, v: number, k = .25) => p.setTargetAtTime(v, t, k);
    for (const q of src) { S(q.s.playbackRate, hz / q.f * q.k); S(q.g.gain, q.f === LO ? Math.cos(x * 1.57) * .8 : Math.sin(x * 1.57) * .8); }
    S(all.gain, run * (.38 + power * .22) * (inside ? .75 : 1), .5); S(tone.frequency, inside ? 420 + power * 260 : 900 + power * 1700, .4); S(rum.gain, inside ? 1 : .55 + power * .5); S(wash.gain, power * .28); S(depth.gain, power * .2); S(beat.frequency, rpm / 60 * 1.5); S(gear.frequency, rpm * 1.62); S(gg.gain, .012 + power * .022); S(turbo.frequency, 700 + rpm * 4.6); S(tg.gain, power * power * (inside ? .003 : .009));
  } };
}
