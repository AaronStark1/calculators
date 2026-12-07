/**
 * The 9:16 cut's shots: the same timeline.mjs (and the same WAV) filmed on the app's real phone
 * layout, 432 × 768 at DSF 3 with touch input (isMobile, hasTouch), 90 subframes a second
 * (structure after pet_shop/tools/showreel/shots-vertical.mjs). 432 < 820 (MOBILE_BREAKPOINT), so
 * the app composes itself for the phone: the copy stacked with the prism laid out beneath it, the
 * .menu sheet instead of the links and the search, a single-column showcase, stacked tool columns.
 *
 * Only the input changes. Every press is a tap (CDP touch: touchStart / touchEnd, a real click) at
 * the same reel time as the 16:9 cut's click or key, so the one score fits both cuts (a tap that
 * stands in for a keystroke is held only KEY_TAP_S, so the touch and the app's response both sit
 * within one 30 fps frame of the key tick; a tap for a click is held PRESS_S like the click): the
 * calculator's expression is tapped on its keypad (no hardware keyboard on a phone), the fields
 * are tapped and typed into, the showcase and the budget dashboard are scrolled under a drawn
 * finger (window scroll, eased), and the ⌘K palette (hidden at this width with the search) is
 * replaced by the real mobile .menu sheet. Hover-only effects ([data-prism]:hover, .sc-card:hover)
 * correctly never appear on touch.
 */
import { SEGMENTS, T, CLICKS, KEYS, q90, shotTime, shotDuration } from "./timeline.mjs";
import { boot, centre, within, afterScroll } from "./lib/shot-helpers.mjs";
import { END_CARD_CSS } from "./shots.mjs";

const at = (id, reel) => shotTime(id, reel);
const keysFor = (id, filter = () => true) => (KEYS[id] ?? []).filter(filter).map((k) => ({ at: at(id, k.at), key: k.key }));
const button = (name) => (p) => p.getByRole("button", { name, exact: true });
/**
 * Taps: the finger lands on each target just before its press (a finger has no path) and lifts
 * with it. `list` is [reel release time, target, hold?]; the press goes down `hold` (default
 * PRESS_S) before the release.
 */
const taps = (id, list) => ({
  cursor: list.flatMap(([reel, to]) => [{ at: at(id, reel - 0.14), to, jump: true }, { at: at(id, reel + 0.12), to: "hold" }]),
  clicks: list.map(([reel, , hold]) => (hold ? { at: at(id, reel), hold } : at(id, reel))),
});
/**
 * A tap standing in for a 16:9 keystroke (the keypad, the menu): the score ticks at the key time,
 * where the 16:9 key acts at once. Down 2/90 s before it and up on it, the touch is 22 ms from the
 * tick and the app's response (on the release) lands on it.
 */
const KEY_TAP_S = 2 / 90;
const merge = (...parts) => ({ cursor: parts.flatMap((p) => p.cursor ?? []), clicks: parts.flatMap((p) => p.clicks ?? []) });

/** The calculator's keypad (Calculator.tsx KEYS): which button each typed character is. */
const KEYPAD_LABEL = { "(": "Open parenthesis", ")": "Close parenthesis", "%": "Modulo", "/": "Divide", "*": "Multiply", "-": "Minus", "+": "Plus", ".": "Decimal point", Enter: "Equals" };
const keypadButton = (key) => (p) => (KEYPAD_LABEL[key] ? p.getByRole("button", { name: KEYPAD_LABEL[key], exact: true }) : p.locator(".keypad button", { hasText: new RegExp(`^${key}$`) }));

export const SHOTS = {
  /** Reel 1.10–10.65: the landing's cold boot on the phone; Arithmetic tab, copy, a swipe into the showcase, Open →. */
  H: {
    path: "/#/",
    duration: shotDuration("H"),
    prepare: (ctx) => boot(ctx, ".copy", 0),
    gates: [{ name: "bmi-chunk", match: /\/assets\/BMICalculator-[\w-]+\.js$/ }],
    ...taps("H", [
      [CLICKS.H[0], centre("#tab-1", 0, 1)],
      [CLICKS.H[1], centre("#copy")],
      [CLICKS.H[2], afterScroll('.sc-card[data-index="0"] .sc-link', 0.5, 0.5)],
    ]),
    scrolls: [{ at: at("H", T.scroll[0]), dur: T.scroll[1] - T.scroll[0], to: async (ctx) => (await ctx.docRect(".showcase-heading")).y - 110, finger: [300, 560, 330] }],
    anchors: { tab1: { sel: "#tab-1" }, link0: { sel: '.sc-card[data-index="0"] .sc-link' }, copy: { sel: ".copy" } },
    async verify(ctx, meta) {
      const ev = (k) => meta.events.filter((e) => e.k === k);
      const tab = ev("tab").find((e) => e.v === "Arithmetic");
      const copied = ev("copied").find((e) => e.v === true);
      const hash = ev("hash").find((e) => e.v === "#/bmi");
      if (!tab || !copied || !hash) throw new Error(`H (9:16): tab ${tab?.t}, copied ${copied?.t}, hash ${hash?.t}`);
      await ctx.release("bmi-chunk", "after filming");
      await ctx.until(() => document.querySelector(".tool-title")?.textContent === "Calculate Your BMI" && !!document.querySelector("#gl"), "the BMI page after Open →", 4);
      meta.marks.openNavigated = await ctx.js(() => location.hash);
      meta.marks.cards = ev("cards").map((e) => [e.v, e.t]);
    },
  },

  /** Reel 9.60–16.60: /bmi. Tap the weight field, 70 / 175, tap Calculate BMI → 22.9 and the pip. */
  B: {
    path: "/#/bmi",
    duration: shotDuration("B"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    ...taps("B", [[CLICKS.B[0], within("#bmi-weight", 0.4, 0.5)], [CLICKS.B[1], centre(button("Calculate BMI"))]]),
    keys: keysFor("B"),
    anchors: { calculateBtn: { sel: ".tool-actions .MuiButton-contained" }, weight: { sel: "#bmi-weight" }, height: { sel: "#bmi-height" }, bmiValue: { sel: ".bmi-value" } },
    async verify(ctx, meta) {
      if (!meta.events.some((e) => e.k === "bmi" && e.v === "22.9")) throw new Error("B (9:16): no 22.9");
    },
  },

  /** Reel 15.60–22.65: /calculator. (12.5+7)*4-18/3 tapped on the keypad, = → 72. */
  C: {
    path: "/#/calculator",
    duration: shotDuration("C"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    ...taps("C", KEYS.C.map((k) => [k.at, centre(keypadButton(k.key)), KEY_TAP_S])),
    anchors: { calcValue: { sel: ".calc-value" }, calcHistory: { sel: ".calc-history" } },
    async verify(ctx, meta) {
      const v = meta.events.filter((e) => e.k === "calc").at(-1), h = meta.events.filter((e) => e.k === "history").at(-1);
      if (v?.v !== "72" || h?.v !== "(12.5+7)×4−18÷3 =") throw new Error(`C (9:16) ended on ${v?.v} / ${h?.v}`);
    },
  },

  /** Reel 21.60–28.65: /age. Tap the name, Aaron, the date 14 03 1998, tap Calculate age. */
  A: {
    path: "/#/age",
    duration: shotDuration("A"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    ...taps("A", [[CLICKS.A[0], within("#age-name", 0.35, 0.5)], [CLICKS.A[1], centre(button("Calculate age"))]]),
    keys: keysFor("A"),
    anchors: { calculateBtn: { sel: ".tool-actions .MuiButton-contained" }, name: { sel: "#age-name" }, dob: { sel: "#age-dob" }, panel: { sel: ".panel" }, ageLine: { sel: ".age-line" } },
    async verify(ctx, meta) {
      const age = meta.events.filter((e) => e.k === "age").at(-1);
      if (age?.v !== "Hi Aaron, you are 28 yrs, 8 mo, 13 d old") throw new Error(`A (9:16): ${age?.v}`);
    },
  },

  /**
   * Reel 27.60–36.60: /budget from its real NamePrompt. On the phone the balance panel stacks under
   * the form, so the page is swiped down while the expenses are typed: Other Expenses and the
   * balance are on screen together for −₹3,000 → ₹21,000.
   */
  BU: {
    path: "/#/budget",
    duration: shotDuration("BU"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    ...taps("BU", [
      [CLICKS.BU[0], centre(button("Let’s go"))],
      [CLICKS.BU[1], within("#budget-income", 0.4, 0.5)],
      [CLICKS.BU[2], afterScroll("#budget-other", 0.4, 0.5)],
    ]),
    keys: keysFor("BU"),
    scrolls: [{ at: at("BU", 31.15), dur: 1.0, to: async (ctx) => { const o = await ctx.docRect("#budget-other"); const f = await ctx.docRect(".panel .figure"); return Math.max(0, Math.min(o.y - 150, f.y + f.h - 500)); }, finger: [330, 600, 300] }],
    anchors: { calculateBtn: { sel: ".tool-actions .MuiButton-contained" }, budgetName: { sel: "#budget-name" }, income: { sel: "#budget-income" }, other: { sel: "#budget-other" }, panel: { sel: ".panel" }, note: { sel: ".figure-note" } },
    async verify(ctx, meta) {
      const figs = meta.events.filter((e) => e.k === "figure").map((e) => e.v);
      if (!figs.includes("−₹3,000") || figs.at(-1) !== "₹21,000") throw new Error(`BU (9:16): ${figs.join(" ")}`);
      const vis = await ctx.js(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect();
        return { other: [r("#budget-other").top, r("#budget-other").bottom], figure: [r(".panel .figure").top, r(".panel .figure").bottom] };
      });
      if (vis.other[0] < 0 || vis.figure[1] > 768) throw new Error(`BU (9:16): Other Expenses or the balance off screen ${JSON.stringify(vis)}`);
      meta.marks.visible = vis;
    },
  },

  /** Reel 35.60–41.65: /emi. Tap the amount, 500000 / 8.5 / 5, tap Calculate EMI → ₹10,258.27 and the bar. */
  EM: {
    path: "/#/emi",
    duration: shotDuration("EM"),
    prepare: (ctx) => boot(ctx, ".glass-card"),
    ...taps("EM", [[CLICKS.EM[0], within("#emi-amount", 0.35, 0.5)], [CLICKS.EM[1], centre(button("Calculate EMI"))]]),
    keys: keysFor("EM"),
    // straight after the result (38.26): by 38.80 the figure and the principal / interest bar are both on screen
    scrolls: [{ at: at("EM", 38.3), dur: 0.45, to: async (ctx) => ctx.js(() => document.documentElement.scrollHeight - window.innerHeight), finger: [330, 610, 220] }],
    anchors: { calculateBtn: { sel: ".tool-actions .MuiButton-contained" }, amount: { sel: "#emi-amount" }, rows: { sel: ".rows" }, legend: { sel: ".ratio-legend" } },
    async verify(ctx, meta) {
      const fig = meta.events.filter((e) => e.k === "figure").at(-1);
      if (fig?.v !== "₹10,258.27") throw new Error(`EM (9:16): ${fig?.v}`);
    },
  },

  /**
   * Reel 40.60–48.00: the landing on the phone, pre-rolled as the 16:9 E. The ⌘K palette has no
   * trigger at this width (.search is hidden ≤ 820 px), so the real mobile .menu sheet is tapped
   * open (41.10) and closed (43.00); then the same capture-side class fades the copy and the nav for
   * the end card.
   */
  E: {
    path: "/#/",
    duration: shotDuration("E"),
    css: END_CARD_CSS,
    prepare: (ctx) => boot(ctx, ".copy", 13.0),
    ...taps("E", [[q90(T.palette), centre(".menu"), KEY_TAP_S], [q90(T.paletteClose), centre((p) => p.getByRole("button", { name: "Close menu" })), KEY_TAP_S]]),
    events: [{ at: at("E", T.endFade), run: (ctx) => ctx.js(() => document.documentElement.classList.add("reel-endcard")) }],
    anchors: { sheetPaper: { sel: ".MuiDrawer-paper" }, menuBtn: { sel: ".menu" } },
    async verify(ctx, meta) {
      const open = meta.events.find((e) => e.k === "sheet" && e.v === true);
      const closed = meta.events.find((e) => e.k === "sheet" && e.v === false && e.was === true);
      if (!open || !closed) throw new Error(`E (9:16): sheet open ${open?.t}, closed ${closed?.t}`);
      meta.marks.sheetOpen = open.t;
      meta.marks.sheetClosed = closed.t;
    },
  },
};
void SEGMENTS;
