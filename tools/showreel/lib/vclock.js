/**
 * Virtual time for filming the running calc app frame by frame.
 *
 * Ported from bookstore/tools/showreel/lib/vclock.js (Bibliotheca Obscura; itself from the
 * cook-with-me and SpecShield showreels), with two pieces of pet_shop/tools/showreel/lib/vclock.js
 * (Pet Pals): the real-rAF hold loop and Element.prototype.animate born at its virtual moment.
 * Injected with addInitScript before any page script, it replaces the page's clocks
 * (performance.now, Date, Event.timeStamp) and schedulers (timers, setImmediate,
 * requestAnimationFrame, idle callbacks) with ones that only move when the capture calls
 * `__vt.stepTo(ms)` / `__vt.step(ms)`. CSS animations, CSS transitions and Web Animations are
 * pinned to the same clock, so every frame is a pure function of the scripted inputs.
 *
 * Kept from the siblings: app-controlled animations (page pause / seek / play), per-animation
 * local time × playbackRate, finish() at the end of every animation (CSS transitions too, so
 * animationend / transitionend fire), a seeded Math.random behind a scripted queue, first sight
 * from local 0, `starts` (every animation's first sight, with its kind, name and target class),
 * virtual setImmediate (React 19's scheduler captures it at load and prefers it over
 * MessageChannel, so every non-discrete render runs at the virtual moment it was scheduled), and
 * `stepTo(target)` with a 1 µs tolerance so 180 subframes of 5.555… ms land exactly on a second.
 *
 * Added for calc (brief §5.1):
 *  1. EPOCH = 2026-11-27 12:00 UTC: AgeCalculator's `new Date()` is that day, so 1998-03-14 is
 *     exactly 28 yrs, 8 mo, 13 d / 10,485 days / Saturday / in 107 days.
 *  2. WebGL contexts get `preserveDrawingBuffer: true` (HTMLCanvasElement.prototype.getContext is
 *     wrapped, capture side only): glassRenderer.ts asks for a webgl2 context without it, and the
 *     4-pass glass must never be cleared between stepTo() and the screenshot. The attributes every
 *     context was actually created with are kept in __vt.gl for the integrity checks.
 *  3. The prism engine's rAF loop: PrismStage.tsx reads performance.now() at mount and takes dt
 *     from the virtual `now` passed to every frame callback, so at 180 subframes/s it runs at
 *     dt = 5.555 ms: interaction.ts's autoTime, the #fx dust motes, the #gl render and the
 *     --beam-x / --beam-y writes all advance on virtual time.
 *  4. One real rendering update inside every step (after the virtual frame): IntersectionObserver
 *     and ResizeObserver deliver their records in a real rendering update, so the showcase cards'
 *     reveal (threshold 0.12, then the app's own 80 ms setTimeout stagger), the engine's
 *     visibility observer and its resize observer all land on the step whose scroll or layout
 *     caused them, every run.
 *  5. navigator.clipboard.writeText resolves (the landing's #copy button: headless Chrome would
 *     otherwise reject without a user-granted permission), and every call is logged.
 *  6. document.hidden is false and visibilityState "visible" for the whole shot.
 */
export const VCLOCK_SCRIPT = String.raw`
(() => {
  if (window.__vt) return;
  const EPOCH = Date.UTC(2026, 10, 27, 12, 0, 0);
  const NativeDate = Date;
  const realSetTimeout = window.setTimeout.bind(window);
  const realRAF = window.requestAnimationFrame.bind(window);
  const EPS = 1e-6;
  let now = 0;
  let seq = 1;
  const timers = new Map();
  const frames = new Map();

  performance.now = () => now;
  function FakeDate(...args) {
    if (!new.target) return new NativeDate(EPOCH + now).toString();
    return args.length ? new NativeDate(...args) : new NativeDate(EPOCH + now);
  }
  FakeDate.prototype = NativeDate.prototype;
  FakeDate.now = () => EPOCH + Math.floor(now);
  FakeDate.parse = NativeDate.parse;
  FakeDate.UTC = NativeDate.UTC;
  window.Date = FakeDate;
  Object.defineProperty(Event.prototype, "timeStamp", { get: () => now, configurable: true });
  try {
    Object.defineProperty(Document.prototype, "hidden", { configurable: true, get: () => false });
    Object.defineProperty(Document.prototype, "visibilityState", { configurable: true, get: () => "visible" });
  } catch {}

  // ---- WebGL: keep the drawing buffer (capture side only), and record what was asked for
  const glLog = [];
  const nativeGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs, ...rest) {
    if (type === "webgl2" || type === "webgl" || type === "experimental-webgl") {
      const merged = Object.assign({}, attrs || {}, { preserveDrawingBuffer: true });
      const ctx = nativeGetContext.call(this, type, merged, ...rest);
      if (ctx && !glLog.some((g) => g.canvas === this)) {
        let actual = null, renderer = null;
        try { actual = ctx.getContextAttributes(); } catch {}
        // the GPU behind the context (ANGLE Metal on this machine; never a software rasteriser)
        try { const dbg = ctx.getExtension("WEBGL_debug_renderer_info"); renderer = dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER); } catch {}
        glLog.push({ canvas: this, id: this.id || "", type, asked: attrs || {}, preserveDrawingBuffer: !!(actual && actual.preserveDrawingBuffer), antialias: !!(actual && actual.antialias), renderer, at: now });
      }
      return ctx;
    }
    return nativeGetContext.call(this, type, attrs, ...rest);
  };

  // ---- clipboard: writeText resolves (logged); nothing reaches the system clipboard
  const clipLog = [];
  try {
    const clip = {
      writeText: (text) => { clipLog.push({ at: now, text: String(text) }); return Promise.resolve(); },
      readText: () => Promise.resolve(clipLog.length ? clipLog[clipLog.length - 1].text : ""),
    };
    Object.defineProperty(Navigator.prototype, "clipboard", { configurable: true, get: () => clip });
  } catch {}

  // ---- randomness: a seeded PRNG (mulberry32) behind a scripted queue
  let seed = 0xca1c5eed >>> 0;
  const prng = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const randQueue = [];
  let randCount = 0;
  Math.random = () => {
    randCount++;
    return randQueue.length > 0 ? randQueue.shift() : prng();
  };

  const schedule = (fn, ms, args, repeat) => {
    const id = seq++;
    const delay = Math.max(repeat ? 1 : 0, Number(ms) || 0);
    timers.set(id, { id, at: now + delay, every: repeat ? delay : 0, fn, args });
    return id;
  };
  window.setTimeout = (fn, ms, ...args) => schedule(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => schedule(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  // React's scheduler prefers setImmediate when it exists (captured at module load)
  window.setImmediate = (fn, ...args) => schedule(fn, 0, args, false);
  window.clearImmediate = window.clearTimeout;
  window.requestAnimationFrame = (cb) => {
    const id = seq++;
    frames.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => void frames.delete(id);
  window.requestIdleCallback = (cb) => schedule(() => cb({ didTimeout: false, timeRemaining: () => 40 }), 1, [], false);
  window.cancelIdleCallback = window.clearTimeout;

  const call = (fn, args) => {
    try {
      if (typeof fn === "function") fn(...args);
    } catch (error) {
      console.error(error);
    }
  };

  // A native MessageChannel, captured before any page script: a macrotask hop that lets every queued
  // microtask (promise continuations, React's root scheduling) and network continuation run.
  const hop = new MessageChannel();
  const hops = [];
  hop.port1.onmessage = () => {
    const r = hops.shift();
    if (r) r();
  };
  const yieldTask = () => new Promise((r) => {
    hops.push(r);
    hop.port2.postMessage(0);
  });

  let frameCount = 0;
  /**
   * Runs every timer due up to target (in order, each followed by a task hop, as a browser drains
   * microtasks between tasks), then one animation frame at target.
   */
  async function runTimers(target) {
    for (let guard = 0; guard < 100000; guard++) {
      let next = null;
      for (const t of timers.values()) if (t.at <= target + EPS && (!next || t.at < next.at || (t.at === next.at && t.id < next.id))) next = t;
      if (!next) break;
      now = Math.max(now, Math.min(next.at, target));
      if (next.every) next.at += next.every;
      else timers.delete(next.id);
      call(next.fn, next.args);
      await yieldTask();
    }
  }
  async function advanceTo(target) {
    if (target < now) target = now;
    await runTimers(target);
    now = target;
    const due = [...frames.values()];
    frames.clear();
    if (due.length) frameCount++;
    for (const cb of due) call(cb, [now]);
    await yieldTask();
  }

  // ---- animations -----------------------------------------------------------------------------
  const P = Animation.prototype;
  const ct = Object.getOwnPropertyDescriptor(P, "currentTime");
  const nativePause = P.pause;
  const nativePlay = P.play;
  const appPaused = new WeakSet();
  const local = new WeakMap();
  const lastAt = new WeakMap();
  const frozen = new WeakMap();
  const seen = new WeakSet();
  const starts = [];
  let internal = false;
  const stats = { appPaused: 0, pageSeeks: 0, pagePlays: 0, finished: 0, born: 0 };

  P.pause = function () {
    if (!internal) {
      appPaused.add(this);
      stats.appPaused++;
    }
    return nativePause.call(this);
  };
  P.play = function () {
    const result = nativePlay.call(this);
    if (!internal) {
      appPaused.delete(this);
      const t = Number(ct.get.call(this)) || 0;
      local.set(this, t);
      lastAt.set(this, now);
      stats.pagePlays++;
    }
    return result;
  };
  Object.defineProperty(P, "currentTime", {
    configurable: true,
    enumerable: ct.enumerable,
    get: ct.get,
    set(value) {
      const driven = local.has(this) || this.playState !== "paused";
      if (!internal && !appPaused.has(this) && driven && value !== null && Number.isFinite(Number(value))) {
        local.set(this, Number(value));
        lastAt.set(this, now);
        stats.pageSeeks++;
      }
      ct.set.call(this, value);
    },
  });

  // Web Animations started by the page begin at this virtual moment, paused at local 0 at once
  const nativeAnimate = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    const a = nativeAnimate.apply(this, args);
    internal = true;
    try {
      nativePause.call(a);
      ct.set.call(a, 0);
    } finally {
      internal = false;
    }
    local.set(a, 0);
    lastAt.set(a, now);
    stats.born++;
    return a;
  };

  const isScrollDriven = (a) => a.timeline && typeof DocumentTimeline !== "undefined" && !(a.timeline instanceof DocumentTimeline);
  const describe = (a) => {
    const el = a.effect && a.effect.target;
    const cls = el ? (typeof el.className === "string" ? el.className : (el.getAttribute && el.getAttribute("class")) || el.tagName) : "";
    const kind = typeof CSSAnimation !== "undefined" && a instanceof CSSAnimation ? "css" : typeof CSSTransition !== "undefined" && a instanceof CSSTransition ? "transition" : "waapi";
    const name = kind === "css" ? a.animationName : kind === "transition" ? a.transitionProperty : "animate";
    const timing = a.effect && a.effect.getTiming ? a.effect.getTiming() : {};
    return { kind, name, cls: String(cls).slice(0, 80), id: (el && el.id) || "", pseudo: (a.effect && a.effect.pseudoElement) || "", dur: Number(timing.duration) || 0, delay: Number(timing.delay) || 0 };
  };

  /** Puts every clock-driven animation at its local time for the current virtual time. */
  function pinAnimations() {
    internal = true;
    try {
      for (const a of document.getAnimations()) {
        if (isScrollDriven(a)) continue;
        if (appPaused.has(a)) continue;
        if (a.playState === "finished" || a.playState === "idle") continue;
        let t;
        if (!local.has(a)) {
          if (a.playState === "paused") {
            frozen.set(a, Number(ct.get.call(a)) || 0);
            continue;
          }
          // first sight: from 0 (or where CSS had frozen it), never from real time already elapsed
          t = frozen.has(a) ? frozen.get(a) : 0;
          if (!seen.has(a)) {
            seen.add(a);
            if (starts.length < 20000) starts.push({ t: now, ...describe(a) });
          }
        } else {
          const rate = Number.isFinite(a.playbackRate) ? a.playbackRate : 1;
          t = local.get(a) + (now - (lastAt.get(a) ?? now)) * rate;
        }
        local.set(a, t);
        lastAt.set(a, now);
        if (a.playState !== "paused") nativePause.call(a);
        const timing = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null;
        const end = timing ? timing.endTime : Infinity;
        if (Number.isFinite(end) && t >= end - EPS) {
          ct.set.call(a, end);
          try {
            a.finish();
          } catch {}
          stats.finished++;
          local.delete(a);
          lastAt.delete(a);
        } else ct.set.call(a, Math.max(0, t));
      }
    } finally {
      internal = false;
    }
  }

  // Between steps (the capture waiting in real time for a lazy chunk, fonts, a screenshot), every
  // new animation is pinned on the next real frame at the virtual time that is standing still.
  let stepping = false;
  (function holdLoop() {
    if (!stepping) {
      try { pinAnimations(); } catch {}
    }
    realRAF(holdLoop);
  })();

  /** One real rendering update (observers deliver their records in it), then a task hop. */
  const realFrame = () => new Promise((r) => realRAF(() => realSetTimeout(r, 0)));

  async function stepTo(target) {
    stepping = true;
    try {
      // anything the page started between steps (an input) starts at this moment
      pinAnimations();
      await advanceTo(target);
      pinAnimations();
      // IntersectionObserver / ResizeObserver records for this step's layout land now
      await realFrame();
      // work they scheduled for "now" (a zero-delay timer, a React render) runs at this same
      // moment; the next animation frame waits for the next step, as after a real paint
      await runTimers(now);
      pinAnimations();
      await new Promise((r) => realSetTimeout(r, 0));
      pinAnimations();
    } finally {
      stepping = false;
    }
  }

  window.__vt = {
    get now() {
      return now;
    },
    realWait: (ms) => new Promise((r) => realSetTimeout(r, ms)),
    /** Advances virtual time by ms (a zero step runs whatever is due now, React renders included). */
    step: (ms) => stepTo(now + (Number(ms) || 0)),
    /** Advances virtual time to exactly "target" ms. */
    stepTo,
    pinAnimations,
    realFrame,
    starts: (from = 0) => starts.slice(from),
    get startCount() {
      return starts.length;
    },
    rand(values) {
      randQueue.push(...values);
    },
    get gl() {
      return glLog.map(({ canvas, ...g }) => ({ ...g, connected: canvas.isConnected }));
    },
    get clipboard() {
      return clipLog.slice();
    },
    get stats() {
      return { ...stats, timers: timers.size, frames: frames.size, frameCount, rand: randCount, now };
    },
  };
})();
`;
