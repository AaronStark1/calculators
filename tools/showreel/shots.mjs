/**
 * The 16:9 reel's shots: what capture.mjs films in the real app at 1600 × 900 (DSF 1.5), 180
 * subframes a second. Every time comes from timeline.mjs (reel seconds) and is converted to shot
 * time with `at(segment, reel)`: nothing is typed twice. `cursor` keys glide between targets (a
 * target resolves when its glide starts; "hold" stays put), `clicks` are releases (the button went
 * down PRESS_S before), `keys` are real key presses, `scrolls` are eased window scrolls, `gates`
 * hold a request, and `anchors` are element rects recorded every third subframe for the
 * compositor's camera, cursor and transitions. Structure after bookstore/tools/showreel/shots.mjs.
 *
 * Every shot after H is pre-rolled ≥ 2.2 s on its own route, so the .stage fade (1.8 s) and the
 * engine are settled before its first frame; H is filmed from the landing's cold boot.
 */
import { SEGMENTS, T, CLICKS, KEYS, shotTime, shotDuration } from "./timeline.mjs";
import { boot, centre, within, afterScroll } from "./lib/shot-helpers.mjs";

const at = (id, reel) => shotTime(id, reel);
const ats = (id, list) => (list ?? []).map((t) => at(id, t));
const keysFor = (id) => (KEYS[id] ?? []).map((k) => ({ at: at(id, k.at), key: k.key }));
/** A cursor key list in reel seconds → shot seconds. */
const path = (id, keys) => keys.map((k) => ({ ...k, at: at(id, k.at) }));
const button = (name) => (p) => p.getByRole("button", { name, exact: true });

/** The capture-side end card (brief §6.1 E): the hero copy and the nav fade, the prism stays. */
export const END_CARD_CSS = `
.copy, .nav { transition: opacity .7s cubic-bezier(.2,.7,.2,1); }
html.reel-endcard .copy, html.reel-endcard .nav { opacity: 0 !important; }
`;

const TOOL_ANCHORS = {
  calculateBtn: { sel: ".tool-actions .MuiButton-contained" },
};

export const SHOTS = {
  /**
   * Reel 1.10–10.65: the landing's cold boot (React commits it at virtual 300 ms; the .stage fade
   * and the .rise copy start on the shot's first frame). Arithmetic tab, copy, the cursor crosses
   * the stage toward the prism (the beam bends), an eased scroll into the showcase (the cards
   * reveal on the app's own IntersectionObserver), Biometrics hovered, Open → clicked. The click
   * navigates for real; HashRouter wraps navigation in startTransition, so the landing stays on
   * screen until BMICalculator's chunk arrives, and the chunk is held until H has left the screen
   * (released after filming, when verify() checks the BMI page mounted).
   */
  H: {
    path: "/#/",
    duration: shotDuration("H"),
    prepare: (ctx) => boot(ctx, ".copy", 0),
    gates: [{ name: "bmi-chunk", match: /\/assets\/BMICalculator-[\w-]+\.js$/ }],
    cursor: path("H", [
      { at: T.heroCursorIn, to: [300, 700] },
      { at: T.heroCursorIn + 0.1, to: "hold" },
      { at: 3.62, to: centre("#tab-1", 1, 2) },
      { at: 3.95, to: "hold" },
      { at: 4.62, to: centre("#copy", 0, 1) },
      { at: T.sweep[0], to: "hold" },
      { at: T.sweep[1], to: [1180, 330] },
      { at: 7.45, to: "hold" },
      // resolved against the scroll's landing position: the card is still rising when this glide starts
      { at: T.cardHover, to: afterScroll('.sc-card[data-index="0"]', 0.62, 0.42) },
      { at: 9.0, to: "hold" },
      { at: 9.4, to: centre('.sc-card[data-index="0"] .sc-link', -3, 1) },
      { at: 9.6, to: "hold" },
    ]),
    clicks: ats("H", CLICKS.H),
    scrolls: [{ at: at("H", T.scroll[0]), dur: T.scroll[1] - T.scroll[0], to: async (ctx) => (await ctx.docRect(".showcase-heading")).y - 54 }],
    anchors: { tab1: { sel: "#tab-1" }, link0: { sel: '.sc-card[data-index="0"] .sc-link' }, grid: { sel: ".showcase-grid" } },
    async verify(ctx, meta) {
      const ev = (k) => meta.events.filter((e) => e.k === k);
      const tab = ev("tab").find((e) => e.v === "Arithmetic");
      const copied = ev("copied").find((e) => e.v === true);
      const cards = ev("cards").map((e) => e.v);
      const hash = ev("hash").find((e) => e.v === "#/bmi");
      if (!tab || !copied || cards.at(-1) !== 5 || !hash) throw new Error(`H: tab ${tab?.t}, copied ${copied?.t}, cards ${cards}, hash ${hash?.t}`);
      const still = await ctx.js(() => ({ landing: !!document.querySelector(".wordmark"), fallback: !!document.querySelector(".route-fallback") }));
      if (!still.landing || still.fallback) throw new Error(`H: the landing left the screen before the gate opened: ${JSON.stringify(still)}`);
      // the navigation was real: release the chunk, and the BMI page mounts
      await ctx.release("bmi-chunk", "after filming");
      await ctx.until(() => document.querySelector(".tool-title")?.textContent === "Calculate Your BMI" && !!document.querySelector("#gl"), "the BMI page after Open →", 4);
      meta.marks.openNavigated = await ctx.js(() => ({ hash: location.hash, title: document.querySelector(".tool-title").textContent }));
      meta.marks.tab = tab.t;
      meta.marks.copied = copied.t;
      meta.marks.cards = ev("cards").map((e) => [e.v, e.t]);
    },
  },

  /** Reel 9.60–16.60: /bmi. Title hover (chromatic split), 70 kg / 175 cm, Calculate BMI → 22.9, the pip glides. */
  B: {
    path: "/#/bmi",
    duration: shotDuration("B"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    cursor: path("B", [
      { at: 10.45, to: [1180, 760] },
      { at: 10.55, to: "hold" },
      { at: T.bTitleHover[0], to: within(".tool-title", 0.62, 0.55) },
      { at: T.bTitleHover[1], to: "hold" },
      { at: 11.72, to: within("#bmi-weight", 0.35, 0.5) },
      { at: 11.95, to: "hold" },
      { at: 12.4, to: centre(button("Calculate BMI"), -8, 2) },
      { at: T.bSweep[0], to: "hold" },
      { at: 15.0, to: [1260, 520] },
      { at: T.bSweep[1], to: [1120, 660] },
    ]),
    clicks: ats("B", CLICKS.B),
    keys: keysFor("B"),
    anchors: { ...TOOL_ANCHORS, weight: { sel: "#bmi-weight" }, height: { sel: "#bmi-height" }, bmiValue: { sel: ".bmi-value" } },
    async verify(ctx, meta) {
      const bmi = meta.events.find((e) => e.k === "bmi" && e.v === "22.9");
      const st = meta.events.find((e) => e.k === "status" && /Normal weight/.test(e.v ?? ""));
      if (!bmi || !st) throw new Error(`B: ${JSON.stringify(meta.events.filter((e) => e.k === "bmi" || e.k === "status"))}`);
      meta.marks.result = bmi.t;
      meta.marks.pipIn = meta.starts.find((s) => s.name === "pip-in")?.t ?? null;
      meta.marks.titleHover = meta.starts.find((s) => s.kind === "transition" && s.name === "text-shadow" && /tool-title/.test(s.cls))?.t ?? null;
    },
  },

  /** Reel 15.60–22.65: /calculator. (12.5+7)*4-18/3 typed on the real keyboard listener, Enter → 72, a title hover. */
  C: {
    path: "/#/calculator",
    duration: shotDuration("C"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    keys: keysFor("C"),
    cursor: path("C", [
      { at: 20.6, to: [1180, 720] },
      { at: 20.7, to: "hold" },
      { at: T.cTitleHover[0], to: within(".tool-title", 0.5, 0.55) },
      { at: T.cTitleHover[1], to: "hold" },
      { at: 22.55, to: [1240, 420] },
    ]),
    anchors: { calcValue: { sel: ".calc-value" }, calcHistory: { sel: ".calc-history" } },
    async verify(ctx, meta) {
      const v = meta.events.filter((e) => e.k === "calc").at(-1), h = meta.events.filter((e) => e.k === "history").at(-1);
      if (v?.v !== "72" || h?.v !== "(12.5+7)×4−18÷3 =") throw new Error(`C ended on ${v?.v} / ${h?.v}`);
      meta.marks.result = v.t;
    },
  },

  /** Reel 21.60–28.65: /age. Aaron, 14 03 1998 typed into the date field, Calculate age → 28 yrs, 8 mo, 13 d. */
  A: {
    path: "/#/age",
    duration: shotDuration("A"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    cursor: path("A", [
      { at: 22.3, to: [300, 770] },
      { at: 22.38, to: "hold" },
      { at: 22.55, to: within("#age-name", 0.32, 0.5) },
      { at: 23.45, to: "hold" },
      { at: 24.4, to: centre(button("Calculate age"), -6, 2) },
      { at: 24.75, to: "hold" },
      { at: 25.7, to: within(".panel", 0.62, 0.78) },
      { at: 26.05, to: "hold" },
      { at: T.aTitleHover[0], to: within(".tool-title", 0.42, 0.55) },
      { at: T.aTitleHover[1], to: "hold" },
      { at: 28.5, to: [1310, 790] },
    ]),
    clicks: ats("A", CLICKS.A),
    keys: keysFor("A"),
    anchors: { ...TOOL_ANCHORS, name: { sel: "#age-name" }, dob: { sel: "#age-dob" }, panel: { sel: ".panel" }, ageLine: { sel: ".age-line" }, rows: { sel: ".rows" } },
    async verify(ctx, meta) {
      const age = meta.events.filter((e) => e.k === "age").at(-1);
      if (age?.v !== "Hi Aaron, you are 28 yrs, 8 mo, 13 d old") throw new Error(`A: ${age?.v}`);
      const rows = await ctx.js(() => [...document.querySelectorAll(".rows .row dd")].map((d) => d.textContent));
      if (rows.join("|") !== "10,485|Saturday|in 107 days") throw new Error(`A rows: ${rows}`);
      meta.marks.result = age.t;
      meta.marks.rows = rows;
    },
  },

  /** Reel 27.60–36.60: /budget from its real NamePrompt. Aaron → Let’s go → the dashboard; −₹3,000 → ₹21,000. */
  BU: {
    path: "/#/budget",
    duration: shotDuration("BU"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    cursor: path("BU", [
      { at: 28.1, to: [1160, 770] },
      { at: 28.2, to: "hold" },
      { at: 29.12, to: centre(button("Let’s go"), -6, 2) },
      { at: 29.4, to: "hold" },
      { at: 29.8, to: within("#budget-income", 0.38, 0.5) },
      { at: 30.05, to: "hold" },
      { at: 30.9, to: within("#budget-income", 0.92, 1.9) },
      { at: 32.7, to: "hold" },
      { at: 33.02, to: within("#budget-other", 0.4, 0.5) },
      { at: 33.6, to: "hold" },
      { at: 34.7, to: within(".panel .figure", 1.25, 0.55) },
    ]),
    clicks: ats("BU", CLICKS.BU),
    keys: keysFor("BU"),
    anchors: { ...TOOL_ANCHORS, budgetName: { sel: "#budget-name" }, income: { sel: "#budget-income" }, other: { sel: "#budget-other" }, panel: { sel: ".panel" }, note: { sel: ".figure-note" } },
    async verify(ctx, meta) {
      const figs = meta.events.filter((e) => e.k === "figure");
      const over = figs.find((e) => e.v === "−₹3,000");
      const fixed = figs.filter((e) => e.v === "₹21,000").at(-1);
      const notes = meta.events.filter((e) => e.k === "note").map((e) => e.v);
      if (!over || !fixed || !notes.includes("Over budget by ₹3,000") || !notes.includes("Saving 42% of your income")) throw new Error(`BU: ${figs.map((e) => e.v).join(" ")}`);
      const dash = meta.events.find((e) => e.k === "title" && e.v === "Hi, Aaron.");
      meta.marks.dashboard = dash?.t ?? null;
      meta.marks.over = over.t;
      meta.marks.fixed = fixed.t;
      meta.marks.firstFix = figs.find((e) => e.t > over.t)?.t ?? null;
    },
  },

  /** Reel 35.60–41.65: /emi. A title hover, 500000 / 8.5 / 5, Calculate EMI → ₹10,258.27 and the 81.2 % / 18.8 % bar. */
  EM: {
    path: "/#/emi",
    duration: shotDuration("EM"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    cursor: path("EM", [
      { at: 36.2, to: [1200, 770] },
      { at: 36.3, to: "hold" },
      { at: T.emTitleHover[0], to: within(".tool-title", 0.5, 0.55) },
      { at: T.emTitleHover[1] - 0.05, to: "hold" },
      { at: 37.32, to: within("#emi-amount", 0.3, 0.5) },
      { at: 37.55, to: "hold" },
      { at: 38.15, to: centre(button("Calculate EMI"), -6, 2) },
      { at: 38.45, to: "hold" },
      { at: 39.5, to: [1250, 640] },
      { at: 40.5, to: [1190, 720] },
    ]),
    clicks: ats("EM", CLICKS.EM),
    keys: keysFor("EM"),
    anchors: { ...TOOL_ANCHORS, amount: { sel: "#emi-amount" }, rate: { sel: "#emi-rate" }, tenure: { sel: "#emi-tenure" }, rows: { sel: ".rows" }, legend: { sel: ".ratio-legend" } },
    async verify(ctx, meta) {
      const fig = meta.events.filter((e) => e.k === "figure").at(-1);
      const legend = meta.events.filter((e) => e.k === "legend").at(-1);
      const rows = await ctx.js(() => [...document.querySelectorAll(".rows .row dd")].map((d) => d.textContent));
      if (fig?.v !== "₹10,258.27" || !/Principal 81\.2%\s*Interest 18\.8%/.test(legend?.v ?? "") || rows.join("|") !== "₹6,15,496.20|₹1,15,496.20") throw new Error(`EM: ${fig?.v} / ${legend?.v} / ${rows}`);
      meta.marks.result = fig.t;
    },
  },

  /**
   * Reel 40.60–48.00: the landing hero, pre-rolled 13 s so the app's own idle virtual pointer (an 18 s
   * circle) sweeps the beam through its rest position across the end card. No mouse moves in this
   * shot: Meta+k opens the palette, ArrowDown steps, "emi" filters, Escape closes; then a capture-side
   * class fades the hero copy and the nav (END_CARD_CSS) and the reel draws the end card over the
   * real prism.
   */
  E: {
    path: "/#/",
    duration: shotDuration("E"),
    css: END_CARD_CSS,
    prepare: (ctx) => boot(ctx, ".copy", 13.0),
    keys: keysFor("E"),
    events: [{ at: at("E", T.endFade), run: (ctx) => ctx.js(() => document.documentElement.classList.add("reel-endcard")) }],
    async verify(ctx, meta) {
      const open = meta.events.find((e) => e.k === "palette" && e.v === true);
      const closed = meta.events.find((e) => e.k === "palette" && e.v === false && e.was === true);
      const items = meta.events.filter((e) => e.k === "items" && e.v === "EMI");
      const faded = await ctx.js(() => [getComputedStyle(document.querySelector(".copy")).opacity, getComputedStyle(document.querySelector(".nav")).opacity]);
      if (!open || !closed || !items.length || faded.some((o) => Number(o) !== 0)) throw new Error(`E: open ${open?.t}, closed ${closed?.t}, items ${items.length}, faded ${faded}`);
      meta.marks.paletteOpen = open.t;
      meta.marks.paletteClosed = closed.t;
    },
  },
};
