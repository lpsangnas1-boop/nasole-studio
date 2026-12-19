import { products, type Slot } from '../data/products.ts'
import { cloneCustom, isCustomValid } from '../core/bespoke.ts'

export interface SavedBuild {
  id: string
  name: string
  productId: string
  palette: Record<Slot, string>
  createdAt: number
}

export const buildsKey = 'sole.builds.v1'
const MAX_BUILDS = 24

function findProduct(id: string) {
  return products.find((p) => p.id === id)
}

export class BuildsStore {
  items: SavedBuild[] = []
  private storage?: Pick<Storage, 'getItem' | 'setItem'>
  saved = true

  constructor(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      this.storage = storage ?? localStorage
      const raw: unknown = JSON.parse(this.storage.getItem(buildsKey) ?? '[]')
      if (Array.isArray(raw)) {
        this.items = raw
          .filter((item): item is SavedBuild => {
            if (!item || typeof item !== 'object') return false
            const b = item as Record<string, unknown>
            return (
              typeof b.id === 'string' &&
              b.id.length > 0 &&
              typeof b.name === 'string' &&
              b.name.trim().length > 0 &&
              typeof b.productId === 'string' &&
              !!findProduct(b.productId) &&
              isCustomValid(b.palette)
            )
          })
          .slice(0, MAX_BUILDS)
          .map((b) => ({
            id: b.id,
            name: b.name.trim().slice(0, 42),
            productId: b.productId,
            palette: cloneCustom(b.palette),
            createdAt: Number.isFinite(b.createdAt) ? b.createdAt : Date.now(),
          }))
      }
    } catch {
      this.saved = false
    }
  }

  get count() {
    return this.items.length
  }

  private persist() {
    try {
      this.storage?.setItem(buildsKey, JSON.stringify(this.items))
      this.saved = true
    } catch {
      this.saved = false
    }
  }

  save(name: string, productId: string, palette: Record<Slot, string>): SavedBuild | undefined {
    const product = findProduct(productId)
    if (!product || !isCustomValid(palette)) return undefined
    const cleanName =
      name.trim().slice(0, 42) ||
      `${product.name.replace(/^(?:NASOLE|SOLE)\s+/i, '')} Build #${this.items.length + 1}`
    const id = 'bld-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6)
    const record: SavedBuild = {
      id,
      name: cleanName,
      productId,
      palette: cloneCustom(palette),
      createdAt: Date.now(),
    }
    this.items.unshift(record)
    if (this.items.length > MAX_BUILDS) this.items.length = MAX_BUILDS
    this.persist()
    return record
  }

  rename(id: string, name: string): boolean {
    const clean = name.trim().slice(0, 42)
    if (!clean) return false
    const found = this.items.find((b) => b.id === id)
    if (!found) return false
    found.name = clean
    this.persist()
    return true
  }

  remove(id: string): boolean {
    const idx = this.items.findIndex((b) => b.id === id)
    if (idx < 0) return false
    this.items.splice(idx, 1)
    this.persist()
    return true
  }

  find(id: string) {
    return this.items.find((b) => b.id === id)
  }

  clear() {
    this.items = []
    this.persist()
  }
}
