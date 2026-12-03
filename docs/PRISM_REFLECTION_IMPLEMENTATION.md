# Implementation brief: prism light reflecting off the UI

> **For the implementing agent (Claude Code / Opus).** This is the task specification, not a
> discussion document. Implement it in this repo on branch `feat/prism-reflection-motion`.
> Do not ask for clarification unless something here contradicts the code; make the smallest
> change that satisfies the spec. Do not rewrite unrelated code.

## Goal

Make the UI feel more motion-oriented by making the **existing prism beam light up the
interface**. Today the prism follows the pointer, but the typography and white UI surfaces are
static — the wordmark shimmer plays once on load and then stops. The missing piece is a live
link: the same beam that splits in the WebGL stage should cast a subtle spectral sheen across
display type and the app's white surfaces.

The user explicitly chose:

- **Subtle, tied to the prism.** No card tilt, no result wipes, no link sweeps, no new big
  motion features. One light source, reflected everywhere.
- **Spread across the app.** The reflection should appear on the nav and brand, the landing
  hero and showcase, and the calculator pages — not concentrated only in the hero.

Read `README.md` sections "The prism", "Prismatic type" and "The look" before starting. The
codebase already uses `background-clip: text`, `color-mix()` and `mix-blend-mode: screen`;
stay within those techniques.

## Architecture: one bridge, then CSS

Do **not** add a second `requestAnimationFrame` loop. The prism engine already eases pointer
position in `src/webgl/interaction.ts` (`interaction.aim` = `[incidence (pointer height),
entry (pointer width)]`) and already has a frame loop in `src/webgl/PrismStage.tsx`. Publish
that eased aim as two CSS custom properties on `document.documentElement` (the root is
required because `SiteNav` in `App.tsx` sits outside `.hero`).

All visual work is then plain CSS driven by `--beam-x` and `--beam-y`.

---

## Step 1 — Publish the beam to CSS

**File: `src/webgl/PrismStage.tsx`**, inside `startPrism` / `frame()`:

- After `const moving = interaction.step(dt, {...})`, write:
  - `--beam-x` from `interaction.aim[1]` (0–1, where the beam lands)
  - `--beam-y` from `interaction.aim[0]` (0–1, angle of incidence / vertical position)
- Write to `document.documentElement.style.setProperty()` with values rounded to 3 decimals.
- Throttle writes: keep a small `lastWritten = { x, y }` and skip `setProperty` when neither
  value changed by more than `0.004`. Do the comparison on the rounded numbers so the check is
  stable.
- Place the write **before** the existing reduced-motion early return
  (`if (still && !moving && !needsPaint) return`). When `still` is true, target the neutral
  values `0.5 / 0.5` and write them once — this handles a user toggling reduced motion at
  runtime. The `lastWritten` guard keeps that to a single write.
- In the returned teardown, remove both properties (`style.removeProperty`) so navigating
  away leaves no stale light position.
- Keep all existing engine behaviour intact: no changes to optics, shaders, camera, fallback
  or the `visible` intersection check.

If you like, extract the rounding/threshold decision into a tiny pure helper and add a vitest
case for it (`src/webgl/reflection.test.ts`). This is optional but preferred — the engine
itself is hard to unit-test in jsdom, while the mapping is easy to pin.

## Step 2 — Shared tokens

**File: `src/styles/halo.css`**, on `:root`:

```css
--beam-x: .5;
--beam-y: .5;
--sheen-opacity: .18;
--reflect: linear-gradient(100deg,
  var(--ink) 0%, var(--ink) 26%,
  var(--cyan) 36%, var(--emerald) 44%, var(--amber) 52%, var(--crimson) 60%,
  var(--ink) 70%, var(--ink) 100%);
```

- Add a reusable helper rule (e.g. `.reflect-text`) that applies the gradient with
  `background-size: 300% auto`,
  `background-position: calc(var(--beam-x, .5) * 100%) center`,
  `background-clip: text` / `-webkit-background-clip: text`,
  `-webkit-text-fill-color: transparent`, and `opacity: var(--sheen-opacity)`.
  Reuse it via `@extend`-like shared selectors or a small list of selectors; do not install a
  preprocessor.
- Keep a plain `color: var(--ink)` fallback for browsers without `background-clip: text`:
  wrap the clipped rules in `@supports (background-clip: text) or (-webkit-background-clip: text)`.
- `.brand-name` and the active nav underline (`.links a[aria-current="page"]::after`) should
  pick up the moving band. Keep the focus ring white and unchanged.
- Under `@media (prefers-reduced-motion: reduce)`, set `--sheen-opacity: 0` so the reflection
  vanishes rather than freezing mid-glyph. The existing global reduce rule already kills
  animations; do not weaken it.

## Step 3 — Typography

**File: `src/LandingPage.css`**

- Replace the one-shot `prism-shimmer` keyframe on `.wordmark` with the live, variable-driven
  band: same existing 300%-wide gradient, but `background-position: calc(var(--beam-x, .5) * 100%) center`.
  Delete the now-unused `@keyframes prism-shimmer`. Keep the `rise` entrance, `background-clip: text`,
  the `width: fit-content` and the two `drop-shadow` filters (a `text-shadow` would dim clipped glyphs —
  see the existing comment). Because the engine starts with an idle virtual pointer, the band will
  still drift on its own; no entry animation is needed for the spectrum.
- Give `.showcase-heading em` the same treatment. Its current gradient has one cyan→crimson
  sweep; repeat the four stops twice and use `background-size: 260% auto` so any visible slice
  contains more than one hue. Drive its `background-position` with `--beam-x`.

**File: `src/styles/tool.css` + `src/ToolPage.tsx`**

- Keep the existing chromatic-aberration hover on `[data-prism]` exactly as it is — a clipped
  gradient would conflict with that `text-shadow`. Instead add `data-text={title}` to the `h1`
  in `ToolPage.tsx`, give `.tool-title` `position: relative`, and add a `::after` overlay:

```css
.tool-title::after {
  content: attr(data-text);
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: var(--sheen-opacity);
  mix-blend-mode: screen;
  background-image: var(--reflect);
  background-size: 300% auto;
  background-position: calc(var(--beam-x, .5) * 100%) center;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
```

The pseudo-element inherits the title's font, so it aligns even when the title wraps. If
`mix-blend-mode: screen` interacts badly with the hover `text-shadow`, drop the blend mode and
keep the low opacity — do not remove the hover effect.

## Step 4 — White surfaces

**File: `src/Calculator.css`**

- The equals key is the only `contained` MUI button (`.keypad .MuiButton-contained`). Give it
  `position: relative; overflow: hidden; isolation: isolate` and a `::before` overlay carrying
  `var(--reflect)` with `background-position: calc(var(--beam-x, .5) * 100%) center`,
  `mix-blend-mode: screen`, and `opacity: calc(var(--sheen-opacity) * 1.1)`. The key must stay
  white; the existing `.flash` states (`rgba(255,255,255,.14)` / `#fff`) must still win visually.
- `.calc-display::before`: a very soft moving caustic —
  `radial-gradient(circle at calc(var(--beam-x, .5) * 100%) calc(var(--beam-y, .5) * 100%), color-mix(in srgb, var(--cyan) 18%, transparent), transparent 60%)` —
  with `mix-blend-mode: screen` and low opacity. `pointer-events: none`.

**File: `src/styles/tool.css`**

- `.tool-result::before`: the same soft moving caustic so the white figure area looks lit.
  Do **not** recolour `.figure`, `.calc-value`, `.row dd`, labels or helper text — anything you
  actually read stays `--ink` / `--muted` for contrast.
- `.glass-card` already has `inset 0 1px 0 rgba(255,255,255,.05)`; let that top highlight take
  a faint spectral tint that shifts with `--beam-x` (e.g. `rgba` → `color-mix` with one accent,
  kept below ~20%).
- `.hero.tool { --sheen-opacity: .10; }` so the five calculator pages stay calm while the
  landing hero uses the `.18` default.
- Optional small touch: the white BMI gauge pip (`.gauge-pip` in `src/BMICalculator.css`) can
  gain a faint beam-coloured `box-shadow`. Keep it subtle and leave its `pip-in` animation alone.

## Constraints / do not do

- No new rAF loop, no new npm dependencies, no changes to `constants.ts`, `theme.ts`, optics,
  shaders, calculator logic or tests other than the optional helper test.
- Animate only `background-position`, `opacity` and `transform`. Nothing that affects layout.
- Every `var()` that reads a beam value needs a fallback (`.5` / 0) so SSR/jsdom and older
  browsers render sensibly before the engine writes.
- Body text, form values and numeric output must remain readable white/grey. This is a sheen,
  not rainbow text.
- Preserve the existing `prefers-reduced-motion` behaviour everywhere, including the global
  reduction rule in `halo.css` and the engine's own idle-stop.

## Verification

Run and make pass:

```
npm run typecheck
npm run lint
npm run test
npm run build
```

Then check in a browser at desktop width and 375 px:

1. Moving the pointer shifts the spectral band across the wordmark, the active nav underline,
   the tool title and the white equals key in the same direction as the beam.
2. Leaving the pointer still produces a slow drift from the engine's idle virtual pointer —
   nothing snaps or jitters.
3. Emulating `prefers-reduced-motion: reduce` shows no movement and no leftover tint; toggling
   the preference at runtime resets the variables to neutral.
4. No horizontal scroll at 375 px and no text contrast regression.

## Definition of done

A single shared beam drives a quiet spectral sheen on the brand/nav, hero type, showcase
heading, tool titles, calculator display and equals key; the calculators still read as tools;
reduced motion is fully respected; all checks pass. Commit the changes on
`feat/prism-reflection-motion` with a concise message.
