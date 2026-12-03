import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { PerspectiveCamera, Vector3 } from 'three'
import { createGlassRenderer } from './glassRenderer'
import { createInteraction } from './interaction'
import { createLightPainter } from './lightPainter'
import { lampForPointer, prismTriangle, traceSpectrum } from './optics'
import type { Lamp, PrismTriangle, SpectrumTrace, Vec2 } from './optics'
import { computeLayout } from './prismGeometry'
import { beamToWrite, prismOrigin } from './reflection'
import type { BeamPosition } from './reflection'
import type { PrismLayout } from './prismGeometry'

/** Vertical field of view; with the distance below, z = 0 maps 1:1 to CSS px. */
const FOV_DEGREES = 48
/** Camera yaw/pitch at the edges of the stage. */
const ORBIT_DEGREES = 3.5
const RESIZE_DEBOUNCE_MS = 60
const MAX_DPR = 2
const MAX_MOBILE_LIGHT_DPR = 1.5

const radians = (degrees: number) => (degrees * Math.PI) / 180

export interface PrismStageProps {
  /** 0–1 gain on the beam, spectrum and bloom. */
  intensity?: number
  /** Scales the camera tilt and the pace of the idle virtual pointer. */
  orbit?: number
  /** Text block the mobile layout places the prism below. */
  copyRef?: RefObject<HTMLElement | null>
}

interface EngineOptions {
  intensity: number
  orbit: number
  copy: HTMLElement | null
}

/** Boots the engine on a mounted stage and returns its teardown. */
const startPrism = (
  stage: HTMLDivElement,
  fx: HTMLCanvasElement,
  { intensity, orbit, copy }: EngineOptions,
): (() => void) => {
  const painter = createLightPainter(fx)
  if (!painter) return () => {}

  // The WebGL canvas is created per mount so each run gets a fresh context
  // (StrictMode mounts twice, and a disposed context cannot be revived).
  const glCanvas = document.createElement('canvas')
  glCanvas.id = 'gl'
  const glass = createGlassRenderer(glCanvas, fx)
  if (glass) {
    stage.insertBefore(glCanvas, fx)
    fx.style.visibility = 'hidden'
  }
  /** WebGL2 missing, shader failure or context loss: show the 2D canvas. */
  const showFallback = () => {
    glCanvas.style.display = 'none'
    fx.style.visibility = ''
  }

  const interaction = createInteraction(stage, orbit)
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const camera = new PerspectiveCamera(FOV_DEGREES, 1, 1, 10000)
  const scratch = new Vector3()

  let layout: PrismLayout | null = null
  let triangle: PrismTriangle | null = null
  let lamp: Lamp | null = null
  let trace: SpectrumTrace | null = null
  let cameraDistance = 1
  let far = 1
  let tracedAim: readonly [number, number] | null = null
  let needsPaint = true
  let wasHealthy = glass !== null
  let visible = true
  let clock = 0
  let lastFrame = performance.now()
  let frameId = 0
  let resizeTimer = 0
  let disposed = false
  /** Last beam position published to CSS as --beam-x / --beam-y. */
  let lastWritten: BeamPosition | null = null
  const rootStyle = document.documentElement.style

  /** Light-plane point (CSS px, y down) → stage px through the 3D camera. */
  const project = (point: Vec2): Vec2 => {
    if (!layout) return point
    scratch.set(point[0] - layout.cx, layout.cy - point[1], 0).project(camera)
    return [(scratch.x * 0.5 + 0.5) * layout.width, (0.5 - scratch.y * 0.5) * layout.height]
  }

  const relayout = () => {
    if (disposed) return
    const rect = stage.getBoundingClientRect()
    const width = Math.round(rect.width)
    const height = Math.round(rect.height)
    if (width <= 0 || height <= 0) return
    const copyBottom = copy ? copy.getBoundingClientRect().bottom - rect.top : 0
    layout = computeLayout(width, height, copyBottom)
    // Where the glass sits, so CSS can start its ambient light there.
    const origin = prismOrigin(layout)
    rootStyle.setProperty('--prism-x', origin.x)
    rootStyle.setProperty('--prism-y', origin.y)

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    painter.resize(width, height, layout.mobile ? Math.min(dpr, MAX_MOBILE_LIGHT_DPR) : dpr)
    glass?.resize(layout, dpr)

    triangle = prismTriangle(layout.cx, layout.cy, layout.side)
    far = Math.hypot(width, height) * 1.5
    cameraDistance = height / 2 / Math.tan(radians(FOV_DEGREES / 2))
    camera.aspect = width / height
    camera.near = cameraDistance * 0.05
    camera.far = cameraDistance * 4
    // Keep the prism on the optical axis while it sits off-centre on stage.
    camera.setViewOffset(
      width, height,
      width / 2 - layout.cx, height / 2 - layout.cy,
      width, height,
    )
    tracedAim = null
    needsPaint = true
  }

  const scheduleRelayout = () => {
    window.clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(relayout, RESIZE_DEBOUNCE_MS)
  }

  const frame = (now: number) => {
    frameId = requestAnimationFrame(frame)
    const dt = Math.min((now - lastFrame) / 1000, 0.1)
    lastFrame = now
    if (!layout || !triangle || !visible) return

    const still = reducedMotion.matches
    const moving = interaction.step(dt, { mobile: layout.mobile, reducedMotion: still })
    if (!still) clock += dt

    // The same eased aim lights the UI: CSS reads these for the sheen on type
    // and white surfaces. On the root because the nav sits outside the hero.
    const beam = beamToWrite(interaction.aim, still, lastWritten)
    if (beam) {
      rootStyle.setProperty('--beam-x', beam.x.toFixed(3))
      rootStyle.setProperty('--beam-y', beam.y.toFixed(3))
      lastWritten = beam
    }

    const healthy = glass?.healthy ?? false
    if (wasHealthy && !healthy) {
      showFallback()
      needsPaint = true
    }
    wasHealthy = healthy
    // With motion reduced nothing animates on its own, so idle frames are free.
    if (still && !moving && !needsPaint) return
    needsPaint = false

    const [orbitX, orbitY] = interaction.orbit
    const yaw = radians(ORBIT_DEGREES) * orbitX * orbit
    const pitch = radians(ORBIT_DEGREES) * orbitY * orbit
    camera.position.set(
      cameraDistance * Math.sin(yaw) * Math.cos(pitch),
      -cameraDistance * Math.sin(pitch),
      cameraDistance * Math.cos(yaw) * Math.cos(pitch),
    )
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()

    const [aimY, aimX] = interaction.aim
    if (!trace || !lamp || !tracedAim || tracedAim[0] !== aimY || tracedAim[1] !== aimX) {
      lamp = lampForPointer(triangle, aimY, aimX, far)
      trace = traceSpectrum(triangle, lamp, far)
      tracedAim = [aimY, aimX]
    }

    painter.paint({
      triangle,
      lamp,
      trace,
      project,
      mobile: layout.mobile,
      time: clock,
      intensity,
      outline: !healthy,
    })
    if (healthy) glass?.render(camera)
  }

  const resizeObserver = new ResizeObserver(scheduleRelayout)
  resizeObserver.observe(stage)
  if (copy) resizeObserver.observe(copy)
  window.addEventListener('resize', scheduleRelayout)
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true
  })
  visibilityObserver.observe(stage)
  // Web fonts change the height of the copy the mobile layout depends on.
  void document.fonts?.ready.then(relayout)

  relayout()
  frameId = requestAnimationFrame(frame)

  return () => {
    disposed = true
    cancelAnimationFrame(frameId)
    window.clearTimeout(resizeTimer)
    window.removeEventListener('resize', scheduleRelayout)
    resizeObserver.disconnect()
    visibilityObserver.disconnect()
    interaction.dispose()
    rootStyle.removeProperty('--beam-x')
    rootStyle.removeProperty('--beam-y')
    rootStyle.removeProperty('--prism-x')
    rootStyle.removeProperty('--prism-y')
    glass?.dispose()
    glCanvas.remove()
    fx.style.visibility = ''
  }
}

/**
 * The shared prism + light engine: a 3D glass prism (WebGL2) refracting a
 * 2D-traced spectral beam. Fills its nearest positioned ancestor and is purely
 * decorative. Without WebGL2 it degrades to the light alone with a thin
 * triangle outline.
 */
const PrismStage = ({ intensity = 1, orbit = 1, copyRef }: PrismStageProps) => {
  const stageRef = useRef<HTMLDivElement>(null)
  const fxRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const stage = stageRef.current
    const fx = fxRef.current
    if (!stage || !fx) return
    return startPrism(stage, fx, { intensity, orbit, copy: copyRef?.current ?? null })
  }, [intensity, orbit, copyRef])

  // `canvas#gl` is inserted ahead of `#fx` by the engine once WebGL2 is up.
  return (
    <div className="stage" aria-hidden="true" ref={stageRef}>
      <canvas id="fx" ref={fxRef} />
    </div>
  )
}

export default PrismStage
