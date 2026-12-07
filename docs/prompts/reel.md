# Prompt: the calc showcase reel (48 s, filmed from the running app)

You are a senior motion designer and a pipeline engineer working in the **calculators** repo (`/Users/aaron.correya/Development/calculators`). Build a **48-second showcase reel** that walks through the real six-route **calc** application — the live WebGL2 optical prism hero, the scroll showcase, all five calculators (`/bmi`, `/calculator`, `/age`, `/budget`, `/emi`), and the `⌘K` command palette — and ship it in three cuts: a **16:9 master**, a **README web cut**, and a **9:16 vertical cut** for social. Hold it to the production standard of the sibling **Bibliotheca Obscura** (`bookstore`) and **Pet Pals** (`pet_shop`) reels and reuse their capture-and-compositor pipeline, adapting it to this app's WebGL2 glass prism engine and dark halo aesthetic.

This brief is written for **Claude Opus 5.5 at max thinking**: spend the budget on verification and repair, not on deliberation.

The reel must be **filmed from the running app**: real React 19 + MUI 7 UI, real 4-pass WebGL2 glass refraction and Cauchy spectral light tracing (`#gl` + `#fx`), real beam-driven CSS reflections (`--beam-x`, `--beam-y`, `--prism-x`, `--prism-y`), real calculations, and real copy. Nothing in it may be mocked up as UI. Animated graphics drawn by the reel itself (opening prism title, optical transitions, cursor / touch indicator, captions, end card) must be plainly reel graphics, never fake app screens.

**Creative spine — "one beam, five instruments."** Unlike flat-paper or flat-ink brands in the sibling repos, **calc** is a working dark-glass optical bench (`#151517`). White light hits an equilateral prism, splits along Cauchy dispersion (`cyan → emerald → amber → crimson`), illuminates dust motes in the beam, and casts a quiet spectral sheen across every display headline, active nav rule, display caustic, equals key, and ratio bar. The reel's own drawn titles, beam-sweep transitions, prism apertures, chromatic aberration splits, and crystalline ambient score are cut from that exact glass-and-spectrum language. **Light is the subject; restraint is the polish.**

**This is a one-shot run.** The user starts it and expects the finished reel at the end, with no check-ins. Never stop to ask for confirmation, wait for approval between steps, or end with a plan instead of outputs.
- Work through §12 in order, verifying each step yourself.
- When a check fails, fix it and re-check. If it still can't be made to work, take the fallback named in this brief and carry on.
- If there is no named fallback, choose the simplest honest alternative that keeps the house rules, and record it in the final report.
- Stop early only for something outside your control (such as no Chrome, no disk space, or no network for the one-time Google Fonts cache). Even then, finish everything that doesn't depend on it.

Do not commit or push. **Do not change any app source code** (`src/`, `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `public/`, `dist/`). If a shot seems to need an app change, work around it in `tools/showreel/` (via capture-side injected CSS or scripting, or adjust the shot) and note it in the final report. Never add hooks to the app source. Observers and WebGL/clock shims injected by the capture tool via `addInitScript` are fine; edits to `src/` are not.

> **Do not disturb port 5173.** Port `5173` may already be occupied on this host (e.g. Docker / dev server). Build a fresh production bundle straight into `tools/showreel/out/app-dist` and serve it via `vite preview` on port **5180** (`--strictPort --host localhost`), owned by `tools/showreel/lib/app.mjs` and stopped cleanly on exit. Never touch `dist/` at the repo root.

---

## 1. Read first

**The reference pipelines in sibling directories (read-only — do not modify anything in them; copy and adapt into `tools/showreel/` and cite them in your report):**
- **Bibliotheca Obscura** (`/Users/aaron.correya/Development/bookstore/tools/showreel/`): closest architectural sibling — Vite + React 19 + TypeScript production build served by `vite preview` via `lib/app.mjs`, React 19 `setImmediate` + `stepTo` virtual clock (`lib/vclock.js`), Google Font caching (`fixtures.mjs`), `lib/ease.js`, `capture.mjs`, `reel.html` WebGL2 compositor with 3-subframe × 4-camera-sample motion blur, `render.mjs`, `smoke.mjs`, `verify.mjs`.
- **Pet Pals** (`/Users/aaron.correya/Development/pet_shop/tools/showreel/`): clean `timeline.mjs` beat/press separation (`onBeat`, `PRESS_S`, `q90`), `shots-vertical.mjs` 9:16 structure, `render.mjs` with two-pass `ebur128` / `loudnorm` audio checks, and `lib/score.js`.
- **SpecShield QA** (`/Users/aaron.correya/Development/HacktoberFest/specshield-qa/showreel/showreel.html`): dark-surface (`#000`/slate) multi-pass WebGL2 bloom (`BRIGHT_FRAG`, `BLUR_FRAG`, `FINAL_FRAG`) and glowing beam/rim shaders. Compare its bloom restraint against `calc`'s `--bg` (`#151517`) so dark UI stays rich and never washes out.

**This app (read all of it, since the reel depends on exact markup, optical math, and CSS tokens):**
- `README.md`, `docs/PRISM_REFLECTION_IMPLEMENTATION.md`, `docs/PRISM_LIGHT_AND_LAYOUT_PLAN.md`;
- `src/constants.ts` (`SPECTRAL`, `BMI_STATUS_COLORS`, `TOOLS`, `REPO_URL`) and `src/theme.ts`;
- `src/styles/halo.css` (Google Fonts `@import`, `:root` tokens, `.reflect-text` / `data-text`, beam caustics, `.nav`, `.hero`, `.wordmark`, `.rise`, `.stage` fade), `src/styles/tool.css` (`.glass-card`, `.tool-title[data-prism]`, `.panel`, `.figure`, `.ratio-bar`), `src/LandingPage.css`, `src/ShowcaseCard.css`, `src/Calculator.css`, `src/BMICalculator.css`;
- `src/App.tsx` (`HashRouter`, 6 lazy routes), `src/SiteNav.tsx`, `src/LandingPage.tsx`, `src/ShowcaseCard.tsx`, `src/ToolPage.tsx`, `src/Field.tsx`;
- all five tools and their pure logic modules: `src/{BMICalculator,Calculator,AgeCalculator,BudgetCalculator,EmiCalculator}.tsx` and `src/lib/{bmi,evaluate,age,budget,emi,format}.ts`;
- the entire prism engine: `src/webgl/{PrismStage.tsx,optics.ts,lightPainter.ts,glassRenderer.ts,glassShaders.ts,prismGeometry.ts,studio.ts,interaction.ts,reflection.ts}`;
- `public/favicon.svg` (the brand mark: `#151517` rounded square + `#ededed` triangle `M32 15 52 49H12z`).

**Trust the code over older markdown docs.**

---

## 2. Facts about the app the reel depends on (verified against source; re-check them)

**Stack and run.**
- React 19.1 + Vite 7.1 + TypeScript 6 + MUI 7.3 + Emotion 11 + `react-router-dom` 7 (`HashRouter`) + `three` r180.
- `vite.config.ts` uses `base: './'`, splits `three` into its own manual chunk, and every route in `App.tsx` is `React.lazy(...)` behind `<Suspense fallback={<div className="route-fallback">...</div>}>`.
- **Routes are hash routes:** `/#/`, `/#/bmi`, `/#/calculator`, `/#/age`, `/#/budget`, `/#/emi`. Always wait for `.route-fallback` to unmount and the target page's `#gl` and main container (`.copy`, `.glass-card`) to mount before considering a navigation or `prepare()` complete.
- **Zero backend, zero external API calls.** Everything runs locally in the browser; `BudgetCalculator` uses `sessionStorage['username']` and `localStorage['calc.budget:<username>']`.

**Palette (`src/styles/halo.css` & `src/constants.ts`, fixed — do not introduce unrelated hues):**

| Token | Value | Role |
|---|---|---|
| `--bg` | `#151517` | page canvas |
| `--bg-2` | `#1b1b1e` | panels, glass card fallback, dialog surfaces |
| glass surface | `rgba(27, 27, 30, .72)` | `.glass-card` / `.sc-card` (`1px solid var(--line)`, blur 16px / 12px) |
| `--ink` | `#ededed` | primary text, wordmark, figures, white `=` button base |
| `--muted` | `#a1a1a1` | secondary text, nav links, descriptions |
| `--dim` | `#6e6e73` | labels, hints, history |
| `--line` / `--line-strong` | `rgba(255,255,255,.12)` / `rgba(255,255,255,.22)` | hairline borders & seams |
| `--chip` | `rgba(255,255,255,.04)` | filled input fill, search trigger |
| `--cyan` | `#00d4ff` | Arithmetic · underweight |
| `--emerald` | `#00f090` | Biometrics · normal · saving · principal |
| `--amber` | `#ffb020` | Age · EMI · overweight · `AC` / `DEL` keys |
| `--crimson` | `#ff3355` | Budget · obesity · over budget · interest |

**Type (`src/styles/halo.css` — note the `@import` lives in CSS, NOT `index.html`):**
- Loaded from `https://fonts.googleapis.com/css2?family=Geist:wght@300..600&family=Geist+Mono:wght@400..500&family=Newsreader:opsz,wght@6..72,300..500&display=swap`.
- `--serif`: `"Newsreader", "Times New Roman", serif` (`opsz` up to 72 for wordmark/titles/figures, 48 for `.sc-title` / `.age-line` / `.bmi-value`).
- `--sans`: `"Geist", ui-sans-serif, system-ui, sans-serif`.
- `--mono`: `"Geist Mono", ui-monospace, "SF Mono", Menlo, monospace` (`.calc-display`).
- **Verify `₹` (`U+20B9`) glyph fallback:** check whether cached `Geist`/`Newsreader` woff2 files contain `U+20B9`; in the app it falls through to system sans cleanly — match `"Geist", system-ui, sans-serif` / `"Newsreader", "Times New Roman", serif` in `reel.html` so no currency glyph ever renders as a missing box.

**Exact UI facts & behaviour the shots rely on (all real, all in code):**
- **Prism engine (`src/webgl/`):**
  - Renders an additive 2D Cauchy-dispersed ray tracer (`optics.ts` `n(λ) = 1.2 + 0.1 / λ²`, 40 wavelengths + 70 drifting dust motes) into `#fx`, and composites it through a 4-pass WebGL2 filleted equilateral prism (`#gl`) with `HalfFloatType` target, up to 3 internal reflections, studio environment reflections, and `perspectiveCamera` tilt up to `3.5°`.
  - **CSS entrance fade:** `.stage { opacity: 0; animation: fade 1.6s .2s ease forwards; }` (`1.8 s` total to full opacity!). Any shot that does not film a cold boot from `0` must preroll at least `2.0 s` so the prism stage and `.rise` elements are at 100% opacity before the shot begins.
  - **Pointer steering (`interaction.ts`):** height (`y`) swings incidence angle (`aim[0]`), width (`x`) slides entry point (`aim[1]`), and `orbit` tilts camera. At rest (`IDLE_SECONDS = 6`), the virtual pointer circles smoothly (`AUTO_POINTER_PERIOD_SECONDS = 18`, `radius = 0.34`). On `pointermove`, it hands over in `0.18 s` (`HANDOVER_OUT_SECONDS`).
  - **Live CSS reflection bridge (`PrismStage.tsx` + `reflection.ts`):** writes `--beam-x`, `--beam-y` (rounded, threshold `0.004`) and `--prism-x`, `--prism-y` to `document.documentElement.style`. Drives `.wordmark` reflection band, `.brand-name::after`, active nav underline, `.showcase-heading em`, `.tool-title::after`, `.calc-display::before`, `=` button `::before`, `.tool-result::before`, `.panel::before`, `.gauge::before`, `.gauge-pip` glow, `.ratio-bar` glow, and `.figure` / `.row dd` subtle spectral shadow.
  - **Tool pages run the engine at `intensity={0.4} orbit={0.4}`** (`--sheen-opacity: .10`), while the landing hero runs at `intensity={1} orbit={1}` (`--sheen-opacity: .18`).
- **Landing Hero & Showcase (`LandingPage.tsx`, `ShowcaseCard.tsx`):**
  - `.wordmark`: `calc` · `.lede`: `Five calculators,` / `one premium interface.` · 5 tabs (`Biometrics`, `Arithmetic`, `Age`, `Budget`, `EMI`) with `160 ms` `.swap` crossfade · `#copy` button shows `.ok` checkmark for `1400 ms`.
  - Below hero (`min-height: 100svh`): `.showcase` (`border-top` lit at `--prism-x`) with heading `"Everything you calculate, beautifully resolved."` (`em` carries repeating 260% spectral gradient) and 5 `.sc-card`s in a **3-2 grid at ≥1000 px** (1-col on mobile `≤600 px`). `IntersectionObserver` (`threshold: 0.12`) triggers `.visible` staggered `80 ms` per card (`--delay`). Hovering lifts `-3 px`, doubles `.sc-title` `--accent` glow, brightens top-left radial glow.
- **Biometrics (`/bmi`, `BMICalculator.tsx`):**
  - Title: `Calculate Your BMI` (`data-prism` hover splits into offset Cyan/Emerald/Amber/Crimson chromatic-aberration shadows over `0.4 s`).
  - `70` kg, `175` cm → `Your BMI is: 22.9`, `✓ Normal weight` (`#00f090`), `.gauge-pip` slides `0 → 39.5%` (`pip-in 1.1s .15s` backwards; subsequent changes transition `left .7s`). Threshold ticks at `18.5`, `25`, `30`.
- **Arithmetic (`/calculator`, `Calculator.tsx`):**
  - Title: `Calculator` (`data-prism`). 5×5 CSS grid keypad (`AC`, `DEL` in amber, `(`, `)`, `%`, `0–9`, `÷`, `×`, `−`, `+`, 2×2 white `=` key with sliding `--reflect` band).
  - Real `keydown` listener (`FLASH_MS = 130 ms` `.flash` highlight + `--beam-glow` ring on outlined keys). Recursive-descent parser (`evaluate.ts`, zero `eval()`): `(12.5+7)*4-18/3` + `Enter` → `.calc-history` shows `(12.5+7)×4−18÷3 =`, `.calc-value` shows `72`.
- **Age (`/age`, `AgeCalculator.tsx`):**
  - Title: `How old, exactly?` (`data-prism`). Wide 2-col `.glass-card`.
  - With `Date` pinned to **`2026-11-27 12:00 UTC`**: Name `Aaron`, Date of birth `1998-03-14` → `Hi Aaron, you are 28 yrs, 8 mo, 13 d old`, `Total days lived: 10,485`, `Born on a: Saturday`, `Next birthday: in 107 days`.
- **Budget (`/budget`, `BudgetCalculator.tsx`):**
  - Two real states: `NamePrompt` (`"What’s your name?"`, `#budget-name` → `Aaron`, `Let’s go`) and `Dashboard` (`"Hi, Aaron."`, Monthly Income `50000` + 5 categories: `Rent/Mortgage`, `Groceries & Food`, `Transportation`, `Entertainment & Leisure`, `Other Expenses`).
  - Balance updates live on every keystroke (`summarise()`): entering Income `50000`, Rent `15000`, Groceries `8000`, Transport `3000`, Leisure `2000`, Other `25000` trips into crimson **`−₹3,000`** (`Over budget by ₹3,000`), then correcting `Other Expenses` to `1000` flips it cleanly into emerald **`₹21,000`** (`Saving 42% of your income`, ratio bar `Spent 58%` / `Left 42%`).
- **EMI (`/emi`, `EmiCalculator.tsx`):**
  - Title: `Loan Repayment` (`data-prism`).
  - Loan Amount `500000`, Annual Interest Rate `8.5`, Loan Tenure `5` → Monthly EMI **`₹10,258.27`** (`for 60 months`), Total Payment `₹6,15,496.20`, Total Interest `₹1,15,496.20`, ratio bar **`Principal 81.2%` (emerald) / `Interest 18.8%` (crimson)**.
- **Command Palette (`SiteNav.tsx`):**
  - `Meta+k` (on macOS UA, label reads `Search… ⌘ K`) opens `<Dialog>` with `.palette-input`, typing filters routes live, `ArrowDown`/`Enter` navigates.

**Do not show or imply anything the app does not have:**
- a backend, database, login/auth/passwords (Budget asks only for a display name stored in `sessionStorage`/`localStorage`), user accounts, or cloud sync;
- scientific trig/log keys (`sin`, `cos`, `√`) or a multi-line tape in Arithmetic;
- imperial units (`lbs`, `ft/in`) in BMI, or currencies other than `₹` in Budget/EMI;
- a light mode toggle, custom colour picker, export-to-PDF/CSV, or native app-store app (9:16 shows the real responsive web app).

---

## 3. Deliverables and file layout

```
tools/showreel/                      # new; modelled on bookstore/ & pet_shop/ tools/showreel/
  package.json                       # playwright-core 1.64.1, ffmpeg-static 5.3.0
  .gitignore                         # node_modules/  out/
  timeline.mjs                       # THE edit decision list: beats, segments, cuts, inputs,
                                     # caption cues — single source of truth
  fixtures.mjs                       # caches Google Fonts CSS + woff2 files from src/styles/halo.css
                                     # into out/cache/fonts/; checks U+20B9 coverage
  lib/app.mjs                        # builds src/ into out/app-dist and serves on :5180 (vite preview)
  lib/vclock.js                      # virtual time + React 19 setImmediate + WebGL2 preserveDrawingBuffer
                                     # + seeded clipboard + IntersectionObserver/rAF/CSS pinning
  lib/optics.js                      # Cauchy dispersion curve, spectral LUT & cubic-bezier easings for reel.html
  lib/score.js                       # OfflineAudioContext 48 kHz score + spectral sfx (§9)
  shots.mjs                          # 16:9 shot list (1600×900 DSF 1.5, 180 subframes/s)
  shots-vertical.mjs                 # 9:16 shot list (432×768 DSF 3, 90 subframes/s, touch)
  capture.mjs                        # --aspect 16x9|9x16, --only, --sheet, --workers
  smoke.mjs                          # clock, WebGL2 #gl, clipboard & IntersectionObserver gate (§5.1)
  verify.mjs                         # automated acceptance checker (§11)
  reel.html                          # WebGL2 optical compositor; ?aspect=16x9|9x16
  render.mjs                         # --aspect, --beats, --at, --range, --audio, --encode, --crf
docs/reel/
  calc-reel.mp4                      # master 16:9 (1920×1080, 60 fps, 48.00 s)
  calc-reel-web.mp4                  # README web cut (1280×720, 30 fps, ≤ 9.4 MB)
  calc-reel-vertical.mp4             # 9:16 social cut (1080×1920, 30 fps, 48.00 s)
  calc-reel-thumb.jpg                # 1920×1080 poster
  calc-reel-vertical-cover.jpg       # 1080×1920 cover
```

`npm` scripts inside `tools/showreel/package.json`: `fixtures`, `smoke`, `capture`, `render`, `beats`, `audio`, `verify`, each accepting `-- --aspect 9x16` where applicable.

Update `README.md` (the only existing root file you may edit, besides `.gitignore` if ignoring nothing outside `tools/showreel/`):
- Near the top (just below the existing `Try it live` link), add a centred `"▶ Watch the 48-second reel"` link pointing at `docs/reel/calc-reel-web.mp4` with `docs/reel/calc-reel-thumb.jpg`.
- Add a concise **Reel** section (before `## Credits`) covering the files in `tools/showreel/`, how to re-render, and the honesty line: *"Filmed directly from the running production build under deterministic virtual time. Google Fonts (`Geist`, `Geist Mono`, `Newsreader`) are cached locally before capture; all WebGL2 prism refraction, pointer caustics and calculator outputs are real."*
- Leave the rest of `README.md` untouched.

---

## 4. Data, fonts & offline isolation

1. **Production build only (`lib/app.mjs`).** Run `npx vite build --outDir tools/showreel/out/app-dist --emptyOutDir` from the repo root (skipping `tsc -b` or root `dist/`), and serve it via `npx vite preview --outDir tools/showreel/out/app-dist --port 5180 --strictPort --host localhost`. Never touch `:5173`.
2. **Fonts: cache once (`npm run fixtures`), replay forever.**
   - `fixtures.mjs` extracts the exact Google Fonts `@import` URL from `src/styles/halo.css`, fetches the stylesheet with a modern Chrome User-Agent, downloads every referenced `.woff2` file into `tools/showreel/out/cache/fonts/`, writes `manifest.json`, and prints whether `Geist`, `Geist Mono`, and `Newsreader` loaded.
   - **Fallback** if offline/network error occurs during `fixtures`: install `@fontsource/geist`, `@fontsource/geist-mono`, `@fontsource-variable/newsreader` **inside `tools/showreel/` only** (never root `package.json`) and fulfil Google Font routes from them.
3. **Strict stray-host guard:** during capture, `context.route` only permits `http://localhost:5180/**`, `data:` / `blob:`, and `https://fonts.googleapis.com/**` / `https://fonts.gstatic.com/**` fulfilled strictly from `out/cache/fonts/`. Any cache miss or request to any other host (including GitHub or Netlify) aborts and **fails the shot**.
4. **Clipboard & platform determinacy:**
   - Grant `clipboard-read` / `clipboard-write` on the browser context OR install a lightweight virtual `navigator.clipboard.writeText` returning `Promise.resolve()` in `vclock.js` so clicking `#copy` in headless Chromium deterministically toggles `.copy-btn.done` for `1400 ms` virtual time.
   - Keep `navigator.userAgent` matching macOS Chrome in 16:9 (`⌘ K` label in `SiteNav`) or consistent across runs.
5. **Storage:** leave `sessionStorage` and `localStorage` clear at the start of every shot (except if any retry shot specifically starts mid-dashboard — prefer starting `/budget` at the real `NamePrompt` so the user-onboarding is genuine). Use sample values only (`Aaron`, `1998-03-14`, `70`/`175`, `(12.5+7)*4-18/3`, `50000` income, `500000` / `8.5%` / `5 yrs`).

---

## 5. Capture

### 5.1 The virtual clock (`lib/vclock.js`) + WebGL2 Prism stability

Start from `bookstore/tools/showreel/lib/vclock.js` (keeping `EPOCH = Date.UTC(2026, 10, 27, 12, 0, 0)` so `AgeCalculator`'s `1998-03-14` yields the exact `28 yrs, 8 mo, 13 d` / `10,485` days / `Saturday` / `in 107 days`, `setImmediate` for React 19, `stepTo(target)`, `finish()` for CSS animations & transitions, and `starts` logging), and add **three `calc`-specific requirements**:

1. **Force `preserveDrawingBuffer: true` on WebGL2 (capture-side only).**
   `src/webgl/glassRenderer.ts` creates its `#gl` context without `preserveDrawingBuffer: true`. In `vclock.js`, wrap `HTMLCanvasElement.prototype.getContext`: when `type === 'webgl2' || type === 'webgl'`, merge `{ preserveDrawingBuffer: true }` into the context attributes before delegating to the native `getContext`. This guarantees the 4-pass glass prism never clears its swapchain buffer between `stepTo()` and Playwright's `page.screenshot()`, without touching a single line of `src/`.
2. **Real `rAF` + CSS variable tracking for the prism.**
   `PrismStage.tsx` reads `performance.now()` at mount (`lastFrame`) and computes `dt` from the virtual `now` passed to `requestAnimationFrame`. Verify that stepping at `180 subframes/s` (`dt = 5.555 ms`) smoothly advances `interaction.ts`'s `autoTime`, updates `#fx` dust motes, renders `#gl`, and updates `--beam-x`, `--beam-y`, `--prism-x`, `--prism-y` on `<html>`.
3. **`hover` state & `IntersectionObserver` across virtual scroll.**
   - In `shots.mjs`, when hovering `.tool-title` (`[data-prism]`) or `.sc-card`, move the real Playwright mouse (`page.mouse.move(x, y)`) **and** dispatch `pointermove` so BOTH `interaction.ts`'s prism aim (`window` `pointermove`) AND CSS `:hover` (`[data-prism]:hover` chromatic aberration / `.sc-card:hover` lift) trigger genuinely!
   - When scrolling `.showcase` into view, step `vstep()` in small increments (`5.555 ms`) over an eased scroll curve (`easeInOut`) so `IntersectionObserver` fires inside `realFrame()` and `.sc-card` receives `.visible` with its exact `80 ms` stagger.

**Prove the clock & WebGL2 engine before filming real shots (`npm run smoke`):**
Film ~2–3 s of each smoke case and inspect `--sheet` JPEGs yourself:
- **(a) WebGL2 `#gl` health & beam reflection:** landing hero renders `#gl` (confirm `#gl` present, `display !== 'none'`, `#fx` visibility `'hidden'`), `--prism-x` and `--beam-x` populated on `<html>`, pointer sweep moves `--beam-x` and bends the refracted spectrum cleanly across frames.
- **(b) Hero tab swap & clipboard copy:** click `#tab-1` (`Arithmetic`) → `.cmd-text` swaps (`160 ms`); click `#copy` → `.copy-btn.done` appears (`1400 ms`), then clears.
- **(c) Scroll & Showcase reveal:** scroll to `.showcase` → `IntersectionObserver` adds `.visible` to all 5 `.sc-card`s in order; hover `Biometrics` card → accent glow & lift visible.
- **(d) Title hover + BMI pip slide (`/bmi`):** hover `.tool-title[data-prism]` → chromatic shadows visible in pixels; submit `70` / `175` → `22.9`, `✓ Normal weight`, `.gauge-pip` slides `0% → 39.5%`.
- **(e) Keypad & keyboard flash (`/calculator`):** real key presses `(`, `1`, `2`, `Enter` flash `.keypad button.flash` (`130 ms`) and evaluate safely to `72` (never `eval()`).
- **(f) Budget live flip (`/budget`) & deterministic Age (`/age`):** `NamePrompt` → `Aaron` → `Dashboard` flips crimson (`Over budget`) → emerald (`Saving 42%`); Age (`1998-03-14`) prints `28 yrs, 8 mo, 13 d` and `10,485`.
- **(g) `⌘K` Command Palette & Determinism:** `Meta+k` opens MUI `<Dialog>` palette, typing `emi` filters cleanly; filming shot `H` (or 2 s of `B`) twice yields byte-identical JPEGs on chosen subframes.

**Fallbacks:** if `Meta+k` in headless Chrome hits a shortcut issue on Linux/Mac, also verify `Control+k` or clicking `.search` trigger; if `#copy`'s clipboard rejection still occurs, stub `navigator.clipboard.writeText` cleanly inside `vclock.js`. Never drop WebGL2 `#gl`: if `#gl` fails to spin up in headless, diagnose Chrome GPU flags (`--use-angle=metal --enable-gpu --ignore-gpu-blocklist`) immediately before proceeding.

### 5.2 Browser and viewport

- **Browser:** system Chrome (`channel: 'chrome'`), `reducedMotion: 'no-preference'`, args:
  `['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']`.
- **16:9:** viewport **`1600 × 900` at `deviceScaleFactor: 1.5`** (captured stills **`2400 × 1350`**). Zoom headroom up to `1.25×` stays tack-sharp at 1080p.
- **9:16:** viewport **`432 × 768` at `deviceScaleFactor: 3`** (captured stills **`1296 × 2304`**), `isMobile: true, hasTouch: true`. Note that `432 < 820` (`MOBILE_BREAKPOINT` in `prismGeometry.ts`), so the app renders its real compact mobile composition: stacked `.copy`, prism staged underneath, `.menu` sheet icon instead of `.links`, 1-column `.showcase-grid`, stacked `.tool-columns`. Touch taps/swipes work; desktop `:hover`-only effects (card hover / `[data-prism]:hover`) naturally do not appear on touch. Zoom headroom `1.2×`.
- **Subframes:** `SUB_FPS = 180` for 16:9 (3 subframes per 60 fps frame), `SUB_FPS = 90` for 9:16 (3 subframes per 30 fps frame). All segment `from` offsets and input timestamps are quantised to multiples of `1/90 s` (`q90`) so both cuts land cleanly on captured subframes.
- **Disk:** expect ~3–4 GB of JPEGs in `tools/showreel/out/` (gitignored). Check free disk space first (`> 10 GB` free).

### 5.3 Shot list & anchors (`shots.mjs` & `shots-vertical.mjs`)

Use `prepare()` prerolls (`>= 2.0 s` for all non-boot shots so `.stage`'s `1.8 s` fade and `.glass-card` mount are settled; for shot **`H`**, start near `0` or pre-settle `.stage` only slightly after `0.2 s` so we actually capture the luminous entrance of the prism and `.rise` copy!).
Record bounding-box anchors every 3rd subframe into `meta.json` (`wordmark`, `prismStage`, `tabs`, `cmd`, `copyBtn`, `showcaseHeading`, `cardBmi`, `cardCalc`, `cardAge`, `cardBudget`, `cardEmi`, `toolTitle`, `result`, `gaugePip`, `calcDisplay`, `equalsKey`, `budgetFigure`, `ratioBar`, `palettePaper`, `navSearch`) so cameras and optical transitions can lock onto real screen coordinates.

---

## 6. The edit: 48.0 s at 120 BPM

The grid is **120 BPM, 4/4: a beat = 0.50 s, a bar = 2.00 s**, downbeats on even seconds (`0, 2, 4, …, 46, 48`). Total length = **48.00 s** (24 bars).

**Transition rush timing rule:** start every drawn transition so its perceptual rush/swap hits the even-second downbeat (`beat − RUSH × dur`). Let segments overlap cuts by `±0.45 s` so both incoming and outgoing shots are already alive across every cut.

### 6.1 Timeline (16:9 master; 9:16 uses the same beat times, see §6.3)

| Reel time | Segment / Cut | What happens on screen | Camera (`zoom` 1 = full viewport) | Sound |
|---|---|---|---|---|
| **0.00–2.45** | **`TITLE`** (drawn on `#151517` + subtle ambient prism stage) | Dark studio canvas (`#151517`). **0.00:** a sharp white incident ray strikes from the left onto the centered brand triangle (`M12 3 22 20H2z`), splitting at **0.35** into a glowing 4-band Cauchy dispersion fan (`cyan → emerald → amber → crimson`) across the right side. **0.50:** `"calc"` (Newsreader 72 opsz) rises cleanly from a baseline mask as a luminous spectral sheen passes left-to-right across the letters. **1.00:** a `1 px` `--line-strong` rule wipes under it (`0.40 s`), followed by tracked Geist kicker `"FIVE CALCULATORS · ONE PRISM"`. | `1.00 → 1.03` | warm low sub swell at `0.00`, crystalline glass ping at prism strike `0.35`, soft brushed pulse entering |
| **1.55–2.45** | **`T1` Prism Aperture Iris** (rush **2.00**) | The equilateral filleted prism triangle (`prismGeometry` proportions) blooms outward from the brand mark with a bright white + spectral Cauchy rim (`§7.1`), revealing the live app landing hero inside. | | prism sweep whoosh peaking at **2.00 downbeat**, crystalline main beat drops |
| **1.55–10.45** | **`H`** Hero + Scroll Showcase (`/`) | **2.00–5.50:** Real landing hero (`calc / Five calculators, one premium interface.`) + real WebGL2 prism. Cursor glides smoothly from `(420, 480)` across the stage toward `(1180, 320)` (`2.60–4.40`), bending the beam and sweeping `--beam-x` reflection across the wordmark and active nav underline. Click **`Arithmetic`** tab at `3.75` (command swaps `160 ms`), click **`#copy`** at `4.75` (`✓` toggles). **5.50–9.80:** Smooth eased scroll down into `.showcase` (*"Everything you calculate, beautifully resolved."*). All 5 `.sc-card`s stagger in (`80 ms` apart via real `IntersectionObserver`) in the 3-2 grid. Cursor moves onto **Biometrics** (`8.50`), lighting its emerald aura & `−3 px` lift, and clicks **`Open →`** at `9.65`. | `1.00 → 1.05` follow pointer near prism → `1.00` during scroll down → `1.08` gentle push toward Biometrics card | glassy key arpeggio, soft clicks at `3.75` & `4.75`, subtle low-pass scroll sweep, hover shimmer at `8.50` |
| **9.55–10.45** | **`T2` Spectral Beam Sweep** (emerald/cyan, rush **10.00**) | A crisp angled beam of light with additive cyan–emerald–white dispersion sweeps across the frame (`§7.2`), parting Showcase → Biometrics. | | fast dispersive light whoosh peaking at **10.00 downbeat** |
| **9.55–16.45** | **`B`** Biometrics (`/#/bmi`) | Frosted glass card over 40%-intensity ambient prism. **10.50–11.60:** cursor glides over **`Calculate Your BMI`**, triggering the real CSS `[data-prism]:hover` chromatic aberration split (`cyan / emerald / amber / crimson`). **11.80–12.40:** enter `70` kg, `175` cm; click **`Calculate BMI`** at **`12.50`**. Result rises (`Your BMI is: 22.9`, `✓ Normal weight`), continuous spectral gamut bar lights up, white glowing `.gauge-pip` glides `0% → 39.5%` (`1.1 s`), and cursor sweeps gently (`14.20–15.80`) so the pip's outer `--beam-glow` shifts live with the prism beam. | `1.02` → `1.18` push onto `.tool-title` for hover → `1.14` ease down onto `.gauge` & pip | prism shimmer on title hover, key ticks, bright emerald crystal ping at `12.50` + smooth upward harmonic glide following pip |
| **15.58–16.42** | **`T3` Chromatic Channel Split** (rush **16.00**) | Outgoing frame splits into offset Cyan, Emerald, Amber and Crimson spectral channels (`§7.3`), converging back to sharp white on Arithmetic. | | crisp stereo transient + spectral split buzz/chime at **16.00 downbeat** |
| **15.58–22.45** | **`C`** Arithmetic (`/#/calculator`) | Compact frosted card, Geist Mono display. **16.60–19.80:** real keyboard typing `(12.5+7)*4-18/3` (`0.18–0.20 s` cadence, quantised to `q90` subframes) — real `.keypad` buttons flash with `--beam-glow` rings while the white `=` key reflects the drifting `--reflect` band. **20.00:** press `Enter` → `.calc-history` shows `(12.5+7)×4−18÷3 =`, `.calc-value` snaps cleanly to **`72`** lit by the cyan display caustic. Briefly hover `Calculator` title at `20.80–21.80`. | `1.04` → `1.16` push onto `.calc-display` & keypad → `1.12` on result `72` | crisp rhythmic mechanical ticks per keystroke, warm major resolve chime on `Enter` at `20.00` |
| **21.55–22.45** | **`T4` Spectral Beam Sweep** (amber angle, rush **22.00**) | Reverse-angle amber–white beam blade sweeps across Arithmetic → Age (`§7.2`). | | angled whoosh + soft bell hit at **22.00** |
| **21.55–28.45** | **`A`** Age (`/#/age`) | Wide two-column frosted card. Cursor types `Aaron` (`22.75–23.50`), sets date `1998-03-14` (`24.00`), clicks **`Calculate age`** on **`24.50`**. Right panel announces **`Hi Aaron, you are 28 yrs, 8 mo, 13 d old`**, **`10,485`** days lived, **`Saturday`**, **`in 107 days`** (`25.00–27.80` reading scan + hover `How old, exactly?`). | `1.00` → `1.14` smooth pan across left form to right `.panel` result | light key clicks, warm Rhodes chord bloom at `24.50` |
| **27.55–28.45** | **`T5` Spectral Gamut Bar Wipe** (rush **28.00**) | The thin P3 multi-stop gradient bar (`cyan → emerald → amber → crimson`) with glowing white pip sweeps horizontally/vertically across the screen (`§7.4`), wiping Age → Budget. | | resonant sweep + kick hit at **28.00** |
| **27.55–36.45** | **`BU`** Budget (`/#/budget`) | Starts at real **`NamePrompt`** (`"What’s your name?"`): types `Aaron` (`28.40–29.00`), clicks **`Let’s go`** at **`29.25`**. Real `Dashboard` (`Hi, Aaron.`) mounts cleanly (`~29.35`). **30.00–32.50:** fills `50000` income, `15000` Rent, `8000` Groceries, `3000` Transport, `2000` Leisure, and **`25000` Other** → live right panel flashes crimson **`−₹3,000`** (`Over budget by ₹3,000`, full crimson ratio bar!). **33.50:** replaces `Other Expenses` with **`1000`** → balance flips smoothly back into emerald **`₹21,000`** (`Saving 42% of your income`, `58% / 42%` emerald bar). | `1.00` on prompt → `1.06` across columns, pushing to `1.18` on `.panel.sticky` during the crimson → emerald flip | rapid typing clicks, low muted pulse on crimson `-₹3,000` (`32.50`), bright uplifting harmonic resolution on emerald `+₹21,000` (`33.50`) |
| **35.58–36.42** | **`T6` Chromatic Channel Split** (rush **36.00**) | Spectral split across Budget → EMI (`§7.3`). | | split shimmer + crisp hit at **36.00** |
| **35.58–41.45** | **`EM`** EMI (`/#/emi`) | Title `Loan Repayment` (`[data-prism]` brief hover `36.40–37.20`). Inputs: `500000`, `8.5`, `5`; clicks **`Calculate EMI`** at **`38.25`**. Result panel reveals **`₹10,258.27`** (`for 60 months`), Total Payment `₹6,15,496.20`, Total Interest `₹1,15,496.20`, and the emerald/crimson ratio bar **`Principal 81.2% · Interest 18.8%`**. | `1.02` → `1.16` push onto `₹10,258.27` & ratio bar | input ticks, confident chord drop + bell at `38.25` |
| **40.55–41.45** | **`T7` Prism Aperture Iris** (rush **41.00**) | Centered prism triangle closes/opens onto Landing Hero with `⌘K` palette ready (`§7.1`). *(Alternative if filming palette on EMI → `/` navigation: trigger `Meta+k` right inside `EM` at `40.50`, select `Overview`, click `Enter` at `41.75`! Let's use the real `Meta+k` palette right at `41.00–43.25` over the hero or EMI!)* | | prism iris whoosh at **41.00** |
| **41.00–48.00** | **`E`** Command Palette + End Card (`/`, UI faded cleanly) | **41.00–43.25:** Landing Hero (`/`) with `⌘K` Command Palette popped open (`Search calculators…`), typing `emi` / arrow-stepping through tools (`41.60–42.60`), pressing `Esc` at `43.00` so the real full-screen WebGL2 glass prism breathes unobstructed on the right! **43.25–48.00:** Clean shot of the landing hero with `.copy` smoothly fading/masked away via capture-side CSS (or cleanly composing around `#prismStage` on the right!) while drawn end-card typography locks in on the left grid: white `BrandMark` triangle + **`calc`** (Newsreader 72 opsz, live beam shimmer), tracked kicker **`FIVE CALCULATORS · ONE PREMIUM INTERFACE`**, and URL pills/lines **`prism-calculators.netlify.app`** + **`github.com/AaronStark1/calculators`**. **46.00:** final bright prism chord + beam settle; holds cleanly to **48.00** (loops cleanly back to `0.00`). | `1.00` on palette → `1.04` gentle drift across glass prism | palette aperture click at `41.10`, soft ticks, drums thin at `44.00`, **final chord + glassy bell at `46.00`**, reverb tail decaying to pure silence by **48.00** |

*Note on exact timings:* If any lazy chunk or React transition shifts a measured event by a few frames during `capture.mjs`, **measured `meta.json` timings win**: adjust `timeline.mjs` segment offsets so every transition rush still hits its musical downbeat within ±2 frames, and record any deviation in the final report.

### 6.2 Captions

- **9:16:** **ON** (social video plays muted). **16:9:** **OFF**, except the drawn `TITLE` and `END CARD` lockups (the real app UI speaks clearly at 1080p desktop without clutter).
- **In 9:16**, captions use the app's exact frosted dark-glass pill/card style (`rgba(27,27,30,0.88)` over `--bg`, `1 px` `--line-strong` border, `10 px` radius, a `3 px` left/top spectral accent bar matching the current tool's colour, `Geist 600` uppercase at `0.14em` tracking, `≤ 4 words`, never covering an input or result figure — positioned inside the safe zone §6.3):
  - `3.20–5.40`: `"ONE LIGHT SOURCE"` (Hero)
  - `6.20–9.40`: `"FIVE TOOLS · ONE SYSTEM"` (Showcase)
  - `10.50–15.40`: `"BIOMETRICS · SPECTRAL GAUGE"` (`--emerald`)
  - `16.60–21.40`: `"SAFE KEYBOARD PARSER"` (`--cyan`)
  - `22.60–27.40`: `"EXACT CALENDAR AGE"` (`--amber`)
  - `28.50–35.40`: `"LIVE BALANCE TRACKING"` (`--crimson` → `--emerald`)
  - `36.60–40.40`: `"EMI · PRINCIPAL VS INTEREST"` (`--amber`)
  - `41.30–43.10`: `"⌘K COMMAND PALETTE"` (`--ink`)

### 6.3 The 9:16 vertical cut

**Same `timeline.mjs` and same 48.00 s WAV.** Only the viewport, framing, and touch gestures change (`shots-vertical.mjs` at `432 × 768` DSF 3, `isMobile: true, hasTouch: true`):
- **Hero & Showcase:** stacked mobile `.copy` with the WebGL2 prism automatically placed below it (`prismGeometry.ts`), then single-column `.showcase-grid` scrolled cleanly via eased touch swipe.
- **No `:hover`-only shots:** on 9:16 touch, don't try to fake `[data-prism]:hover` or `.sc-card:hover` — tap the tab / `Open →` / inputs / keypad buttons directly (`pointerType: 'touch'` / CDP touch events). Use the mobile `.menu` drawer tap (or `.search` palette if visible — note `.links,.search{display:none}` at `≤820 px`, so in **9:16 shot `E`** tap the mobile **`.menu` hamburger icon** (`MenuIcon`) to reveal the full-width Newsreader mobile `.sheet` drawer instead of `.search`! What a critical responsive detail!).
- **Safe zones (`1080 × 1920`):** keep all drawn title/end-card typography, captions, and key UI focal targets inside **`x 64–1016` and `y 220–1540`** (platform UI overlays top bar, bottom `380 px`, right rail).
- **Touch indicator:** no mouse arrow. A clean `36 px` translucent white/glass ring (`rgba(237,237,237,0.18)` fill, `2 px` `--ink` stroke, soft spectral halo at current tool accent), scaling `1.0 → 0.84` on tap and radiating a crisp `1.5 px` expanding spectral ring over `400 ms`; during scrolls, the disc glides along the swipe path.

---

## 7. Optical transition vocabulary (WebGL2 compositor shaders in `reel.html`)

Every transition in `reel.html` is rendered directly in the WebGL2 fragment shader across **3 subframes × 4 camera samples** (`12` accumulated linear samples in an `RGBA16F` target for natural cinema motion blur, followed by a subtle, disciplined bloom pass and gentle vignette that honours `#151517` without crushing shadow detail). Port the app's cubic-bezier solver (`cubic-bezier(0.2, 0.7, 0.2, 1)` used across `halo.css`/`BMICalculator.css` and `cubic-bezier(0.4, 0, 0.2, 1)`) into `lib/optics.js` so shader uniforms match CSS curves.

- **§7.1 Prism Aperture Iris (`prism`, T1 & T7):**
  Signed distance function (`sdEquilateralTriangle(p, r) - fillet`) matching `prismGeometry.ts` (round corners!). Expands from an anchor point (`origin`: `BrandMark` / centre). Inside (`d < 0`): incoming scene B scaled `1.06 → 1.00`. Boundary (`abs(d) < rim`): crisp 2 px studio white highlight + 4-band Cauchy RGB-split border (`cyan/emerald/amber/crimson` offset along `∇d` proportional to the derivative of the expansion). Outside (`d > 0`): outgoing scene A gently dims (`1 - 0.35 * uP`) and scales `1.0 → 1.04`.
- **§7.2 Spectral Beam Sweep (`beam`, T2 & T4):**
  An angled planar wavefront (`dot(px/RES - 0.5, normalize(dir))`) matching the incident angle of the app's prism rays. At the front edge rides a thin luminous beam (white core + Cauchy dispersed cyan/emerald/amber/crimson trail using `OPTICS` spectral gradient, weighted to current `accent`), refracting pixels of A slightly along the normal right before revealing crisp B behind it (`mix-blend-mode`-style additive energy on the beam edge).
- **§7.3 Chromatic Channel Split (`split`, T3 & T6):**
  Models `[data-prism]:hover` (`tool.css`) at frame scale! Over `uP ∈ [0, 1]`, scene A's red/amber, emerald, and cyan/blue channels separate horizontally/diagonally (`±18 px * sin(π * uP)`) while cross-fading smoothly into scene B whose channels converge from `∓14 px * (1 - uP)` straight into razor-sharp focus at `uP = 1`. Clean, zero muddy blur, unmistakably prismatic.
- **§7.4 Spectral Gamut Bar Wipe (`spectrum`, T5):**
  A `4 px` luminous bar carrying the exact continuous P3 gradient (`#00d4ff 0%, #00f090 35%, #ffb020 70%, #ff3355 100%`) plus a bright `3×19 px` white glowing `.gauge-pip` sweeping along the wipe axis from left to right (or top to bottom), clipping B into view cleanly behind the beam with a delicate ambient glow matching `.gauge-pip`'s `box-shadow`.
- **In-app optical motion, filmed rather than faked:** never overwrite or re-draw the real WebGL2 prism (`#gl`), real beam reflections (`--beam-x`), `.cmd-text.swap`, `.sc-card` reveals, `[data-prism]:hover` title split, `.gauge-pip` glide, keypad `.flash`, or live Budget/EMI ratio bars — let the running app perform every one of those itself.

**Shader & Motion Blur Hygiene:** check the crispest moments (`T1`, `T2`, `T3`, `T5`, `T7`) via `--range` sheets! If 240° shutter motion blur softens thin 1 px hairlines on UI cards during cuts, narrow camera/shutter step cleanly around transitions, and **never add per-frame film grain** (high-frequency noise ruins x264 compression and kills the `≤ 9.4 MB` web budget).

---

## 8. Type, colour, cursor and drawn elements

- **Colour:** strictly the §2 halo tokens (`#151517`, `#1b1b1e`, `#ededed`, `#a1a1a1`, `#6e6e73`, `#00d4ff`, `#00f090`, `#ffb020`, `#ff3355`). No random neons, no bright saturated backgrounds, no rainbow body text.
- **Type:** strictly `"Newsreader"`, `"Geist"`, `"Geist Mono"` loaded from cached local `@font-face` rules. Abort `render.mjs` immediately if `document.fonts.check` returns false for any family. Match the app's fallback (`"Geist", system-ui, sans-serif`) for `₹`.
- **Reveals (title & end card):** baseline mask-rise (`translateY 105% → 0` inside clip, `cubic-bezier(0.2, 0.7, 0.2, 1)`) and directional spectral sheen sweep — never raw sudden text pops or generic typewriter effects.
- **Cursor (16:9):** sleek precision dark-glass arrow (`#ededed` fill, `1.5 px` `#151517` crisp outline, subtle ambient drop, **no cartoon/comic thick borders**). Scales in (`120 ms` eased, no overshoot). On press, shifts `(+1.5, +1.5)` and emits a crisp `1.5 px` expanding spectral ring (`#00d4ff` / `#ededed`, `8 → 26 px` over `360 ms`).
- **Thumbnail & Cover:**
  - `calc-reel-thumb.jpg` (`1920 × 1080`): captured from the end-card lockup / prism composition around `46.5 s`, overlaid with a crisp frosted-glass circular play glyph (`rgba(27,27,30,.75)` fill, `1.5 px` `--line-strong` ring, `--ink` triangle with subtle `--cyan` rim).
  - `calc-reel-vertical-cover.jpg` (`1080 × 1920`): clean frame of the `9:16` drawn prism title around `1.6 s` (or hero lockup with prism below), no play glyph.

---

## 9. The score (`lib/score.js`)

Synthesise offline at **48 kHz stereo** via `OfflineAudioContext`, deterministic fixed seed, returning base64 16-bit PCM WAV via `window.renderAudio()`. **Every event timestamp comes from `timeline.mjs` or `meta.json`** (presses, keystrokes, transition rushes). No external audio files.

- **Music:** `120 BPM`, **A minor / C major9 studio palette** (`Am9 – Fmaj7 – Cmaj7 – G6`, 1 chord per 2 s bar, 24 bars = `48.0 s`), resolving on a lush, crystalline **`Aadd9` / `Cmaj9`** at **`46.00 s`**, decaying naturally to pure silence by **`48.00 s`** (seamless loop).
  - **Instruments:** soft felt/glass Rhodes electric piano (`sine + 2×/3× bell attack`), warm sub-sine bass (`root–fifth` gentle glide), crystalline FM glass chimes (sparse off-beat sparkles), muted electronic percussion (tight soft kick on 1 & 3, subtle high-passed shaker 16ths, clean rim click on 2 & 4 — never harsh EDM or trap hats!), and a gentle low-passed analog pad lifting under Budget/EMI/End Card.
- **Arrangement:** `0–2 s` warm sub + prism chime only; `2–10 s` main groove + glass plucks enter on `T1` (`2.00`); `10–22 s` crisp minimal pulse under BMI & Calculator; `22–28 s` Rhodes warmth under Age; `28–36 s` building pulse + tension shift on Budget crimson → bright lift on emerald; `36–41 s` confident full groove on EMI; `41–46 s` drums pull back, glassy arpeggio on `⌘K`; `46.00` final glass chord + chime, `46–48 s` clean reverb tail to silence.
- **Sound design synced to picture:**
  - **Prism Refraction Whoosh:** band-passed noise whose gain tracks `easeRate(u)` into the rush, layered with 4 subtle harmonic sine tones (`cyan/emerald/amber/crimson` pitches) sweeping slightly apart on `split` (`T3`, `T6`) and converging on `prism` (`T1`, `T7`).
  - **Keystroke / Keypad Ticks:** short high-precision switch tick (`2.6 kHz` micro-click + `280 Hz` damped body, `18 ms`) on every typed character and keypad `.flash`, plus a clean two-note harmonic resolve on `Enter` → `72`.
  - **UI Clicks:** quiet glassy tap (`880 Hz → 520 Hz`, `22 ms`) on every `press` in `meta.json`.
  - **BMI Pip Glide:** soft upward harmonic sweep spanning `1.1 s`, landing with an emerald chime on `✓ Normal weight`.
  - **Budget Balance Flip:** muted low pulse on crimson `-₹3,000`, bright major fifth chime on emerald `+₹21,000`.
- **Mix & Loudness:** duck music `3.5 dB` (`110 ms`) on major hits/chimes; small studio room IR (`~1.0 s`); `tanh` soft-clip; normalise to **`−14 LUFS integrated, true peak ≤ −1.0 dBTP after AAC`**. Verify with `ffmpeg -af ebur128=peak=true`; if off by `> 0.8 LU` or `-1.0 dBTP`, apply two-pass linear `loudnorm` to the WAV before final mux.

---

## 10. Render and encode (`render.mjs`)

Use `bookstore`/`pet_shop`'s parallel frame pipeline (`N` browser pages rendering `renderFrame(k)` → JPEG quality 97 → `ffmpeg` BT.601-full → BT.709-tv encode with `-movflags +faststart`):

| Output | Spec | Encode | Budget |
|---|---|---|---|
| `calc-reel.mp4` | `1920×1080`, 60 fps, `48.00 s` | `libx264 -preset slow -crf 21 -profile:v high -level 4.2 -g 120`, `yuv420p`, AAC 192k 48 kHz | **≤ 45 MB** (raise CRF slightly before touching content) |
| `calc-reel-web.mp4` | `1280×720`, 30 fps, `48.00 s` | two-pass ABR (`fps=30,scale=1280:720:flags=lanczos`, audio `96k`, target total ~`9.0 MB`) | **≤ 9.4 MB** (GitHub README limit 10 MB) |
| `calc-reel-vertical.mp4` | `1080×1920`, 30 fps, `48.00 s` | `libx264 -crf 20 -maxrate 10M -bufsize 20M -profile:v high -level 4.2 -g 60`, AAC 192k | ~`12–30 MB` |
| `calc-reel-thumb.jpg` | `1920×1080` | from end-card frame + frosted play glyph | |
| `calc-reel-vertical-cover.jpg` | `1080×1920` | from 9:16 title frame | |

Support review modes: `--beats` (`96` frames, 1 every `0.5 s` contact sheet), `--at`, `--range a,b,step`, `--audio`, `--encode`, `--only`.

---

## 11. Acceptance checks (all must pass; report the measured numbers)

1. **Durations:** every MP4 is `48.00 s ± 1 frame` (`ffprobe` / `ffmpeg -i`), video and audio streams match.
2. **Specs & Size:** exact resolutions, fps, H.264 High, `yuv420p`, BT.709 color tags, AAC 48 kHz stereo. Master `≤ 45 MB`; Web cut `≤ 9.4 MB`.
3. **WebGL2 Prism Integrity:** in every shot's `meta.json`, verify `canvas#gl` rendered (`display !== 'none'`), `#fx` was hidden (`visibility === 'hidden'`), and `--prism-x` / `--beam-x` updated dynamically across frames. Zero 2D-fallback frames anywhere.
4. **Determinism:** rendering frames at `1.9, 10.0, 12.6, 20.1, 33.6, 46.2` twice produces byte-identical JPEGs; re-capturing shot `H` produces identical `meta.json` anchors.
5. **Offline & Read-only:** zero requests left localhost except the cached Google Fonts routes; zero writes; **no changes to `src/`, `index.html`, `package.json`, `vite.config.ts`, `public/`, or `dist/`** (`git diff --stat -- src index.html package.json package-lock.json vite.config.ts public dist` is empty). `:5173` untouched. Existing Vitest suite (`npm test` → 47 tests) remains 100% green.
6. **Real content only:** `22.9 / ✓ Normal weight`, `(12.5+7)×4−18÷3 = 72`, `Hi Aaron, you are 28 yrs, 8 mo, 13 d old / 10,485 / Saturday`, `-₹3,000 → ₹21,000 / Saving 42%`, `₹10,258.27 / 81.2% · 18.8%` all come verbatim from the running app. Zero mocked/invented features.
7. **Fonts & `₹`:** `Geist`, `Geist Mono`, and `Newsreader` confirmed loaded in capture and `reel.html`; no missing tofu boxes on `₹`, `×`, `÷`, `−`, `✓`, `⌘`.
8. **Critical frames inspected (both 16:9 and 9:16):** view stills at `1.60` (Title prism), `2.00` (T1 Iris rush), `4.20` (Hero steered prism), `8.50` (Showcase card hover / scroll), `11.10` (`Calculate Your BMI` chromatic hover on 16:9), `13.20` (BMI `22.9` + pip settled), `16.00` (T3 Split), `20.20` (Calculator `72` + equals sheen), `25.50` (Age `28 yrs, 8 mo, 13 d`), `28.00` (T5 Gamut bar wipe), `32.50` (Budget crimson `-₹3,000`), `34.00` (Budget emerald `₹21,000`), `38.80` (EMI `₹10,258.27` + bar), `41.80` (`⌘K` palette / 9:16 mobile sheet), `46.20` (End card + prism). In `9:16`, verify nothing critical falls outside safe zone (`x 64–1016, y 220–1540`).
9. **Sync:** every press in `meta.json` aligns within `±1 frame` of its audio click; every keystroke aligns within `±1 frame` of its tick; every transition whoosh peaks within `±2 frames` of its downbeat rush.
10. **Loudness:** every encoded MP4 measures **`−14 ± 1 LUFS`** integrated and **`≤ −1.0 dBTP`** true peak (`ebur128`).
11. **Contact sheets:** full `--beats` contact sheet viewed for both 16:9 and 9:16; zero blank `#gl` frames, zero `.route-fallback` spinners, zero half-faded `.stage` backgrounds, zero horizontal scroll in 9:16.
12. **Hygiene:** `git status` shows only `tools/showreel/` (without `out/` or `node_modules/`), `docs/reel/`, and the `README.md` update (plus `docs/prompts/reel.md`).

---

## 12. Order of work (one continuous run, no stops)

Do these in order, in a single run. Each step ends when its own verification passes.

**Priority:** complete the **16:9 master, web cut, checks, and README link** completely before moving to the 9:16 vertical cut, so even an early interrupt leaves a verified, shippable 16:9 deliverable.

1. **Baseline & build setup:** verify `git status --porcelain` & `npm test` (47 tests green); create `tools/showreel/` with `package.json`, `.gitignore`, `lib/app.mjs` (`vite build --outDir tools/showreel/out/app-dist`, `vite preview` on `:5180`).
2. **Fonts & Virtual Clock Spike:** write `fixtures.mjs` (`npm run fixtures`), port `lib/vclock.js` (with WebGL2 `preserveDrawingBuffer: true`, `setImmediate`, `navigator.clipboard` shim), build `smoke.mjs`, run cases `(a)–(g)` and view `--sheet` images until WebGL2 `#gl`, beam reflection, `IntersectionObserver`, and hover/scroll all pass.
3. **16:9 Shots (`shots.mjs`):** film `H`, `B`, `C`, `A`, `BU`, `EM`, `E`; inspect every `--sheet` and re-take any shot with dead `#gl`, spinner fallback, un-settled `.stage`, or mistimed input.
4. **Compositor (`reel.html` + `timeline.mjs` + `lib/optics.js`):** implement the drawn prism `TITLE`, the 4 optical shader transitions (`prism`, `beam`, `split`, `spectrum`), camera paths from `meta.json` anchors, precision cursor, and `END CARD`. Inspect `--beats` and `--range` sheets across every cut.
5. **Score (`lib/score.js`):** synthesise 48 kHz stereo score + picture-synced optical sfx (`npm run audio`); check loudness (`ebur128`) and sync against `meta.json`.
6. **16:9 Master & Web Encodes (`render.mjs`):** encode `calc-reel.mp4`, `calc-reel-web.mp4`, and `calc-reel-thumb.jpg`; run §11 checks 1–11 on 16:9; update `README.md`.
7. **9:16 Vertical Cut (`shots-vertical.mjs`):** film touch shots (`432×768`, DSF 3, 90 subframes/s), adjust captions/safe zones/touch disc in `reel.html`, encode `calc-reel-vertical.mp4` + `calc-reel-vertical-cover.jpg`, and inspect `--beats` + §11 critical frames.
8. **Final verification (`verify.mjs`) & Report:** run full §11 verification across all outputs and write the §13 report.

## 13. Final report

Report clearly:
- every output path, resolution, duration, bitrate, file size, LUFS, and true peak;
- the final `timeline.mjs` timings as built and any deviations made to match measured lazy-route/transition timings;
- confirmation that `#gl` WebGL2 glass rendering was active on 100% of frames (and the vclock `preserveDrawingBuffer` shim + Chrome GPU flags used);
- every fallback or capture-side CSS adjustment used (without touching `src/`);
- `git diff --stat` confirming zero changes to app source files and `:5173` untouched;
- anything you could not verify (e.g. subjective audio by ear) and any shot idea that would have required an app change (left untouched).
