/**
 * Draws the traced light with the 2D canvas API.
 *
 * Everything is painted additively (`lighter`) onto an offscreen canvas, then
 * bloomed into the visible `#fx` canvas as three blurred copies — there is no
 * unblurred pass. With WebGL the `#fx` canvas is hidden and used as a texture;
 * without it, it is shown directly over the page with `mix-blend-mode: screen`.
 */

import { SPECTRUM, WAVELENGTH_COUNT } from './optics'
import type { Lamp, PrismTriangle, SpectrumTrace, Vec2 } from './optics'

const DUST_COUNT = 70
/** Bloom passes: blur radius in CSS px, and opacity. */
const BLOOM_PASSES: readonly (readonly [number, number])[] = [
  [34, 0.6],
  [12, 0.9],
  [3.2, 1],
]
/** Buffer scales that stand in for those blurs where `ctx.filter` is missing. */
const BLOOM_FALLBACK_SCALES = [1 / 16, 1 / 6, 1 / 2] as const
/** Alpha along an outgoing ray: 1 → .75 (30%) → .25 (70%) → 0. */
const OUTGOING_FALLOFF: readonly (readonly [number, number])[] = [
  [0, 1],
  [0.3, 0.75],
  [0.7, 0.25],
  [1, 0],
]

const CORE_GAIN = 2.2
const CORE_WIDTH_INSIDE = 4
const CORE_WIDTH_OUTSIDE = 3.4
const FILL_ALPHA_INSIDE = 0.5
const FILL_ALPHA_OUTSIDE = 0.78

interface SpectralPaint {
  readonly vivid: string
  readonly vividStops: readonly string[]
  readonly core: string
  readonly coreStops: readonly string[]
  readonly weight: number
}

const PAINTS: readonly SpectralPaint[] = SPECTRUM.map((sample) => {
  const css = (rgb: readonly number[], alpha: number) =>
    `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`
  return {
    vivid: css(sample.vivid, 1),
    vividStops: OUTGOING_FALLOFF.map(([, alpha]) => css(sample.vivid, alpha)),
    core: css(sample.core, 1),
    coreStops: OUTGOING_FALLOFF.map(([, alpha]) => css(sample.core, alpha)),
    weight: sample.weight,
  }
})

interface Mote {
  /** Position along the beam, 0 (at the prism) – 1. */
  readonly along: number
  /** Sideways offset, −1…1 of the local half-width. */
  readonly across: number
  readonly radius: number
  readonly phase: number
  readonly rate: number
  readonly drift: number
}

/** Small deterministic PRNG so the dust looks the same on every visit. */
const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const createDust = (): Mote[] => {
  const random = mulberry32(0x9a10)
  return Array.from({ length: DUST_COUNT }, () => ({
    along: random(),
    across: random() + random() - 1,
    radius: 0.5 + random() * 1.1,
    phase: random() * Math.PI * 2,
    rate: 0.6 + random() * 2.2,
    drift: 0.004 + random() * 0.01,
  }))
}

export interface PaintInput {
  readonly triangle: PrismTriangle
  readonly lamp: Lamp
  readonly trace: SpectrumTrace
  /** Maps a light-plane point to stage pixels through the 3D camera. */
  readonly project: (point: Vec2) => Vec2
  readonly mobile: boolean
  /** Seconds; frozen when motion is reduced. */
  readonly time: number
  /** 0–1 gain on the bloom. */
  readonly intensity: number
  /** Draw the thin triangle outline that stands in for the glass. */
  readonly outline: boolean
}

export interface LightPainter {
  resize(width: number, height: number, dpr: number): void
  paint(input: PaintInput): void
}

/** Returns `null` where a 2D canvas context cannot be created. */
export const createLightPainter = (fx: HTMLCanvasElement): LightPainter | null => {
  const offscreen = document.createElement('canvas')
  const fxContext = fx.getContext('2d')
  const context = offscreen.getContext('2d')
  if (!fxContext || !context) return null

  const supportsFilter = typeof fxContext.filter === 'string'
  const scaled = supportsFilter
    ? []
    : BLOOM_FALLBACK_SCALES.map((scale) => {
        const canvas = document.createElement('canvas')
        return { scale, canvas, context: canvas.getContext('2d') }
      })
  const dust = createDust()

  let width = 0
  let height = 0
  let dpr = 1

  const line = (a: Vec2, b: Vec2) => {
    context.beginPath()
    context.moveTo(a[0], a[1])
    context.lineTo(b[0], b[1])
    context.stroke()
  }

  const falloff = (a: Vec2, b: Vec2, stops: readonly string[]) => {
    const gradient = context.createLinearGradient(a[0], a[1], b[0], b[1])
    OUTGOING_FALLOFF.forEach(([offset], index) => gradient.addColorStop(offset, stops[index]!))
    return gradient
  }

  const drawBeam = ({ lamp, project, mobile }: PaintInput) => {
    const scale = mobile ? 0.8 : 1
    const source = project(lamp.source)
    const entry = project(lamp.entry)
    context.strokeStyle = '#fff'
    context.globalAlpha = 0.3
    context.lineWidth = 12 * scale
    line(source, entry)
    context.globalAlpha = 1
    context.lineWidth = 4.5 * scale
    line(source, entry)
  }

  const drawDust = ({ lamp, project, time, mobile }: PaintInput) => {
    const [dx, dy] = lamp.direction
    // Length of the beam that is actually on stage, walking back from the prism.
    const reach = (origin: number, direction: number, limit: number) =>
      direction > 1e-6 ? origin / direction : direction < -1e-6 ? (origin - limit) / direction : Infinity
    const visible = Math.min(
      reach(lamp.entry[0], dx, width),
      reach(lamp.entry[1], dy, height),
      Math.hypot(width, height),
    )
    const length = Math.max(visible, 120)
    const scale = mobile ? 0.8 : 1
    context.fillStyle = '#fff'
    for (const mote of dust) {
      const along = (mote.along + time * mote.drift) % 1
      const distance = along * length
      // The cloud is tight at the glass and widens toward the source.
      const halfWidth = (3 + 30 * along) * scale
      const point = project([
        lamp.entry[0] - dx * distance - dy * mote.across * halfWidth,
        lamp.entry[1] - dy * distance + dx * mote.across * halfWidth,
      ])
      const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * mote.rate + mote.phase))
      // Fade at both ends so drifting motes never pop in or out.
      const ends = Math.min(1, along * 14, (1 - along) * 6)
      context.globalAlpha = twinkle * 0.75 * ends
      context.beginPath()
      context.arc(point[0], point[1], mote.radius, 0, Math.PI * 2)
      context.fill()
    }
  }

  const starts: (Vec2 | undefined)[] = new Array(WAVELENGTH_COUNT)
  const ends: (Vec2 | undefined)[] = new Array(WAVELENGTH_COUNT)

  const drawSpectrum = ({ trace, project }: PaintInput) => {
    for (const group of trace.groups) {
      const { inside, segments } = group
      for (let index = 0; index < WAVELENGTH_COUNT; index++) {
        const segment = segments[index]
        starts[index] = segment && project(segment.a)
        ends[index] = segment && project(segment.b)
      }

      // Bands: a vivid quad between each pair of neighbouring wavelengths.
      for (let index = 0; index < WAVELENGTH_COUNT - 1; index++) {
        const a0 = starts[index]
        const b0 = ends[index]
        const a1 = starts[index + 1]
        const b1 = ends[index + 1]
        if (!a0 || !b0 || !a1 || !b1) continue
        const energy = (segments[index]!.energy + segments[index + 1]!.energy) / 2
        const paint = PAINTS[index]!
        if (inside) {
          context.fillStyle = paint.vivid
          context.globalAlpha = Math.min(1, energy * FILL_ALPHA_INSIDE)
        } else {
          context.fillStyle = falloff(
            [(a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2],
            [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2],
            paint.vividStops,
          )
          context.globalAlpha = Math.min(1, energy * FILL_ALPHA_OUTSIDE)
        }
        context.beginPath()
        context.moveTo(a0[0], a0[1])
        context.lineTo(b0[0], b0[1])
        context.lineTo(b1[0], b1[1])
        context.lineTo(a1[0], a1[1])
        context.closePath()
        context.fill()
      }

      // Cores: one white-balanced line per wavelength; they sum to white
      // wherever the light has not yet dispersed.
      context.lineWidth = inside ? CORE_WIDTH_INSIDE : CORE_WIDTH_OUTSIDE
      for (let index = 0; index < WAVELENGTH_COUNT; index++) {
        const a = starts[index]
        const b = ends[index]
        if (!a || !b) continue
        const paint = PAINTS[index]!
        context.strokeStyle = inside ? paint.core : falloff(a, b, paint.coreStops)
        context.globalAlpha = Math.min(1, paint.weight * segments[index]!.energy * CORE_GAIN)
        line(a, b)
      }
    }
  }

  const drawGlints = ({ trace, triangle, project }: PaintInput) => {
    const radius = 0.2 * triangle.side
    for (const crossing of trace.crossings) {
      const point = project(crossing.point)
      const gradient = context.createRadialGradient(
        point[0], point[1], 0,
        point[0], point[1], radius,
      )
      gradient.addColorStop(0, 'rgba(255,255,255,1)')
      gradient.addColorStop(1, 'rgba(255,255,255,0)')
      context.globalAlpha = Math.min(1, crossing.energy)
      context.strokeStyle = gradient
      context.lineWidth = 2
      line(
        project(triangle.vertices[crossing.face]!),
        project(triangle.vertices[(crossing.face + 1) % 3]!),
      )
      context.fillStyle = '#fff'
      context.beginPath()
      context.arc(point[0], point[1], 2.6, 0, Math.PI * 2)
      context.fill()
    }
  }

  const bloom = (intensity: number) => {
    fxContext.setTransform(1, 0, 0, 1, 0, 0)
    fxContext.globalCompositeOperation = 'source-over'
    fxContext.globalAlpha = 1
    fxContext.clearRect(0, 0, fx.width, fx.height)
    // Layered normally, not added: three stacked copies would otherwise
    // clip every band to full saturation.
    BLOOM_PASSES.forEach(([radius, alpha], index) => {
      fxContext.globalAlpha = alpha * intensity
      if (supportsFilter) {
        fxContext.filter = `blur(${(radius * dpr) / 2}px)`
        fxContext.drawImage(offscreen, 0, 0)
        return
      }
      // No canvas filters: shrink, then let bilinear upscaling do the blur.
      const buffer = scaled[index]
      if (!buffer?.context) return
      buffer.context.clearRect(0, 0, buffer.canvas.width, buffer.canvas.height)
      buffer.context.drawImage(offscreen, 0, 0, buffer.canvas.width, buffer.canvas.height)
      fxContext.drawImage(buffer.canvas, 0, 0, fx.width, fx.height)
    })
    if (supportsFilter) fxContext.filter = 'none'
    fxContext.globalAlpha = 1
  }

  const drawOutline = ({ triangle, project }: PaintInput) => {
    fxContext.setTransform(dpr, 0, 0, dpr, 0, 0)
    fxContext.strokeStyle = 'rgba(255,255,255,.34)'
    fxContext.lineWidth = 1
    fxContext.lineJoin = 'round'
    fxContext.beginPath()
    triangle.vertices.forEach((vertex, index) => {
      const [x, y] = project(vertex)
      if (index === 0) fxContext.moveTo(x, y)
      else fxContext.lineTo(x, y)
    })
    fxContext.closePath()
    fxContext.stroke()
  }

  return {
    resize(nextWidth, nextHeight, nextDpr) {
      width = nextWidth
      height = nextHeight
      dpr = nextDpr
      const pixelWidth = Math.max(1, Math.round(width * dpr))
      const pixelHeight = Math.max(1, Math.round(height * dpr))
      for (const canvas of [offscreen, fx]) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      for (const buffer of scaled) {
        buffer.canvas.width = Math.max(1, Math.round(pixelWidth * buffer.scale))
        buffer.canvas.height = Math.max(1, Math.round(pixelHeight * buffer.scale))
      }
    },

    paint(input) {
      if (!width || !height) return
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.globalCompositeOperation = 'source-over'
      context.globalAlpha = 1
      context.clearRect(0, 0, width, height)
      context.globalCompositeOperation = 'lighter'
      context.lineCap = 'round'

      drawBeam(input)
      drawDust(input)
      drawSpectrum(input)
      drawGlints(input)

      bloom(input.intensity)
      if (input.outline) drawOutline(input)
    },
  }
}
