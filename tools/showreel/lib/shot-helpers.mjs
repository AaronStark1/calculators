/**
 * Helpers shared by the shot lists (shots.mjs, shots-vertical.mjs) and the smoke run (smoke.mjs).
 * `centre` / `within` follow bookstore/ and pet_shop/tools/showreel/lib/shot-helpers.mjs; the
 * boot is calc's: a lazy route under Suspense, then the prism engine's own canvas.
 */
import path from "node:path";
import { spawn } from "node:child_process";
import ffmpegPath from "ffmpeg-static";

/** Centre of a Playwright locator, nudged by (dx, dy): a cursor target resolved when its glide starts. */
export const centre = (locate, dx = 0, dy = 0) => async (ctx) => {
  const b = await ctx.box(typeof locate === "string" ? ctx.page.locator(locate).first() : locate(ctx.page));
  return [b.cx + dx, b.cy + dy];
};

/** A point inside the first element matching a CSS selector, as fractions of its box (viewport coordinates, read live). */
export const within = (selector, fx = 0.5, fy = 0.5, nth = 0) => async (ctx) =>
  ctx.js(
    ([s, x, y, n]) => {
      const el = document.querySelectorAll(s)[n];
      if (!el) throw new Error(`no ${s} #${n}`);
      const r = el.getBoundingClientRect();
      return [r.x + r.width * x, r.y + r.height * y];
    },
    [selector, fx, fy, nth],
  );

/** A point inside an element where it will sit once the running window scroll has landed (ctx.vars.scrollTarget). */
export const afterScroll = (selector, fx = 0.5, fy = 0.5) => async (ctx) => {
  const r = await ctx.docRect(selector);
  const y = ctx.vars.scrollTarget ?? (await ctx.js(() => window.scrollY));
  return [r.x + r.w * fx, r.y + r.h * fy - y];
};

/** True once the route has committed: no Suspense fallback, the page's main container and the engine's #gl (page-side; `main` is passed as the argument). */
export const ROUTE_READY = (main) => !document.querySelector(".route-fallback") && !!document.querySelector(main) && !!document.querySelector("#gl");

/**
 * Boots a route for a pre-rolled shot: steps virtual time (React commits a lazy route 300 ms after
 * its fallback appeared: Suspense's throttle runs on the virtual clock) until the route is up, then
 * pre-rolls `preroll` seconds so the .stage fade (1.6 s after 0.2 s) and every entrance are done.
 */
export async function boot(ctx, main, preroll = 2.2) {
  await ctx.until(ROUTE_READY, `the route (${main}) to commit`, 6, main);
  await ctx.ready(`${ctx.id} route`);
  ctx.mark?.("mountedVt", await ctx.js(() => window.__vt.now));
  if (preroll > 0) await ctx.preroll(preroll);
  const s = await ctx.js(() => ({ stage: Number(getComputedStyle(document.querySelector(".stage")).opacity), fallback: !!document.querySelector(".route-fallback") }));
  if (preroll >= 2 && (s.stage < 0.999 || s.fallback)) throw new Error(`${ctx.id}: not settled after the preroll: ${JSON.stringify(s)}`);
}

/** Mean saturation / luma of a region of a JPEG (ffmpeg signalstats): a pixel-level check. */
export function regionStats(file, [x, y, w, h]) {
  return new Promise((resolve, reject) => {
    const args = ["-hide_banner", "-i", file, "-vf", `crop=${Math.round(w)}:${Math.round(h)}:${Math.round(x)}:${Math.round(y)},signalstats,metadata=print:file=-`, "-f", "null", "-"];
    const p = spawn(ffmpegPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("close", (code) => {
      if (code !== 0) return reject(new Error(`signalstats failed on ${path.basename(file)}: ${out.slice(-300)}`));
      const num = (k) => Number(out.match(new RegExp(`lavfi\\.signalstats\\.${k}=([\\d.]+)`))?.[1]);
      resolve({ sat: num("SATAVG"), satMax: num("SATMAX"), luma: num("YAVG"), lumaMax: num("YMAX") });
    });
  });
}
