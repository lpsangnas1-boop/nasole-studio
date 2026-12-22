import type { Slot } from '../data/products.ts'
import { encodeCustomColors } from './bespoke.ts'

/**
 * Link previews never see the part after '#', so each shoe has a real address with its own image.
 * That page opens the shoe in the showroom. See scripts/share-pages.ts.
 */
export function shareUrl(slug: string, custom?: Record<Slot, string>, origin = location.origin) {
  return `${origin}/shoe/${slug}/` + (custom ? '#b=' + encodeCustomColors(custom) : '')
}
