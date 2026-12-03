import { BEAM_NEUTRAL, beamToWrite } from './reflection'

describe('beamToWrite', () => {
  it('maps the aim to x = entry, y = incidence, rounded to 3 decimals', () => {
    expect(beamToWrite([0.12345, 0.98765], false, null)).toEqual({ x: 0.988, y: 0.123 })
  })

  it('clamps to 0–1', () => {
    expect(beamToWrite([-0.2, 1.4], false, null)).toEqual({ x: 1, y: 0 })
  })

  it('skips a change of 0.004 or less on both axes', () => {
    const last = { x: 0.5, y: 0.5 }
    expect(beamToWrite([0.504, 0.496], false, last)).toBeNull()
    expect(beamToWrite([0.5, 0.5], false, last)).toBeNull()
  })

  it('writes once either axis moves by more than 0.004', () => {
    const last = { x: 0.5, y: 0.5 }
    expect(beamToWrite([0.5, 0.505], false, last)).toEqual({ x: 0.505, y: 0.5 })
    expect(beamToWrite([0.494, 0.5], false, last)).toEqual({ x: 0.5, y: 0.494 })
  })

  it('parks at neutral exactly once when motion is reduced', () => {
    expect(beamToWrite([0.9, 0.1], true, null)).toEqual(BEAM_NEUTRAL)
    // Even from within the threshold, so no tint is left over.
    expect(beamToWrite([0.9, 0.1], true, { x: 0.502, y: 0.5 })).toEqual(BEAM_NEUTRAL)
    expect(beamToWrite([0.9, 0.1], true, BEAM_NEUTRAL)).toBeNull()
  })
})
