/**
 * 2D spectral ray tracer for the plane through the middle of the glass.
 *
 * Everything here is in "light-plane" coordinates: CSS pixels with y pointing
 * down, exactly as the stage is laid out. The tracer knows nothing about the
 * camera; `lightPainter.ts` maps its output to the screen.
 */

export type Vec2 = readonly [number, number]

export const WAVELENGTH_COUNT = 72
const WAVELENGTH_MIN_NM = 410
const WAVELENGTH_MAX_NM = 695

/** Interactions a single wavelength may go through before it is dropped. */
const MAX_DEPTH = 7
/** Energy below which a transmitted / reflected branch is not followed. */
const MIN_TRANSMITTED_ENERGY = 0.08
const MIN_REFLECTED_ENERGY = 0.12

/** Lamp aiming (vgpu `lampForIncidence`): incidence by pointer height. */
const INCIDENCE_TOP_DEG = -35
const INCIDENCE_MIDDLE_DEG = 60
const INCIDENCE_BOTTOM_DEG = 75
/** The beam never enters closer to a vertex than this fraction of the face. */
const ENTRY_MIN = 0.08
const ENTRY_MAX = 0.92

/* ------------------------------------------------------------------------ */
/* Spectrum                                                                 */
/* ------------------------------------------------------------------------ */

/** Cauchy dispersion, n(λ) = 1.2 + 0.1 / λ² with λ in micrometres. */
export const cauchyIor = (wavelengthNm: number): number => {
  const um = wavelengthNm / 1000
  return 1.2 + 0.1 / (um * um)
}

/** Piecewise approximation of the visible spectrum, components in 0–1. */
export const wavelengthToRgb = (nm: number): [number, number, number] => {
  if (nm < 440) return [Math.max(0, (440 - nm) / 60), 0, 1] // violet → blue
  if (nm < 490) return [0, (nm - 440) / 50, 1] // blue → cyan
  if (nm < 510) return [0, 1, (510 - nm) / 20] // cyan → green
  if (nm < 580) return [(nm - 510) / 70, 1, 0] // green → yellow
  if (nm < 645) return [1, (645 - nm) / 65, 0] // yellow → red
  return [1, 0, 0]
}

export interface SpectralSample {
  readonly nm: number
  readonly ior: number
  /** Saturated colour used to fill the band between two wavelengths. */
  readonly vivid: readonly [number, number, number]
  /** White-balanced colour of the thin core line, normalised to peak at 255. */
  readonly core: readonly [number, number, number]
  /**
   * Alpha of the core line. `core × weight` summed over every sample is
   * exactly white, so undispersed light stays white wherever rays overlap.
   */
  readonly weight: number
}

const buildSpectrum = (): SpectralSample[] => {
  const raw = Array.from({ length: WAVELENGTH_COUNT }, (_, index) => {
    const nm =
      WAVELENGTH_MIN_NM +
      ((WAVELENGTH_MAX_NM - WAVELENGTH_MIN_NM) * index) / (WAVELENGTH_COUNT - 1)
    return { nm, rgb: wavelengthToRgb(nm) }
  })
  const sum = [0, 1, 2].map((channel) =>
    raw.reduce((total, sample) => total + sample.rgb[channel]!, 0),
  )
  return raw.map(({ nm, rgb }) => {
    const balanced = rgb.map((value, channel) => value / sum[channel]!)
    const weight = Math.max(...balanced)
    const to255 = (value: number) => Math.round(value * 255)
    return {
      nm,
      ior: cauchyIor(nm),
      vivid: [to255(rgb[0]), to255(rgb[1]), to255(rgb[2])],
      core: [
        to255(balanced[0]! / weight),
        to255(balanced[1]! / weight),
        to255(balanced[2]! / weight),
      ],
      weight,
    }
  })
}

export const SPECTRUM: readonly SpectralSample[] = buildSpectrum()

/* ------------------------------------------------------------------------ */
/* Geometry                                                                 */
/* ------------------------------------------------------------------------ */

export interface PrismTriangle {
  /** top, right, left. */
  readonly vertices: readonly [Vec2, Vec2, Vec2]
  /**
   * Unit outward normal of edge i (vertex i → vertex i+1):
   * 0 = right face, 1 = base, 2 = left face.
   */
  readonly normals: readonly [Vec2, Vec2, Vec2]
  readonly side: number
}

/** Equilateral triangle, apex up, with its centroid at (cx, cy). */
export const prismTriangle = (cx: number, cy: number, side: number): PrismTriangle => {
  const radius = side / Math.sqrt(3)
  const vertices: [Vec2, Vec2, Vec2] = [
    [cx, cy - radius],
    [cx + side / 2, cy + radius / 2],
    [cx - side / 2, cy + radius / 2],
  ]
  const normals = vertices.map((start, index): Vec2 => {
    const end = vertices[(index + 1) % 3]!
    const ex = end[0] - start[0]
    const ey = end[1] - start[1]
    const length = Math.hypot(ex, ey) || 1
    let nx = ey / length
    let ny = -ex / length
    // Orient away from the centroid whatever the winding.
    const mx = (start[0] + end[0]) / 2 - cx
    const my = (start[1] + end[1]) / 2 - cy
    if (nx * mx + ny * my < 0) {
      nx = -nx
      ny = -ny
    }
    return [nx, ny]
  }) as [Vec2, Vec2, Vec2]
  return { vertices, normals, side }
}

/* ------------------------------------------------------------------------ */
/* Lamp                                                                     */
/* ------------------------------------------------------------------------ */

export interface Lamp {
  /** Where the white beam starts, far off to the right. */
  readonly source: Vec2
  /** Where it meets the right face. */
  readonly entry: Vec2
  /** Unit direction of travel. */
  readonly direction: Vec2
  readonly incidenceDeg: number
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** Pointer height 0–1 → angle of incidence: −35° (top) → 60° → 75° (bottom). */
export const incidenceForPointer = (y: number): number => {
  const t = clamp01(y)
  return t <= 0.5
    ? INCIDENCE_TOP_DEG + (INCIDENCE_MIDDLE_DEG - INCIDENCE_TOP_DEG) * (t / 0.5)
    : INCIDENCE_MIDDLE_DEG +
        (INCIDENCE_BOTTOM_DEG - INCIDENCE_MIDDLE_DEG) * ((t - 0.5) / 0.5)
}

/**
 * The lamp always shines from the right onto the right face.
 * `aimY` (pointer height) swings the angle of incidence, `aimX` (pointer
 * width) slides the point of impact along the face.
 */
export const lampForPointer = (
  triangle: PrismTriangle,
  aimY: number,
  aimX: number,
  far: number,
): Lamp => {
  const incidenceDeg = incidenceForPointer(aimY)
  const angle = (incidenceDeg * Math.PI) / 180
  const [nx, ny] = triangle.normals[0]
  // Inward normal of the right face, rotated by +incidence (y-down frame).
  const ix = -nx
  const iy = -ny
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const direction: Vec2 = [ix * cos - iy * sin, ix * sin + iy * cos]
  const along = ENTRY_MIN + (ENTRY_MAX - ENTRY_MIN) * clamp01(aimX)
  const [top, right] = triangle.vertices
  const entry: Vec2 = [
    top[0] + (right[0] - top[0]) * along,
    top[1] + (right[1] - top[1]) * along,
  ]
  return {
    source: [entry[0] - direction[0] * far, entry[1] - direction[1] * far],
    entry,
    direction,
    incidenceDeg,
  }
}

/* ------------------------------------------------------------------------ */
/* Interfaces                                                               */
/* ------------------------------------------------------------------------ */

export interface InterfaceSplit {
  /** Unit direction of the refracted ray. */
  readonly direction: Vec2
  /** Unpolarised Fresnel reflectance, 0–1. */
  readonly reflectance: number
}

/**
 * Vector form of Snell's law plus the unpolarised Fresnel split.
 *
 * `normal` must be the unit normal on the incoming side (opposing
 * `incident`). Returns `null` when there is no Snell solution — total
 * internal reflection.
 */
export const refractAt = (
  incident: Vec2,
  normal: Vec2,
  n1: number,
  n2: number,
): InterfaceSplit | null => {
  const cosI = -(incident[0] * normal[0] + incident[1] * normal[1])
  const eta = n1 / n2
  const k = 1 - eta * eta * (1 - cosI * cosI)
  if (k < 0) return null
  const cosT = Math.sqrt(k)
  const scale = eta * cosI - cosT
  const rs = (n1 * cosI - n2 * cosT) / (n1 * cosI + n2 * cosT)
  const rp = (n1 * cosT - n2 * cosI) / (n1 * cosT + n2 * cosI)
  return {
    direction: [
      eta * incident[0] + scale * normal[0],
      eta * incident[1] + scale * normal[1],
    ],
    reflectance: (rs * rs + rp * rp) / 2,
  }
}

export const reflectAt = (incident: Vec2, normal: Vec2): Vec2 => {
  const d = 2 * (incident[0] * normal[0] + incident[1] * normal[1])
  return [incident[0] - d * normal[0], incident[1] - d * normal[1]]
}

/** Distance along the ray to the segment a→b, or Infinity when it misses. */
const hitSegment = (origin: Vec2, direction: Vec2, a: Vec2, b: Vec2): number => {
  const ex = b[0] - a[0]
  const ey = b[1] - a[1]
  const denominator = direction[0] * ey - direction[1] * ex
  if (Math.abs(denominator) < 1e-12) return Infinity
  const ox = a[0] - origin[0]
  const oy = a[1] - origin[1]
  const t = (ox * ey - oy * ex) / denominator
  const s = (ox * direction[1] - oy * direction[0]) / denominator
  return t > 1e-7 && s >= -1e-9 && s <= 1 + 1e-9 ? t : Infinity
}

/* ------------------------------------------------------------------------ */
/* Tracing                                                                  */
/* ------------------------------------------------------------------------ */

export interface RaySegment {
  readonly a: Vec2
  readonly b: Vec2
  readonly energy: number
}

/**
 * Every wavelength that took the same route through the prism. The key is the
 * sequence of interactions — `T` (transmitted) or `R` (reflected) plus the
 * face index — so neighbouring wavelengths in a group form one continuous band.
 */
export interface PathGroup {
  readonly key: string
  /** True while the light is still inside the glass. */
  readonly inside: boolean
  /** Indexed by wavelength; a hole means that wavelength went elsewhere. */
  readonly segments: (RaySegment | undefined)[]
}

/** A point where the light crosses a face, for the edge glints. */
export interface FaceCrossing {
  readonly face: number
  readonly point: Vec2
  readonly energy: number
}

export interface SpectrumTrace {
  readonly groups: readonly PathGroup[]
  readonly crossings: readonly FaceCrossing[]
}

export const traceSpectrum = (
  triangle: PrismTriangle,
  lamp: Lamp,
  far: number,
): SpectrumTrace => {
  const groups = new Map<string, PathGroup>()
  const exits = new Map<
    string,
    { face: number; x: number; y: number; energy: number; count: number }
  >()

  const record = (
    key: string,
    inside: boolean,
    index: number,
    a: Vec2,
    b: Vec2,
    energy: number,
  ) => {
    let group = groups.get(key)
    if (!group) {
      group = { key, inside, segments: new Array(WAVELENGTH_COUNT).fill(undefined) }
      groups.set(key, group)
    }
    group.segments[index] = { a, b, energy }
  }

  const leave = (
    key: string,
    face: number,
    index: number,
    from: Vec2,
    direction: Vec2,
    energy: number,
  ) => {
    record(
      key,
      false,
      index,
      from,
      [from[0] + direction[0] * far, from[1] + direction[1] * far],
      energy,
    )
    const exit = exits.get(key) ?? { face, x: 0, y: 0, energy: 0, count: 0 }
    exit.x += from[0]
    exit.y += from[1]
    exit.energy += energy
    exit.count += 1
    exits.set(key, exit)
  }

  /** Follow one wavelength that is inside the glass, having just left `lastFace`. */
  const propagate = (
    index: number,
    ior: number,
    origin: Vec2,
    direction: Vec2,
    energy: number,
    depth: number,
    key: string,
    lastFace: number,
  ): void => {
    let distance = Infinity
    let face = -1
    for (let edge = 0; edge < 3; edge++) {
      if (edge === lastFace) continue
      const t = hitSegment(
        origin,
        direction,
        triangle.vertices[edge]!,
        triangle.vertices[(edge + 1) % 3]!,
      )
      if (t < distance) {
        distance = t
        face = edge
      }
    }
    if (face < 0) return
    const hit: Vec2 = [
      origin[0] + direction[0] * distance,
      origin[1] + direction[1] * distance,
    ]
    record(key, true, index, origin, hit, energy)
    if (depth >= MAX_DEPTH) return

    const outward = triangle.normals[face]!
    const inward: Vec2 = [-outward[0], -outward[1]]
    const reflected = reflectAt(direction, inward)
    const split = refractAt(direction, inward, ior, 1)
    if (!split) {
      // Total internal reflection keeps all of the energy inside.
      propagate(index, ior, hit, reflected, energy, depth + 1, `${key}R${face}`, face)
      return
    }
    const transmitted = energy * (1 - split.reflectance)
    const bounced = energy * split.reflectance
    if (transmitted > MIN_TRANSMITTED_ENERGY) {
      leave(`${key}T${face}`, face, index, hit, split.direction, transmitted)
    }
    if (bounced > MIN_REFLECTED_ENERGY) {
      propagate(index, ior, hit, reflected, bounced, depth + 1, `${key}R${face}`, face)
    }
  }

  const entryNormal = triangle.normals[0]
  for (let index = 0; index < WAVELENGTH_COUNT; index++) {
    const { ior } = SPECTRUM[index]!
    const split = refractAt(lamp.direction, entryNormal, 1, ior)
    if (!split) continue
    const transmitted = 1 - split.reflectance
    if (split.reflectance > MIN_REFLECTED_ENERGY) {
      leave('R0', 0, index, lamp.entry, reflectAt(lamp.direction, entryNormal), split.reflectance)
    }
    if (transmitted > MIN_TRANSMITTED_ENERGY) {
      propagate(index, ior, lamp.entry, split.direction, transmitted, 1, 'T0', 0)
    }
  }

  const crossings: FaceCrossing[] = [{ face: 0, point: lamp.entry, energy: 1 }]
  for (const [key, exit] of exits) {
    if (key === 'R0') continue
    crossings.push({
      face: exit.face,
      point: [exit.x / exit.count, exit.y / exit.count],
      // A band only a few wavelengths wide earns a proportionally dimmer glint.
      energy: (exit.energy / exit.count) * (exit.count / WAVELENGTH_COUNT),
    })
  }

  return { groups: [...groups.values()], crossings }
}
