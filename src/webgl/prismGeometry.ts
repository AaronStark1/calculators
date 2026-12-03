/**
 * Stage layout and the filleted 3D prism mesh.
 *
 * The mesh is a port of vgpu's `prismMeshData` (see `glassShaders.ts` for the
 * credit): an equilateral triangle whose nine edges all carry a small fillet.
 * The cross-section is replaced by tangent circular arcs, then quarter-round
 * rings blend that outline into inset front and back caps.
 *
 * World space is CSS pixels, y up, centred on the prism, with the 2D light
 * plane at z = 0 running through the middle of the glass.
 */

/** Below this stage width the mobile layout applies. */
export const MOBILE_BREAKPOINT = 820
/** vgpu authors the prism with a 0.57-unit side; its constants scale from that. */
export const REFERENCE_SIDE = 0.57

const DEPTH_RATIO = 0.3 / REFERENCE_SIDE
const FILLET_RATIO = 0.008 / REFERENCE_SIDE
/** Arc subdivisions around each triangular corner. */
const CORNER_SEGMENTS = 4
/** Quarter-round subdivisions between each broad side and cap. */
const BEVEL_SEGMENTS = 4
/** Subdivisions along each straight run of the rounded contour. */
const EDGE_SEGMENTS = 16

export interface PrismLayout {
  readonly width: number
  readonly height: number
  readonly mobile: boolean
  /** Side of the triangle, CSS px. */
  readonly side: number
  /** Centroid of the triangle on the stage, CSS px. */
  readonly cx: number
  readonly cy: number
  readonly depth: number
  readonly fillet: number
}

/**
 * Where the prism sits on a stage of the given size. `copyBottom` is the
 * bottom edge of the text block the mobile layout has to clear.
 */
export const computeLayout = (
  width: number,
  height: number,
  copyBottom: number,
): PrismLayout => {
  const mobile = width < MOBILE_BREAKPOINT
  let side: number
  let cx: number
  let cy: number
  if (mobile) {
    side = Math.min(width * 0.72, height * 0.4, 400)
    cx = width / 2
    const top = copyBottom + 30
    cy = Math.max(top + side * 0.62, (top + height) / 2)
  } else {
    side = Math.min(width * 0.36, height * 0.62)
    cx = width * 0.66
    // Mid-height: the hero copy is centred on the same line (LandingPage.css),
    // so the text and the glass share one optical centre.
    cy = height * 0.5
  }
  return {
    width,
    height,
    mobile,
    side,
    cx,
    cy,
    depth: side * DEPTH_RATIO,
    fillet: side * FILLET_RATIO,
  }
}

type Vec2 = readonly [number, number]
type Vec3 = readonly [number, number, number]

interface ContourPoint {
  readonly position: Vec2
  readonly normal: Vec2
}

/** Cross-section in world space, wound counter-clockwise: top, left, right. */
const crossSection = (side: number): [Vec2, Vec2, Vec2] => {
  const radius = side / Math.sqrt(3)
  return [
    [0, radius],
    [-side / 2, -radius / 2],
    [side / 2, -radius / 2],
  ]
}

const normalize2 = (value: Vec2): Vec2 => {
  const length = Math.hypot(value[0], value[1]) || 1
  return [value[0] / length, value[1] / length]
}

/** Outward normal of one edge of a counter-clockwise polygon. */
const outwardNormal = (start: Vec2, end: Vec2): Vec2 =>
  normalize2([end[1] - start[1], -(end[0] - start[0])])

const roundedTriangleContour = (
  corners: readonly Vec2[],
  radius: number,
): ContourPoint[] => {
  const arcs = corners.map((corner, index) => {
    const previous = corners[(index + corners.length - 1) % corners.length]!
    const next = corners[(index + 1) % corners.length]!
    const towardPrevious = normalize2([previous[0] - corner[0], previous[1] - corner[1]])
    const towardNext = normalize2([next[0] - corner[0], next[1] - corner[1]])
    const cosine = towardPrevious[0] * towardNext[0] + towardPrevious[1] * towardNext[1]
    const halfAngle = Math.acos(Math.min(1, Math.max(-1, cosine))) / 2
    const tangentDistance = radius / Math.max(Math.tan(halfAngle), 1e-6)
    const centerDistance = radius / Math.max(Math.sin(halfAngle), 1e-6)
    const bisector = normalize2([
      towardPrevious[0] + towardNext[0],
      towardPrevious[1] + towardNext[1],
    ])
    const center: Vec2 = [
      corner[0] + bisector[0] * centerDistance,
      corner[1] + bisector[1] * centerDistance,
    ]
    const start: Vec2 = [
      corner[0] + towardPrevious[0] * tangentDistance,
      corner[1] + towardPrevious[1] * tangentDistance,
    ]
    const end: Vec2 = [
      corner[0] + towardNext[0] * tangentDistance,
      corner[1] + towardNext[1] * tangentDistance,
    ]
    const startAngle = Math.atan2(start[1] - center[1], start[0] - center[0])
    let endAngle = Math.atan2(end[1] - center[1], end[0] - center[0])
    while (endAngle <= startAngle) endAngle += Math.PI * 2
    return Array.from({ length: CORNER_SEGMENTS + 1 }, (_, step): ContourPoint => {
      const angle = startAngle + ((endAngle - startAngle) * step) / CORNER_SEGMENTS
      const normal: Vec2 = [Math.cos(angle), Math.sin(angle)]
      return {
        position: [center[0] + normal[0] * radius, center[1] + normal[1] * radius],
        normal,
      }
    })
  })

  return arcs.flatMap((arc, index) => {
    const end = arc[arc.length - 1]!
    const nextStart = arcs[(index + 1) % arcs.length]![0]!
    const edgeNormal = outwardNormal(
      corners[index]!,
      corners[(index + 1) % corners.length]!,
    )
    const straight = Array.from({ length: EDGE_SEGMENTS - 1 }, (_, step): ContourPoint => {
      const amount = (step + 1) / EDGE_SEGMENTS
      return {
        position: [
          end.position[0] + (nextStart.position[0] - end.position[0]) * amount,
          end.position[1] + (nextStart.position[1] - end.position[1]) * amount,
        ],
        normal: edgeNormal,
      }
    })
    return [...arc, ...straight]
  })
}

export interface PrismMeshData {
  /** Interleaved position (xyz) then normal (xyz), 6 floats per vertex. */
  readonly vertices: Float32Array<ArrayBuffer>
  readonly indices: Uint16Array<ArrayBuffer>
}

/**
 * Vertices and indices for the rounded prism: apex up, centred on the origin,
 * z ∈ [−depth/2, +depth/2], wound counter-clockwise seen from outside.
 */
export const prismMeshData = (
  side: number,
  depth: number,
  fillet: number,
): PrismMeshData => {
  const backZ = -depth / 2
  const frontZ = depth / 2
  const radius = Math.min(fillet, depth * 0.45)
  const contour = roundedTriangleContour(crossSection(side), radius)
  const vertices: number[] = []
  const indices: number[] = []
  const rings: number[][] = []

  const push = (position: Vec3, normal: Vec3): number => {
    const index = vertices.length / 6
    vertices.push(...position, ...normal)
    return index
  }
  const addRing = (theta: number, z: number, zNormal: number) => {
    const inset = radius * (1 - Math.cos(theta))
    const xyWeight = Math.cos(theta)
    rings.push(
      contour.map(({ position, normal }) =>
        push(
          [position[0] - normal[0] * inset, position[1] - normal[1] * inset, z],
          [normal[0] * xyWeight, normal[1] * xyWeight, zNormal],
        ),
      ),
    )
  }
  const addCap = (sourceRing: readonly number[], normal: Vec3, reverse: boolean) => {
    const cap = sourceRing.map((source) => {
      const base = source * 6
      return push([vertices[base]!, vertices[base + 1]!, vertices[base + 2]!], normal)
    })
    const mean = (offset: number) =>
      cap.reduce((sum, index) => sum + vertices[index * 6 + offset]!, 0) / cap.length
    const centerIndex = push([mean(0), mean(1), mean(2)], normal)
    for (let point = 0; point < cap.length; point++) {
      const following = (point + 1) % cap.length
      if (reverse) indices.push(centerIndex, cap[following]!, cap[point]!)
      else indices.push(centerIndex, cap[point]!, cap[following]!)
    }
  }

  // Stop a fraction short of π/2 so the tiny cap corner arcs keep positive
  // area instead of collapsing every sample at a corner onto the same point.
  const maxTheta = Math.PI / 2 - 0.06
  const maxSine = Math.sin(maxTheta)
  for (let step = BEVEL_SEGMENTS; step >= 0; step--) {
    const theta = (maxTheta * step) / BEVEL_SEGMENTS
    addRing(theta, backZ + radius - (radius * Math.sin(theta)) / maxSine, -Math.sin(theta))
  }
  for (let step = 0; step <= BEVEL_SEGMENTS; step++) {
    const theta = (maxTheta * step) / BEVEL_SEGMENTS
    addRing(theta, frontZ - radius + (radius * Math.sin(theta)) / maxSine, Math.sin(theta))
  }

  for (let band = 0; band < rings.length - 1; band++) {
    const current = rings[band]!
    const next = rings[band + 1]!
    for (let point = 0; point < contour.length; point++) {
      const following = (point + 1) % contour.length
      indices.push(
        current[point]!,
        current[following]!,
        next[following]!,
        current[point]!,
        next[following]!,
        next[point]!,
      )
    }
  }

  addCap(rings[0]!, [0, 0, -1], true)
  addCap(rings[rings.length - 1]!, [0, 0, 1], false)

  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
  }
}

/**
 * The five ideal outward planes whose intersection is the optical solid —
 * three sides, then front and back — as `(nx, ny, nz, d)` with
 * `dot(n, point) <= d` inside.
 */
export const prismPlanes = (
  side: number,
  depth: number,
): [number, number, number, number][] => {
  const corners = crossSection(side)
  const sides = corners.map((start, edge): [number, number, number, number] => {
    const [nx, ny] = outwardNormal(start, corners[(edge + 1) % 3]!)
    return [nx, ny, 0, nx * start[0] + ny * start[1]]
  })
  return [...sides, [0, 0, 1, depth / 2], [0, 0, -1, depth / 2]]
}
