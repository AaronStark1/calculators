/**
 * THE edit decision list for the 48-second calc reel ("one beam, five instruments"). One source of
 * truth, imported by the shot lists (shots.mjs, shots-vertical.mjs), the capture (capture.mjs),
 * the compositor (reel.html) and the score (lib/score.js): every beat, segment, cut, click, key,
 * caption and sound cue lives here, in reel seconds. It imports only lib/optics.js, so Node and
 * the page load the same file. Structure after pet_shop/tools/showreel/timeline.mjs (Pet Pals:
 * q90, onBeat-style press/release) and bookstore/tools/showreel/timeline.mjs (validateTimeline).
 *
 * The grid is 120 BPM, 4/4: a beat is 0.5 s, a bar 2.0 s, downbeats on even seconds (24 bars).
 * A drawn transition rushes where its curve, MUI's standard cubic-bezier(0.4, 0, 0.2, 1) (the
 * palette's and the menu sheet's own motion), moves fastest: u = RUSH_STANDARD (0.302, derived in
 * lib/optics.js). It starts at beat − RUSH × dur, so the rush lands on the downbeat.
 *
 * A click is a press, then a release PRESS_S later (10 subframes at 180/s, 5 at 90/s); the app
 * acts on the release, which is the time CLICKS hold, so a result lands on its beat; the score
 * ticks on the press. Keys act on key-down. Every input time and every segment `from` is a
 * multiple of 1/90 s (q90), so both cuts (180 and 90 subframes a second) land on captured
 * subframes. Measured meta.json timings are checked against these by verify.mjs.
 */
import { RUSH_STANDARD } from "./lib/optics.js";

export const DURATION = 48.0;
export const BPM = 120;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const FPS = { "16x9": 60, "9x16": 30 };
export const SUB_FPS = { "16x9": 180, "9x16": 90 };
/** A click: down PRESS_S before up. */
export const PRESS_S = 1 / 18;
export { RUSH_STANDARD };

/** Quantised to the 9:16 subframe grid (1/90 s), which the 16:9 grid (1/180 s) contains. */
export const q90 = (t) => Math.round(t * 90) / 90;
const r6 = (t) => Math.round(t * 1e6) / 1e6;

/** The app's own motion durations, in seconds (halo.css, tool.css, LandingPage.tsx, BMICalculator.css, MUI). */
export const D = {
  stageDelay: 0.2, stageFade: 1.6, rise: 0.9, swap: 0.16, copied: 1.4, cardFade: 0.5, cardLift: 0.35,
  cardStagger: 0.08, prismHover: 0.4, pipIn: 1.1, pipDelay: 0.15, flash: 0.13, dialogIn: 0.225, dialogOut: 0.195, sheetIn: 0.225,
};

// ------------------------------------------------------------------------------- picture events
/** Where things happen, in reel seconds. Clicks are releases; keys are key-downs. */
export const T = {
  // TITLE (drawn on #151517)
  rayIn: 0.0, // the white incident ray enters from the left
  strike: 0.35, // it strikes the brand triangle and fans into four Cauchy bands
  word: 0.5, // "calc" rises from its baseline mask; a spectral sheen crosses it
  rule: 1.0, // a 1 px --line-strong rule wipes under it (0.40 s)
  kicker: 1.15, // FIVE CALCULATORS · ONE PRISM

  // H — the landing hero and the showcase (/)
  heroCursorIn: 2.45,
  tabArithmetic: 3.75, // the command line swaps (160 ms)
  copy: 4.75, // ✓ for 1400 ms
  sweep: [4.95, 5.75], // the cursor crosses the stage toward the prism: the beam bends
  scroll: [5.6, 8.0], // eased scroll into the showcase: the cards reveal (IntersectionObserver)
  cardHover: 8.35, // onto Biometrics: emerald aura, −3 px lift
  openBmi: 9.5, // Open → (the route's chunk is held until H has left the screen: see shots.mjs)

  // B — Biometrics (/#/bmi)
  bTitleHover: [10.95, 11.6], // [data-prism]:hover chromatic split
  bWeightClick: 11.8,
  bKeys: { at: 11.9, every: 0.1, text: ["7", "0", "Tab", "1", "7", "5"] },
  bCalculate: 12.5, // Your BMI is: 22.9 · ✓ Normal weight; the pip glides 0 → 39.5 % (1.1 s after 0.15 s)
  bSweep: [14.2, 15.8], // the cursor sweeps: the pip's beam glow follows the beam

  // C — Arithmetic (/#/calculator)
  cKeys: { at: 16.6, every: 0.2, text: [..."(12.5+7)*4-18/3"] },
  cEnter: 20.0, // (12.5+7)×4−18÷3 = · 72
  cTitleHover: [20.85, 21.8],

  // A — Age (/#/age)
  aNameClick: 22.65,
  aName: { at: 22.75, every: 0.15, text: [..."Aaron"] },
  aTab: 23.6,
  aDob: { at: 23.7, every: 1 / 15, text: [..."14031998"] }, // dd mm yyyy (en-IN): 1998-03-14
  aCalculate: 24.5, // Hi Aaron, you are 28 yrs, 8 mo, 13 d old · 10,485 · Saturday · in 107 days
  aTitleHover: [26.55, 27.6],

  // BU — Budget (/#/budget): the real NamePrompt, then the dashboard
  buName: { at: 28.4, every: 0.15, text: [..."Aaron"] },
  buGo: 29.25, // Let’s go: Hi, Aaron.
  buIncomeClick: 29.9,
  // 32 strokes, 7/90 s apart: the last "0" of 25000 (the balance trips to −₹3,000) lands exactly on 32.50
  buKeys: { at: 2708 / 90, every: 7 / 90, text: [..."50000", "Tab", ..."15000", "Tab", ..."8000", "Tab", ..."3000", "Tab", ..."2000", "Tab", ..."25000"] },
  buOtherClick: 33.1, // back into Other Expenses
  buSelect: 33.25, // select its 25000
  buFix: { at: 33.5, every: 0.125, text: [..."1000"] }, // −₹3,000 → ₹21,000 · Saving 42 %

  // EM — EMI (/#/emi)
  emTitleHover: [36.45, 37.2],
  emAmountClick: 37.4,
  emKeys: { at: 37.5, every: 4 / 90, text: [..."500000", "Tab", ..."8.5", "Tab", "5"] },
  emCalculate: 38.25, // ₹10,258.27 for 60 months · ₹6,15,496.20 · ₹1,15,496.20 · 81.2 % / 18.8 %

  // E — the ⌘K palette on the landing hero, then the end card
  palette: 41.1, // Meta+k
  paletteKeys: [{ at: 41.6, key: "ArrowDown" }, { at: 41.85, key: "ArrowDown" }, { at: 42.1, key: "e" }, { at: 42.3, key: "m" }, { at: 42.5, key: "i" }],
  paletteClose: 43.0, // Escape
  endFade: 43.25, // capture-side CSS fades the hero copy and the nav (the prism stays)
  endMark: 43.45,
  endKicker: 43.95,
  endUrls: [44.35, 44.55],
  finalChord: 46.0,
};

/** Typed text → one key per entry, each at q90(at + k × every). */
export const strokes = ({ at, every, text }) => text.map((key, k) => ({ at: q90(at + k * every), key }));

/** Every click (release) per segment, 16:9, on the 1/90 s grid (x.25 / x.75 sit between subframes). */
export const CLICKS = {
  H: [T.tabArithmetic, T.copy, T.openBmi].map(q90),
  B: [T.bWeightClick, T.bCalculate].map(q90),
  A: [T.aNameClick, T.aCalculate].map(q90),
  BU: [T.buGo, T.buIncomeClick, T.buOtherClick].map(q90),
  EM: [T.emAmountClick, T.emCalculate].map(q90),
};
/** Every key-down per segment. */
export const KEYS = {
  B: strokes(T.bKeys),
  C: [...strokes(T.cKeys), { at: T.cEnter, key: "Enter" }],
  A: [...strokes(T.aName), { at: T.aTab, key: "Tab" }, ...strokes(T.aDob)],
  BU: [...strokes(T.buName), ...strokes(T.buKeys), { at: q90(T.buSelect), key: "ControlOrMeta+a" }, ...strokes(T.buFix)],
  EM: strokes(T.emKeys),
  E: [{ at: T.palette, key: "Meta+k" }, ...T.paletteKeys.map((k) => ({ at: q90(k.at), key: k.key })), { at: T.paletteClose, key: "Escape" }],
};

// --------------------------------------------------------------------------------------- the edit
/** Transition kinds (brief §7): prism §7.1, beam §7.2, split §7.3, spectrum §7.4. */
const cut = (id, kind, beat, dur, a, b, extra = {}) => ({ id, kind, beat, dur, at: r6(beat - RUSH_STANDARD * dur), a, b, ...extra });
export const CUTS = [
  cut("T1", "prism", 2.0, 0.9, "TITLE", "H", { origin: "title" }),
  cut("T2", "beam", 10.0, 0.9, "H", "B", { accent: "emerald", dir: [1, -0.36] }),
  cut("T3", "split", 16.0, 0.84, "B", "C"),
  cut("T4", "beam", 22.0, 0.9, "C", "A", { accent: "amber", dir: [-1, -0.36] }),
  cut("T5", "spectrum", 28.0, 0.9, "A", "BU"),
  cut("T6", "split", 36.0, 0.84, "BU", "EM"),
  cut("T7", "prism", 41.0, 0.9, "EM", "E", { origin: "centre" }),
];
export const rushOf = (c) => r6(c.at + RUSH_STANDARD * c.dur);

/**
 * Reel time → shot time (shot t = reel t − from). `to` is the last reel second the segment is
 * used. H.from: H is filmed from its cold boot, the frame React commits the landing (the .stage
 * fade and the .rise copy at local 0), so the iris opens on a hero still switching on.
 */
export const SEGMENTS = {
  TITLE: { from: 0, to: r6(CUTS[0].at + CUTS[0].dur) },
  H: { shot: "H", from: q90(1.1), to: 10.65 },
  B: { shot: "B", from: q90(9.6), to: 16.6 },
  C: { shot: "C", from: q90(15.6), to: 22.65 },
  A: { shot: "A", from: q90(21.6), to: 28.65 },
  BU: { shot: "BU", from: q90(27.6), to: 36.6 },
  EM: { shot: "EM", from: q90(35.6), to: 41.65 },
  E: { shot: "E", from: q90(40.6), to: DURATION },
};

/**
 * Captions: on in 9:16 (social plays muted), off in 16:9. ≤ 4 words, all true (brief §6.2). `y` is
 * the pill's top in 9:16 output px, chosen from the shots' measured anchors so a pill sits in an
 * empty band of the phone layout and never on an input or a result (render.mjs --captions checks
 * every cue against the recorded rects). Where a swipe carries the page under a pill's band, the
 * cue is shown in two pieces either side of it. The brief's "⌘K COMMAND PALETTE" names a feature
 * the phone layout does not show (the search and its shortcut are hidden ≤ 820 px; the 9:16 cut
 * taps the real menu sheet instead), so that cue says what is on screen.
 */
export const CAPTIONS = [
  { text: "ONE LIGHT SOURCE", from: 3.2, to: 5.4, accent: "ink", y: 990 },
  { text: "FIVE TOOLS · ONE SYSTEM", from: 7.95, to: 9.4, accent: "ink", y: 688 },
  { text: "BIOMETRICS · SPECTRAL GAUGE", from: 10.5, to: 15.4, accent: "emerald", y: 252 },
  { text: "SAFE KEYBOARD PARSER", from: 16.6, to: 21.4, accent: "cyan", y: 447 },
  { text: "EXACT CALENDAR AGE", from: 22.6, to: 24.4, accent: "amber", y: 252 },
  { text: "EXACT CALENDAR AGE", from: 25.35, to: 27.4, accent: "amber", y: 252 },
  { text: "LIVE BALANCE TRACKING", from: 28.5, to: 30.95, accent: "crimson", y: 252 },
  { text: "LIVE BALANCE TRACKING", from: 32.35, to: 35.4, accent: "crimson", y: 944, flip: { at: T.buFix.at, accent: "emerald" } },
  { text: "EMI · PRINCIPAL VS INTEREST", from: 36.6, to: 38.1, accent: "amber", y: 252 },
  { text: "EMI · PRINCIPAL VS INTEREST", from: 38.95, to: 40.85, accent: "amber", y: 705 },
  { text: "ONE MENU · EVERY TOOL", from: 41.3, to: 43.1, accent: "ink", y: 1480 },
];
/** A caption pill rises with the app's .rise curve and leaves the same way. */
export const CAPTION_MS = 0.45;

export const TITLE = { word: "calc", kicker: "FIVE CALCULATORS · ONE PRISM" };
export const END_CARD = {
  word: "calc",
  kicker: "FIVE CALCULATORS · ONE PREMIUM INTERFACE",
  urls: ["prism-calculators.netlify.app", "github.com/AaronStark1/calculators"],
};
/** Every word the reel draws itself (checked by verify.mjs §11.6). */
export const DRAWN_WORDS = [TITLE.word, TITLE.kicker, END_CARD.word, END_CARD.kicker, ...END_CARD.urls, ...new Set(CAPTIONS.map((c) => c.text))];

/** Shot time for a reel time in a segment, and back. */
export const shotTime = (segment, reel) => r6(reel - SEGMENTS[segment].from);
export const reelTime = (segment, shot) => r6(shot + SEGMENTS[segment].from);
/** A segment's footage length: its reel span plus a few subframes of slack. */
export const shotDuration = (segment) => Math.round((SEGMENTS[segment].to - SEGMENTS[segment].from + 0.06) * 90) / 90;

/** Checks the edit's own rules (run by render.mjs before anything is drawn, and by verify.mjs). */
export function validateTimeline() {
  const problems = [];
  const onGrid = (t) => Math.abs(t * 90 - Math.round(t * 90)) < 1e-6;
  for (const [id, s] of Object.entries(SEGMENTS)) if (s.shot && !onGrid(s.from)) problems.push(`segment ${id} starts at ${s.from}, not a multiple of 1/90 s`);
  for (const [seg, list] of Object.entries(CLICKS)) for (const t of list) if (!onGrid(t) || !onGrid(t - PRESS_S)) problems.push(`click ${seg}@${t} is off the 1/90 s grid`);
  for (const [seg, list] of Object.entries(KEYS)) {
    for (const k of list) if (!onGrid(k.at)) problems.push(`key ${seg} ${k.key}@${k.at} is off the 1/90 s grid`);
    for (let i = 1; i < list.length; i++) if (list[i].at <= list[i - 1].at) problems.push(`keys in ${seg} out of order at ${list[i].at}`);
  }
  for (const c of CUTS) {
    const a = SEGMENTS[c.a], b = SEGMENTS[c.b];
    if (!a || !b) {
      problems.push(`cut ${c.id} names a missing segment`);
      continue;
    }
    if (a.to < c.at + c.dur - 1e-6) problems.push(`cut ${c.id}: ${c.a} ends at ${a.to}, before the cut ends (${(c.at + c.dur).toFixed(3)})`);
    if (b.from > c.at + 1e-6) problems.push(`cut ${c.id}: ${c.b} starts at ${b.from}, after the cut begins (${c.at.toFixed(3)})`);
    if (Math.abs(rushOf(c) - c.beat) > 1e-4) problems.push(`cut ${c.id}: rush at ${rushOf(c)}, not on its beat ${c.beat}`);
    if (Math.abs(c.beat / BAR - Math.round(c.beat / BAR)) > 1e-9 && c.id !== "T7") problems.push(`cut ${c.id}: its beat ${c.beat} is not a downbeat`);
  }
  for (const cap of CAPTIONS) {
    const words = cap.text.replace(/·/g, " ").split(/\s+/).filter(Boolean).length;
    if (words > 4) problems.push(`caption "${cap.text}" has ${words} words`);
  }
  for (let i = 1; i < CAPTIONS.length; i++) if (CAPTIONS[i].from < CAPTIONS[i - 1].to + CAPTION_MS - 1e-9) problems.push(`caption ${i} enters before caption ${i - 1} has left`);
  for (const cap of CAPTIONS) if (!(cap.y >= 220 && cap.y + 56 <= 1540)) problems.push(`caption "${cap.text}" at y ${cap.y} leaves the 9:16 safe zone`);
  return problems;
}
