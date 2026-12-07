/* global OfflineAudioContext, btoa -- a browser module, imported by reel.html */
/**
 * The reel's score, synthesised offline (OfflineAudioContext, 48 kHz stereo, a fixed seed), so it is
 * identical on every render: a crystalline studio palette, 48 s at 120 BPM in A minor,
 * Am9 – Fmaj7 – Cmaj7 – G6, a chord a bar (24 bars), resolving on a lush Am(add9) / Cmaj9 colour at
 * 46.00 and decaying to silence by 48.00, so the file loops clean. Structure after pet_shop/tools/
 * showreel/lib/score.js (Pet Pals: buses, BS.1770 normalisation, brickwall, WAV writer).
 *
 *   music  a felt/glass electric piano (sine + 2× / 3× bell partials), a warm sub-sine bass (root–
 *          fifth, gentle glides), sparse FM glass chimes on the off-beats, muted electronic drums
 *          (a tight soft kick on 1 and 3, a high-passed shaker in sixteenths, a clean rim click on 2
 *          and 4) and a low-passed analog pad under Budget, EMI and the end card.
 *   form   0–2 s sub swell and the prism chime; 2–10 s the groove and glass plucks enter on T1;
 *          10–22 s a crisp minimal pulse (BMI, Calculator); 22–28 s Rhodes warmth (Age); 28–36 s a
 *          building pulse, tension on the crimson balance, a lift on the emerald one; 36–41 s the
 *          full groove (EMI); 41–46 s the drums pull back under a glassy arpeggio (⌘K); 46.00 the
 *          final glass chord and chime, then the room tail to silence.
 *
 * Every effect sits on a picture event from the cue sheet reel.html builds out of the shots'
 * meta.json (presses, keys, results, palette, scrolls, hovers, the pip) and timeline.mjs (the cuts'
 * rushes, the title, the end card): a glassy tap on every press (880 → 520 Hz, 22 ms), a switch
 * tick on every key (2.6 kHz click + 280 Hz body, 18 ms), a prism refraction whoosh per transition
 * whose gain follows the transition curve's own rate (so it peaks on the rush) with four harmonic
 * tones that converge on the iris and spread apart on the channel split, and the results' chimes.
 * The music ducks 3.5 dB for 110 ms under the major hits; a small room (~1.0 s); a tanh soft clip.
 *
 * renderScore(cues) resolves to a base64 16-bit stereo WAV at 48 kHz, normalised to −14 LUFS
 * integrated (ITU-R BS.1770, measured here) under a −2.6 dBFS brickwall (AAC adds up to ~1.5 dB
 * of true peak; render.mjs measures the encoded files and loudnorms if needed).
 */
import * as TL from "../timeline.mjs";
import { EASE_STANDARD, RUSH_STANDARD, easeRate } from "./optics.js";

const SR = 48000;
const LEN = TL.DURATION;
const BEAT = TL.BEAT;
const BAR = TL.BAR;
const TARGET_LUFS = -14;
const CEILING_DB = -2.6;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** A minor: Am9 – Fmaj7 – Cmaj7 – G6. Bass root/fifth (MIDI), piano voicing, arpeggio tones. */
const CHORDS = {
  Am9: { root: 33, fifth: 40, keys: [57, 60, 64, 67, 71], arp: [69, 72, 76, 79, 83] },
  Fmaj7: { root: 29, fifth: 36, keys: [53, 57, 60, 64, 67], arp: [65, 69, 72, 76, 79] },
  Cmaj7: { root: 36, fifth: 43, keys: [55, 59, 60, 64, 67], arp: [67, 71, 72, 76, 79] },
  G6: { root: 31, fifth: 38, keys: [55, 59, 62, 64, 67], arp: [67, 71, 74, 76, 79] },
  // the resolution: an Am(add9) / Cmaj9 colour (A, C, E, G, B, D) over a low A
  Final: { root: 33, fifth: 45, keys: [57, 60, 64, 67, 71, 74], arp: [76, 79, 83, 86, 88] },
};
const PROGRESSION = ["Am9", "Fmaj7", "Cmaj7", "G6"];
const chordAt = (bar) => (bar >= 23 ? "Final" : PROGRESSION[bar % 4]);
/** The four bands' tones (crimson, amber, emerald, cyan): an Am7 stack, so a whoosh never clashes. */
const BAND_TONES = [69, 72, 76, 79].map(mtof);

/** Every event the score places, for the sync checks (verify.mjs). */
export const CUES = { ticks: [], keyTicks: [], whooshes: [], hits: [], chimes: [], pulses: [] };

export async function renderScore(cues) {
  for (const k of Object.keys(CUES)) CUES[k] = [];
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.round(SR * LEN), sampleRate: SR });
  let seed = 0xca1c48;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  const noise = ctx.createBuffer(2, SR * 4, SR);
  for (let c = 0; c < 2; c++) {
    const d = noise.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  }

  // ── buses ──
  const master = ctx.createGain();
  master.gain.value = 0.62;
  const soft = ctx.createWaveShaper();
  const curve = new Float32Array(4096);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(1.15 * x) / Math.tanh(1.15);
  }
  soft.curve = curve;
  soft.oversample = "4x";
  const rumble = ctx.createBiquadFilter();
  rumble.type = "highpass";
  rumble.frequency.value = 30;
  rumble.Q.value = 0.7;
  master.connect(rumble).connect(soft).connect(ctx.destination);

  // a small studio room: a ~1.0 s noise impulse response, early and fast
  const room = ctx.createConvolver();
  const ir = ctx.createBuffer(2, Math.round(SR * 1.0), SR);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / d.length, 2.2) * Math.exp(-i / (SR * 0.2));
  }
  room.buffer = ir;
  const roomOut = ctx.createGain();
  roomOut.gain.value = 0.24;
  room.connect(roomOut).connect(master);

  const music = ctx.createGain(); // piano, bass, pad, chimes: ducked under the hits
  music.connect(master);
  const drums = ctx.createGain();
  drums.gain.value = 0.85;
  drums.connect(master);
  const fx = ctx.createGain();
  fx.gain.value = 0.95;
  fx.connect(master);

  const send = (node, amount) => {
    const g = ctx.createGain();
    g.gain.value = amount;
    node.connect(g).connect(room);
  };
  const noiseAt = (t, dur, dest) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.connect(dest);
    s.start(snap(t), rnd() * 3, dur);
    return s;
  };
  const biquad = (type, f, q = 0.7) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  /** Event times on whole samples (float sums like 1.6 + 27.6 land a ULP off a render-quantum boundary). */
  const snap = (t) => Math.max(0, Math.round(t * SR) / SR);
  const env = (t, attack, peak, decay, hold = 0) => {
    t = snap(t);
    const g = ctx.createGain();
    // the intrinsic value is 0, never the default 1: if the first event lands a sample after the
    // source starts, that sample is silent instead of an unenveloped click
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    if (hold) g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.setTargetAtTime(0, t + attack + hold, decay);
    return g;
  };
  const panner = (p) => {
    const s = ctx.createStereoPanner();
    s.pan.value = Math.max(-1, Math.min(1, p));
    return s;
  };
  const osc = (type, f, t, stop) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.start(snap(t));
    o.stop(Math.min(LEN, stop));
    return o;
  };
  const ducks = [];

  // ── instruments ──
  /** Felt/glass electric piano: a sine with 2× and 3× bell partials that fade faster than the body. */
  function piano(t, m, v = 1, pan = 0, len = 2.2, dest = music) {
    const f = mtof(m);
    const p = panner(pan);
    p.connect(dest);
    send(p, 0.32);
    [[1, 1, len * 0.42], [2, 0.26, 0.28], [3, 0.1, 0.09], [1.003, 0.35, len * 0.5]].forEach(([ratio, gain, decay]) => {
      const o = osc("sine", f * ratio, t, t + len * 2.6 + 0.3);
      o.connect(env(t, 0.004, 0.068 * gain * v, decay)).connect(p);
    });
  }
  /** FM glass chime: a sine carrier with an inharmonic modulator whose index decays (a struck glass). */
  function chime(t, m, v = 1, pan = 0, len = 1.6, ratio = 3.5, dest = music) {
    const f = mtof(m);
    const car = osc("sine", f, t, t + len * 3 + 0.3);
    const mod = osc("sine", f * ratio, t, t + len * 3 + 0.3);
    const idx = ctx.createGain();
    idx.gain.setValueAtTime(f * 2.2, t);
    idx.gain.setTargetAtTime(f * 0.15, t, len * 0.18);
    mod.connect(idx).connect(car.frequency);
    const p = panner(pan);
    car.connect(env(t, 0.002, 0.052 * v, len * 0.45)).connect(p);
    p.connect(dest);
    send(p, 0.45);
  }
  /** Warm sub bass: a sine (and a little 2×), gliding gently into each new note. */
  const bassOsc = osc("sine", mtof(33), 0, LEN);
  const bassOsc2 = osc("sine", mtof(45), 0, LEN);
  const bassGain = ctx.createGain();
  bassGain.gain.value = 0;
  const bass2 = ctx.createGain();
  bass2.gain.value = 0.18;
  bassOsc.connect(bassGain);
  bassOsc2.connect(bass2).connect(bassGain);
  const bassLp = biquad("lowpass", 420, 0.6);
  bassGain.connect(bassLp).connect(music);
  function bassNote(t, m, v = 1, len = 0.9) {
    bassOsc.frequency.setTargetAtTime(mtof(m), t, 0.025);
    bassOsc2.frequency.setTargetAtTime(mtof(m + 12), t, 0.025);
    bassGain.gain.setTargetAtTime(0.095 * v, t, 0.012);
    bassGain.gain.setTargetAtTime(0.054 * v, t + 0.08, 0.15);
    bassGain.gain.setTargetAtTime(0.0, t + len, 0.06);
  }
  function kick(t, v = 1) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(124, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.085);
    o.connect(env(t, 0.003, 0.28 * v, 0.06)).connect(drums);
    o.start(t);
    o.stop(t + 0.5);
    const hp = biquad("highpass", 2200, 0.7);
    noiseAt(t, 0.006, hp);
    hp.connect(env(t, 0.0004, 0.05 * v, 0.002)).connect(drums);
  }
  /** A high-passed shaker: a soft swell of noise. */
  function shaker(t, v = 1, pan = -0.18) {
    const hp = biquad("highpass", 7200, 0.7);
    noiseAt(t, 0.07, hp);
    hp.connect(env(t, 0.01, 0.04 * v, 0.018)).connect(panner(pan)).connect(drums);
  }
  /** A clean rim click: a short band-passed tick and a damped sine. */
  function rim(t, v = 1, pan = 0.12) {
    const p = panner(pan);
    p.connect(drums);
    send(p, 0.1);
    const bp = biquad("bandpass", 1900, 2.2);
    noiseAt(t, 0.02, bp);
    bp.connect(env(t, 0.0005, 0.16 * v, 0.008)).connect(p);
    osc("sine", 1150, t, t + 0.06).connect(env(t, 0.0005, 0.05 * v, 0.012)).connect(p);
  }
  function pad(t0, t1, notes, v = 1, lp = [520, 1150, 700]) {
    const f = biquad("lowpass", lp[0], 0.8);
    f.frequency.setValueAtTime(lp[0], t0);
    f.frequency.linearRampToValueAtTime(lp[1], (t0 + t1) / 2);
    f.frequency.linearRampToValueAtTime(lp[2], t1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.025 * v, t0 + 0.9);
    g.gain.setValueAtTime(0.025 * v, Math.max(t0 + 0.9, t1 - 0.7));
    g.gain.linearRampToValueAtTime(0, t1);
    notes.forEach((m, i) => {
      for (const detune of [-8, 7]) {
        const o = osc("sawtooth", mtof(m), t0, t1 + 0.1);
        o.detune.value = detune + i;
        o.connect(panner((detune < 0 ? -0.35 : 0.35) * (i % 2 ? 1 : 0.6))).connect(f);
      }
    });
    f.connect(g).connect(music);
    send(g, 0.5);
    return f;
  }

  // ── sound design ──
  function tap(t, v = 1, pan = 0) {
    // a quiet glassy tap: 880 → 520 Hz in 22 ms, with a breath of high noise
    const p = panner(pan);
    p.connect(fx);
    send(p, 0.12);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.022);
    o.connect(env(t, 0.0008, 0.085 * v, 0.008)).connect(p);
    o.start(t);
    o.stop(t + 0.12);
    const hp = biquad("highpass", 5200, 0.7);
    noiseAt(t, 0.01, hp);
    hp.connect(env(t, 0.0003, 0.03 * v, 0.002)).connect(p);
    CUES.ticks.push(Math.round(t * 1e4) / 1e4);
  }
  function keyTick(t, v = 1, pan = -0.08) {
    // a precise switch: a 2.6 kHz micro-click and a damped 280 Hz body, 18 ms
    const p = panner(pan);
    p.connect(fx);
    osc("sine", 2600, t, t + 0.03).connect(env(t, 0.0004, 0.048 * v, 0.0035)).connect(p);
    osc("sine", 280, t, t + 0.06).connect(env(t, 0.001, 0.07 * v, 0.006)).connect(p);
    const bp = biquad("bandpass", 4200, 1.2);
    noiseAt(t, 0.008, bp);
    bp.connect(env(t, 0.0003, 0.035 * v, 0.0015)).connect(p);
    CUES.keyTicks.push(Math.round(t * 1e4) / 1e4);
  }
  /**
   * The prism refraction whoosh: band-passed noise whose gain follows the transition curve's own
   * rate (it peaks on the rush), its band rising with the curve's coverage; four band tones that
   * converge to unison on an iris and spread apart on a channel split.
   */
  function whoosh(cut, v = 1) {
    const n = 240;
    const t0 = cut.at, dur = cut.dur;
    const gain = new Float32Array(n), freq = new Float32Array(n), pan = new Float32Array(n);
    let peak = 0, peakI = 0;
    const rate = (u) => easeRate(EASE_STANDARD, u);
    for (let i = 0; i < n; i++) {
      const r = rate(i / (n - 1));
      if (r > peak) { peak = r; peakI = i; }
    }
    const dir = cut.kind === "beam" ? Math.sign(cut.dir?.[0] ?? 1) : 0;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      gain[i] = (0.17 * v * rate(u)) / peak;
      freq[i] = 380 + 3400 * EASE_STANDARD(u);
      pan[i] = 0.55 * dir * (2 * EASE_STANDARD(u) - 1);
    }
    const bp = biquad("bandpass", 600, 0.9);
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setValueCurveAtTime(gain, t0, dur);
    bp.frequency.setValueCurveAtTime(freq, t0, dur);
    const p = ctx.createStereoPanner();
    p.pan.setValueCurveAtTime(pan, t0, dur);
    noiseAt(t0, dur + 0.05, bp);
    bp.connect(g).connect(p).connect(fx);
    send(g, 0.3);
    // the four band tones: cents apart → unison (iris) or unison → apart (split); steady for the others
    BAND_TONES.forEach((f, k) => {
      const o = osc("sine", f, t0, t0 + dur + 0.6);
      const spread = (k - 1.5) * 26;
      if (cut.kind === "prism") { o.detune.setValueAtTime(spread * 2, t0); o.detune.linearRampToValueAtTime(0, t0 + RUSH_STANDARD * dur); }
      else if (cut.kind === "split") { o.detune.setValueAtTime(0, t0); o.detune.linearRampToValueAtTime(spread * 2.4, t0 + RUSH_STANDARD * dur); o.detune.linearRampToValueAtTime(0, t0 + dur); }
      const tg = ctx.createGain();
      tg.gain.value = 0;
      const curveT = new Float32Array(n);
      for (let i = 0; i < n; i++) curveT[i] = gain[i] * 0.07;
      tg.gain.setValueCurveAtTime(curveT, t0, dur);
      const tp = panner((k - 1.5) * (cut.kind === "split" ? 0.35 : 0.15));
      o.connect(tg).connect(tp).connect(fx);
      send(tp, 0.4);
    });
    // the measured peak of the gain curve, in reel seconds (not a formula): verify.mjs checks it against the rush
    const measuredPeak = t0 + (peakI / (n - 1)) * dur;
    CUES.whooshes.push({ id: cut.id, kind: cut.kind, start: t0, dur, rush: cut.rush, peak: Math.round(measuredPeak * 1e4) / 1e4 });
  }
  /** A downbeat hit: a round low thump with a soft padded noise, ducking the music. */
  function hit(t, v = 1, tail = 0.28) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(92, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.26);
    o.connect(env(t, 0.004, 0.22 * v, tail)).connect(drums);
    o.start(t);
    o.stop(t + tail * 6);
    const lp = biquad("lowpass", 1500, 0.7);
    noiseAt(t, 0.35, lp);
    const g = env(t, 0.002, 0.11 * v, 0.06);
    lp.connect(g).connect(fx);
    send(g, 0.5);
    CUES.hits.push(Math.round(t * 1e4) / 1e4);
    ducks.push(t);
  }
  function pling(t, m, v = 1, pan = 0, ratio = 3.5) {
    chime(t, m, v, pan, 1.4, ratio, fx);
    CUES.chimes.push(Math.round(t * 1e4) / 1e4);
    ducks.push(t);
  }
  /** A soft upward harmonic sweep (the BMI pip's glide), landing with a chime. */
  function glide(t, dur, m0, m1, v = 1) {
    [1, 2, 3].forEach((h, i) => {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(mtof(m0) * h, t);
      o.frequency.exponentialRampToValueAtTime(mtof(m1) * h, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.018 * v / (i + 1), t + dur * 0.3);
      g.gain.linearRampToValueAtTime(0.012 * v / (i + 1), t + dur * 0.9);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.15);
      const p = panner(-0.2 + 0.4 * (i / 2));
      o.connect(g).connect(p).connect(fx);
      send(p, 0.5);
      o.start(t);
      o.stop(t + dur + 0.3);
    });
  }
  /** A muted low pulse (the crimson balance): a filtered sine thump with a dark noise breath. */
  function lowPulse(t, v = 1) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(mtof(34), t);
    o.frequency.exponentialRampToValueAtTime(mtof(31), t + 0.4);
    const lp = biquad("lowpass", 240, 1.2);
    o.connect(lp).connect(env(t, 0.008, 0.24 * v, 0.22)).connect(fx);
    o.start(t);
    o.stop(t + 1.4);
    const o2 = osc("sine", mtof(46), t, t + 1.2);
    o2.connect(env(t, 0.01, 0.05 * v, 0.25)).connect(fx);
    CUES.pulses.push(Math.round(t * 1e4) / 1e4);
    ducks.push(t);
  }
  /** A filtered noise sweep (the scroll): its band falls as the page settles. */
  function sweep(t, dur, v = 1) {
    const bp = biquad("lowpass", 2400, 0.8);
    bp.frequency.setValueAtTime(2600, t);
    bp.frequency.exponentialRampToValueAtTime(380, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.045 * v, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0, t + dur);
    noiseAt(t, dur + 0.05, bp);
    bp.connect(g).connect(panner(0)).connect(fx);
    send(g, 0.35);
  }
  /** A prism shimmer (a title's chromatic split, a card's glow): fast-tremolo glass partials. */
  function shimmer(t, dur = 0.7, v = 1, base = 88) {
    const trem = ctx.createGain();
    trem.gain.value = 0.55;
    const lfo = osc("sine", 13, t, t + dur + 0.5);
    const depth = ctx.createGain();
    depth.gain.value = 0.45;
    lfo.connect(depth).connect(trem.gain);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.05);
    g.gain.setTargetAtTime(0, t + dur * 0.4, dur * 0.3);
    trem.connect(g).connect(fx);
    send(g, 0.5);
    [base, base + 3, base + 7, base + 10].forEach((m, i) => {
      const p = panner((i - 1.5) * 0.3);
      osc("sine", mtof(m), t + i * 0.03, t + dur + 0.4).connect(env(t + i * 0.03, 0.004, 0.012 * v, dur * 0.45)).connect(p).connect(trem);
    });
  }

  // ── the music ──
  const section = (t) => ({
    intro: t < 2,
    groove: t >= 2 && t < 10,
    pulse: t >= 10 && t < 22,
    warm: t >= 22 && t < 28,
    build: t >= 28 && t < 36,
    full: t >= 36 && t < 41,
    palette: t >= 41 && t < 46,
    end: t >= 46,
  });
  // on a transition's rush the downbeat hit takes the kick's place (never both at once)
  const rushes = cues.cuts.map((c) => c.rush);
  const onRush = (t) => rushes.some((r) => Math.abs(r - t) < 0.01);
  for (let bar = 0; bar < 24; bar++) {
    const t0 = bar * BAR;
    const ch = CHORDS[chordAt(bar)];
    const s0 = section(t0);
    for (let b = 0; b < 4; b++) {
      const t = t0 + b * BEAT;
      const s = section(t);
      const kit = s.groove || s.pulse || s.build || s.full;
      if (kit && (b === 0 || b === 2) && !onRush(t)) kick(t, s.full ? 0.82 : s.build ? 0.8 : s.pulse ? 0.7 : 0.75);
      if (s.warm && b === 0) kick(t, 0.6);
      if (kit && (b === 1 || b === 3)) rim(t, s.full ? 0.95 : 0.75, b === 3 ? 0.15 : 0.08);
      if (s.palette && t < 44 && (b === 1 || b === 3)) rim(t, 0.45);
      // the shaker: sixteenths in the groove, the build and the full kit; eighths in the minimal pulse
      if (s.groove || s.build || s.full) for (let k = 0; k < 4; k++) shaker(t + k * (BEAT / 4) + (k % 2 ? 0.012 : 0), (k === 0 ? 0.9 : k === 2 ? 0.7 : 0.45) * (s.build ? 0.8 + 0.2 * ((t - 28) / 8) : 1));
      if (s.pulse || s.warm) for (let k = 0; k < 2; k++) shaker(t + k * (BEAT / 2), k ? 0.4 : 0.6);
      if (s.palette && t >= 44) shaker(t + BEAT / 2, 0.3);
      // the bass: root on 1, fifth on 3 (glides between)
      if (kit || s.warm) {
        if (b === 0) bassNote(t, ch.root, s.full ? 1 : 0.85, 0.9);
        if (b === 2) bassNote(t, ch.fifth, s.full ? 0.9 : 0.75, 0.8);
      }
      if (s.palette && b === 0) bassNote(t, ch.root, 0.6, 1.6);
    }
    // the piano
    if (s0.groove) {
      // glass plucks: the chord's arpeggio in eighths, a little swing in the pan
      [0, 2, 4, 1, 3, 2, 4, 3].forEach((k, i) => piano(t0 + i * (BAR / 8), ch.arp[k], i % 2 ? 0.5 : 0.75, i % 2 ? 0.28 : -0.28, 0.9));
      piano(t0, ch.keys[0], 0.55, -0.1, 1.8);
    } else if (s0.pulse) {
      // crisp minimal: two chord stabs a bar
      ch.keys.slice(0, 4).forEach((m, i) => piano(t0 + i * 0.012, m, 0.55, -0.2 + i * 0.13, 0.7));
      ch.keys.slice(1, 5).forEach((m, i) => piano(t0 + BAR * 0.625 + i * 0.01, m, 0.42, 0.2 - i * 0.13, 0.6));
    } else if (s0.warm) {
      // Rhodes warmth: the full voicing, sustained, and a second voicing on the "and" of 3
      ch.keys.forEach((m, i) => piano(t0 + i * 0.018, m, 0.62, -0.25 + i * 0.12, 2.6));
      piano(t0 + BAR * 0.75, ch.arp[2], 0.45, 0.3, 1.2);
    } else if (s0.build || s0.full) {
      ch.keys.slice(0, 4).forEach((m, i) => piano(t0 + i * 0.012, m, s0.full ? 0.6 : 0.5, -0.2 + i * 0.13, 1.1));
      [0, 2, 3, 4].forEach((k, i) => piano(t0 + BAR / 2 + i * (BAR / 8), ch.arp[k], 0.42, 0.25 - i * 0.12, 0.7));
    } else if (s0.palette) {
      // ⌘K: a glassy sixteenth arpeggio over the held chord
      ch.keys.slice(0, 4).forEach((m, i) => piano(t0 + i * 0.02, m, 0.5, -0.2 + i * 0.13, 2.2));
      for (let i = 0; i < 16; i++) chime(t0 + i * (BAR / 16), ch.arp[[0, 1, 2, 3, 4, 3, 2, 1][i % 8]] + (i >= 8 ? 12 : 0) - 12, 0.32 + 0.1 * (i % 4 === 0), (i % 2 ? 0.35 : -0.35), 0.45, 3.0);
    }
    // sparse FM glass chimes on the off-beats (not under the palette arpeggio or the end)
    if ((s0.groove || s0.pulse || s0.build || s0.full) && bar % 2 === 1) chime(t0 + BEAT * 1.5, ch.arp[4], 0.5, 0.4, 1.3);
    if ((s0.warm || s0.full) && bar % 2 === 0) chime(t0 + BEAT * 3.5, ch.arp[3] + 12, 0.38, -0.4, 1.1);
  }
  // the pad: under Budget, EMI and the end card
  const padBu = pad(28.0, 36.2, [57, 64, 67, 71], 0.9, [460, 900, 1300]);
  pad(36.0, 41.4, [53, 60, 64, 67], 1.0, [700, 1250, 900]);
  pad(41.0, 47.6, [57, 60, 64, 71], 1.05, [600, 1000, 520]);
  void padBu;
  // 0–2 s: a warm sub swell from silence
  {
    const o = osc("sine", mtof(33), 0, 3.2);
    const o2 = osc("sine", mtof(45), 0, 3.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    g.gain.linearRampToValueAtTime(0.1, 1.85);
    g.gain.linearRampToValueAtTime(0, 2.4);
    o.connect(g);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o2.connect(g2).connect(g);
    g.connect(music);
    // a soft brushed pulse entering under the title (eighths of filtered noise, rising)
    for (let i = 0; i < 8; i++) {
      const t = 0.5 + i * 0.25;
      if (t >= 2) break;
      const bp = biquad("bandpass", 3000, 0.8);
      noiseAt(t, 0.12, bp);
      bp.connect(env(t, 0.03, 0.012 + 0.004 * i, 0.04)).connect(panner(i % 2 ? 0.2 : -0.2)).connect(drums);
    }
  }
  // 46.00: the final glass chord, its bass and the bell, then the room carries it out
  {
    const t = TL.T.finalChord;
    CHORDS.Final.keys.forEach((m, i) => piano(t + i * 0.025, m, 0.85, -0.3 + i * 0.12, 3.2));
    bassNote(t, 33, 1, 1.9);
    pling(t + 0.01, 88, 0.9, 0.15, 3.5);
    chime(t + 0.12, 95, 0.55, -0.25, 1.8, 2.76);
    chime(t + 0.24, 100, 0.35, 0.3, 1.6, 2.76);
    hit(t, 0.55, 0.42);
  }

  // ── picture events ──
  const C = cues;
  // a glassy tap on every press (the press goes down PRESS_S before the release the app acts on)
  for (const p of C.presses) tap(p.t, 0.9, 0);
  // a switch tick on every key (Enter / ⌘K a little firmer)
  for (const k of C.keys) keyTick(k.t, /Enter|Meta|Escape/.test(k.key) ? 1.1 : 0.85);
  // the cuts: a whoosh per drawn transition, a hit on each rush (T1 drops the main beat)
  for (const c of C.cuts) {
    const cut = { ...c, dir: TL.CUTS.find((x) => x.id === c.id)?.dir };
    whoosh(cut, c.id === "T1" || c.id === "T7" ? 1.1 : 0.95);
    hit(c.rush, c.id === "T1" ? 1.0 : 0.62, c.id === "T1" ? 0.4 : 0.26);
  }
  // TITLE: the prism's crystalline ping on the strike, a lighter glint as calc rises
  pling(TL.T.strike, 93, 1.0, 0.25, 3.5);
  chime(TL.T.strike + 0.08, 100, 0.4, 0.35, 1.2, 2.76);
  chime(TL.T.word + 0.35, 88, 0.3, -0.2, 1.0, 3.5);
  // H: the scroll's low-pass sweep, a tiny pluck per card revealed, the card hover's shimmer
  for (const s of C.scrolls) sweep(s.t, s.dur, 0.9);
  C.reveals.forEach((r, i) => chime(r.t, 76 + [0, 3, 7, 10, 12][i % 5], 0.22, -0.4 + i * 0.2, 0.5, 3.0, fx));
  for (const h of C.hovers) shimmer(h.t, h.what === "card" ? 0.8 : 0.65, h.what === "card" ? 0.9 : 1.0, h.what === "card" ? 84 : 88);
  for (const c of C.copies) chime(c.t + 0.01, 91, 0.3, 0.3, 0.5, 3.0, fx);
  // B: the result's emerald crystal ping, the pip's upward glide landing with a chime
  for (const r of C.results) {
    if (r.what === "bmi") pling(r.t, 88, 0.95, 0.1);
    if (r.what === "calc") { pling(r.t, 84, 0.8, -0.1, 2.0); chime(r.t + 0.11, 91, 0.6, 0.15, 1.3, 2.0, fx); }
    if (r.what === "age") { CHORDS.Fmaj7.keys.forEach((m, i) => piano(r.t + i * 0.03, m + 12, 0.55, -0.3 + i * 0.15, 2.4, fx)); pling(r.t, 88, 0.55, 0.2); }
    if (r.what === "emi") { hit(r.t, 0.55, 0.3); CHORDS.Am9.keys.forEach((m, i) => piano(r.t + i * 0.02, m, 0.6, -0.3 + i * 0.15, 1.8, fx)); pling(r.t + 0.02, 93, 0.7, 0.15); }
  }
  for (const p of C.pips) {
    glide(p.t, p.dur, 76, 88, 1);
    chime(p.t + p.dur, 88, 0.6, 0.2, 1.4, 3.5, fx);
    CUES.chimes.push(Math.round((p.t + p.dur) * 1e4) / 1e4);
  }
  // BU: the crimson balance's muted low pulse, the emerald balance's bright major fifth
  for (const f of C.flips) {
    if (f.to === "over") lowPulse(f.t, 1);
    else { pling(f.t, 84, 0.85, -0.15, 2.0); pling(f.t + 0.06, 91, 0.75, 0.2, 2.0); }
  }
  // E: the palette's aperture click on open, a softer one on close
  for (const p of C.palette) {
    if (p.open) { tap(p.t, 0.7, 0.1); chime(p.t + 0.02, 96, 0.35, 0.2, 0.6, 3.0, fx); }
    else tap(p.t, 0.5, -0.1);
  }

  // ── the mix: the music bus dips 3.5 dB for 110 ms under the major hits ──
  const dips = [...new Set(ducks.map((t) => Math.round(t * 1000) / 1000))].sort((a, b) => a - b);
  const low = Math.pow(10, -3.5 / 20);
  music.gain.setValueAtTime(1, 0);
  for (const t of dips) {
    music.gain.setValueAtTime(1, Math.max(0, t - 0.003));
    music.gain.linearRampToValueAtTime(low, t + 0.008);
    music.gain.setTargetAtTime(1, t + 0.008, 0.11 / 2.5);
  }
  // silence by 48.0: the room tail fades over the last ~1.2 s, so the file loops clean
  master.gain.setValueAtTime(0.62, LEN - 1.3);
  master.gain.linearRampToValueAtTime(0, LEN - 0.04);

  const buf = await ctx.startRendering();
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  const stats = normalise(L, R);
  // the last 40 ms are digital silence (the loop point)
  for (let i = Math.round((LEN - 0.04) * SR); i < L.length; i++) { L[i] = 0; R[i] = 0; }
  window.__score = { cues: CUES, ...stats };
  return toWav(L, R);
}

// ── loudness: ITU-R BS.1770-4 integrated loudness (K-weighting, 400 ms blocks, gating) ──
function iir(x, b0, b1, b2, a1, a2) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}
function kWeight(x) {
  const s = iir(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585);
  return iir(s, 1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621);
}
export function integratedLoudness(L, R) {
  const kl = kWeight(L), kr = kWeight(R);
  const block = Math.round(0.4 * SR), hop = Math.round(0.1 * SR);
  const powers = [];
  for (let s = 0; s + block <= kl.length; s += hop) {
    let sum = 0;
    for (let i = s; i < s + block; i++) sum += kl[i] * kl[i] + kr[i] * kr[i];
    powers.push(sum / block);
  }
  const lufs = (p) => -0.691 + 10 * Math.log10(p);
  const abs = powers.filter((p) => lufs(p) > -70);
  const mean = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const rel = lufs(mean(abs)) - 10;
  return lufs(mean(abs.filter((p) => lufs(p) > rel)));
}
/** −14 LUFS under the brickwall (2 ms look-ahead, 60 ms release), measured and applied in place. */
function normalise(L, R) {
  let gain = 1;
  let raw = 0;
  for (let i = 0; i < L.length; i++) raw = Math.max(raw, Math.abs(L[i]), Math.abs(R[i]));
  // the loudest 50 ms windows before any gain (where the limiter will have to work)
  const win = Math.round(0.05 * SR), peaks = [];
  for (let s0 = 0; s0 < L.length; s0 += win) {
    let p = 0;
    for (let i = s0; i < Math.min(L.length, s0 + win); i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i]));
    peaks.push([Math.round((s0 / SR) * 100) / 100, Math.round(20 * Math.log10(p) * 10) / 10]);
  }
  LIMITER.loudest = peaks.sort((a, b) => b[1] - a[1]).slice(0, 14);
  LIMITER.over1dB = 0; LIMITER.over3dB = 0; LIMITER.deepestDb = 0;
  let lufs = integratedLoudness(L, R);
  const ceiling = Math.pow(10, CEILING_DB / 20);
  for (let pass = 0; pass < 6; pass++) {
    const g = Math.pow(10, (TARGET_LUFS - lufs) / 20);
    gain *= g;
    for (let i = 0; i < L.length; i++) {
      L[i] *= g;
      R[i] *= g;
    }
    limit(L, R, ceiling);
    lufs = integratedLoudness(L, R);
    if (Math.abs(lufs - TARGET_LUFS) < 0.05) break;
  }
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  return { lufs: Math.round(lufs * 100) / 100, samplePeakDb: Math.round(20 * Math.log10(peak) * 100) / 100, gainDb: Math.round(20 * Math.log10(gain) * 100) / 100, rawPeakDb: Math.round(20 * Math.log10(raw) * 100) / 100, limiter: { ...LIMITER } };
}
function limit(L, R, ceiling) {
  const n = L.length;
  const look = Math.round(0.002 * SR), release = Math.exp(-1 / (0.06 * SR));
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    need[i] = p > ceiling ? ceiling / p : 1;
  }
  const g1 = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let m = need[i];
    for (let k = 1; k <= look && i + k < n; k++) if (need[i + k] < m) m = need[i + k];
    g1[i] = m;
  }
  let sum = 0;
  let level = 1;
  let over1 = 0, over3 = 0, deepest = 1;
  for (let i = 0; i < n; i++) {
    sum += g1[i];
    if (i >= look) sum -= g1[i - look];
    const g2 = sum / Math.min(i + 1, look);
    level = Math.min(g2, 1 - (1 - level) * release);
    if (level < 0.891) over1++;
    if (level < 0.708) over3++;
    if (level < deepest) deepest = level;
    L[i] *= level;
    R[i] *= level;
  }
  // cumulative over the normalisation passes: the first pass does nearly all the work
  LIMITER.over1dB = Math.max(LIMITER.over1dB ?? 0, Math.round((over1 / n) * 1e4) / 100);
  LIMITER.over3dB = Math.max(LIMITER.over3dB ?? 0, Math.round((over3 / n) * 1e4) / 100);
  LIMITER.deepestDb = Math.min(LIMITER.deepestDb ?? 0, Math.round(20 * Math.log10(deepest) * 10) / 10);
}
const LIMITER = {};
function toWav(L, R) {
  const frames = L.length, bytes = 44 + frames * 4;
  const dv = new DataView(new ArrayBuffer(bytes));
  const str = (o, s) => [...s].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
  str(0, "RIFF");
  dv.setUint32(4, bytes - 8, true);
  str(8, "WAVE");
  str(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 2, true);
  dv.setUint32(24, SR, true);
  dv.setUint32(28, SR * 4, true);
  dv.setUint16(32, 4, true);
  dv.setUint16(34, 16, true);
  str(36, "data");
  dv.setUint32(40, frames * 4, true);
  for (let i = 0, o = 44; i < frames; i++, o += 4) {
    dv.setInt16(o, Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), true);
    dv.setInt16(o + 2, Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), true);
  }
  const u8 = new Uint8Array(dv.buffer);
  let bin = "";
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(bin);
}
