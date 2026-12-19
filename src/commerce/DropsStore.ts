export interface DropSubscription {
  dropId: string
  email: string
  createdAt: number
}

export const dropsKey = 'sole.drops.v1'

export class DropsStore {
  items: DropSubscription[] = []
  private storage?: Pick<Storage, 'getItem' | 'setItem'>
  saved = true

  constructor(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      this.storage = storage ?? localStorage
      const raw: unknown = JSON.parse(this.storage.getItem(dropsKey) ?? '[]')
      if (Array.isArray(raw)) {
        this.items = raw
          .filter((item): item is DropSubscription => {
            if (!item || typeof item !== 'object') return false
            const d = item as Record<string, unknown>
            return (
              typeof d.dropId === 'string' &&
              d.dropId.length > 0 &&
              typeof d.email === 'string' &&
              d.email.includes('@')
            )
          })
          .map((d) => ({
            dropId: d.dropId,
            email: d.email.trim().toLowerCase(),
            createdAt: Number.isFinite(d.createdAt) ? d.createdAt : Date.now(),
          }))
      }
    } catch {
      this.saved = false
    }
  }

  get count() {
    return this.items.length
  }

  get lastEmail() {
    return this.items[0]?.email ?? ''
  }

  private persist() {
    try {
      this.storage?.setItem(dropsKey, JSON.stringify(this.items))
      this.saved = true
    } catch {
      this.saved = false
    }
  }

  isSubscribed(dropId: string) {
    return this.items.some((i) => i.dropId === dropId)
  }

  subscribe(dropId: string, email: string): boolean {
    const clean = email.trim().toLowerCase()
    if (!dropId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return false
    const existing = this.items.find((i) => i.dropId === dropId)
    if (existing) {
      existing.email = clean
      existing.createdAt = Date.now()
    } else {
      this.items.unshift({ dropId, email: clean, createdAt: Date.now() })
    }
    this.persist()
    return true
  }

  unsubscribe(dropId: string): boolean {
    const idx = this.items.findIndex((i) => i.dropId === dropId)
    if (idx < 0) return false
    this.items.splice(idx, 1)
    this.persist()
    return true
  }
}
