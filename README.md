<p align="center">
  <img src="docs/readme/hero.webp" width="100%" alt="The calc landing page: the serif wordmark calc and the line Five calculators, one premium interface on a near-black page, beside a glass prism that splits a white beam into a full spectrum sweeping across the left of the screen">
</p>

<h1 align="center">calc</h1>

<p align="center"><em>Five calculators, one premium interface.</em></p>

<p align="center">
  Arithmetic, BMI, age, budget and EMI, each a full-screen tool on the same dark glass,<br>
  lit by a prism that refracts real traced light behind everything you type.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-151517?style=for-the-badge&logo=react&logoColor=00d4ff" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-6-151517?style=for-the-badge&logo=typescript&logoColor=00d4ff" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Vite-7-151517?style=for-the-badge&logo=vite&logoColor=00f090" alt="Vite 7">
  <img src="https://img.shields.io/badge/MUI-7-151517?style=for-the-badge&logo=mui&logoColor=00f090" alt="MUI 7">
  <img src="https://img.shields.io/badge/three.js-r180-151517?style=for-the-badge&logo=threedotjs&logoColor=ffb020" alt="three.js r180">
  <img src="https://img.shields.io/badge/Vitest-40_tests-151517?style=for-the-badge&logo=vitest&logoColor=ff3355" alt="Vitest, 40 tests">
</p>

<p align="center">
  <a href="https://prism-calculators.netlify.app/"><b>Try it live → prism-calculators.netlify.app</b></a>
</p>

<p align="center">
  <a href="docs/reel/calc-reel-web.mp4"><img src="docs/reel/calc-reel-thumb.jpg" width="640" alt="The reel's end card: the serif wordmark calc and the two addresses beside the glass prism, which splits a white beam into a spectrum, with a play button on the glass"></a>
  <br>
  <a href="docs/reel/calc-reel-web.mp4"><b>▶ Watch the 48-second reel</b></a>
</p>

<p align="center">
  <b><a href="#the-prism">The prism</a></b>
  &nbsp;·&nbsp; <a href="#scroll-down">Scroll down</a>
  &nbsp;·&nbsp; <a href="#the-five-tools">The five tools</a>
  &nbsp;·&nbsp; <a href="#prismatic-type">Prismatic type</a>
  &nbsp;·&nbsp; <a href="#getting-around">Getting around</a>
  &nbsp;·&nbsp; <a href="#the-look">The look</a>
  &nbsp;·&nbsp; <a href="#run-it">Run it</a>
</p>

---

**calc** is one React app that replaces seven separate calculator projects: plain HTML pages, a React app and an Angular component, each with its own look. They now share one shell, one design language and one tested core of arithmetic. Every screenshot below is the running app.

## The prism

The hero is a working optical bench, not a video. A white beam enters a glass prism, is split by wavelength and leaves as a spectrum, and the beam follows your pointer.

- **Traced, not drawn.** A 2D spectral ray tracer follows individual wavelengths through the triangle using Cauchy dispersion, `n(λ) = 1.2 + 0.1 / λ²`, including the reflections that stay inside the glass.
- **Painted as light.** The traced rays are drawn additively on a 2D canvas and bloomed in three blurred passes, so there is never a hard-edged line.
- **Seen through glass.** A filleted 3D prism is rendered in WebGL2 over that light in four passes: the back faces follow the camera ray through up to three total internal reflections, the front faces reflect a sparse studio and refract what is behind them.
- **Yours to steer.** Pointer height swings the lamp's angle of incidence, pointer width slides where the beam lands, and the camera tilts up to 3.5°. Leave it alone for six seconds and a slow virtual pointer takes over.

The same engine sits behind every calculator at 40 % intensity, so the tool stays the subject.

| If the browser has | You get |
| :--- | :--- |
| WebGL2 | The full glass prism over the traced light |
| No WebGL2, or a lost context | The traced light alone, with a thin triangle outline |
| `prefers-reduced-motion` | A still composition: nothing animates on its own |

## Scroll down

<img src="docs/readme/showcase.webp" width="100%" alt="The showcase section below the hero: the heading Everything you calculate, beautifully resolved, with the second line in a cyan to green to amber to red gradient, above five cards for Biometrics, Arithmetic, Age, Budget and EMI, each with an icon, a short description and an Open link in its own accent colour">

Below the hero, the page continues into a showcase of the five tools. Each card carries one of the four spectral accents, and rises into place the first time 12 % of it is on screen, staggered 80 ms apart. The grid is three columns from 1000 px, auto-fill below that and a single column on phones.

<img src="docs/readme/card-hover.webp" width="100%" alt="The first row of showcase cards with Arithmetic hovered: its border, icon and corner glow have brightened in cyan, the card has lifted and a cyan shadow has settled beneath it, while Biometrics and Age rest on either side">

Hover a card and its accent comes forward: the border and icon brighten, the corner glow fills in, the title's glow doubles and the card lifts 3 px onto a tinted shadow.

## The five tools

Each tool is a frosted card over the prism, with a serif title, labelled fields and a result that is announced to screen readers when it appears.

### Biometrics · `/bmi`

<img src="docs/readme/tool-bmi.webp" width="100%" alt="The BMI calculator with weight 70 kg and height 175 cm entered: Your BMI is 22.9, Normal weight in green, and a thin spectral bar running cyan, green, amber, red with a glowing white pip at 22.9 and ticks at 18.5, 25 and 30">

Weight and height in, BMI out to one decimal, placed on a continuous gauge from 15 to 35 with ticks at the 18.5, 25 and 30 thresholds. The pip glows in the colour of its band and slides to its position. On Display P3 screens the gauge uses the wider gamut.

### Arithmetic · `/calculator`

<img src="docs/readme/tool-arithmetic.webp" width="100%" alt="The expression calculator: the display shows (12.5+7)×4−18÷3 = above the result 72, over a five-column keypad with AC and DEL in amber, brackets, modulo, the four operators and a large white equals key">

Type or tap a whole expression with brackets, decimals and remainders. <kbd>Enter</kbd> evaluates, <kbd>⌫</kbd> deletes, <kbd>Esc</kbd> clears, and the matching key lights up as you type. There is no `eval`: input is checked against a whitelist and handed to a small recursive-descent parser, so nothing you type is ever run as code.

### Age · `/age`

<img src="docs/readme/tool-age.webp" width="100%" alt="The age calculator with the name Aaron and a date of birth of 14 March 1998: the result panel reads Hi Aaron, you are 28 yrs, 8 mo, 13 d old, with total days lived 10,485, born on a Saturday and next birthday in 107 days">

A date of birth becomes an exact age in years, months and days, with the total days lived, the weekday you were born on and the days until your next birthday. Give a name and it greets you. Dates are handled as local calendar days, so the answer does not shift by a day in other time zones.

### Budget · `/budget`

<img src="docs/readme/tool-budget.webp" width="100%" alt="The budget dashboard titled Hi, Aaron: monthly income of 50,000 rupees and five expense fields on the left; on the right a remaining balance of ₹21,000 in green, Saving 42% of your income, a spent-versus-left bar and rows for income, expenditure and balance">

Monthly income and five expense categories on the left, the remaining balance on the right, updating with every keystroke: green while you are saving, red once you are over. The budget is saved in your browser under the name you give, and nothing leaves the device.

### EMI · `/emi`

<img src="docs/readme/tool-emi.webp" width="100%" alt="The EMI calculator for a loan of 5,00,000 rupees at 8.5 percent over 5 years: monthly EMI ₹10,258.27 for 60 months, total payment ₹6,15,496.20, total interest ₹1,15,496.20 and a bar split 81.2 percent principal in green and 18.8 percent interest in red">

Loan amount, annual rate and tenure give the monthly instalment from the standard formula, `EMI = P × R × (1+R)ᴺ / ((1+R)ᴺ − 1)`, with the total payment, the total interest and a bar showing how much of what you repay is principal. Amounts use Indian digit grouping.

## Prismatic type

The prism reaches into the typography in three places, all in plain CSS.

<table>
  <tr>
    <td width="25%"><img src="docs/readme/shimmer-650.webp" width="100%" alt="The wordmark calc with a faint red edge entering the letter c from the left"></td>
    <td width="25%"><img src="docs/readme/shimmer-900.webp" width="100%" alt="The wordmark calc mid-sweep: cyan, green, amber and red across the four letters"></td>
    <td width="25%"><img src="docs/readme/shimmer-1150.webp" width="100%" alt="The wordmark calc with the spectrum leaving: the first two letters white again, the last two cyan and green"></td>
    <td width="25%"><img src="docs/readme/shimmer-2100.webp" width="100%" alt="The wordmark calc settled in plain white"></td>
  </tr>
  <tr>
    <td colspan="4" align="center"><sub><b>Wordmark shimmer.</b> On load a spectrum passes once through <i>calc</i>, left to right, and the word settles to white.</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%"><img src="docs/readme/title-rest.webp" width="100%" alt="The EMI page title Loan Repayment at rest in plain white serif"></td>
    <td width="50%"><img src="docs/readme/title-hover.webp" width="100%" alt="The same title hovered: the letters split into offset cyan, amber and red copies around a white core, like chromatic aberration"></td>
  </tr>
  <tr>
    <td align="center"><sub>A tool title at rest</sub></td>
    <td align="center"><sub><b>Hovered:</b> the title splits into its spectral channels</sub></td>
  </tr>
</table>

The third is the glow behind every showcase card title, which takes the card's accent and intensifies on hover. With reduced motion the shimmer does not play, cards appear without an entrance and the title hover becomes a soft static glow.

## Getting around

<img src="docs/readme/palette.webp" width="100%" alt="The command palette open over the dimmed landing page with the letter b typed: Biometrics is selected, followed by Budget and GitHub, each with a one-line hint">

<kbd>⌘ K</kbd> or <kbd>Ctrl K</kbd> opens a command palette from anywhere: type to filter, arrow keys to move, <kbd>Enter</kbd> to go. On the landing page the five tabs are a keyboard-navigable tab list, and the command line beneath them links to the selected tool.

<table>
  <tr>
    <td width="33%"><img src="docs/readme/mobile-hero.webp" width="100%" alt="The landing page at phone width: the wordmark, tagline and tabs stacked above the prism, which now sits below the text"></td>
    <td width="33%"><img src="docs/readme/mobile-showcase.webp" width="100%" alt="The showcase at phone width: the gradient heading above single-column cards for Biometrics and Arithmetic"></td>
    <td width="33%"><img src="docs/readme/mobile-emi.webp" width="100%" alt="The EMI result at phone width: the three fields stacked, the monthly EMI figure and the principal-versus-interest bar"></td>
  </tr>
  <tr>
    <td align="center"><sub>Phone: the prism moves below the copy</sub></td>
    <td align="center"><sub>Showcase in one column</sub></td>
    <td align="center"><sub>A tool, stacked</sub></td>
  </tr>
</table>

Below 820 px the nav collapses into a menu sheet and the prism is laid out beneath the text instead of beside it. No page scrolls sideways at 375 px.

## The look

One dark surface, one serif for display, and four accents taken from the spectrum the prism produces.

| Token | Value | Use |
| :--- | :--- | :--- |
| `--bg` · `--bg-2` | `#151517` · `#1b1b1e` | Page and panel surfaces |
| `--ink` · `--muted` · `--dim` | `#ededed` · `#a1a1a1` · `#6e6e73` | Text, secondary text, labels |
| `--cyan` | `#00d4ff` | Arithmetic · underweight |
| `--emerald` | `#00f090` | Biometrics · normal · saving · principal |
| `--amber` | `#ffb020` | Age · EMI · overweight |
| `--crimson` | `#ff3355` | Budget · obesity · over budget · interest |

- **Type.** Newsreader for the wordmark, titles and figures; Geist for text and interface; Geist Mono for the calculator display.
- **Glass.** Cards are a translucent `rgba(27, 27, 30, .72)` with a backdrop blur, and fall back to the solid panel colour where the browser has no `backdrop-filter`.
- **One source for colour.** The accents live in `src/constants.ts` and are mirrored as CSS custom properties in `src/styles/halo.css`; the MUI theme reads the same values.

## Run it

Already deployed at **[prism-calculators.netlify.app](https://prism-calculators.netlify.app/)** — no install needed.

```bash
git clone https://github.com/AaronStark1/calculators.git
cd calculators
npm install
npm run dev          # http://localhost:5173
```

No environment variables, no backend and no account.

| Command | Does |
| :--- | :--- |
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check, then a production bundle in `dist/` |
| `npm run preview` | Serve the production bundle locally |
| `npm run typecheck` | TypeScript in strict mode, no emit |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm test` | Vitest: 40 tests across the arithmetic core and the five forms |

The build uses relative asset URLs and a hash router, so `dist/` runs from any static host or sub-folder without rewrites.

<details>
<summary><b>Project map</b></summary>

```text
calculators/
├── index.html
├── src/
│   ├── main.tsx                # providers: error boundary, MUI theme, hash router
│   ├── App.tsx                 # six lazy routes; three.js stays out of the entry bundle
│   ├── SiteNav.tsx             # nav shell, ⌘K command palette, mobile menu sheet
│   ├── LandingPage.tsx         # hero (prism, tabs, command line) + the scroll showcase
│   ├── ShowcaseCard.tsx        # one showcase card per tool
│   ├── ToolPage.tsx            # the frame every calculator shares: ambient prism + glass card
│   ├── Field.tsx               # labelled input: label above, unit inside, error beneath
│   ├── Calculator.tsx          # /calculator
│   ├── BMICalculator.tsx       # /bmi
│   ├── AgeCalculator.tsx       # /age
│   ├── BudgetCalculator.tsx    # /budget
│   ├── EmiCalculator.tsx       # /emi
│   ├── constants.ts            # the TOOLS registry, spectral accents, BMI bounds
│   ├── theme.ts                # MUI dark theme built from the same tokens
│   ├── lib/                    # pure logic, each with its own tests:
│   │                           # evaluate · bmi · age · budget · emi · format
│   ├── webgl/                  # the prism engine
│   │   ├── PrismStage.tsx      # mounts the engine; resize, visibility, fallbacks
│   │   ├── optics.ts           # 2D spectral ray tracer
│   │   ├── lightPainter.ts     # additive 2D light with bloom
│   │   ├── glassRenderer.ts    # WebGL2 context and the four passes
│   │   ├── glassShaders.ts     # GLSL for the glass
│   │   ├── prismGeometry.ts    # stage layout and the filleted prism mesh
│   │   ├── studio.ts           # the studio the glass reflects
│   │   └── interaction.ts      # pointer easing and the idle virtual pointer
│   └── styles/
│       ├── halo.css            # tokens, reset, nav shell, hero stage
│       └── tool.css            # glass card, forms, panels, results, title hover
└── docs/readme/                # the screenshots on this page
```

</details>

<details>
<summary><b>Engineering notes</b></summary>

- **Logic is separate from the screens.** Everything a calculator computes lives in `src/lib/` as pure functions, tested without rendering anything. The components only collect input and show results.
- **One registry.** `TOOLS` in `src/constants.ts` drives the nav, the command palette, the landing tabs and the showcase cards. Adding a tool there adds it everywhere.
- **Small entry bundle.** Each route is its own chunk and three.js is a separate one, fetched once and shared by every page's prism.
- **The engine rests when it can.** It stops drawing while the stage is off screen, caps the pixel ratio at 2, and re-traces the spectrum only when the aim changes.
- **Accessible by default.** Results sit in live regions, the gauge and ratio bars have text equivalents, every control is reachable by keyboard, and focus is always visible.

</details>

## Reel

A 48-second walkthrough of every route: the prism hero and the showcase, all five calculators and the <kbd>⌘ K</kbd> palette (the phone's menu sheet in the vertical cut), in three cuts.

| File | Cut |
| :--- | :--- |
| [`calc-reel.mp4`](docs/reel/calc-reel.mp4) | Master · 16:9 · 1920 × 1080 · 60 fps |
| [`calc-reel-web.mp4`](docs/reel/calc-reel-web.mp4) | README cut · 16:9 · 1280 × 720 · 30 fps |
| [`calc-reel-vertical.mp4`](docs/reel/calc-reel-vertical.mp4) | Social cut · 9:16 · 1080 × 1920 · 30 fps, captioned |

Filmed directly from the running production build under deterministic virtual time. Google Fonts (`Geist`, `Geist Mono`, `Newsreader`) are cached locally before capture; all WebGL2 prism refraction, pointer caustics and calculator outputs are real.

The pipeline lives in [`tools/showreel/`](tools/showreel): `timeline.mjs` is the edit (every beat, cut, input and caption); `capture.mjs` films the shots listed in `shots.mjs` and `shots-vertical.mjs` frame by frame under a virtual clock (`lib/vclock.js`); `reel.html` composes them in WebGL2 with the optical transitions; `lib/score.js` synthesises the score; `render.mjs` encodes; `smoke.mjs` and `verify.mjs` check the result. It builds the app into its own `out/` folder and serves it on port 5180.

```bash
cd tools/showreel && npm install
npm run fixtures      # once: cache the Google Fonts the app imports
npm run capture       # film the 16:9 shots; add -- --aspect 9x16 for the vertical cut
npm run render        # compose, score and encode into docs/reel/ (same --aspect flag)
npm run verify        # the acceptance checks
```

## Credits

The glass prism, its studio environment and pointer behaviour are ported from [vercel-labs/vgpu](https://github.com/vercel-labs/vgpu) (MIT License, © Vercel, Inc.); the credit is repeated in `src/webgl/glassShaders.ts`. Typefaces are [Newsreader](https://fonts.google.com/specimen/Newsreader), [Geist](https://fonts.google.com/specimen/Geist) and [Geist Mono](https://fonts.google.com/specimen/Geist+Mono), served by Google Fonts.

<p align="center">
  <img src="public/favicon.svg" width="40" alt="The calc mark: a white triangle on a dark rounded square">
  <br>
  <sub>calc · five calculators, one premium interface</sub>
</p>
