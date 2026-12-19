export type ShippingMethod = 'standard' | 'express'

export interface PromoInfo {
  code: string
  rate: number
  label: string
}

export const shippingRates: Record<ShippingMethod, number> = {
  standard: 0,
  express: 15,
}

const promoCatalog: Record<string, PromoInfo> = {
  NASOLE10: { code: 'NASOLE10', rate: 0.1, label: '10% off' },
  SOLE10: { code: 'SOLE10', rate: 0.1, label: '10% off' },
  STUDIO20: { code: 'STUDIO20', rate: 0.2, label: '20% off' },
}

export function validatePromo(raw?: string | null): PromoInfo | null {
  if (!raw) return null
  const key = raw.trim().toUpperCase()
  return promoCatalog[key] ?? null
}

export function calculateTotals(
  rawSubtotal: number,
  shipping: ShippingMethod = 'standard',
  promoCode?: string | null,
) {
  const subtotal = Math.max(0, Number.isFinite(rawSubtotal) ? Math.round(rawSubtotal * 100) / 100 : 0)
  const promo = validatePromo(promoCode)
  if (subtotal <= 0) {
    return { subtotal: 0, discount: 0, shippingCost: 0, total: 0, promo }
  }
  const discount = promo ? Math.round(subtotal * promo.rate * 100) / 100 : 0
  const shippingCost = shippingRates[shipping] ?? 0
  const total = Math.max(0, Math.round((subtotal - discount + shippingCost) * 100) / 100)
  return { subtotal, discount, shippingCost, total, promo }
}
