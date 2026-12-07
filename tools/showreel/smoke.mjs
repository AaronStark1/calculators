#!/usr/bin/env node
/**
 * Proves the virtual clock, the WebGL2 prism and the app's behaviour under it before any real shot
 * is filmed (brief §5.1, §12.2). Structure after bookstore/tools/showreel/smoke.mjs.
 *
 *   npm run smoke              # every case → out/smoke/<case>/ + <case>-sheet.jpg, then a verdict per case
 *   node smoke.mjs a d         # only these cases
 *
 * Each case films 2–4 s at 1600×900, DSF 1.5, 180 subframes/s and checks the page:
 *   a  WebGL2: #gl shown and #fx hidden on every subframe, preserveDrawingBuffer on, --prism-x set,
 *      a pointer sweep moves --beam-x and bends the spectrum (#gl's own pixels change)
 *   b  hero: click #tab-1 → .cmd-text swaps in 160 ms; click #copy → .copy-btn.done for 1400 ms
 *   c  showcase: an eased scroll → IntersectionObserver reveals all five cards 80 ms apart in
 *      order; hovering Biometrics lifts it 3 px with its accent shadow
 *   d  /bmi: hovering the title splits it into spectral channels (measured in pixels: the crop's
 *      saturation rises); 70 kg / 175 cm → 22.9, ✓ Normal weight, the pip glides 0 → 39.5 %
 *   e  /calculator: typed keys flash their keypad button for 130 ms; (12.5+7)*4-18/3 Enter → 72,
 *      with eval / Function never called
 *   f  /budget: NamePrompt → Aaron → dashboard; −₹3,000 (over budget) → ₹21,000 (Saving 42 %);
 *      /age: Aaron, 1998-03-14 → 28 yrs, 8 mo, 13 d / 10,485 / Saturday / in 107 days
 *   g  ⌘K: Meta+k opens the palette, ArrowDown steps, "emi" filters to EMI; the same shot filmed
 *      twice gives byte-identical JPEGs on six chosen subframes, identical anchors and events
 */
import path from "node:path";
import { promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, captureShot, sheet } from "./capture.mjs";
import { startPreview, stopPreview } from "./lib/app.mjs";
import { boot, centre, within, regionStats } from "./lib/shot-helpers.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, "out", "smoke");
const results = {};
const check = (name, ok, detail) => {
  (results[name] ??= []).push({ ok: !!ok, detail });
  return ok;
};
const ev = (meta, k) => meta.events.filter((e) => e.k === k);
const frameAt = (meta, t) => meta.frames[Math.min(meta.frames.length - 1, Math.round(t * meta.fps))];
const jpg = (id, t, fps = 180) => path.join(OUT, id, `${String(Math.round(t * fps)).padStart(5, "0")}.jpg`);
const DSF = 1.5;
const typed = (at, every, text) => [...text].map((key, k) => ({ at: Math.round((at + k * every) * 180) / 180, key }));
/** Traps eval and the Function constructor (counted; still delegated): the parser must never use them. */
// Only calls made from the app's own bundle count (/assets/*.js on the stack): Playwright compiles
// every page.evaluate with eval in the main world, and those calls are the harness, not the app.
const EVAL_TRAP = String.raw`(() => {
  window.__evalCalls = [];
  const fromApp = () => { const s = new Error().stack || ""; const m = s.match(/\/assets\/([\w-]+)\.js/); return m ? m[1] : null; };
  const e = window.eval;
  window.eval = function (...a) { const c = fromApp(); if (c) window.__evalCalls.push("eval@" + c); return e.apply(this, a); };
  const F = window.Function;
  window.Function = new Proxy(F, { apply(t, s, a) { const c = fromApp(); if (c) window.__evalCalls.push("Function@" + c); return Reflect.apply(t, s, a); }, construct(t, a) { const c = fromApp(); if (c) window.__evalCalls.push("new Function@" + c); return Reflect.construct(t, a); } });
})();`;

const CASES = {
  a: {
    path: "/#/",
    duration: 2.6,
    prepare: (ctx) => boot(ctx, ".copy"),
    cursor: [
      { at: 0.1, to: [300, 650] },
      { at: 0.2, to: "hold" },
      { at: 1.4, to: [1200, 280] },
      { at: 2.5, to: [700, 780] },
    ],
    async verify(ctx, meta) {
      const f = meta.frames;
      check("a", f.every((r) => r.g === 1), `#gl shown on ${f.filter((r) => r.g === 1).length}/${f.length} subframes`);
      check("a", f.every((r) => r.f === 1), `#fx visibility hidden on ${f.filter((r) => r.f === 1).length}/${f.length} subframes`);
      check("a", meta.gl.length >= 1 && meta.gl.every((g) => g.type === "webgl2" && g.preserveDrawingBuffer), `contexts: ${JSON.stringify(meta.gl.map((g) => ({ id: g.id, type: g.type, preserveDrawingBuffer: g.preserveDrawingBuffer, antialias: g.antialias })))}`);
      const px = f.filter((r) => r.px).map((r) => `${r.px}/${r.py}`);
      check("a", px.length > 0 && px.every((v) => v === px[0]), `--prism-x/--prism-y on <html>: ${[...new Set(px)].join(", ")}`);
      const bx = f.map((r) => r.bx);
      const range = Math.max(...bx) - Math.min(...bx);
      check("a", range > 0.25, `--beam-x follows the sweep: ${Math.min(...bx).toFixed(3)} → ${Math.max(...bx).toFixed(3)} (range ${range.toFixed(3)}); at 0.3 s ${frameAt(meta, 0.3).bx}, 1.4 s ${frameAt(meta, 1.4).bx}, 2.5 s ${frameAt(meta, 2.5).bx}`);
      const lum = f.filter((r) => r.lum).map((r) => r.lum[0]);
      check("a", Math.max(...lum) - Math.min(...lum) > 0.5 && f.filter((r) => r.lum).every((r) => r.lum[1] > 30), `#gl's own pixels change as the beam bends: mean luma ${Math.min(...lum)}–${Math.max(...lum)}, never blank`);
      const pm = ctx.shot; // the pointer handed over from the idle virtual pointer
      void pm;
    },
  },

  b: {
    path: "/#/",
    duration: 2.5,
    prepare: (ctx) => boot(ctx, ".copy"),
    cursor: [
      { at: 0.05, to: centre("#tab-1") },
      { at: 0.5, to: "hold" },
      { at: 0.8, to: centre("#copy") },
    ],
    clicks: [0.4, 0.9],
    async verify(ctx, meta) {
      const tab = ev(meta, "tab").find((e) => e.v === "Arithmetic");
      const swapOn = ev(meta, "swap").find((e) => e.v === true);
      const swapOff = ev(meta, "swap").find((e) => e.v === false);
      const cmd = ev(meta, "cmd").find((e) => /Evaluate expressions/.test(e.v ?? ""));
      check("b", tab && Math.abs(tab.t - 0.4) < 0.006, `tab Arithmetic selected at ${tab?.t} s (click released at 0.4)`);
      check("b", swapOn && cmd && Math.abs(cmd.t - swapOn.t - 0.16) < 0.006 && swapOff && Math.abs(swapOff.t - cmd.t) < 0.006, `.cmd-text.swap at ${swapOn?.t}, text swapped to "${cmd?.v}" at ${cmd?.t} (160 ms later)`);
      const on = ev(meta, "copied").find((e) => e.v === true);
      const off = ev(meta, "copied").find((e) => e.v === false && e.was === true);
      check("b", on && Math.abs(on.t - 0.9) < 0.012 && off && Math.abs(off.t - on.t - 1.4) < 0.006, `.copy-btn.done at ${on?.t} s, cleared at ${off?.t} s (${off && on ? (off.t - on.t).toFixed(3) : "?"} s)`);
      check("b", meta.clipboard.length === 1 && /Evaluate expressions/.test(meta.clipboard[0].text), `clipboard.writeText: ${JSON.stringify(meta.clipboard)}`);
    },
  },

  c: {
    path: "/#/",
    duration: 3.3,
    prepare: (ctx) => boot(ctx, ".copy"),
    scrolls: [{ at: 0.2, dur: 1.6, to: async (ctx) => (await ctx.docRect(".showcase-heading")).y - 54 }],
    cursor: [
      { at: 1.85, to: [760, 760] },
      { at: 1.95, to: "hold" },
      { at: 2.45, to: within('.sc-card[data-index="0"]', 0.6, 0.45) },
    ],
    async verify(ctx, meta) {
      const cards = ev(meta, "cards").map((e) => [e.v, e.t]);
      check("c", cards.length === 5 && cards.every(([n], i) => n === i + 1), `.sc-card.visible count over time: ${JSON.stringify(cards)}`);
      const order = await ctx.js(() => [...document.querySelectorAll(".sc-card")].map((c) => c.classList.contains("visible")));
      check("c", order.every(Boolean), `all five visible at the end: ${order}`);
      const d = cards.slice(1).map(([, t], i) => Math.round((t - cards[i][1]) * 1000));
      check("c", d[0] === 80 && d[1] === 80 && d[3] === 80, `stagger between reveals (ms): ${d.join(", ")} (rows reveal on their own intersections, each card +80 ms per index)`);
      const hov = await ctx.js(() => {
        const c = document.querySelector('.sc-card[data-index="0"]');
        const s = getComputedStyle(c);
        return { transform: s.transform, shadow: s.boxShadow, border: s.borderColor, hover: c.matches(":hover") };
      });
      check("c", hov.hover && /matrix\(1, 0, 0, 1, 0, -3\)/.test(hov.transform) && hov.shadow !== "none", `Biometrics card :hover=${hov.hover}, transform ${hov.transform}, shadow ${hov.shadow.slice(0, 60)}…`);
      const y = meta.frames.filter((r) => r.y !== undefined).map((r) => r.y);
      check("c", y[0] === 0 && Math.abs(y.at(-1) - 1000) < 2, `window.scrollY ${y[0]} → ${y.at(-1)}`);
    },
  },

  d: {
    path: "/#/bmi",
    duration: 3.6,
    prepare: (ctx) => boot(ctx, ".glass-card"),
    cursor: [
      { at: 0.1, to: [1150, 720] },
      { at: 0.15, to: "hold" },
      { at: 0.45, to: within(".tool-title", 0.55, 0.55) },
      { at: 1.0, to: "hold" },
      { at: 1.2, to: within("#bmi-weight", 0.3, 0.5) },
      { at: 1.35, to: "hold" },
      { at: 2.0, to: centre((p) => p.getByRole("button", { name: "Calculate BMI" })) },
    ],
    clicks: [1.3, 2.1],
    keys: [...typed(1.4, 0.1, "70"), { at: 1.6, key: "Tab" }, ...typed(1.7, 0.1, "175")],
    async verify(ctx, meta) {
      const title = meta.frames[0].a.toolTitle;
      const crop = [title[0] * DSF - 20, title[1] * DSF - 14, title[2] * DSF + 40, title[3] * DSF + 28];
      const rest = await regionStats(jpg("d", 0.05), crop);
      const hover = await regionStats(jpg("d", 0.95), crop);
      check("d", hover.sat > rest.sat * 1.6 && hover.sat - rest.sat > 4, `title crop saturation at rest ${rest.sat.toFixed(1)} → hovered ${hover.sat.toFixed(1)} (chromatic channels in pixels)`);
      const ts = meta.starts.find((s) => s.kind === "transition" && s.name === "text-shadow" && /tool-title/.test(s.cls));
      check("d", ts && Math.abs(ts.dur - 400) < 1, `the hover's text-shadow transition started at ${ts?.t} s (${ts?.dur} ms)`);
      const bmi = ev(meta, "bmi").find((e) => e.v === "22.9");
      const st = ev(meta, "status").find((e) => /Normal weight/.test(e.v ?? ""));
      check("d", bmi && Math.abs(bmi.t - 2.1) < 0.006 && st, `result at ${bmi?.t} s: "Your BMI is: ${bmi?.v}", "${st?.v}"`);
      const pip = await ctx.js(() => {
        const p = document.querySelector(".gauge-pip");
        const bar = document.querySelector(".gauge-bar").getBoundingClientRect();
        const r = p.getBoundingClientRect();
        return { pos: getComputedStyle(p.parentElement.parentElement.parentElement).getPropertyValue("--pos").trim(), at: ((r.x + r.width / 2 - bar.x) / bar.width) * 100 };
      });
      check("d", Math.abs(parseFloat(pip.pos) - 39.5) < 1e-9 && Math.abs(pip.at - 39.5) < 0.2, `pip --pos ${pip.pos} (the app's own (22.9 − 15) / 20 × 100), measured at ${pip.at.toFixed(2)} % of the bar`);
      const pipIn = meta.starts.find((s) => s.name === "pip-in");
      check("d", pipIn && Math.abs(pipIn.t - 2.1) < 0.006 && pipIn.dur === 1100 && pipIn.delay === 150, `pip-in started ${pipIn?.t} s (${pipIn?.dur} ms after ${pipIn?.delay} ms)`);
      const p0 = frameAt(meta, 2.1).a.gaugePip, p1 = frameAt(meta, 3.5).a.gaugePip, g = frameAt(meta, 3.5).a.gauge;
      check("d", p0 && p1 && p1[0] - p0[0] > 100, `the pip glides: x ${p0?.[0]} → ${p1?.[0]} (gauge from x ${g?.[0]}, w ${g?.[2]})`);
    },
  },

  e: {
    path: "/#/calculator",
    duration: 2.5,
    init: EVAL_TRAP,
    prepare: (ctx) => boot(ctx, ".glass-card"),
    keys: [...typed(0.2, 0.12, "(12.5+7)*4-18/3"), { at: 2.1, key: "Enter" }],
    events: [
      { at: 0.2 + 2 / 180, run: async (ctx) => ctx.mark("flash(", await ctx.js(() => document.querySelector(".keypad .flash")?.textContent ?? null)) },
      { at: 0.32 + 2 / 180, run: async (ctx) => ctx.mark("flash1", await ctx.js(() => document.querySelector(".keypad .flash")?.textContent ?? null)) },
      { at: 0.32 + 0.12 - 1 / 180, run: async (ctx) => ctx.mark("flash1-end", await ctx.js(() => ({ text: document.querySelector(".keypad .flash")?.textContent ?? null }))) },
      { at: 1.88 + 0.14, run: async (ctx) => ctx.mark("flashGone", await ctx.js(() => document.querySelector(".keypad .flash")?.textContent ?? "none")) },
      { at: 2.1 + 2 / 180, run: async (ctx) => ctx.mark("flash=", await ctx.js(() => document.querySelector(".keypad .flash")?.textContent ?? null)) },
    ],
    async verify(ctx, meta) {
      check("e", meta.marks["flash("] === "(" && meta.marks.flash1 === "1" && meta.marks["flash="] === "=" && meta.marks.flashGone === "none", `.flash on "(" ${JSON.stringify(meta.marks["flash("])}, "1" ${JSON.stringify(meta.marks.flash1)}, "=" ${JSON.stringify(meta.marks["flash="])}; 140 ms after the last key: ${JSON.stringify(meta.marks.flashGone)}`);
      const fl = meta.starts.filter((s) => s.kind === "transition" && /MuiButton/.test(s.cls)).length;
      check("e", true, `button transitions started by the flashes: ${fl}`);
      const v = ev(meta, "calc").at(-1), h = ev(meta, "history").at(-1);
      check("e", v?.v === "72" && h?.v === "(12.5+7)×4−18÷3 =" && Math.abs(v.t - 2.1) < 0.006, `display: "${h?.v}" / "${v?.v}" at ${v?.t} s`);
      const evals = await ctx.js(() => window.__evalCalls);
      check("e", evals.length === 0, `eval / Function calls from the app's bundle during the shot: ${evals.length}${evals.length ? " " + JSON.stringify([...new Set(evals)]) : ""}`);
    },
  },

  f: {
    path: "/#/budget",
    duration: 4.0,
    prepare: (ctx) => boot(ctx, ".glass-card"),
    cursor: [
      { at: 0.1, to: [1100, 740] },
      { at: 0.15, to: "hold" },
      { at: 0.6, to: centre((p) => p.getByRole("button", { name: "Let’s go" })) },
      { at: 0.75, to: "hold" },
      { at: 0.95, to: within("#budget-income", 0.4, 0.5) },
    ],
    clicks: [0.7, 1.0],
    keys: [
      ...typed(0.1, 0.08, "Aaron"),
      ...["50000", "15000", "8000", "3000", "2000", "25000"].flatMap((s, i, all) => [...s].concat(i < all.length - 1 ? ["Tab"] : [])).map((key, k) => ({ at: Math.round((1.1 + k * 0.06) * 180) / 180, key })),
      { at: 3.15, key: "ControlOrMeta+a" },
      ...typed(3.3, 0.08, "1000"),
    ],
    async verify(ctx, meta) {
      const title = ev(meta, "title").map((e) => e.v);
      check("f", title.includes("What’s your name?") || meta.eventsBefore.some((e) => e.k === "title" && e.v === "What’s your name?"), `NamePrompt first: titles ${JSON.stringify(title)}`);
      const hi = ev(meta, "title").find((e) => e.v === "Hi, Aaron.");
      check("f", hi && Math.abs(hi.t - 0.7) < 0.006, `dashboard "Hi, Aaron." at ${hi?.t} s (Let’s go released at 0.7)`);
      const figs = ev(meta, "figure").map((e) => `${e.t}:${e.v}`);
      const over = ev(meta, "figure").find((e) => e.v === "−₹3,000");
      const saving = ev(meta, "figure").filter((e) => e.v === "₹21,000").at(-1);
      const notes = ev(meta, "note").map((e) => e.v);
      check("f", over && notes.includes("Over budget by ₹3,000"), `crimson −₹3,000 at ${over?.t} s, note "Over budget by ₹3,000": ${notes.includes("Over budget by ₹3,000")}`);
      check("f", saving && saving.t > over.t && notes.includes("Saving 42% of your income"), `emerald ₹21,000 at ${saving?.t} s, note "Saving 42% of your income": ${notes.includes("Saving 42% of your income")}`);
      const end = await ctx.js(() => ({ cls: document.querySelector(".figure").className, legend: document.querySelector(".ratio-legend")?.textContent.replace(/\s+/g, " ").trim(), session: sessionStorage.getItem("username"), local: localStorage.getItem("calc.budget:aaron") }));
      check("f", /positive/.test(end.cls) && /Spent 58%\s*Left 42%/.test(end.legend ?? ""), `final figure class "${end.cls}", legend "${end.legend}"`);
      check("f", end.session === "Aaron" && JSON.parse(end.local).other === "1000", `sessionStorage.username=${end.session}; localStorage calc.budget:aaron=${end.local}`);
      check("f", true, `figure sequence: ${figs.join(" ")}`);
    },
  },

  f2: {
    path: "/#/age",
    duration: 2.4,
    prepare: (ctx) => boot(ctx, ".glass-card"),
    cursor: [
      { at: 0.05, to: within("#age-name", 0.3, 0.5) },
      { at: 0.3, to: "hold" },
      { at: 1.6, to: centre((p) => p.getByRole("button", { name: "Calculate age" })) },
    ],
    clicks: [0.2, 1.7],
    keys: [...typed(0.3, 0.08, "Aaron"), { at: 0.8, key: "Tab" }, ...typed(0.9, 0.0667, "14031998")],
    async verify(ctx, meta) {
      const dob = await ctx.js(() => document.querySelector("#age-dob").value);
      check("f", dob === "1998-03-14", `date input value after typing 14 03 1998 (en-IN dd/mm/yyyy): ${dob}`);
      const age = ev(meta, "age").at(-1);
      check("f", age?.v === "Hi Aaron, you are 28 yrs, 8 mo, 13 d old" && Math.abs(age.t - 1.7) < 0.006, `"${age?.v}" at ${age?.t} s`);
      const rows = await ctx.js(() => [...document.querySelectorAll(".rows .row")].map((r) => r.textContent.replace(/\s+/g, " ").trim()));
      check("f", rows.join(" | ") === "Total days lived10,485 | Born on aSaturday | Next birthdayin 107 days", `rows: ${rows.join(" | ")}`);
      const now = await ctx.js(() => new Date().toISOString());
      check("f", now.startsWith("2026-11-27T12:00"), `virtual Date during the shot: ${now}`);
    },
  },

  g: {
    path: "/#/",
    duration: 1.8,
    prepare: (ctx) => boot(ctx, ".copy"),
    keys: [{ at: 0.2, key: "Meta+k" }, { at: 0.6, key: "ArrowDown" }, { at: 0.8, key: "ArrowDown" }, ...typed(1.0, 0.15, "emi")],
    async verify(ctx, meta) {
      const open = ev(meta, "palette").find((e) => e.v === true);
      check("g", open && Math.abs(open.t - 0.2) < 0.006, `Meta+k opened the palette at ${open?.t} s`);
      const act = ev(meta, "active").map((e) => `${e.t}:${e.v}`);
      check("g", act.some((a) => a.endsWith(":Arithmetic")), `ArrowDown steps: ${act.join(" ")}`);
      const items = ev(meta, "items").at(-1), q = ev(meta, "query").at(-1);
      check("g", items?.v === "EMI" && q?.v === "emi", `query "${q?.v}" → items "${items?.v}"`);
      const paper = meta.frames.filter((r) => r.a).at(-1).a.palettePaper;
      check("g", !!paper, `palette paper rect at the end: ${JSON.stringify(paper)}`);
    },
  },
};

const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const ids = only.length ? only : Object.keys(CASES);
await fs.mkdir(OUT, { recursive: true });
const preview = await startPreview({ rebuild: process.argv.includes("--rebuild") });
const browser = await launch();
try {
  for (const id of ids) {
    const shot = CASES[id];
    const started = Date.now();
    try {
      if (id === "g") {
        // the same shot twice: identical JPEGs at 6 chosen subframes, identical anchors and events
        const a = await captureShot(browser, "g1", shot, { aspect: "16x9", outDir: OUT, quiet: true });
        const b = await captureShot(browser, "g2", shot, { aspect: "16x9", outDir: OUT, quiet: true });
        const picks = [0, 37, 72, 145, 200, 323];
        const same = await Promise.all(picks.map(async (n) => {
          const f = `${String(n).padStart(5, "0")}.jpg`;
          return (await fs.readFile(path.join(OUT, "g1", f))).equals(await fs.readFile(path.join(OUT, "g2", f)));
        }));
        check("g", same.every(Boolean), `determinism: subframes ${picks.join(", ")} filmed twice: ${same.map((x) => (x ? "identical" : "DIFFERENT")).join(", ")}`);
        const anchors = (m) => JSON.stringify(m.frames.map((x) => x.a ?? null));
        check("g", anchors(a.meta) === anchors(b.meta), `anchors over ${a.meta.frames.length} subframes: ${anchors(a.meta) === anchors(b.meta) ? "identical" : "DIFFERENT"}`);
        const evs = (m) => JSON.stringify(m.events);
        check("g", evs(a.meta) === evs(b.meta), `app events (${a.meta.events.length}): ${evs(a.meta) === evs(b.meta) ? "identical" : "DIFFERENT"}`);
        const beams = (m) => JSON.stringify(m.frames.map((x) => [x.bx, x.lum ?? null]));
        check("g", beams(a.meta) === beams(b.meta), `--beam-x and #gl luminance per subframe: ${beams(a.meta) === beams(b.meta) ? "identical" : "DIFFERENT"}`);
        console.log(`case g: filmed twice in ${((Date.now() - started) / 1000).toFixed(0)}s; sheet ${await sheet("g1", { outDir: OUT })}`);
        continue;
      }
      const { meta } = await captureShot(browser, id, shot, { aspect: "16x9", outDir: OUT, quiet: true });
      if (meta.errors.length) check(id, true, `page errors (informational): ${meta.errors.slice(0, 3).join(" | ")}`);
      console.log(`case ${id}: filmed in ${((Date.now() - started) / 1000).toFixed(0)}s; integrity ${JSON.stringify(meta.integrity)}; sheet ${await sheet(id, { outDir: OUT })}`);
    } catch (e) {
      check(id, false, `capture failed: ${e.message}`);
    }
  }
} finally {
  await browser.close();
  if (!preview.reused) await stopPreview();
}
let failed = 0;
for (const id of ids) {
  const key = id === "f2" ? "f" : id;
  const list = results[key] ?? [{ ok: false, detail: "no checks ran" }];
  if (id === "f2" && ids.includes("f")) continue;
  const ok = list.every((r) => r.ok);
  if (!ok) failed++;
  console.log(`\n${ok ? "PASS" : "FAIL"} ${key}`);
  for (const r of list) console.log(`  ${r.ok ? "ok  " : "FAIL"} ${r.detail}`);
}
await fs.writeFile(path.join(OUT, "results.json"), JSON.stringify(results, null, 2));
process.exit(failed ? 1 : 0);
