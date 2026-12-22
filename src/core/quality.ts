export type QualityTier = 'auto' | 'ultra' | 'eco'

export interface QualityInput {
  devicePixelRatio: number
  hardwareConcurrency: number
  software: boolean
  maxAnisotropy: number
}

export interface QualitySettings {
  tier: QualityTier
  maxDpr: number
  minDpr: number
  shadows: boolean
  anisotropy: number
  pmremSize: number
  adaptive: boolean
  /** Pedestal reflection, light shaft, dust and other continuous showroom motion. */
  effects: boolean
}

export const qualityKey = 'sole.quality.v1'

export const qualityOrder: readonly QualityTier[] = ['auto', 'ultra', 'eco']

export function nextQualityTier(current: QualityTier): QualityTier {
  const idx = qualityOrder.indexOf(current)
  return qualityOrder[(idx + 1) % qualityOrder.length]
}

export function resolveQuality(tier: QualityTier, env: QualityInput): QualitySettings {
  const dpr = Number.isFinite(env.devicePixelRatio) && env.devicePixelRatio > 0 ? env.devicePixelRatio : 1
  const cores = Number.isFinite(env.hardwareConcurrency) && env.hardwareConcurrency > 0 ? env.hardwareConcurrency : 4
  const maxAniso = Number.isFinite(env.maxAnisotropy) && env.maxAnisotropy >= 1 ? Math.floor(env.maxAnisotropy) : 1

  if (env.software) {
    return {
      tier,
      maxDpr: Math.min(dpr, 1),
      minDpr: 0.52,
      shadows: false,
      anisotropy: 1,
      pmremSize: 64,
      adaptive: false,
      effects: false,
    }
  }

  if (tier === 'eco') {
    return {
      tier,
      maxDpr: Math.min(dpr, 1),
      minDpr: 0.75,
      shadows: false,
      anisotropy: Math.min(2, maxAniso),
      pmremSize: 128,
      adaptive: false,
      effects: false,
    }
  }

  if (tier === 'ultra') {
    return {
      tier,
      maxDpr: Math.min(dpr, 2),
      minDpr: Math.min(dpr, 1.5),
      shadows: true,
      anisotropy: Math.min(8, maxAniso),
      pmremSize: 256,
      adaptive: false,
      effects: true,
    }
  }

  // Default 'auto': crisp up to 2.0 DPR on capable hardware, scales smoothly if FPS dips.
  const cap = cores <= 4 ? 1.5 : 2
  return {
    tier: 'auto',
    maxDpr: Math.min(dpr, cap),
    minDpr: 0.85,
    shadows: cores > 2,
    anisotropy: Math.min(8, maxAniso),
    pmremSize: 256,
    adaptive: true,
    effects: cores > 4,
  }
}

export function loadQuality(storage?: Pick<Storage, 'getItem'>): QualityTier {
  try {
    const raw = (storage ?? localStorage).getItem(qualityKey)
    if (raw === 'auto' || raw === 'ultra' || raw === 'eco') return raw
  } catch {
    /* Fall back to auto. */
  }
  return 'auto'
}

export function saveQuality(tier: QualityTier, storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    ;(storage ?? localStorage).setItem(qualityKey, tier)
    return true
  } catch {
    return false
  }
}
