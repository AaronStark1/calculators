/**
 * Pointer normalisation, easing and the idle "virtual pointer"
 * (after vgpu `runtime/interaction.ts`; credit in `glassShaders.ts`).
 *
 * Pointer height swings the lamp's angle of incidence, pointer width slides
 * its point of impact, and the same position tilts the camera a few degrees.
 */

type Pair = readonly [number, number]

/** Fraction of the remaining distance covered per 60 Hz frame. */
const LAMP_AIM_LERP = 0.12
const CAMERA_ORBIT_LERP = 0.08
/** The virtual pointer circles the centre of the stage. */
const AUTO_POINTER_PERIOD_SECONDS = 18
const AUTO_POINTER_RADIUS = 0.34
/** Desktop hands over to the virtual pointer after this long without input. */
const IDLE_SECONDS = 6
/** Time constants for cross-fading into and out of the virtual pointer. */
const HANDOVER_IN_SECONDS = 0.5
const HANDOVER_OUT_SECONDS = 0.18

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/** A slow centred circle. */
export const automaticPointerPosition = (timeSeconds: number): Pair => {
  const phase = (timeSeconds / AUTO_POINTER_PERIOD_SECONDS) * Math.PI * 2
  return [
    0.5 + Math.cos(phase) * AUTO_POINTER_RADIUS,
    0.5 + Math.sin(phase) * AUTO_POINTER_RADIUS,
  ]
}

/** Frame-rate independent equivalent of "lerp by `perFrame` every 60 Hz frame". */
const easing = (perFrame: number, dt: number) => 1 - Math.pow(1 - perFrame, dt * 60)

export interface InteractionMode {
  readonly mobile: boolean
  readonly reducedMotion: boolean
}

export interface PrismInteraction {
  /** Eased lamp aim: [incidence 0–1 (pointer height), entry 0–1 (pointer width)]. */
  readonly aim: Pair
  /** Eased camera orbit, each axis −1…1. */
  readonly orbit: Pair
  /** Advances the easing; returns true while anything is still moving. */
  step(dt: number, mode: InteractionMode): boolean
  dispose(): void
}

/**
 * @param stage  element the pointer is normalised against
 * @param tempo  speed multiplier for the idle virtual pointer
 */
export const createInteraction = (stage: HTMLElement, tempo = 1): PrismInteraction => {
  let pointer: Pair = [0.5, 0.5]
  let sinceInput = Infinity
  let outside = false
  let autoBlend = 1
  let autoTime = 0
  const aim: [number, number] = [0.5, 0.5]
  const orbit: [number, number] = [0, 0]

  const setPointer = (clientX: number, clientY: number) => {
    const rect = stage.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    pointer = [
      clamp01((clientX - rect.left) / rect.width),
      clamp01((clientY - rect.top) / rect.height),
    ]
    sinceInput = 0
    outside = false
  }

  const onPointerMove = (event: PointerEvent) => {
    if (event.isPrimary === false) return
    setPointer(event.clientX, event.clientY)
  }
  const onTouchMove = (event: TouchEvent) => {
    const touch = event.touches[0]
    if (touch) setPointer(touch.clientX, touch.clientY)
  }
  const onLeave = () => {
    outside = true
  }

  const root = document.documentElement
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerdown', onPointerMove, { passive: true })
  window.addEventListener('touchmove', onTouchMove, { passive: true })
  window.addEventListener('blur', onLeave)
  root.addEventListener('pointerleave', onLeave)

  return {
    get aim() {
      return aim
    },
    get orbit() {
      return orbit
    },

    step(dt, { mobile, reducedMotion }) {
      sinceInput += dt
      // Mobile has no hovering pointer, so it idles unless being touched.
      const automatic = !reducedMotion && sinceInput > IDLE_SECONDS
      const blendTarget = automatic ? 1 : 0
      const handover = automatic ? HANDOVER_IN_SECONDS : HANDOVER_OUT_SECONDS
      autoBlend += (blendTarget - autoBlend) * (1 - Math.exp(-dt / handover))
      if (Math.abs(blendTarget - autoBlend) < 1e-3) autoBlend = blendTarget
      if (reducedMotion) autoBlend = 0
      if (autoBlend > 0) autoTime += dt * tempo

      const virtual = automaticPointerPosition(autoTime)
      const x = pointer[0] + (virtual[0] - pointer[0]) * autoBlend
      const y = pointer[1] + (virtual[1] - pointer[1]) * autoBlend

      // Height swings the source; width chooses the point of impact.
      const aimTarget: Pair = [y, x]
      // Hovering tilts only the camera. No orbit on mobile, and it settles
      // back to centre once a real pointer has left the window.
      const still = mobile || (outside && autoBlend === 0)
      const orbitTarget: Pair = still ? [0, 0] : [x * 2 - 1, y * 2 - 1]

      const aimEase = easing(LAMP_AIM_LERP, dt)
      const orbitEase = easing(CAMERA_ORBIT_LERP, dt)
      let moving = autoBlend > 0
      const ease = (current: [number, number], target: Pair, amount: number) => {
        for (let axis = 0; axis < 2; axis++) {
          const delta = target[axis]! - current[axis]!
          if (Math.abs(delta) < 1e-4) {
            if (delta !== 0) moving = true
            current[axis] = target[axis]!
          } else {
            current[axis] = current[axis]! + delta * amount
            moving = true
          }
        }
      }
      ease(aim, aimTarget, aimEase)
      ease(orbit, orbitTarget, orbitEase)
      return moving
    },

    dispose() {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerMove)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('blur', onLeave)
      root.removeEventListener('pointerleave', onLeave)
    },
  }
}
