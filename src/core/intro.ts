export interface IntroState {
  progress: number
  spread: number
  hover: number
  camera: number
  orbitYaw: number
  spin: number
  stage: number
  lights: number
  pulse: number
  /** Spread of the light wave from the lead pedestal to the platform edge. */
  wave: number
}

export const INTRO_DURATION = 2.75

export const SETTLED_INTRO: Readonly<IntroState> = Object.freeze({
  progress: 1,
  spread: 0,
  hover: 0,
  camera: 1,
  orbitYaw: 0,
  spin: 0,
  stage: 1,
  lights: 1,
  pulse: 0,
  wave: 1,
})

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const span = (p: number, start: number, end: number) => clamp((p - start) / (end - start))
const smooth = (t: number) => t * t * (3 - 2 * t)
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3
const easeOutQuart = (t: number) => 1 - (1 - t) ** 4
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const easeInOutQuart = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2)

export function sampleIntro(raw: number): IntroState {
  const p = clamp(raw)
  if (p >= 1) return SETTLED_INTRO

  const hold = 0.9 - 0.06 * smooth(span(p, 0, 0.28))
  const spread = p >= 0.63 ? 0 : hold * (1 - easeInOutQuart(span(p, 0.28, 0.63)))
  const hover = 1 - easeInOutCubic(span(p, 0.32, 0.64))
  const camera = 0.14 * smooth(span(p, 0, 0.28)) + 0.86 * easeInOutCubic(span(p, 0.28, 0.94))
  const orbitYaw = -0.54 * (1 - easeOutCubic(span(p, 0, 0.96)))
  const spin = -0.36 * (1 - easeOutQuart(span(p, 0.38, 0.84)))
  const stage = easeOutCubic(span(p, 0.38, 0.96))
  const lights = 0.2 + 0.14 * smooth(span(p, 0, 0.38)) + 0.66 * easeOutCubic(span(p, 0.38, 0.78))
  const pulseWindow = smooth(span(p, 0.44, 0.56)) * (1 - smooth(span(p, 0.76, 0.92)))
  const pulse = Math.exp(-(((p - 0.64) / 0.065) ** 2)) * pulseWindow

  const w = span(p, 0.62, 0.995)
  const wave = w * (2 - w)

  return {
    progress: p,
    spread,
    hover,
    camera,
    orbitYaw,
    spin,
    stage,
    lights,
    pulse,
    wave,
  }
}
