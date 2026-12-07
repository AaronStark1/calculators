#!/usr/bin/env node
/**
 * Caches the app's Google Fonts once (brief §4.2), so every capture and render replays them from
 * disk and nothing leaves the machine while filming. Adapted from bookstore/tools/showreel/
 * fixtures.mjs (Bibliotheca Obscura), whose app linked its stylesheet from index.html; calc
 * @imports it from src/styles/halo.css instead, so the URL is read from there.
 *
 *   node fixtures.mjs      # out/cache/fonts/{stylesheet.css, <hash>-<file>.woff2, manifest.json}
 *
 * The stylesheet is fetched with a modern Chrome User-Agent (Google serves woff2 per UA), every
 * woff2 it names is downloaded, and each face is checked:
 *  - Geist, Geist Mono and Newsreader must all be present;
 *  - which faces cover U+20B9 (₹) is read from the fonts' own cmap tables (the WOFF2 is decoded:
 *    Brotli stream → cmap format 4/12), not guessed from unicode-range, together with the other
 *    glyphs the reel shows (× ÷ − ✓ ⌘ →). A glyph no cached face has falls through to the app's
 *    own fallback stack ("Geist", ui-sans-serif, system-ui, sans-serif / "Newsreader", "Times New
 *    Roman", serif); reel.html declares the same stacks.
 *
 * No other data is needed: calc has no backend and no API. The sample values the reel types are
 * written in timeline.mjs. Fallback when offline (brief §4.2): @fontsource packages installed in
 * tools/showreel/ only; not needed on this run if the fetch succeeds.
 */
import path from "node:path";
import zlib from "node:zlib";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
export const CACHE = path.join(here, "out", "cache");
export const FONT_CACHE = path.join(CACHE, "fonts");
export const FAMILIES = ["Geist", "Geist Mono", "Newsreader"];
/** Glyphs the reel shows that are outside basic Latin. */
export const SPECIAL = { "₹": 0x20b9, "×": 0xd7, "÷": 0xf7, "−": 0x2212, "✓": 0x2713, "⌘": 0x2318, "→": 0x2192, "’": 0x2019, "…": 0x2026, "·": 0xb7 };

/** The stylesheet URL exactly as src/styles/halo.css @imports it. */
export function fontStylesheetUrl() {
  const css = readFileSync(path.join(root, "src", "styles", "halo.css"), "utf8");
  const m = css.match(/@import\s+url\(\s*["']?(https:\/\/fonts\.googleapis\.com\/css2\?[^"')]+)["']?\s*\)/);
  if (!m) throw new Error("no Google Fonts @import in src/styles/halo.css");
  return m[1];
}
/** Cache key for a font host URL: host + path + decoded query (browsers may re-encode the query). */
export const fontKey = (url) => {
  const u = new URL(url);
  return `${u.host}${u.pathname}?${decodeURIComponent(u.search.slice(1))}`;
};
const fontFile = (url) => `${createHash("sha1").update(url).digest("hex").slice(0, 8)}-${path.basename(new URL(url).pathname)}`;
const CHROME_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

/** The recorded font cache: { entries: key → { file, type, url }, faces }. Throws if never recorded. */
export function fontManifest() {
  const file = path.join(FONT_CACHE, "manifest.json");
  if (!existsSync(file)) throw new Error("no font cache: run `npm run fixtures` once");
  return JSON.parse(readFileSync(file, "utf8"));
}

// ------------------------------------------------------------------- WOFF2 → cmap (read-only)

function base128(buf, o) {
  let v = 0;
  for (let i = 0; i < 5; i++) {
    const b = buf[o.p++];
    v = (v << 7) | (b & 0x7f);
    if (!(b & 0x80)) return v >>> 0;
  }
  throw new Error("bad UIntBase128");
}
const KNOWN_TAGS = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "cvt ", "fpgm", "glyf", "loca", "prep", "CFF ", "VORG", "EBDT", "EBLC", "gasp", "hdmx", "kern", "LTSH", "PCLT", "VDMX", "vhea", "vmtx", "BASE", "GDEF", "GPOS", "GSUB", "EBSC", "JSTF", "MATH", "CBDT", "CBLC", "COLR", "CPAL", "SVG ", "sbix", "acnt", "avar", "bdat", "bloc", "bsln", "cvar", "fdsc", "feat", "fmtx", "fvar", "gvar", "hsty", "just", "lcar", "mort", "morx", "opbd", "prop", "trak", "Zapf", "Silf", "Glat", "Gloc", "Feat", "Sill"];

/** Every code point the font's best Unicode cmap subtable maps to a glyph. */
export function woff2Codepoints(buf) {
  if (buf.toString("latin1", 0, 4) !== "wOF2") throw new Error("not a WOFF2 file");
  const numTables = buf.readUInt16BE(12);
  const compressedLength = buf.readUInt32BE(20);
  const o = { p: 48 };
  const tables = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[o.p++];
    const tagIndex = flags & 0x3f;
    let tag;
    if (tagIndex === 0x3f) {
      tag = buf.toString("latin1", o.p, o.p + 4);
      o.p += 4;
    } else tag = KNOWN_TAGS[tagIndex];
    const transformVersion = (flags >> 6) & 3;
    const origLength = base128(buf, o);
    // glyf/loca are transformed unless version 3; every other table only when version != 0
    const transformed = tag === "glyf" || tag === "loca" ? transformVersion !== 3 : transformVersion !== 0;
    const length = transformed ? base128(buf, o) : origLength;
    tables.push({ tag, length });
  }
  const data = zlib.brotliDecompressSync(buf.subarray(o.p, o.p + compressedLength));
  let off = 0;
  let cmap = null;
  for (const t of tables) {
    if (t.tag === "cmap") cmap = data.subarray(off, off + t.length);
    off += t.length;
  }
  if (!cmap) throw new Error("no cmap table");
  const n = cmap.readUInt16BE(2);
  let best = null;
  for (let i = 0; i < n; i++) {
    const platform = cmap.readUInt16BE(4 + i * 8), encoding = cmap.readUInt16BE(6 + i * 8), offset = cmap.readUInt32BE(8 + i * 8);
    const format = cmap.readUInt16BE(offset);
    const score = platform === 3 && encoding === 10 && format === 12 ? 3 : platform === 0 && format === 12 ? 2 : (platform === 3 && encoding === 1) || platform === 0 ? 1 : 0;
    if (score && (!best || score > best.score)) best = { offset, format, score };
  }
  if (!best) throw new Error("no Unicode cmap subtable");
  const cps = new Set();
  const s = cmap.subarray(best.offset);
  if (best.format === 4) {
    const segX2 = s.readUInt16BE(6);
    const ends = 14, starts = 16 + segX2, deltas = starts + segX2, ranges = deltas + segX2;
    for (let k = 0; k < segX2 / 2; k++) {
      const end = s.readUInt16BE(ends + k * 2), start = s.readUInt16BE(starts + k * 2);
      const delta = s.readInt16BE(deltas + k * 2), ro = s.readUInt16BE(ranges + k * 2);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        let g;
        if (ro === 0) g = (c + delta) & 0xffff;
        else {
          const gi = s.readUInt16BE(ranges + k * 2 + ro + (c - start) * 2);
          g = gi === 0 ? 0 : (gi + delta) & 0xffff;
        }
        if (g) cps.add(c);
      }
    }
  } else if (best.format === 12) {
    const groups = s.readUInt32BE(12);
    for (let k = 0; k < groups; k++) {
      const start = s.readUInt32BE(16 + k * 12), end = s.readUInt32BE(20 + k * 12), glyph = s.readUInt32BE(24 + k * 12);
      for (let c = start; c <= end; c++) if (glyph + (c - start)) cps.add(c);
    }
  } else throw new Error(`cmap format ${best.format} not read`);
  return cps;
}

// ------------------------------------------------------------------------------------- fonts

async function recordFonts() {
  await fs.mkdir(FONT_CACHE, { recursive: true });
  const cssUrl = fontStylesheetUrl();
  const res = await fetch(cssUrl, { headers: { "user-agent": CHROME_UA } });
  if (!res.ok) throw new Error(`GET ${cssUrl} → ${res.status}`);
  const css = await res.text();
  await fs.writeFile(path.join(FONT_CACHE, "stylesheet.css"), css);
  const manifest = { recorded: new Date().toISOString(), stylesheet: cssUrl, userAgent: CHROME_UA, entries: {}, faces: [] };
  manifest.entries[fontKey(cssUrl)] = { file: "stylesheet.css", type: "text/css; charset=utf-8", url: cssUrl };
  // each @font-face block: its family, weight range, subset comment and file
  const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*{([^}]*)}/g)];
  for (const [, subset, body] of blocks) {
    const family = body.match(/font-family:\s*'([^']+)'/)?.[1];
    const weight = body.match(/font-weight:\s*([^;]+);/)?.[1]?.trim();
    const url = body.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/)?.[1];
    const range = body.match(/unicode-range:\s*([^;]+);/)?.[1]?.trim();
    if (!family || !url) continue;
    const file = fontFile(url);
    if (!existsSync(path.join(FONT_CACHE, file))) {
      const r = await fetch(url, { headers: { "user-agent": CHROME_UA } });
      if (!r.ok) throw new Error(`GET ${url} → ${r.status}`);
      await fs.writeFile(path.join(FONT_CACHE, file), Buffer.from(await r.arrayBuffer()));
    }
    manifest.entries[fontKey(url)] = { file, type: "font/woff2", url };
    const cps = woff2Codepoints(readFileSync(path.join(FONT_CACHE, file)));
    const has = Object.fromEntries(Object.entries(SPECIAL).map(([ch, cp]) => [ch, cps.has(cp)]));
    manifest.faces.push({ family, weight, subset, file, range, glyphs: cps.size, has });
  }
  await fs.writeFile(path.join(FONT_CACHE, "manifest.json"), JSON.stringify(manifest, null, 2));
  return manifest;
}

async function main() {
  console.log(`fixtures: ${fontStylesheetUrl()}`);
  let manifest;
  try {
    manifest = await recordFonts();
  } catch (e) {
    console.error(`font fetch failed (${e.message}). Fallback (brief §4.2): npm i @fontsource/geist @fontsource/geist-mono @fontsource-variable/newsreader inside tools/showreel/ and serve them for the Google routes.`);
    process.exit(1);
  }
  const files = Object.values(manifest.entries).filter((e) => e.type === "font/woff2").length;
  console.log(`  out/cache/fonts: stylesheet (${manifest.faces.length} @font-face blocks) + ${files} woff2 files`);
  for (const fam of FAMILIES) {
    const faces = manifest.faces.filter((f) => f.family === fam);
    console.log(`  ${fam}: ${faces.length ? "loaded" : "MISSING"} — ${faces.map((f) => `${f.subset} (${f.weight}, ${f.glyphs} glyphs)`).join(", ")}`);
  }
  for (const [ch, cp] of Object.entries(SPECIAL)) {
    const with_ = manifest.faces.filter((f) => f.has[ch]).map((f) => `${f.family}/${f.subset}`);
    console.log(`  U+${cp.toString(16).toUpperCase().padStart(4, "0")} ${ch}: ${with_.length ? with_.join(", ") : "in no cached face → the app's fallback stack (system-ui / Times New Roman) draws it"}`);
  }
  const missing = FAMILIES.filter((fam) => !manifest.faces.some((f) => f.family === fam));
  if (missing.length) {
    console.error(`missing families: ${missing.join(", ")}`);
    process.exit(1);
  }
  console.log("  licence: Geist, Geist Mono and Newsreader are released under the SIL Open Font License 1.1 (fonts.google.com)");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.stack ?? e);
    process.exit(1);
  });
}
