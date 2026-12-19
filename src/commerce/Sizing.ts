import type { Product } from '../data/products.ts'
import { available } from './CartStore.ts'
export const units = ['EU', 'US', 'UK'] as const
export type Unit = (typeof units)[number]
// Fictional, approximate men's conversions. Stock and persisted lines always use EU.
const us: Record<number, number> = {
  37: 5,
  38: 5.5,
  39: 6.5,
  40: 7,
  41: 8,
  42: 8.5,
  43: 9.5,
  44: 10,
  45: 11,
  46: 12,
}
export function sizeText(size: number, unit: Unit) {
  if (unit === 'EU') return String(size)
  if (!us[size]) return 'EU ' + size
  return String(us[size] - (unit === 'UK' ? 1 : 0))
}
export function alternative(p: Product, variant: number, size: number) {
  return p.colorways.findIndex((_, i) => i !== variant && available(p, i, size))
}

export type FitPreference = 'narrow' | 'standard' | 'wide'

// Nominal foot length (cm) thresholds mapped to EU sizes 37–46.
const cmByEu: readonly [number, number][] = [
  [23.0, 37],
  [23.7, 38],
  [24.4, 39],
  [25.1, 40],
  [25.8, 41],
  [26.5, 42],
  [27.2, 43],
  [27.9, 44],
  [28.7, 45],
  [29.5, 46],
]

export function recommendSize(
  footCm: number,
  fit: FitPreference,
  availableSizes: number[],
): { eu: number; clipped: 'low' | 'high' | null } {
  const offset = fit === 'wide' ? 0.45 : fit === 'narrow' ? -0.2 : 0
  const adjusted = footCm + offset
  const minAvail = availableSizes[0] ?? 37
  const maxAvail = availableSizes[availableSizes.length - 1] ?? 46

  if (adjusted < cmByEu[0][0] - 0.35) return { eu: minAvail, clipped: 'low' }

  let bestEu = cmByEu[cmByEu.length - 1][1]
  for (let i = 0; i < cmByEu.length; i++) {
    const [cm, eu] = cmByEu[i]
    const nextCm = cmByEu[i + 1]?.[0]
    if (nextCm === undefined || adjusted <= (cm + nextCm) / 2) {
      bestEu = eu
      break
    }
  }

  if (bestEu < minAvail) return { eu: minAvail, clipped: 'low' }
  if (bestEu > maxAvail) return { eu: maxAvail, clipped: 'high' }
  const nearest = availableSizes.reduce((prev, cur) =>
    Math.abs(cur - bestEu) < Math.abs(prev - bestEu) ? cur : prev,
  )
  return { eu: nearest, clipped: null }
}
