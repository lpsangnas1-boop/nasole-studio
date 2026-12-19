export interface StrideSample {
  /** Longitudinal rock in radians: negative = heel strike, positive = toe-off push. */
  pitch: number
  /** Vertical bounce offset in model-space units. */
  lift: number
  /** Overall vertical elastic squash/stretch factor (around 1.0). */
  squashY: number
  /** Dedicated midsole foam compression in model units (<= 0 during stance). */
  midsoleCompress: number
  /** Carbon shank elastic recoil impulse (0..1 peak at push-off). */
  shankRecoil: number
  /** Readout percentage of stored/returned stride energy (0..100). */
  energyPct: number
}

export const TURNTABLE_SPEED = 0.52
export const CLIP_DURATION_SEC = 4.0

export const NEUTRAL_STRIDE: StrideSample = {
  pitch: 0,
  lift: 0,
  squashY: 1,
  midsoleCompress: 0,
  shankRecoil: 0,
  energyPct: 0,
}

const TAU = Math.PI * 2

function gauss(x: number, center: number, width: number) {
  const d = (x - center) / width
  return Math.exp(-d * d)
}

/**
 * Pure periodic biomechanical stride cycle (phase in [0, 1)):
 * - 0.00..0.22: heel strike & initial load
 * - 0.22..0.52: midstance maximum EVA foam compression
 * - 0.52..0.76: carbon shank elastic snap & forefoot toe-off
 * - 0.76..1.00: light airborne recovery swing
 */
export function sampleStride(rawPhase: number): StrideSample {
  const p = Number.isFinite(rawPhase) ? ((rawPhase % 1) + 1) % 1 : 0
  const load = gauss(p, 0.34, 0.14)
  const strike = gauss(p, 0.12, 0.09)
  const push = gauss(p, 0.64, 0.12)
  const swing = gauss(p, 0.86, 0.12)

  const pitch = -0.14 * strike + 0.19 * push - 0.03 * Math.sin(p * TAU)
  const lift = -0.048 * load + 0.082 * push + 0.068 * swing
  const squashY = 1 - 0.045 * load + 0.018 * push
  const midsoleCompress = -0.042 * load
  const shankRecoil = Math.min(1, Math.max(0, 0.85 * push + 0.25 * load))
  const energyPct = Math.round(Math.min(100, Math.max(0, (0.62 * load + 0.96 * push) * 100)))

  return {
    pitch,
    lift,
    squashY,
    midsoleCompress,
    shankRecoil,
    energyPct,
  }
}
