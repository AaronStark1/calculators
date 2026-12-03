# Plan: beam-reactive light on every calculator, and a lit, aligned landing page

> **For the implementing agent (Claude Code / Opus).** This is the task specification.
> Implement on branch `feat/prism-reflection-motion`, on top of commit `237adc4`
> ("Reflect the prism beam across type and white surfaces"). Read that commit's diff first so
> you extend the existing system instead of duplicating it.

## Baseline / why this change

The first pass built a working bridge from the prism to CSS and used it on the wordmark,
showcase heading, brand, active nav underline, tool titles, the calculator display, the
result panel and the white equals key. What is still missing:

1. **The other calculators' light elements are untouched.** Only `/calculator` has a caustic
   on its display and a band on its equals key. The white/light details of `/bmi`, `/age`,
   `/budget` and `/emi` — figures, the white gauge pip, the age line, value rows and ratio-bar
   glows — do not react to the beam at all.
2. **The landing page reads as flat black.** The prism light lives inside the WebGL/2D canvas;
   the surrounding page is `var(--bg)` with a hard top border on the showcase. Nothing on the
   surface suggests light *coming from* the prism.
3. **The landing composition is misaligned.** `.copy` starts at the left gutter while
   `.showcase-inner` is centred in a 1160 px container, so on wide screens the two left edges
   do not line up. The hero copy and prism centroid are also offset from each other
   (`padding-bottom:64px` on the copy vs `cy = height * 0.53` in `computeLayout`). The 1000 px+
   showcase grid claims a "3-2 layout" but sets `grid-column: span 1` on cards 4 and 5, leaving
   the third cell of the second row empty. `.tabs` is 560 px wide while `.cmd` is 456 px, so the
   command line does not line up with the tab row above it.

Goals: make every calculator's light details answer the same beam; give the landing page an
ambient light field that visibly originates at the prism; align hero and showcase to one grid
and one optical centre. Keep everything subtle — this is light, not decoration.

---

## Task 1 — Publish the prism's position to CSS

**`src/webgl/PrismStage.tsx`**, in `relayout()` where `layout` is computed:

- Set `--prism-x` = `layout.cx / layout.width` and `--prism-y` = `layout.cy / layout.height`
  on `document.documentElement` (percentages, rounded to 3 decimals). This runs on resize,
  not per frame, so it is cheap.
- Add fallbacks `--prism-x:66%` and `--prism-y:53%` to `:root` in `src/styles/halo.css`.
  On mobile the engine computes `cx = width/2` and a `cy` below the copy, so the light field
  automatically moves with the prism.
- Remove both properties in the teardown alongside the existing `--beam-x/--beam-y` cleanup.
- Do not change any optics, layout maths or canvas behaviour. Only publish values that
  `computeLayout` already produces.

This lets the ambient light originate from the *actual* prism rather than a guessed position.

## Task 2 — Shared beam-light tokens

**`src/styles/halo.css`**, next to the existing reflection block:

```css
--beam-shift-x: calc((var(--beam-x, .5) - .5) * 40px);
--beam-shift-y: calc((var(--beam-y, .5) - .5) * 28px);
--beam-glow: color-mix(in srgb, var(--cyan) calc(var(--sheen-opacity, 0) * 200%), transparent);
```

- Use the existing `@supports (color: color-mix(...))` guard for anything using `--beam-glow`.
- Define one shared caustic rule instead of repeating it per tool:
  `.tool-result::before, .calc-display::before, .panel::before, .gauge::before, .ratio::before`
  with `content:""; position:absolute; inset:0; z-index:-1; pointer-events:none;
  mix-blend-mode:screen; opacity:calc(var(--sheen-opacity, 0) * 4);` and the same radial
  gradient at `calc(var(--beam-x)*100%) calc(var(--beam-y)*100%)` already used in `tool.css`
  and `Calculator.css`. Give each parent `position:relative; isolation:isolate` where needed
  (`.tool-result` and `.calc-display` already have it; `.gauge` is positioned; `.panel` and
  `.ratio` need it). Delete the duplicated local rules from `tool.css` and `Calculator.css`
  so there is one source of truth.
- Do **not** use `.reflect-text` on dynamic values: it sets `-webkit-text-fill-color:
  transparent`, so a 0.18-opacity gradient would nearly erase live figures. The existing
  `data-text` `::after` trick stays reserved for static titles. For live figures use the
  `text-shadow` approach below.

## Task 3 — Reactivity on each calculator's light elements

All new effects are scoped to `@media (prefers-reduced-motion: no-preference)` and the
`color-mix` `@supports` guard. Tool pages already set `--sheen-opacity:.10`, which keeps these
quieter than the landing hero.

Shared selector for white/light glyphs — a beam-tinted glow with a few px of travel:

```css
.bmi-value, .calc-value, .age-line strong, .figure, .row dd {
  text-shadow: var(--beam-shift-x) 0 18px var(--beam-glow);
}
```

Keep each element's own colour: `.figure.positive`/`.negative` stay emerald/crimson,
`.calc-display.error .calc-value` stays crimson, `.calc-history` stays `--dim`. The glow is a
cool spectral halo, not a recolour.

Per tool:

- **`/bmi` (`BMICalculator.css`)** — add a beam-driven outer glow to `.gauge-pip`'s existing
  `box-shadow` (layer `0 0 18px 2px var(--beam-glow)` with `--beam-shift-x` offset), preserving
  the status-coloured glow and the `pip-in` animation. Add the shared caustic to `.gauge` so
  the spectral bar sits in a pool of light. `.gauge-ticks` stay muted.
- **`/calculator` (`Calculator.css`)** — the display caustic and equals-key band already
  exist; add the shared text glow to `.calc-value`. On a key press, let `.keypad .flash` take a
  thin `box-shadow: 0 0 0 1px var(--beam-glow)`; the existing `#fff` equals flash is unchanged.
  Do not put a screen-blend band on the outlined keys — their labels are small text.
- **`/age` (`AgeCalculator.css`/`tool.css`)** — `.age-line strong` and `.row dd` get the text
  glow; `.panel` gets the shared caustic so the greeting and rows sit in light. `.age-line`'s
  muted words stay muted.
- **`/budget` (`tool.css`)** — `.panel` gets the caustic; `.figure` and `.row dd` get the text
  glow while retaining their green/red semantics. Replace the static
  `box-shadow:0 0 14px rgba(255,255,255,.08)` on `.ratio-bar` with a beam-tinted, slightly
  shifted glow, so the spent-vs-left bar looks lit from the same side as the prism.
- **`/emi` (`tool.css`)** — same treatment for `.figure`, `.row dd` and `.ratio-bar`; if a
  `.panel` is used, give it the caustic too. The principal/interest colours must not change.

Never add the glow to `.figure-note`, `.panel-label`, `.field-label`, `.section-label`,
`.panel-empty`, `.calc-hint` or `.sc-desc` — secondary text stays legible grey.

## Task 4 — Landing alignment

**`src/styles/halo.css`**: add `--page-max:1160px` to `:root`.

**`src/LandingPage.css`**:

- Put `.copy` on the same horizontal grid as `.showcase-inner`:
  `width:100%; max-width:calc(var(--page-max) + var(--gutter) * 2); margin-inline:auto;
  padding-inline:var(--gutter);` and cap the *children* at 560 px (`.copy > *{max-width:560px}`)
  so the measure stays readable. Reset `margin-inline:0` and `max-width:none` in the existing
  `max-width:820px` block.
- Align the optical centres: remove `.copy`'s `padding-bottom:64px`, and change
  `computeLayout`'s desktop `cy = height * 0.53` to `height * 0.5` in
  `src/webgl/prismGeometry.ts`. Mobile `cy` stays as-is. Update the comments in both places to
  say the copy and prism share one centre.
- Give `.tabs` the same `max-width:456px` as `.cmd` so the tab row and command line start and
  end together. Keep tab wrapping and the existing `.cmd-text{min-height:3em}` at ≤500 px.
- Replace the no-op 3-2 grid rule with a real one at ≥1000 px:
  `grid-template-columns:repeat(6,1fr);` cards 1–3 `grid-column:span 2`, cards 4–5
  `grid-column:span 3`. Delete the misleading "last 2 wider / span 1" comment.
- Keep `.showcase-inner` on `var(--page-max)` so it shares the hero's grid.

## Task 5 — Landing background: light from the prism

- **`src/LandingPage.css`**, on `.hero:not(.tool)::before` (or a dedicated child of `.hero`
  if pseudo-element stacking with the existing `::after` vignette is awkward):
  `position:absolute; inset:-10%; z-index:0; pointer-events:none; mix-blend-mode:screen;` with
  two or three radial gradients:
  1. a cool pool centred at `var(--prism-x) var(--prism-y)` (cyan → emerald, very low alpha);
  2. a warm spill reaching left toward the copy (amber → crimson, lower alpha);
  3. a broad neutral white lift to stop the page reading as pure black.
  Move the whole layer with `transform:translate3d(var(--beam-shift-x), var(--beam-shift-y), 0)`
  rather than animating `background-position`, so it stays composited. The `-10%` inset hides
  its edges during travel. Do not animate a full-screen `filter:blur()`.
- Keep the layer under `.copy` (`z-index:1`) and above the stage (`z-index:-1`). The existing
  `.hero:not(.tool)::after` vignette should be softened so it does not cancel the new light:
  end the gradient at `transparent` (or a much weaker `color-mix`) instead of solid `var(--bg)`
  at 90%.
- **`.showcase`**: replace the flat `background:var(--bg)` with a top light spill —
  `radial-gradient(120% 60% at var(--prism-x) -10%, color-mix(in srgb,var(--cyan) 6%,transparent), transparent 65%), var(--bg)` —
  and soften the `border-top` seam into a thin lit edge. The section should look like the
  prism's light continues down the page, not like a hard black cut.
- Keep this ambient field off `.hero.tool` (the tools already run the beam at 40% intensity).
- Reduced motion: the vars park at neutral, so the field is static but still coloured. Do not
  set its opacity to zero — light is not motion. The global reduce rule in `halo.css` remains
  untouched.

## Files touched

`src/webgl/PrismStage.tsx`, `src/webgl/prismGeometry.ts`, `src/styles/halo.css`,
`src/LandingPage.css`, `src/styles/tool.css`, `src/Calculator.css`, `src/BMICalculator.css`.
No TSX changes are expected; do not touch the calculator logic, optics, shaders, `constants.ts`
or `theme.ts`.

## Do not do

- No new dependencies, no new rAF loop, no `filter:blur()` on full-screen layers.
- No rainbow body text: labels, hints, notes and numeric secondary values stay grey/white.
- Do not remove or weaken the existing `prefers-reduced-motion` handling in CSS or the engine.
- Do not change `--reflect`, `--beam-pos` or the existing wordmark/title sheen — they work.
- No horizontal scroll at 375 px; no layout shift from the ambient layer.

## Verification

```
npm run typecheck
npm run lint
npm run test
npm run build
```

Visual checks at desktop and 375 px:

1. Pointer movement shifts the sheen on type, the equals key and the pip glow in the same
   direction, with no jitter at the `beamToWrite` threshold.
2. With the pointer still, the idle virtual pointer keeps a slow drift; the ambient light
   field follows without a visible edge.
3. The hero copy's left edge lines up with the showcase heading/cards; the prism sits on the
   same vertical centre as the copy; cards 4–5 fill the second row at ≥1000 px.
4. The landing background reads as lit from the prism — a visible cool pool at the glass and a
   warm spill toward the text — rather than flat black.
5. Emulated `prefers-reduced-motion: reduce`: light is static, no movement, no contrast loss.

## Definition of done

Every calculator's white/light details respond to the same beam without recolouring semantic
values; the landing page shares one grid and one optical centre with the showcase; its
background visibly carries light from the prism; all checks pass; commit on
`feat/prism-reflection-motion` with a concise message.
