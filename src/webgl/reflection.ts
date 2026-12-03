/**
 * The bridge from the prism engine to the stylesheet: the eased lamp aim is
 * published as `--beam-x` / `--beam-y` on the root element, and plain CSS
 * turns that into the spectral sheen on type and white surfaces.
 */

export interface BeamPosition {
  readonly x: number
  readonly y: number
}

/** Where the light rests when motion is reduced. */
export const BEAM_NEUTRAL: BeamPosition = { x: 0.5, y: 0.5 }

/** A change no larger than this many thousandths is not worth a style write. */
const WRITE_THRESHOLD = 4

const thousandths = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 1000)

/**
 * The beam position to write for this frame, or null when the last write is
 * still close enough.
 *
 * @param aim    eased lamp aim: [incidence (pointer height), entry (pointer width)]
 * @param still  reduced motion: the light parks at neutral instead of following
 * @param last   what was last written, or null before the first write
 */
export const beamToWrite = (
  aim: readonly [number, number],
  still: boolean,
  last: BeamPosition | null,
): BeamPosition | null => {
  if (still) {
    return last && last.x === BEAM_NEUTRAL.x && last.y === BEAM_NEUTRAL.y ? null : BEAM_NEUTRAL
  }
  const x = thousandths(aim[1])
  const y = thousandths(aim[0])
  if (
    last &&
    Math.abs(x - thousandths(last.x)) <= WRITE_THRESHOLD &&
    Math.abs(y - thousandths(last.y)) <= WRITE_THRESHOLD
  ) {
    return null
  }
  return { x: x / 1000, y: y / 1000 }
}
