#!/usr/bin/env node
/**
 * Films the reel's shots from the running calc app, frame by frame, under virtual time.
 *
 *   node capture.mjs                         # every 16:9 shot (shots.mjs) → out/shots/16x9/<id>/
 *   node capture.mjs H B --sheet             # only these shots, plus a contact sheet each (1 frame / 0.25 s)
 *   node capture.mjs --only H,B              # the same, comma-separated
 *   node capture.mjs --aspect 9x16           # the vertical cut's shots (shots-vertical.mjs)
 *   node capture.mjs --workers 2             # shots filmed in parallel (default 3)
 *   node capture.mjs --sheet-only H          # just rebuild a contact sheet
 *   node capture.mjs H --out debug/H-rerun   # film into out/<dir> instead (determinism re-runs)
 *
 * Adapted from bookstore/tools/showreel/capture.mjs (Bibliotheca Obscura); window scrolling and
 * typed strokes follow pet_shop/tools/showreel/capture.mjs (Pet Pals). calc has no backend, so
 * there is no data layer: the app is a production build (out/app-dist) served by `vite preview`
 * on :5180 (lib/app.mjs), never anything on :5173. The context's router allows exactly
 * http://localhost:5180/**, data: and blob:, and the two Google Fonts hosts answered from
 * out/cache/fonts (a cache miss fails the shot); any other host fails the shot, and Chrome's
 * resolver is mapped to NOTFOUND for everything but localhost, so nothing can leave the machine.
 * A shot may hold a request (a lazy route chunk) and release it at a shot time (`gates`).
 *
 * Each shot runs in its own browser context (empty sessionStorage / localStorage) with
 * lib/vclock.js installed: 16:9 films 180 subframes a second (3 per 60 fps frame, averaged into
 * motion blur by the compositor), 9:16 films 90. Pointer glides, presses, keys, window scrolls and
 * taps are applied per subframe from the shot list. meta.json keeps, per subframe, the pointer and
 * the WebGL2 integrity record (#gl shown, #fx hidden, --beam-x), and every third subframe the
 * anchors' rects, --beam-y / --prism-x / --prism-y, the scroll, the stage opacity and a luminance
 * sample of #gl; plus every press and key, the app's own events (route, palette, results …) and
 * the virtual start of every animation, for the compositor's cursor, camera and transitions and
 * for the score.
 */
import path from "node:path";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import ffmpegPath from "ffmpeg-static";
import { VCLOCK_SCRIPT } from "./lib/vclock.js";
import { ORIGIN, startPreview, stopPreview } from "./lib/app.mjs";
import { FONT_CACHE, fontKey, fontManifest } from "./fixtures.mjs";
import { PRESS_S } from "./timeline.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(here, "out", "shots");
export { ORIGIN, PRESS_S };

const UA_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
const UA_PHONE = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36";

/** Per-aspect filming setup (brief §5.2). Segment offsets in timeline.mjs are multiples of 1/90 s. */
export const ASPECTS = {
  "16x9": { viewport: { width: 1600, height: 900 }, dsf: 1.5, subFps: 180, touch: false, ua: UA_MAC },
  "9x16": { viewport: { width: 432, height: 768 }, dsf: 3, subFps: 90, touch: true, ua: UA_PHONE },
};

/** System Chrome (brief §5.2), muted, with a resolver that only knows localhost. */
export const BROWSER = { channel: "chrome" };
export const BROWSER_ARGS = [
  "--use-angle=metal",
  "--enable-gpu",
  "--ignore-gpu-blocklist",
  "--force-color-profile=srgb",
  "--hide-scrollbars",
  "--mute-audio",
  "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
];
/**
 * The capture browser adds two flags to the brief's list: page content is rasterised on the CPU and
 * composited in software. Measured on this machine: with GPU raster and compositing, re-filming the
 * hero gave 197 of 468 subframes differing by ≤ 4/255 inside the wordmark (its background-clip:text
 * gradient and drop-shadow filters, redrawn over damage rects); with both flags, 0 of 468. WebGL2 is
 * untouched by either flag: #gl still renders on the GPU through ANGLE Metal (meta.gl[].renderer).
 */
export const CAPTURE_ARGS = [...BROWSER_ARGS, "--disable-gpu-rasterization", "--disable-gpu-compositing", ...(process.env.REEL_CHROME_ARGS ?? "").split(/\s+/).filter(Boolean)];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clamp01 = (u) => Math.min(1, Math.max(0, u));
export const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const round1 = (v) => Math.round(v * 10) / 10;
const r4 = (v) => Math.round(v * 1e4) / 1e4;

export function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${path.basename(cmd)} exited ${code}: ${err.slice(-600)}`))));
  });
}

const FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

/**
 * The shot's network guard (brief §4.3). Returns the request log, the failures (a stray host, a
 * cache miss, a write) and the gate table for held requests.
 */
async function installNetwork(context, shot) {
  const fonts = fontManifest();
  const log = [];
  const failures = [];
  const gates = (shot.gates ?? []).map((g) => ({ ...g, held: [], released: false }));
  await context.route(
    () => true,
    async (route) => {
      const req = route.request();
      const method = req.method();
      const url = new URL(req.url());
      if (url.protocol === "data:" || url.protocol === "blob:") return route.continue();
      if (FONT_HOSTS.has(url.host)) {
        const hit = fonts.entries[fontKey(url.href)];
        log.push({ method, url: url.href, served: hit ? "font-cache" : "MISS" });
        if (!hit || !existsSync(path.join(FONT_CACHE, hit.file))) {
          failures.push(`font cache miss: ${url.href}`);
          return route.abort("failed");
        }
        return route.fulfill({ status: 200, contentType: hit.type, body: readFileSync(path.join(FONT_CACHE, hit.file)), headers: { "access-control-allow-origin": "*", "cache-control": "max-age=31536000" } });
      }
      if (url.origin !== ORIGIN) {
        failures.push(`stray host: ${method} ${url.href}`);
        log.push({ method, url: url.href, served: "BLOCKED" });
        return route.abort("blockedbyclient");
      }
      if (method !== "GET" && method !== "HEAD") {
        failures.push(`write to the preview server: ${method} ${url.pathname}`);
        return route.abort("blockedbyclient");
      }
      const entry = { method, url: url.pathname + url.search, served: "preview" };
      log.push(entry);
      const gate = gates.find((g) => !g.released && g.match.test(url.pathname));
      if (gate) {
        entry.served = "held";
        gate.held.push({ route, entry });
        return;
      }
      return route.continue();
    },
  );
  /** Releases a gate's held requests (and lets later matches through). */
  async function release(name, at) {
    const gate = gates.find((g) => g.name === name);
    if (!gate) throw new Error(`no gate ${name}`);
    gate.released = true;
    gate.at = at;
    for (const h of gate.held.splice(0)) {
      h.entry.served = "preview (gate released)";
      h.entry.at = at;
      await h.route.continue();
    }
  }
  return { log, failures, gates, release };
}

// ------------------------------------------------------------------------------------- browser

export async function launch() {
  return chromium.launch({ channel: BROWSER.channel, headless: true, args: CAPTURE_ARGS });
}

/** Polls from Node in real time, leaving virtual time where it is. */
export async function poll(check, what, timeout = 20000) {
  const started = Date.now();
  for (;;) {
    if (await check()) return;
    if (Date.now() - started > timeout) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
}

/** The faces the app shows (brief §2 Type), with text that pulls in every subset needed (₹ is latin-ext). */
export const FACES = [
  ['400 16px "Geist"', "Five calculators, one premium interface. ₹21,000 · ’ …"],
  ['500 14px "Geist"', "Calculate BMI Let’s go ₹"],
  ['300 22px "Geist"', "/"],
  ['400 32px "Geist Mono"', "(12.5+7)×4−18÷3 = 72"],
  ['400 72px "Newsreader"', "calc Calculate Your BMI ₹10,258.27 How old, exactly? Hi, Aaron."],
];

/** In-page observer: the app's own events, in virtual time. */
const OBSERVER_SCRIPT = String.raw`
(() => {
  const ev = (window.__reelEvents = []);
  let last = {};
  const text = (sel) => { const el = document.querySelector(sel); return el ? el.textContent.replace(/\s+/g, " ").trim() : null; };
  const snap = () => ({
    hash: location.hash || "#/",
    fallback: !!document.querySelector(".route-fallback"),
    gl: document.querySelectorAll("#gl").length,
    title: text(".tool-title") ?? (document.querySelector(".wordmark") ? "landing" : null),
    tab: text('.tab[aria-selected="true"]'),
    cmd: text(".cmd-text"),
    swap: !!document.querySelector(".cmd-text.swap"),
    copied: !!document.querySelector(".copy-btn.done"),
    cards: document.querySelectorAll(".sc-card.visible").length,
    palette: !!document.querySelector(".palette-input"),
    query: document.querySelector(".palette-input")?.value ?? null,
    items: [...document.querySelectorAll(".palette-item")].map((b) => b.firstChild?.textContent?.trim()).join("|") || null,
    active: document.querySelector('.palette-item[aria-selected="true"]')?.firstChild?.textContent?.trim() ?? null,
    sheet: !!document.querySelector(".sheet"),
    bmi: text(".bmi-value span"),
    status: text(".bmi-status"),
    calc: text(".calc-value"),
    history: text(".calc-history"),
    age: text(".age-line"),
    figure: text(".figure"),
    note: text(".figure-note"),
    legend: text(".ratio-legend"),
  });
  const check = () => {
    const s = snap();
    const t = window.__vt ? window.__vt.now : 0;
    for (const k of Object.keys(s)) if (s[k] !== last[k]) ev.push({ t, k, v: s[k], was: last[k] ?? null });
    last = s;
  };
  window.__reelCheck = check;
  const start = () => {
    check();
    new MutationObserver(check).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "aria-selected", "value"], characterData: true });
    window.addEventListener("hashchange", check);
    document.addEventListener("input", check, true);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
`;

/** The anchors every shot records (brief §5.3), extended per shot: name → { sel, nth?, text? }. */
export const BASE_ANCHORS = {
  wordmark: { sel: ".wordmark" },
  prismStage: { sel: ".stage" },
  tabs: { sel: ".tabs" },
  cmd: { sel: ".cmd" },
  copyBtn: { sel: "#copy" },
  showcaseHeading: { sel: ".showcase-heading" },
  cardBmi: { sel: '.sc-card[data-index="0"]' },
  cardCalc: { sel: '.sc-card[data-index="1"]' },
  cardAge: { sel: '.sc-card[data-index="2"]' },
  cardBudget: { sel: '.sc-card[data-index="3"]' },
  cardEmi: { sel: '.sc-card[data-index="4"]' },
  toolTitle: { sel: ".tool-title" },
  glassCard: { sel: ".glass-card" },
  result: { sel: ".tool-result, .panel[aria-live]" },
  gaugePip: { sel: ".gauge-pip" },
  gauge: { sel: ".gauge" },
  calcDisplay: { sel: ".calc-display" },
  keypad: { sel: ".keypad" },
  equalsKey: { sel: ".keypad .MuiButton-contained" },
  budgetFigure: { sel: ".panel .figure" },
  figure: { sel: ".figure" },
  ratioBar: { sel: ".ratio-bar" },
  palettePaper: { sel: ".MuiDialog-paper" },
  navSearch: { sel: ".search" },
  menuBtn: { sel: ".menu" },
  sheet: { sel: ".MuiDrawer-paper" },
  nav: { sel: ".nav" },
};

/**
 * One record per subframe, taken after the subframe's input and before its photograph. Every
 * subframe: #gl shown (g), #fx hidden (f), --beam-x (bx), a route fallback on screen (fb). Every
 * third ("full"): the anchors, --beam-y / --prism-x / --prism-y, scrollY, the stage opacity and a
 * luminance sample of #gl (its own pixels, read through a 2D canvas: zero blank #gl frames).
 */
const RECORD_FN = ([specs, full]) => {
  window.__vt.pinAnimations();
  const gls = document.querySelectorAll("#gl");
  const gl = gls[gls.length - 1] ?? null;
  const fx = document.getElementById("fx");
  const rs = document.documentElement.style;
  const num = (v) => (v === "" ? null : Number(v));
  const out = {
    g: gl && gl.isConnected && getComputedStyle(gl).display !== "none" ? 1 : 0,
    f: fx ? (getComputedStyle(fx).visibility === "hidden" ? 1 : 0) : -1,
    bx: num(rs.getPropertyValue("--beam-x")),
    fb: document.querySelector(".route-fallback") ? 1 : 0,
  };
  const stages = document.querySelectorAll(".stage");
  const stage = stages[stages.length - 1] ?? null;
  out.so = stage ? Math.round(Number(getComputedStyle(stage).opacity) * 1000) / 1000 : null;
  if (!full) return out;
  out.by = num(rs.getPropertyValue("--beam-y"));
  out.px = rs.getPropertyValue("--prism-x") || null;
  out.py = rs.getPropertyValue("--prism-y") || null;
  out.y = Math.round(window.scrollY * 10) / 10;
  // horizontal overflow of the page (9:16 must never scroll sideways)
  out.sw = document.documentElement.scrollWidth - window.innerWidth;
  if (gl && gl.width > 0) {
    const c = (window.__lumCanvas ??= document.createElement("canvas"));
    c.width = 48;
    c.height = 27;
    const g2 = c.getContext("2d", { willReadFrequently: true });
    g2.clearRect(0, 0, 48, 27);
    g2.drawImage(gl, 0, 0, 48, 27);
    const d = g2.getImageData(0, 0, 48, 27).data;
    let sum = 0, max = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      sum += l;
      if (l > max) max = l;
    }
    out.lum = [Math.round((sum / (d.length / 4)) * 10) / 10, Math.round(max)];
  }
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10);
  };
  const a = {};
  for (const [name, s] of Object.entries(specs)) {
    let els = [...document.querySelectorAll(s.sel)];
    if (s.text) els = els.filter((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim().includes(s.text));
    const el = els[s.nth ?? 0];
    if (el) {
      const r = rect(el);
      if (r[2] > 0 || r[3] > 0) a[name] = r;
    }
  }
  out.a = a;
  return out;
};

/** Waits (real time) until no request is in flight except held ones, and 15 ms after the last one ended. */
async function settleNetwork(net, timeout = 15000) {
  const started = Date.now();
  for (;;) {
    const held = new Set(net.data.gates.flatMap((g) => g.held.map((h) => h.route.request())));
    const busy = [...net.inflight].filter((r) => !held.has(r));
    if (!busy.length) break;
    if (Date.now() - started > timeout) throw new Error(`requests still in flight: ${busy.map((r) => r.url()).join(", ")}`);
    await sleep(3);
  }
  const since = Date.now() - net.lastDone;
  if (since < 15) await sleep(15 - since);
}

function makeContext(page, aspect, subFps, net) {
  const stepMs = 1000 / subFps;
  const ctx = {
    page,
    aspect,
    vars: {},
    stepMs,
    subFps,
    net,
    js: (fn, arg) => page.evaluate(fn, arg),
    poll,
    settleNetwork: () => settleNetwork(net),
    /** One virtual step of ms. */
    async step(ms = stepMs) {
      await settleNetwork(net);
      await page.evaluate((m) => window.__vt.step(m), ms);
    },
    /** Advances virtual time without filming, one subframe at a time. */
    async preroll(seconds) {
      const target = (await page.evaluate(() => window.__vt.now)) + seconds * 1000;
      let now = await page.evaluate(() => window.__vt.now);
      while (now < target - 1e-6) {
        now = Math.min(target, now + stepMs);
        await settleNetwork(net);
        await page.evaluate((t) => window.__vt.stepTo(t), now);
      }
    },
    /** Steps virtual time (one subframe at a time) until the page predicate holds. */
    async until(predicate, what, maxSeconds = 6, arg) {
      for (let i = 0; i < maxSeconds * subFps; i++) {
        if (await page.evaluate(predicate, arg)) return;
        await ctx.step();
      }
      throw new Error(`timed out waiting for ${what}`);
    },
    /** Waits until the predicate holds without moving virtual time (zero-length steps let React render what landed). */
    async settle(predicate, what, timeout = 15000, arg) {
      const started = Date.now();
      for (;;) {
        if (await page.evaluate(predicate, arg)) return;
        if (Date.now() - started > timeout) throw new Error(`timed out (settle) waiting for ${what}`);
        await settleNetwork(net);
        await page.evaluate(() => window.__vt.step(0));
        await sleep(4);
      }
    },
    /** Real-time readiness: every face loaded and checked. Never moves virtual time. */
    async ready(what, timeout = 30000) {
      const started = Date.now();
      for (;;) {
        const s = await page.evaluate(async (faces) => {
          await Promise.all(faces.map(([f, t]) => document.fonts.load(f, t).catch(() => null)));
          return { loaded: document.fonts.status === "loaded", ok: faces.map(([f, t]) => document.fonts.check(f, t)) };
        }, FACES);
        if (s.loaded && s.ok.every(Boolean)) return s;
        if (Date.now() - started > timeout) throw new Error(`timed out waiting for fonts on ${what}: ${JSON.stringify(s)}`);
        await sleep(25);
      }
    },
    /** Viewport rect of a locator, with its centre. */
    async box(locator) {
      const b = await locator.boundingBox();
      if (!b) throw new Error(`not visible: ${locator}`);
      return { x: b.x, y: b.y, w: b.width, h: b.height, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
    },
    /** Document rect (scroll included) of the first element matching a selector. */
    docRect: (sel) =>
      page.evaluate((s) => {
        const el = document.querySelector(s);
        if (!el) throw new Error(`no ${s}`);
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height };
      }, sel),
    events: () => page.evaluate(() => window.__reelEvents.slice()),
  };
  return ctx;
}

/** Resolves a pointer target to viewport coordinates. */
async function resolveTarget(ctx, to, current) {
  if (to === "off") return null;
  if (to === "hold") return current ? { ...current } : null;
  if (Array.isArray(to)) return { x: to[0], y: to[1] };
  const p = await to(ctx, current);
  return Array.isArray(p) ? { x: p[0], y: p[1] } : p;
}

/**
 * The pointer at shot time t: cursor keys glide between targets on an eased, gently bowed path
 * (targets resolve when their glide starts; "hold" stays where the previous key left it; a key
 * with `jump: true` is reached instantly, as a finger lands).
 */
function makePointer(ctx, keys = []) {
  keys = [...keys].sort((a, b) => a.at - b.at);
  const resolved = new Map();
  let current = null;
  const target = async (i) => {
    if (!resolved.has(i)) {
      const to = keys[i].to;
      const v = to === "hold" ? (i > 0 ? await target(i - 1) : current ? { ...current } : null) : await resolveTarget(ctx, to, current);
      if (v === null && to !== "off") throw new Error(`cursor key ${i} (at ${keys[i].at}) resolved to no position`);
      resolved.set(i, v);
    }
    return resolved.get(i);
  };
  return async (t) => {
    if (!keys.length || t < keys[0].at - 1e-9) return (current = null);
    let i = 0;
    while (i + 1 < keys.length && t >= keys[i + 1].at - 1e-9) i++;
    const a = await target(i);
    if (i + 1 >= keys.length || !a) return (current = a);
    if (keys[i + 1].jump) return (current = a);
    const b = await target(i + 1);
    if (!b) return (current = a);
    const u = easeInOut(clamp01((t - keys[i].at) / (keys[i + 1].at - keys[i].at)));
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, bow = Math.min(36, len * 0.07) * Math.sin(Math.PI * u) * (keys[i + 1].bow ?? 1);
    current = { x: a.x + dx * u - (dy / len) * bow, y: a.y + dy * u + (dx / len) * bow };
    return current;
  };
}

/** A touch point (CDP), so taps are real touch input with a real click. */
async function touch(cdp, type, p) {
  await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" || type === "touchCancel" ? [] : [{ x: p.x, y: p.y, radiusX: 11, radiusY: 11, force: 1, id: 1 }] });
}

/**
 * Films one shot. `shot` fields: path, duration, css, prepare(ctx), cursor [{at, to, jump?}],
 * clicks [t] (release; the press is PRESS_S before; {at, count} for a double click; {at, hold} for
 * a press held `hold` s instead), keys
 * [{at, key}] (one press each), scrolls [{at, dur, to | by, finger?}] (window scroll, eased),
 * gates [{name, match, release}] (held requests, released at shot time `release`), events
 * [{at, run}], anchors, fps (override), verify(ctx, meta).
 */
export async function captureShot(browser, id, shot, { aspect = "16x9", outDir = path.join(OUT, aspect), quiet = false, shotEvery = 1 } = {}) {
  const A = ASPECTS[shot.viewportAspect ?? aspect];
  const subFps = shot.fps ?? A.subFps;
  const stepMs = 1000 / subFps;
  const dir = path.join(outDir, id);
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });

  const context = await browser.newContext({
    viewport: A.viewport,
    deviceScaleFactor: A.dsf,
    isMobile: A.touch,
    hasTouch: A.touch,
    userAgent: A.ua,
    reducedMotion: "no-preference",
    colorScheme: "dark",
    serviceWorkers: "block",
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
  });
  await context.addInitScript(VCLOCK_SCRIPT);
  await context.addInitScript(OBSERVER_SCRIPT);
  if (shot.init) await context.addInitScript(shot.init);
  const data = await installNetwork(context, shot);

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon/.test(m.text())) errors.push(`console: ${m.text()}`);
  });
  const cdp = A.touch ? await context.newCDPSession(page) : null;
  const net = { inflight: new Set(), lastDone: 0, data };
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) net.inflight.add(r);
  });
  const done = (r) => {
    net.inflight.delete(r);
    net.lastDone = Date.now();
  };
  page.on("requestfinished", done);
  page.on("requestfailed", done);

  const started = Date.now();
  // a fresh context: sessionStorage and localStorage start empty (checked below), so /budget opens
  // on its real NamePrompt and no shot inherits another's budget
  await page.goto(ORIGIN + shot.path, { waitUntil: "domcontentloaded" });
  const storage = await page.evaluate(() => sessionStorage.length + localStorage.length);
  if (storage !== 0) throw new Error(`[${id}] storage not empty at load (${storage} keys)`);
  const ctx = makeContext(page, aspect, subFps, net);
  ctx.id = id;
  ctx.shot = shot;
  ctx.release = (name, at) => data.release(name, at);
  await ctx.settle(() => !!document.querySelector(".nav"), "the app shell to render");
  if (shot.css) await page.addStyleTag({ content: shot.css });
  await ctx.ready(`${id} (shell)`);
  await shot.prepare?.(ctx);
  await ctx.ready(`${id} (prepared)`);

  const pointerAt = makePointer(ctx, shot.cursor);
  const clicks = (shot.clicks ?? []).map((c) => (typeof c === "number" ? { up: c } : { ...c, up: c.at })).map((c) => ({ ...c, down: c.up - (c.hold ?? PRESS_S), state: 0, kind: A.touch ? "tap" : "click" }));
  const keys = (shot.keys ?? []).map((k) => ({ ...k, done: false }));
  const gates = (shot.gates ?? []).filter((g) => g.release !== undefined).map((g) => ({ ...g, done: false }));
  const events = (shot.events ?? []).map((e) => ({ ...e, done: false }));
  const scrolls = (shot.scrolls ?? []).map((s) => ({ ...s, start: null, target: null }));
  const total = Math.round(shot.duration * subFps);
  const meta = {
    id, aspect, viewportAspect: shot.viewportAspect ?? aspect, path: shot.path, fps: subFps, dsf: A.dsf, width: A.viewport.width, height: A.viewport.height,
    input: A.touch ? "touch" : "mouse", userAgent: A.ua, browser: `${BROWSER.channel} ${browser.version()}`, args: CAPTURE_ARGS,
    presses: [], keys: [], scrolls: [], marks: {}, frames: [],
  };
  ctx.mark = (name, value) => (meta.marks[name] = value ?? r4(ctx.t ?? 0));
  let pressed = false;
  let last = null;
  let lastScroll = null;
  const failures = [];
  meta.t0 = await page.evaluate(() => window.__vt.now);
  const startIndex = await page.evaluate(() => window.__vt.startCount);
  const eventIndex = await page.evaluate(() => window.__reelEvents.length);
  const anchorSpecs = { ...BASE_ANCHORS, ...(shot.anchors ?? {}) };

  for (let i = 0; i < total; i++) {
    const t = i / subFps;
    ctx.t = t;
    // 1. scripted hooks due now (they may wait in real time, never move virtual time)
    for (const e of events) {
      if (!e.done && t >= e.at - 1e-6) {
        e.done = true;
        await e.run(ctx);
      }
    }
    // 2. window scroll for this subframe, then advance virtual time to exactly t0 + i steps
    let top = null;
    for (const s of scrolls) {
      if (t < s.at - 1e-6) continue;
      if (s.start === null) {
        s.start = await page.evaluate(() => window.scrollY);
        s.target = typeof s.to === "function" ? Math.round(await s.to(ctx)) : s.to !== undefined ? s.to : s.start + s.by;
        ctx.vars.scrollTarget = s.target;
      }
      const u = easeInOut(clamp01((t - s.at) / s.dur));
      top = Math.round((s.start + (s.target - s.start) * u) * 100) / 100;
    }
    await settleNetwork(net);
    await page.evaluate(
      async ([y, target]) => {
        if (y !== null) window.scrollTo({ top: y, behavior: "instant" });
        await window.__vt.stepTo(target);
      },
      [top, meta.t0 + i * stepMs],
    );
    // 3. gates and input at t: whatever they start begins at local time 0 at t
    for (const g of gates) {
      if (!g.done && t >= g.release - 1e-6) {
        g.done = true;
        await data.release(g.name, r4(t));
      }
    }
    const m = await pointerAt(t);
    const scrolled = top !== null && top !== lastScroll;
    lastScroll = top ?? lastScroll;
    // a moved pointer moves the mouse; while the page scrolls under a still pointer, the same
    // position is sent again each subframe, so :hover follows the scroll on this very subframe
    // (never on Chrome's real-time fake-mouse-move timer)
    if (m && !A.touch && (!last || m.x !== last.x || m.y !== last.y || scrolled)) await page.mouse.move(m.x, m.y);
    last = m;
    for (const k of keys) {
      if (!k.done && t >= k.at - 1e-6) {
        k.done = true;
        await page.keyboard.press(k.key);
        meta.keys.push({ at: r4(k.at), filmed: r4(t), key: k.key });
      }
    }
    for (const c of clicks) {
      if (c.state === 0 && t >= c.down - 1e-6) {
        if (!m) throw new Error(`[${id}] press at ${c.down}s with no pointer on screen`);
        if (A.touch) await touch(cdp, "touchStart", m);
        else await page.mouse.down({ clickCount: c.count ?? 1 });
        c.state = 1;
        pressed = true;
        c.pos = { x: round1(m.x), y: round1(m.y) };
      } else if (c.state === 1 && t >= c.up - 1e-6) {
        if (A.touch) await touch(cdp, "touchEnd", c.pos);
        else await page.mouse.up({ clickCount: c.count ?? 1 });
        c.state = 2;
        pressed = false;
        meta.presses.push({ down: r4(c.down), up: r4(c.up), x: c.pos.x, y: c.pos.y, kind: c.kind, ...(c.count ? { count: c.count } : {}), ...(c.label ? { label: c.label } : {}) });
      }
    }
    // 4. record (after the input, so its first effects are in this frame) and photograph
    const full = i % 3 === 0;
    const rec = await page.evaluate(RECORD_FN, [anchorSpecs, full]);
    rec.m = m ? [round1(m.x), round1(m.y), pressed ? 1 : 0] : null;
    meta.frames.push(rec);
    if (i % shotEvery === 0) await page.screenshot({ path: path.join(dir, `${String(i).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
    if (!quiet && (i + 1) % (subFps * 2) === 0) console.log(`  [${aspect} ${id}] ${i + 1}/${total} subframes, ${((Date.now() - started) / 1000).toFixed(0)}s`);
  }
  for (const s of scrolls) meta.scrolls.push({ at: s.at, dur: s.dur, from: s.start, to: s.target, finger: s.finger ?? null });
  // frame i must be exactly t0 + i steps of virtual time
  const elapsed = (await page.evaluate(() => window.__vt.now)) - meta.t0;
  const expected = (total - 1) * stepMs;
  if (Math.abs(elapsed - expected) > 0.01) failures.push(`virtual time drifted: ${elapsed.toFixed(3)} ms elapsed over ${total} frames, expected ${expected.toFixed(3)}`);

  const toShot = (vt) => r4((vt - meta.t0) / 1000);
  meta.events = (await page.evaluate((n) => window.__reelEvents.slice(n), eventIndex)).map((e) => ({ ...e, t: toShot(e.t) }));
  meta.eventsBefore = (await page.evaluate((n) => window.__reelEvents.slice(0, n), eventIndex)).map((e) => ({ ...e, t: toShot(e.t) }));
  meta.starts = (await page.evaluate((n) => window.__vt.starts(n), startIndex)).map((s) => ({ ...s, t: toShot(s.t) }));
  meta.network = data.log;
  meta.gl = (await page.evaluate(() => window.__vt.gl)).map((g) => ({ ...g, at: toShot(g.at) }));
  meta.clipboard = (await page.evaluate(() => window.__vt.clipboard)).map((c) => ({ ...c, at: toShot(c.at) }));
  meta.vtStats = await page.evaluate(() => window.__vt.stats);
  meta.fonts = await page.evaluate((faces) => Object.fromEntries(faces.map(([f, t]) => [f, document.fonts.check(f, t)])), FACES);
  meta.gates = data.gates.map((g) => ({ name: g.name, match: String(g.match), released: g.released, at: g.at ?? null, held: g.held.length }));
  meta.captureSeconds = Math.round((Date.now() - started) / 100) / 10;
  if (shot.verify) {
    try {
      await shot.verify(ctx, meta);
    } catch (e) {
      failures.push(`verify: ${e.message ?? e}`);
    }
  }
  await context.close();

  // the integrity record (brief §11.3): every subframe shows #gl and hides #fx, the beam moves
  const integ = integrity(meta);
  meta.integrity = integ;
  if (!integ.ok) failures.push(`WebGL2 integrity: ${JSON.stringify(integ)}`);
  const problems = [...data.failures, ...failures];
  if (Object.values(meta.fonts).some((ok) => !ok)) problems.push(`fonts not loaded: ${JSON.stringify(meta.fonts)}`);
  meta.errors = errors;
  meta.problems = problems;
  await fs.writeFile(path.join(dir, "meta.json"), JSON.stringify(meta));
  if (problems.length) throw new Error(`[${aspect} ${id}] ${problems.join("; ")}`);
  if (!quiet) console.log(`  [${aspect} ${id}] done: ${total} subframes in ${meta.captureSeconds}s; #gl ${integ.glFrames}/${integ.frames}, #fx hidden ${integ.fxHidden}/${integ.frames}, beam-x range ${integ.beamRange}${errors.length ? `; page errors ${errors.length}: ${errors.slice(0, 2).join(" | ")}` : ""}`);
  return { dir, meta };
}

/** WebGL2 integrity over a shot's frames (brief §11.3). */
export function integrity(meta) {
  const f = meta.frames;
  const glFrames = f.filter((r) => r.g === 1).length;
  const fxHidden = f.filter((r) => r.f === 1).length;
  const fallback = f.filter((r) => r.fb === 1).length;
  const lum = f.filter((r) => r.lum);
  // a blank #gl counts when its stage is visible: a freshly mounted engine (BudgetCalculator swaps
  // NamePrompt for Dashboard, remounting ToolPage) draws its first frame on the next animation frame,
  // while its .stage is still at opacity 0 (the 1.6 s fade has just begun)
  const blank = lum.filter((r) => r.lum[1] < 8 && (r.so ?? 1) > 0.02).length;
  const unlit = lum.filter((r) => r.lum[1] < 8 && (r.so ?? 1) <= 0.02).length;
  const bx = f.map((r) => r.bx).filter((v) => v !== null && Number.isFinite(v));
  // the remount instant (see above): the old engine's teardown has removed --beam-x and the new one
  // writes it on its first frame, while the new stage is still at opacity 0; reported, not hidden
  const unlitNoBeam = f.filter((r) => (r.bx === null || !Number.isFinite(r.bx)) && (r.so ?? 1) <= 0.02).length;
  const px = [...new Set(f.map((r) => r.px).filter(Boolean))];
  const changes = bx.reduce((n, v, i) => n + (i && v !== bx[i - 1] ? 1 : 0), 0);
  const beamRange = bx.length ? `${Math.min(...bx).toFixed(3)}–${Math.max(...bx).toFixed(3)} (${changes} changes)` : "none";
  // a page whose stage scrolled off screen stops its engine (PrismStage's visibility observer): the
  // beam then holds still by design, so "updating" is required while the stage is on screen
  const ok = glFrames === f.length && fxHidden === f.length && fallback === 0 && blank === 0 && bx.length + unlitNoBeam === f.length && changes > 0 && px.length > 0;
  return { ok, frames: f.length, glFrames, fxHidden, fallback, lumSamples: lum.length, blank, unlitMounts: unlit, unlitNoBeam, beamRange, beamChanges: changes, prismX: px, contexts: meta.gl?.length ?? 0, preserveDrawingBuffer: (meta.gl ?? []).every((g) => g.preserveDrawingBuffer) };
}

/** One frame every `every` s of a captured shot, tiled for review. */
export async function sheet(id, { aspect = "16x9", outDir = path.join(OUT, aspect), every = 0.25, cols, from = 0, to = Infinity } = {}) {
  const dir = path.join(outDir, id);
  const meta = JSON.parse(await fs.readFile(path.join(dir, "meta.json"), "utf8"));
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".jpg")).sort();
  const stride = Math.max(1, Math.round(every * meta.fps));
  const pick = files.filter((f) => {
    const n = Number(f.slice(0, 5));
    return n % stride === 0 && n / meta.fps >= from - 1e-6 && n / meta.fps <= to + 1e-6;
  });
  const tmp = path.join(outDir, `${id}-sheet-src`);
  await fs.rm(tmp, { recursive: true, force: true });
  await fs.mkdir(tmp);
  await Promise.all(pick.map((f, i) => fs.copyFile(path.join(dir, f), path.join(tmp, `${String(i).padStart(3, "0")}.jpg`))));
  const portrait = meta.height > meta.width;
  const c = cols ?? (portrait ? 8 : 5);
  const rows = Math.ceil(pick.length / c);
  const scale = portrait ? "216:384" : "480:270";
  const file = path.join(outDir, `${id}-sheet${from || to !== Infinity ? `-${from}-${to}` : ""}.jpg`);
  await run(ffmpegPath, ["-hide_banner", "-loglevel", "error", "-y", "-framerate", "1", "-i", path.join(tmp, "%03d.jpg"), "-vf", `scale=${scale},tile=${c}x${rows}:padding=6:margin=6:color=0x0d0d0f`, "-frames:v", "1", file]);
  await fs.rm(tmp, { recursive: true, force: true });
  return file;
}

export async function captureShots(SHOTS, ids, { aspect = "16x9", workers = 3, sheets = false, outDir = path.join(OUT, aspect) } = {}) {
  await fs.mkdir(outDir, { recursive: true });
  const preview = await startPreview();
  const browser = await launch();
  const results = [];
  const failures = [];
  try {
    const queue = [...ids];
    await Promise.all(
      [...Array(Math.min(workers, queue.length))].map(async () => {
        for (let id = queue.shift(); id; id = queue.shift()) {
          console.log(`shot ${aspect} ${id}: ${SHOTS[id].duration}s`);
          try {
            results.push(await captureShot(browser, id, SHOTS[id], { aspect, outDir }));
          } catch (e) {
            failures.push(e.message ?? String(e));
            console.error(`  FAILED ${e.message ?? e}`);
            continue;
          }
          if (sheets) console.log(`  sheet: ${await sheet(id, { aspect, outDir })}`);
        }
      }),
    );
  } finally {
    await browser.close();
    if (!preview.reused) await stopPreview();
  }
  if (failures.length) throw new Error(`${failures.length} shot(s) failed:\n${failures.join("\n")}`);
  return results;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const value = (n) => {
    const i = argv.indexOf(n);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const aspect = value("--aspect") ?? "16x9";
  if (!ASPECTS[aspect]) throw new Error(`--aspect must be ${Object.keys(ASPECTS).join(" or ")}`);
  const { SHOTS } = await import(aspect === "9x16" ? "./shots-vertical.mjs" : "./shots.mjs");
  const flagValues = new Set([value("--aspect"), value("--workers"), value("--only"), value("--out")].filter(Boolean));
  const ids = [...argv.filter((a) => !a.startsWith("--") && !flagValues.has(a)), ...(value("--only")?.split(",") ?? [])];
  for (const id of ids) if (!SHOTS[id]) throw new Error(`unknown shot ${id}; choose from ${Object.keys(SHOTS).join(", ")}`);
  const outDir = value("--out") ? path.join(here, "out", value("--out")) : path.join(OUT, aspect);
  if (argv.includes("--sheet-only")) {
    for (const id of ids.length ? ids : Object.keys(SHOTS)) console.log(await sheet(id, { aspect, outDir }));
  } else {
    const t = Date.now();
    await captureShots(SHOTS, ids.length ? ids : Object.keys(SHOTS), {
      aspect,
      outDir,
      workers: value("--workers") ? Number(value("--workers")) : 3,
      sheets: argv.includes("--sheet"),
    }).catch((e) => {
      console.error(e.message ?? e);
      process.exit(1);
    });
    console.log(`capture finished in ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
}
