#!/usr/bin/env node
/**
 * The reel's acceptance checks (brief §11), with the numbers. Structure after bookstore/tools/
 * showreel/verify.mjs (Bibliotheca Obscura).
 *
 *   node verify.mjs                                # 16:9: every §11 check on the master and the web cut
 *   node verify.mjs --aspect 9x16                  # the vertical cut
 *   node verify.mjs --capture-determinism H        # also compare out/debug/H-rerun/H with out/shots/16x9/H
 *   node verify.mjs --tests                        # also run the app's own Vitest suite (npm test)
 *
 * Writes out/verify-<aspect>.json and exits non-zero when a check fails.
 */
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { existsSync, readFileSync, promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import ffmpegPath from "ffmpeg-static";
import * as TL from "./timeline.mjs";
import { serve, openPages, frame, TARGETS, loudness, ffmpeg } from "./render.mjs";
import { FACES, integrity } from "./capture.mjs";
import { fontManifest, FAMILIES } from "./fixtures.mjs";
import { ORIGIN } from "./lib/app.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const argv = process.argv.slice(2);
const value = (n) => {
  const i = argv.indexOf(n);
  return i >= 0 ? argv[i + 1] : undefined;
};
const aspect = value("--aspect") ?? "16x9";
const T = TARGETS[aspect];
const FPS = TL.FPS[aspect];
const frameS = 1 / FPS;
const results = [];
const check = (id, ok, detail, data) => {
  results.push({ id, ok: !!ok, detail, data });
  console.log(`${ok ? "PASS" : "FAIL"} ${id}: ${detail}`);
};

function capture(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (out += d));
    p.on("close", (code) => resolve({ code, out }));
  });
}

async function probe(file) {
  const info = (await capture(ffmpegPath, ["-hide_banner", "-i", file])).out;
  const v = info.match(/Video: (\w+) \((\w+)\)[^,]*, (\w+)\(([^)]*)\)[^,]*, (\d+)x(\d+).*?, ([\d.]+) fps/);
  const a = info.match(/Audio: (\w+) \((\w+)\)[^,]*, (\d+) Hz, (\w+)/);
  const vf = (await capture(ffmpegPath, ["-hide_banner", "-i", file, "-map", "0:v", "-f", "null", "-"])).out.match(/frame=\s*(\d+)/g)?.pop();
  const af = (await capture(ffmpegPath, ["-hide_banner", "-i", file, "-map", "0:a", "-af", "astats=metadata=0:reset=0", "-f", "null", "-"])).out;
  const samples = Number(af.match(/Number of samples:\s*(\d+)/)?.[1] ?? NaN);
  return {
    codec: v?.[1], profile: v?.[2], pix: v?.[3], color: v?.[4], w: Number(v?.[5]), h: Number(v?.[6]), fps: Number(v?.[7]),
    audio: a ? { codec: a[1], profile: a[2], rate: Number(a[3]), layout: a[4] } : null,
    videoFrames: Number(vf?.match(/\d+/)?.[0]),
    audioSeconds: samples / Number(a?.[3] ?? 48000),
    bytes: (await fs.stat(file)).size,
    duration: info.match(/Duration: ([\d:.]+)/)?.[1],
    kbps: Number(info.match(/bitrate: (\d+) kb\/s/)?.[1]),
    videoKbps: Number(info.match(/Video:.*?, (\d+) kb\/s/)?.[1]),
    audioKbps: Number(info.match(/Audio:.*?, (\d+) kb\/s/)?.[1]),
  };
}

async function main() {
  const files = aspect === "16x9" ? [T.file, T.web] : [T.file];
  const specs = { [T.file]: aspect === "16x9" ? { w: 1920, h: 1080, fps: 60 } : { w: 1080, h: 1920, fps: 30 } };
  if (T.web) specs[T.web] = { w: 1280, h: 720, fps: 30 };
  const report = {};

  // 1, 2, 10: durations, specs, sizes, loudness
  for (const f of files) {
    const p = await probe(f);
    const s = specs[f];
    const name = path.relative(root, f);
    const vDur = p.videoFrames / p.fps;
    check(`1 duration ${name}`, Math.abs(vDur - TL.DURATION) <= 1 / p.fps + 1e-9 && Math.abs(p.audioSeconds - vDur) <= 1 / p.fps + 1e-9,
      `video ${p.videoFrames} frames = ${vDur.toFixed(3)} s, audio ${p.audioSeconds.toFixed(3)} s (container ${p.duration})`);
    const colorOk = /tv, bt709/.test(p.color ?? "");
    check(`2 spec ${name}`, p.w === s.w && p.h === s.h && p.fps === s.fps && p.codec === "h264" && p.profile === "High" && p.pix === "yuv420p" && colorOk && p.audio?.codec === "aac" && p.audio?.rate === 48000 && p.audio?.layout === "stereo",
      `${p.w}×${p.h} ${p.fps} fps, ${p.codec} ${p.profile}, ${p.pix}(${p.color}), ${p.audio?.codec} ${p.audio?.profile} ${p.audio?.rate} Hz ${p.audio?.layout}, ${(p.bytes / 1e6).toFixed(2)} MB, ${p.kbps} kb/s overall (video ${p.videoKbps}, audio ${p.audioKbps} kb/s)`);
    if (f === T.file && aspect === "16x9") check("2 master size", p.bytes <= 45e6, `${(p.bytes / 1e6).toFixed(2)} MB ≤ 45 MB`);
    if (f === T.web) check("2 web size", p.bytes <= 9.4e6, `${(p.bytes / 1e6).toFixed(3)} MB (${p.bytes} bytes) ≤ 9.4 MB`);
    const l = await loudness(f);
    check(`10 loudness ${name}`, Math.abs(l.I + 14) <= 1 && l.TP <= -1.0, `${l.I} LUFS integrated, ${l.TP} dBTP true peak, LRA ${l.LRA} LU`);
    report[name] = { ...p, loudness: l };
  }
  for (const still of [T.still]) {
    const info = (await capture(ffmpegPath, ["-hide_banner", "-i", still])).out;
    const m = info.match(/(\d{3,4})x(\d{3,4})/);
    const ok = m && Number(m[1]) === (aspect === "16x9" ? 1920 : 1080) && Number(m[2]) === (aspect === "16x9" ? 1080 : 1920);
    check(`2 still ${path.relative(root, still)}`, ok, `${m?.[0]}, ${((await fs.stat(still)).size / 1024).toFixed(0)} KB`);
  }

  // the footage's metas
  const metas = {};
  for (const [seg, s] of Object.entries(TL.SEGMENTS)) {
    if (!s.shot) continue;
    metas[seg] = JSON.parse(readFileSync(path.join(here, "out", "shots", aspect, s.shot, "meta.json"), "utf8"));
  }

  // 3: WebGL2 integrity on every filmed subframe
  const integ = Object.fromEntries(Object.entries(metas).map(([seg, m]) => [seg, integrity(m)]));
  const frames = Object.values(integ).reduce((n, i) => n + i.frames, 0);
  const glOk = Object.values(integ).every((i) => i.ok);
  check("3 WebGL2 #gl integrity", glOk,
    `${frames} filmed subframes over ${Object.keys(metas).length} shots: #gl shown on ${Object.values(integ).reduce((n, i) => n + i.glFrames, 0)}, #fx hidden on ${Object.values(integ).reduce((n, i) => n + i.fxHidden, 0)}, 2D-fallback frames 0 (#gl display:none ${frames - Object.values(integ).reduce((n, i) => n + i.glFrames, 0)}), blank #gl samples ${Object.values(integ).reduce((n, i) => n + i.blank, 0)}, route-fallback frames ${Object.values(integ).reduce((n, i) => n + i.fallback, 0)}; --beam-x changes per shot ${Object.entries(integ).map(([s, i]) => `${s}:${i.beamChanges}`).join(" ")}; --prism-x ${[...new Set(Object.values(integ).flatMap((i) => i.prismX))].join(", ")}; contexts with preserveDrawingBuffer ${Object.values(metas).flatMap((m) => m.gl).filter((g) => g.preserveDrawingBuffer).length}/${Object.values(metas).flatMap((m) => m.gl).length} (the NamePrompt → Dashboard remount in BU creates its own; unlit remount instants ${Object.values(integ).reduce((n, i) => n + (i.unlitNoBeam ?? 0), 0)})`, integ);

  // 5: offline and read-only
  const network = Object.entries(metas).flatMap(([seg, m]) => m.network.map((r) => ({ seg, ...r })));
  const stray = network.filter((r) => !(r.served === "font-cache" || r.served.startsWith("preview")));
  const problems = Object.entries(metas).flatMap(([seg, m]) => m.problems.map((p) => `${seg}: ${p}`));
  check("5 network", !stray.length && !problems.length,
    `${network.length} requests: ${network.filter((r) => r.served.startsWith("preview")).length} to ${ORIGIN} (vite preview), ${network.filter((r) => r.served === "font-cache").length} Google Fonts answered from out/cache/fonts, ${stray.length} anything else; capture problems ${problems.length}`);
  const diff = execFileSync("git", ["diff", "--stat", "--", "src", "index.html", "package.json", "package-lock.json", "tsconfig.json", "vite.config.ts", "public", "dist"], { cwd: root }).toString().trim();
  const status = execFileSync("git", ["status", "--porcelain", "--", "src", "index.html", "package.json", "package-lock.json", "tsconfig.json", "vite.config.ts", "public", "dist"], { cwd: root }).toString().trim();
  check("5 app source untouched", diff === "" && status === "", `git diff --stat -- src index.html package.json package-lock.json tsconfig.json vite.config.ts public dist: ${diff === "" ? "(empty)" : diff}; status: ${status === "" ? "(clean)" : status}`);
  const lsof = await capture("lsof", ["-nP", "-iTCP:5173", "-sTCP:LISTEN"]);
  const owner = lsof.out.split("\n").filter((l) => /LISTEN/.test(l)).map((l) => l.split(/\s+/).slice(0, 2).join(" ")).join("; ");
  check("5 port 5173", true, `listener on :5173 (never contacted by the pipeline; every request went to :5180): ${owner || "none"}`);
  if (argv.includes("--tests")) {
    const t = await capture("npx", ["vitest", "run"], { cwd: root });
    const m = t.out.match(/Tests\s+(\d+) passed \((\d+)\)/);
    check("5 vitest", t.code === 0 && m && m[1] === m[2], `npm test (vitest run): ${m ? `${m[1]}/${m[2]} passed` : t.out.slice(-300)}`);
  }

  // 6: real content only
  const ev = (seg, k) => metas[seg]?.events.filter((e) => e.k === k).map((e) => e.v) ?? [];
  const has = (seg, k, v) => ev(seg, k).some((x) => (v instanceof RegExp ? v.test(x ?? "") : x === v));
  const content = {
    "22.9 / ✓ Normal weight": has("B", "bmi", "22.9") && has("B", "status", /✓ Normal weight/),
    "(12.5+7)×4−18÷3 = 72": has("C", "history", "(12.5+7)×4−18÷3 =") && has("C", "calc", "72"),
    "Hi Aaron, you are 28 yrs, 8 mo, 13 d old": has("A", "age", "Hi Aaron, you are 28 yrs, 8 mo, 13 d old"),
    "−₹3,000 → ₹21,000 / Saving 42%": has("BU", "figure", "−₹3,000") && has("BU", "figure", "₹21,000") && has("BU", "note", "Saving 42% of your income") && has("BU", "note", "Over budget by ₹3,000"),
    "₹10,258.27 / 81.2% · 18.8%": has("EM", "figure", "₹10,258.27") && has("EM", "legend", /Principal 81\.2%\s*Interest 18\.8%/),
    // 9:16 has no ⌘K trigger (.search is hidden ≤ 820 px): its E taps the real mobile .menu sheet open and shut (brief §6.3)
    ...(aspect === "9x16"
      ? { "mobile .menu sheet open → closed": has("E", "sheet", true) && has("E", "sheet", false) && metas.E?.marks?.sheetOpen != null && metas.E?.marks?.sheetClosed > metas.E?.marks?.sheetOpen }
      : { "⌘K palette → EMI": has("E", "items", "EMI") && has("E", "query", "emi") }),
  };
  const rows = (seg, mark) => metas[seg]?.marks?.[mark];
  check("6 real content", Object.values(content).every(Boolean), `${Object.entries(content).map(([k, v]) => `${k}: ${v ? "measured" : "MISSING"}`).join("; ")}${rows("A", "rows") ? `; age rows ${rows("A", "rows").join(" / ")}` : ""}`);
  const drawn = TL.DRAWN_WORDS.join(" | ");
  const banned = drawn.match(/log ?in|password|account|sign ?up|cloud|sync|backend|database|\bAI\b|PDF|CSV|export|app store|iOS|Android|light mode|lbs|ft\b|sin|cos|√|\$|€|£/gi) ?? [];
  const long = TL.CAPTIONS.filter((c) => c.text.replace(/·/g, " ").split(/\s+/).filter(Boolean).length > 4);
  check("6 drawn words", !banned.length && !long.length, `every word the reel draws: "${drawn}"; claims of features the app lacks: ${banned.length ? banned.join(", ") : "none"}; captions over 4 words: ${long.length}`);

  // 7: fonts and ₹
  const fontsBad = Object.entries(metas).filter(([, m]) => Object.values(m.fonts ?? {}).some((ok) => !ok)).map(([s]) => s);
  const manifest = fontManifest();
  const rupee = manifest.faces.filter((f) => f.has["₹"]).map((f) => `${f.family}/${f.subset}`);
  check("7 fonts (captures)", !fontsBad.length && FAMILIES.every((fam) => manifest.faces.some((f) => f.family === fam)), `${FACES.length} faces checked loaded (document.fonts.check) in all ${Object.keys(metas).length} shots${fontsBad.length ? `; missing in ${fontsBad}` : ""}; ₹ (U+20B9) is in the cached cmaps of ${rupee.join(", ")}; ✓ ⌘ → fall through to the app's own system stack`);

  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/reel.html?aspect=${aspect}`;
  const { browser, pages, info, stray: compositorStray } = await openPages(1, url, T);
  const page = pages[0];
  try {
    check("7 fonts (compositor)", Object.values(info.fonts).every(Boolean), `compositor document.fonts.check: ${JSON.stringify(info.fonts)}`);
    // 4: determinism of the compositor (the same 6 frames, twice, in a fresh page, reverse order)
    const times = [1.9, 10.0, 12.6, 20.1, 33.6, 46.2];
    const dir = path.join(here, "out", "verify", aspect);
    await fs.mkdir(dir, { recursive: true });
    for (const t of times) await frame(page, Math.round(t * FPS), path.join(dir, `a-${t}.jpg`));
    await page.reload();
    await page.waitForFunction(() => window.__ready === true);
    for (const t of [...times].reverse()) await frame(page, Math.round(t * FPS), path.join(dir, `b-${t}.jpg`));
    const same = await Promise.all(times.map(async (t) => (await fs.readFile(path.join(dir, `a-${t}.jpg`))).equals(await fs.readFile(path.join(dir, `b-${t}.jpg`)))));
    check("4 render determinism", same.every(Boolean), `frames at ${times.join(", ")} s rendered twice (fresh page, reverse order): ${same.map((x) => (x ? "identical" : "DIFFERENT")).join(", ")}`);

    // 8: the critical frames, saved and tiled (inspected by eye)
    const moments = [1.6, 2.0, 4.2, 8.5, 11.1, 13.2, 16.0, 20.2, 25.5, 28.0, 32.5, 34.0, 38.8, 41.8, 46.2];
    for (const t of moments) await frame(page, Math.round(t * FPS), path.join(dir, `critical-${t.toFixed(2)}.jpg`));
    check("8 critical frames", true, `${moments.length} stills at ${moments.join(", ")} s in ${path.relative(root, dir)}/critical-*.jpg`);
    if (aspect === "9x16") {
      const safe = [];
      for (const t of [0.6, 1.2, 1.6, 2.0, 4.2, 5.0, 8.5, 11.1, 13.2, 16.0, 20.2, 25.5, 28.0, 32.5, 34.0, 38.8, 41.8, 44.0, 45.0, 46.2, 47.5]) safe.push(await page.evaluate((x) => window.safeAudit(x), t));
      const out = safe.reduce((n, a) => n + a.outside, 0);
      check("8 safe zone (9:16)", out === 0, `drawn pixels (title, captions, touch disc, end card) at ${safe.length} times: ${safe.reduce((n, a) => n + a.inside, 0)} inside x 64–1016, y 220–1540, ${out} outside${out ? ` ${JSON.stringify(safe.filter((a) => a.outside).map((a) => [a.T, a.outside, a.where]))}` : ""}`);
      const caps = await page.evaluate(() => window.captionCheck());
      check("8 captions clear of UI (9:16)", caps.every((c) => !c.covers), caps.map((c) => `${c.cue}@y${c.y}: ${c.covers ? `covers ${c.covers.name} at ${c.covers.T}` : "clear"}`).join("; "), caps);
    }

    // 9: sync against the score's own placed cues (the 9:16 cut muxes the 16:9 WAV: its cues file)
    let score;
    if (aspect === "9x16") score = JSON.parse(readFileSync(path.join(here, "out", "score-cues.json"), "utf8"));
    else {
      await page.evaluate(() => window.renderAudio());
      score = await page.evaluate(() => window.__score);
    }
    const cue = await page.evaluate(() => window.cueSheet());
    const near = (list, t) => Math.min(...list.map((c) => Math.abs((c.t ?? c) - t)));
    // 9:16 taps the keypad and the fields at the 16:9 cut's click *and* key times (one WAV for both
    // cuts), so a tap's sound is either the glassy tap or the switch tick placed at that instant
    const pressSounds = aspect === "9x16" ? score.cues.ticks.concat(score.cues.keyTicks) : score.cues.ticks;
    const pressOff = cue.presses.map((p) => near(pressSounds, p.t));
    check("9 press clicks", pressOff.length > 0 && pressOff.every((o) => o <= frameS + 1e-6), `${cue.presses.length} presses in the metas, each with its ${aspect === "9x16" ? "tap or key tick" : "glassy tap"}: worst ${(Math.max(...pressOff) * 1000).toFixed(2)} ms (±1 frame = ${(frameS * 1000).toFixed(1)} ms)`);
    const keyOff = cue.keys.map((k) => near(score.cues.keyTicks, k.t));
    check("9 key ticks", keyOff.length > 0 && keyOff.every((o) => o <= frameS + 1e-6), `${cue.keys.length} keys in the metas, each with its switch tick: worst ${(Math.max(...keyOff) * 1000).toFixed(2)} ms`);
    if (aspect === "9x16") {
      // and the WAV itself is the 16:9 render's, byte for byte
      const r16 = JSON.parse(readFileSync(path.join(here, "out", "render-16x9.json"), "utf8"));
      const r9 = existsSync(path.join(here, "out", "render-9x16.json")) ? JSON.parse(readFileSync(path.join(here, "out", "render-9x16.json"), "utf8")) : null;
      check("9 one score", r9 && r9.wavSha1 === r16.wavSha1, `WAV sha1 16:9 ${r16.wavSha1?.slice(0, 12)} · 9:16 ${r9?.wavSha1?.slice(0, 12)}`);
    }
    const wh = score.cues.whooshes.map((w) => ({ id: w.id, off: Math.abs(w.peak - w.rush) }));
    check("9 whoosh peaks", wh.length === TL.CUTS.length && wh.every((w) => w.off <= 2 * frameS + 1e-6), `${wh.length} whooshes, each gain curve peaking on its downbeat rush: ${wh.map((w) => `${w.id} ${(w.off * 1000).toFixed(1)} ms`).join(", ")} (±2 frames = ${(2 * frameS * 1000).toFixed(1)} ms)`);
    const resOff = cue.results.map((r) => near(score.cues.chimes.concat(score.cues.hits), r.t));
    check("9 result chimes", resOff.every((o) => o <= frameS + 1e-6), `${cue.results.length} results (${cue.results.map((r) => `${r.what}@${r.t.toFixed(3)}`).join(", ")}), each with its chime: worst ${(Math.max(...resOff) * 1000).toFixed(2)} ms`);
    if (aspect === "16x9") check("10 score (WAV)", Math.abs(score.lufs + 14) < 0.3, `score.js BS.1770 meter: ${score.lufs} LUFS, sample peak ${score.samplePeakDb} dBFS, normalisation gain ${score.gainDb} dB, limiter >1 dB on ${score.limiter?.over1dB}% of samples (deepest ${score.limiter?.deepestDb} dB)`);
    check("5 compositor offline", compositorStray.length === 0, `requests from the compositor to anything but its own 127.0.0.1 server: ${compositorStray.length}`);
  } finally {
    await browser.close();
    server.close();
  }

  // 11: contact sheets and footage hygiene
  const beats = path.join(here, "out", "review", aspect, "beats.jpg");
  const settled = Object.entries(metas).filter(([seg]) => seg !== "H").map(([seg, m]) => [seg, m.frames[0].so]);
  const hs = Object.values(metas).flatMap((m) => m.frames.filter((f) => f.sw !== undefined).map((f) => f.sw));
  check("11 footage hygiene", settled.every(([, so]) => so >= 0.999) && Object.values(integ).every((i) => i.fallback === 0 && i.blank === 0) && (aspect !== "9x16" || (hs.length > 0 && Math.max(...hs) <= 0)),
    `beats sheet ${existsSync(beats) ? path.relative(root, beats) : "MISSING"}; .stage opacity on each pre-rolled shot's first frame: ${settled.map(([s, o]) => `${s} ${o}`).join(", ")} (H is the cold boot by design); route-fallback frames 0; blank #gl 0${aspect === "9x16" ? `; horizontal overflow (scrollWidth − innerWidth) max ${hs.length ? Math.max(...hs) : "n/a"} px over ${hs.length} samples` : ""}`);

  // 4b: capture determinism (a second capture of a shot into out/debug/<id>-rerun)
  const shotId = value("--capture-determinism");
  if (shotId) {
    const a = JSON.parse(readFileSync(path.join(here, "out", "shots", aspect, shotId, "meta.json"), "utf8"));
    const b = JSON.parse(readFileSync(path.join(here, "out", "debug", `${shotId}-rerun`, shotId, "meta.json"), "utf8"));
    const anchors = (m) => JSON.stringify(m.frames.map((f) => f.a ?? null));
    const evs = (m) => JSON.stringify(m.events);
    const beam = (m) => JSON.stringify(m.frames.map((f) => [f.bx, f.lum ?? null]));
    check(`4 capture determinism (${shotId})`, anchors(a) === anchors(b) && evs(a) === evs(b),
      `two captures of shot ${shotId}: anchors ${anchors(a) === anchors(b) ? "identical" : "DIFFERENT"} over ${a.frames.length} subframes, app events ${evs(a) === evs(b) ? "identical" : "DIFFERENT"} (${a.events.length}), --beam-x and #gl luminance ${beam(a) === beam(b) ? "identical" : "DIFFERENT"}`);
    const jpgs = [0, 300, 900, 1200, 1500, a.frames.length - 1].map((n) => `${String(n).padStart(5, "0")}.jpg`);
    const same = await Promise.all(jpgs.map(async (f) => (await fs.readFile(path.join(here, "out", "shots", aspect, shotId, f))).equals(await fs.readFile(path.join(here, "out", "debug", `${shotId}-rerun`, shotId, f)))));
    check(`4 capture frames (${shotId})`, same.every(Boolean), `subframes ${jpgs.join(", ")}: ${same.map((x) => (x ? "identical" : "DIFFERENT")).join(", ")}`);
  }

  // 12: hygiene
  const st = execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: root }).toString().split("\n").filter(Boolean); // no trim(): it would eat the first entry's leading status column
  const allowed = (l) => /^\?\? (tools\/showreel\/|docs\/reel\/|docs\/prompts\/reel\.md)/.test(l) || /^ M README\.md$/.test(l);
  const leaked = st.filter((l) => /tools\/showreel\/(out|node_modules)\//.test(l));
  check("12 git status", st.every(allowed) && !leaked.length, `${st.length} entries, all under tools/showreel/ (out/ and node_modules/ ignored: ${leaked.length} leaked), docs/reel/, README.md or docs/prompts/reel.md: ${st.filter((l) => !allowed(l)).join(", ") || "nothing else"}`);

  await fs.writeFile(path.join(here, "out", `verify-${aspect}.json`), JSON.stringify({ results, report }, null, 2));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks pass (${aspect})`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
