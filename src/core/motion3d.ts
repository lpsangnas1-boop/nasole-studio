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
  /** Heel, midfoot and forefoot pressure (0..1). */
  heel: number
  mid: number
  fore: number
  /** Bend behind the ball of the foot as the heel lifts (0..1). */
  bend: number
  /** Raised toe at first contact (0..1). */
  rock: number
  /** Height during the airborne swing (0..1). */
  flight: number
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
  heel: 0,
  mid: 0,
  fore: 0,
  bend: 0,
  rock: 0,
  flight: 0,
}

const TAU = Math.PI * 2

// Distance wraps around the cycle, so the last frame meets the first.
function gauss(x: number, center: number, width: number) {
  const gap = Math.abs(x - center)
  const d = Math.min(gap, 1 - gap) / width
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
    heel: gauss(p, 0.15, 0.1),
    mid: 0.72 * gauss(p, 0.33, 0.12),
    fore: gauss(p, 0.55, 0.13),
    bend: gauss(p, 0.7, 0.12),
    rock: gauss(p, 0.03, 0.07),
    flight: gauss(p, 0.86, 0.08),
  }
}

/** Ease between a neutral shoe and a stride pose. */
export function blendStride(sample: StrideSample, level: number): StrideSample {
  const k = Math.min(1, Math.max(0, level))
  const mix = (key: keyof StrideSample) =>
    NEUTRAL_STRIDE[key] + (sample[key] - NEUTRAL_STRIDE[key]) * k
  return Object.fromEntries(
    (Object.keys(NEUTRAL_STRIDE) as (keyof StrideSample)[]).map((key) => [key, mix(key)]),
  ) as unknown as StrideSample
}

export const LAYER_OPEN_SEC = 1.35
export const LAYER_CLOSE_SEC = 0.95
const LAYER_GAP = 0.15

/**
 * Travel of one layer (0..1 of the way, briefly above 1) at time t of the animation.
 * Outer layers leave first and return last, so neighbors never pass through each other.
 */
export function layerTravel(t: number, index: number, count: number, opening: boolean) {
  const depth = Math.min(index, count - 1 - index)
  const deepest = Math.floor((count - 1) / 2)
  const start = LAYER_GAP * (opening ? depth : deepest - depth)
  const x = Math.min(1, Math.max(0, (t - start) / (1 - LAYER_GAP * deepest)))
  if (x === 0 || x === 1) return x
  // Opening overshoots by about 5% and settles. Closing accelerates into the lock.
  return opening ? 1 + 2.25 * (x - 1) ** 3 + 1.25 * (x - 1) ** 2 : x ** 2.3
}
