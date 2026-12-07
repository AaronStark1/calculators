/**
 * The app's optics and motion maths, for the reel's edit (timeline.mjs), compositor (reel.html)
 * and score (lib/score.js). A plain ES module with no imports: Node and the page load the same file.
 *
 * Easing. The cubic-bezier solver is the one bookstore/tools/showreel/lib/ease.js ports (Newton,
 * then bisection, as browsers solve CSS timing functions). The curves are calc's own:
 *   EASE_RISE      cubic-bezier(0.2, 0.7, 0.2, 1)   halo.css .rise, the gauge pip, [data-prism] hover,
 *                                                   .sc-card lift: the reel's type reveals and cursor
 *   EASE_STANDARD  cubic-bezier(0.4, 0, 0.2, 1)     MUI's standard curve (the ⌘K palette, the menu
 *                                                   sheet): the reel's optical transitions
 *   EASE_CSS       cubic-bezier(0.25, 0.1, 0.25, 1) CSS `ease`: the .stage entrance fade
 *
 * A transition "rushes" where its easing moves fastest (peakRate): the iris opens fastest, the
 * beam and the gamut bar cross the frame fastest, the channels split widest there. It starts at
 * beat − RUSH × dur, so the rush lands on the downbeat (brief §6), and the whoosh's gain, which
 * follows the easing's own rate, peaks on it by construction.
 *
 * Optics (src/webgl/optics.ts): Cauchy dispersion n(λ) = 1.2 + 0.1 / λ² (λ in µm) through an
 * equilateral prism. The drawn title's four-band fan uses the real deviation of four wavelengths
 * chosen to sit on the halo accents.
 */

/** CSS cubic-bezier(x1, y1, x2, y2). */
export function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return sampleY(t);
      const slope = slopeX(t);
      if (Math.abs(slope) < 1e-6) break;
      t -= err / slope;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 30; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-7) break;
      if (err > 0) hi = t;
      else lo = t;
      t = (lo + hi) / 2;
    }
    return sampleY(t);
  };
}

export const EASE_RISE = cubicBezier(0.2, 0.7, 0.2, 1);
export const EASE_STANDARD = cubicBezier(0.4, 0, 0.2, 1);
export const EASE_CSS = cubicBezier(0.25, 0.1, 0.25, 1);
export const clamp01 = (u) => (u < 0 ? 0 : u > 1 ? 1 : u);
export const easeInOutCubic = (u) => ((u = clamp01(u)) < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

/** Time (0–1) at which an increasing easing reaches `progress`. */
export function invertEasing(ease, progress) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (ease(mid) < progress) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** d ease / du (central difference). */
export function easeRate(ease, u, h = 1e-4) {
  const a = Math.max(0, u - h), b = Math.min(1, u + h);
  return (ease(b) - ease(a)) / (b - a);
}

/** u of the fastest point of an easing (where its derivative peaks). */
export function peakRate(ease, n = 8000) {
  let best = 0, at = 0;
  for (let i = 1; i < n; i++) {
    const r = easeRate(ease, i / n);
    if (r > best) {
      best = r;
      at = i / n;
    }
  }
  return at;
}

/** The rush of the transitions' curve, re-derived rather than typed in. */
export const RUSH_STANDARD = Math.round(peakRate(EASE_STANDARD) * 1e4) / 1e4;

// ------------------------------------------------------------------------------------- colour

/** The halo tokens (src/styles/halo.css, src/constants.ts). */
export const TOKENS = {
  bg: "#151517", bg2: "#1b1b1e", ink: "#ededed", muted: "#a1a1a1", dim: "#6e6e73",
  cyan: "#00d4ff", emerald: "#00f090", amber: "#ffb020", crimson: "#ff3355",
};
export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** The gauge's continuous gradient (BMICalculator.css .gauge-bar): stops and colours. */
export const GAMUT = [[0, TOKENS.cyan], [0.35, TOKENS.emerald], [0.7, TOKENS.amber], [1, TOKENS.crimson]];
/** The gamut gradient at s ∈ [0, 1], as 0–1 RGB. */
export function gamutAt(s) {
  s = clamp01(s);
  for (let i = 1; i < GAMUT.length; i++) {
    if (s <= GAMUT[i][0]) {
      const [s0, c0] = GAMUT[i - 1], [s1, c1] = GAMUT[i];
      const k = (s - s0) / (s1 - s0);
      const a = hexRgb(c0), b = hexRgb(c1);
      return a.map((v, j) => v + (b[j] - v) * k);
    }
  }
  return hexRgb(GAMUT[GAMUT.length - 1][1]);
}

// -------------------------------------------------------------------------------------- optics

/** Cauchy dispersion, n(λ) = 1.2 + 0.1 / λ² with λ in micrometres (optics.ts cauchyIor). */
export const cauchyIor = (nm) => {
  const um = nm / 1000;
  return 1.2 + 0.1 / (um * um);
};

/** The four bands the reel draws, at wavelengths whose hue sits on each halo accent. */
export const BANDS = [
  { name: "crimson", nm: 640, color: TOKENS.crimson },
  { name: "amber", nm: 590, color: TOKENS.amber },
  { name: "emerald", nm: 530, color: TOKENS.emerald },
  { name: "cyan", nm: 488, color: TOKENS.cyan },
].map((b) => ({ ...b, ior: cauchyIor(b.nm) }));

/**
 * Ray through an equilateral prism (apex angle 60°) at incidence `thetaDeg` on the first face:
 * returns the internal angle and the total deviation (degrees), or null on total internal
 * reflection at the second face.
 */
export function prismDeviation(thetaDeg, n, apexDeg = 60) {
  const r = Math.PI / 180;
  const t1 = thetaDeg * r;
  const r1 = Math.asin(Math.sin(t1) / n);
  const r2 = apexDeg * r - r1;
  const s = n * Math.sin(r2);
  if (Math.abs(s) > 1) return null;
  const t2 = Math.asin(s);
  return { internal: r1 / r, exit: t2 / r, deviation: (t1 + t2) / r - apexDeg };
}
