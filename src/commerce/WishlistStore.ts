import { products, type Product, type Slot } from '../data/products.ts'
import { cloneCustom, customSignature, isCustomValid } from '../core/bespoke.ts'

export interface WishItem {
  id: string
  variant: number
  custom?: Record<Slot, string>
  addedAt: number
}

export const wishKey = 'sole.wishlist.v1'

function findProduct(id: string) {
  return products.find((p) => p.id === id)
}

export class WishlistStore {
  items: WishItem[] = []
  private storage?: Pick<Storage, 'getItem' | 'setItem'>
  saved = true

  constructor(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      this.storage = storage ?? localStorage
      const raw: unknown = JSON.parse(this.storage.getItem(wishKey) ?? '[]')
      if (Array.isArray(raw)) {
        this.items = raw
          .filter((item): item is WishItem => {
            if (!item || typeof item !== 'object') return false
            const w = item as Record<string, unknown>
            const p = typeof w.id === 'string' ? findProduct(w.id) : undefined
            return (
              !!p &&
              typeof w.variant === 'number' &&
              Number.isInteger(w.variant) &&
              !!p.colorways[w.variant] &&
              (w.custom === undefined || isCustomValid(w.custom))
            )
          })
          .map((w) => ({
            id: w.id,
            variant: w.variant,
            ...(w.custom ? { custom: cloneCustom(w.custom) } : {}),
            addedAt: Number.isFinite(w.addedAt) ? w.addedAt : Date.now(),
          }))
      }
    } catch {
      this.saved = false
    }
  }

  get count() {
    return this.items.length
  }

  private save() {
    try {
      this.storage?.setItem(wishKey, JSON.stringify(this.items))
      this.saved = true
    } catch {
      this.saved = false
    }
  }

  private indexOf(id: string, variant: number, custom?: Record<Slot, string>) {
    const sig = customSignature(custom)
    return this.items.findIndex(
      (item) => item.id === id && item.variant === variant && customSignature(item.custom) === sig,
    )
  }

  has(id: string, variant: number, custom?: Record<Slot, string>) {
    return this.indexOf(id, variant, custom) >= 0
  }

  toggle(p: Product, variant: number, custom?: Record<Slot, string>) {
    if (!p.colorways[variant]) return false
    if (custom !== undefined && !isCustomValid(custom)) return false
    const clean = custom ? cloneCustom(custom) : undefined
    const idx = this.indexOf(p.id, variant, clean)
    if (idx >= 0) {
      this.items.splice(idx, 1)
      this.save()
      return false
    }
    this.items.unshift({
      id: p.id,
      variant,
      ...(clean ? { custom: clean } : {}),
      addedAt: Date.now(),
    })
    this.save()
    return true
  }

  remove(index: number) {
    if (!this.items[index]) return
    this.items.splice(index, 1)
    this.save()
  }

  clear() {
    this.items = []
    this.save()
  }
}
