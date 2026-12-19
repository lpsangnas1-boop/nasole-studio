import { products, type Product, type Slot } from '../data/products.ts'
import { cloneCustom, customSignature, isCustomValid } from '../core/bespoke.ts'
export type Line = {
  id: string
  variant: number
  size: number
  quantity: number
  custom?: Record<Slot, string>
}
export const cartKey = 'sole.cart.v1'
export function available(p: Product, variant: number, size: number) {
  return p.available && Number.isInteger(variant) && !!p.colorways[variant]?.sizes.includes(size)
}
export function find(id: string) {
  return products.find((p) => p.id === id)!
}
export class CartStore {
  lines: Line[] = []
  private storage?: Pick<Storage, 'getItem' | 'setItem'>
  saved = true
  constructor(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      this.storage = storage ?? localStorage
      const raw: unknown = JSON.parse(this.storage.getItem(cartKey) ?? '[]')
      if (Array.isArray(raw))
        this.lines = raw
          .filter(
            (l) =>
              l &&
              find(l.id) &&
              available(find(l.id), l.variant, l.size) &&
              Number.isSafeInteger(l.quantity) &&
              l.quantity > 0 &&
              l.quantity <= 99 &&
              (l.custom === undefined || isCustomValid(l.custom)),
          )
          .map((l) =>
            l.custom ? { ...l, custom: cloneCustom(l.custom) } : { id: l.id, variant: l.variant, size: l.size, quantity: l.quantity },
          )
    } catch {
      this.saved = false
    }
  }
  get count() {
    return this.lines.reduce((n, l) => n + l.quantity, 0)
  }
  get subtotal() {
    return this.lines.reduce((n, l) => n + find(l.id).price * l.quantity, 0)
  }
  private save() {
    try {
      this.storage!.setItem(cartKey, JSON.stringify(this.lines))
      this.saved = true
    } catch {
      this.saved = false
    }
  }
  add(p: Product, variant: number, size: number, custom?: Record<Slot, string>) {
    if (!available(p, variant, size)) return false
    if (custom !== undefined && !isCustomValid(custom)) return false
    const clean = custom ? cloneCustom(custom) : undefined
    const sig = customSignature(clean)
    const line = this.lines.find(
      (l) => l.id === p.id && l.variant === variant && l.size === size && customSignature(l.custom) === sig,
    )
    if (line && line.quantity >= 99) return false
    if (line) line.quantity++
    else this.lines.push(clean ? { id: p.id, variant, size, quantity: 1, custom: clean } : { id: p.id, variant, size, quantity: 1 })
    this.save()
    return true
  }
  restore(index: number, line: Line) {
    const p = find(line.id)
    if (
      !p ||
      !available(p, line.variant, line.size) ||
      !Number.isInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > 99 ||
      (line.custom !== undefined && !isCustomValid(line.custom))
    )
      return false
    const clean = line.custom ? cloneCustom(line.custom) : undefined
    const sig = customSignature(clean)
    const existing = this.lines.find(
      (l) =>
        l.id === line.id &&
        l.variant === line.variant &&
        l.size === line.size &&
        customSignature(l.custom) === sig,
    )
    if (existing) {
      if (existing.quantity + line.quantity > 99) return false
      existing.quantity += line.quantity
    } else
      this.lines.splice(
        index,
        0,
        clean
          ? { id: line.id, variant: line.variant, size: line.size, quantity: line.quantity, custom: clean }
          : { id: line.id, variant: line.variant, size: line.size, quantity: line.quantity },
      )
    this.save()
    return true
  }
  clear() {
    this.lines = []
    this.save()
  }
  update(index: number, quantity: number) {
    if (!this.lines[index] || !Number.isInteger(quantity) || quantity < 0 || quantity > 99) return
    if (!quantity) this.lines.splice(index, 1)
    else this.lines[index].quantity = quantity
    this.save()
  }
}
