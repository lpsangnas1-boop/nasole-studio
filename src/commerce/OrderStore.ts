import type { Line } from './CartStore.ts'
import type { ShippingMethod } from './Checkout.ts'

export interface Recipient {
  name: string
  email: string
  city: string
}

export interface OrderRecord {
  code: string
  createdAt: string
  lines: Line[]
  subtotal: number
  discount: number
  promoCode?: string
  shipping: ShippingMethod
  shippingCost: number
  total: number
  recipient: Recipient
}

export const orderKey = 'sole.orders.v1'
const MAX_ORDERS = 20

export class OrderStore {
  orders: OrderRecord[] = []
  private storage?: Pick<Storage, 'getItem' | 'setItem'>
  saved = true

  constructor(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      this.storage = storage ?? localStorage
      const raw: unknown = JSON.parse(this.storage.getItem(orderKey) ?? '[]')
      if (Array.isArray(raw)) {
        this.orders = raw
          .filter(
            (o): o is OrderRecord =>
              !!o &&
              typeof o === 'object' &&
              typeof (o as OrderRecord).code === 'string' &&
              Array.isArray((o as OrderRecord).lines) &&
              Number.isFinite((o as OrderRecord).total),
          )
          .slice(0, MAX_ORDERS)
      }
    } catch {
      this.saved = false
    }
  }

  get count() {
    return this.orders.length
  }

  private save() {
    try {
      this.storage?.setItem(orderKey, JSON.stringify(this.orders))
      this.saved = true
    } catch {
      this.saved = false
    }
  }

  record(order: OrderRecord) {
    this.orders.unshift(order)
    if (this.orders.length > MAX_ORDERS) this.orders.length = MAX_ORDERS
    this.save()
    return order
  }

  find(code: string) {
    return this.orders.find((o) => o.code === code)
  }

  clear() {
    this.orders = []
    this.save()
  }
}
