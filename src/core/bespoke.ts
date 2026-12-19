import { slots, type Profile, type Slot } from '../data/products.ts'

export type ZoneId = 'Upper' | 'Overlay' | 'Laces' | 'Midsole' | 'Outsole' | 'Accent'

export interface ZoneDef {
  id: ZoneId
  label: string
  lead: Slot
  slots: readonly Slot[]
}

export interface Pigment {
  name: string
  hex: string
}

const allZones: readonly ZoneDef[] = [
  { id: 'Upper', label: 'Upper', lead: 'fabric', slots: ['fabric', 'lining'] },
  { id: 'Overlay', label: 'Overlay', lead: 'panel', slots: ['panel', 'trim'] },
  { id: 'Laces', label: 'Laces', lead: 'laces', slots: ['laces'] },
  { id: 'Midsole', label: 'Midsole', lead: 'foam', slots: ['foam'] },
  { id: 'Outsole', label: 'Outsole', lead: 'rubber', slots: ['rubber'] },
  { id: 'Accent', label: 'Accent', lead: 'accent', slots: ['accent', 'mark'] },
]

export const studioPigments: readonly Pigment[] = [
  { name: 'Bone', hex: '#eeeee8' },
  { name: 'Chalk', hex: '#ddd5c8' },
  { name: 'Obsidian', hex: '#232427' },
  { name: 'Graphite', hex: '#4b4e54' },
  { name: 'Acid Lime', hex: '#cafa0c' },
  { name: 'Crimson', hex: '#cd3123' },
  { name: 'Glacier', hex: '#9cbacb' },
  { name: 'Sandstone', hex: '#bf9062' },
  { name: 'Cobalt', hex: '#2b59c3' },
  { name: 'Copper', hex: '#c86d3b' },
]

const hexPattern = /^#[0-9a-f]{6}$/i
const encodedPattern = new RegExp(`^[0-9a-f]{${slots.length * 6}}$`, 'i')

function shadeHex(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16)
  const scale = (c: number) => Math.max(0, Math.min(255, Math.round(c * factor)))
  const r = scale((n >> 16) & 255)
  const g = scale((n >> 8) & 255)
  const b = scale(n & 255)
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')
}

export function zonesFor(profile: Profile): ZoneDef[] {
  return profile === 'slide' ? allZones.filter((z) => z.id !== 'Laces') : [...allZones]
}

export function applyZoneColor(
  colors: Record<Slot, string>,
  zone: ZoneId,
  hex: string,
): Record<Slot, string> {
  if (!hexPattern.test(hex)) return colors
  const norm = hex.toLowerCase()
  const next = { ...colors }
  if (zone === 'Upper') {
    next.fabric = norm
    next.lining = shadeHex(norm, 0.34)
  } else if (zone === 'Overlay') {
    next.panel = norm
    next.trim = shadeHex(norm, 0.68)
  } else if (zone === 'Laces') {
    next.laces = norm
  } else if (zone === 'Midsole') {
    next.foam = norm
  } else if (zone === 'Outsole') {
    next.rubber = norm
  } else if (zone === 'Accent') {
    next.accent = norm
    next.mark = norm
  }
  return next
}

export function isCustomValid(raw: unknown): raw is Record<Slot, string> {
  if (!raw || typeof raw !== 'object') return false
  const map = raw as Record<string, unknown>
  return slots.every((s) => typeof map[s] === 'string' && hexPattern.test(map[s]))
}

export function cloneCustom(colors: Record<Slot, string>): Record<Slot, string> {
  return Object.fromEntries(slots.map((s) => [s, colors[s].toLowerCase()])) as Record<Slot, string>
}

export function encodeCustomColors(colors: Record<Slot, string>): string {
  return slots.map((s) => colors[s].slice(1).toLowerCase()).join('')
}

export function decodeCustomColors(raw: string | null | undefined): Record<Slot, string> | undefined {
  if (!raw || !encodedPattern.test(raw)) return undefined
  const lower = raw.toLowerCase()
  return Object.fromEntries(
    slots.map((s, i) => [s, '#' + lower.slice(i * 6, i * 6 + 6)]),
  ) as Record<Slot, string>
}

export function customSignature(colors?: Record<Slot, string>): string {
  return colors ? encodeCustomColors(colors) : ''
}

export function customDots(colors: Record<Slot, string>): string[] {
  return [colors.fabric, colors.panel, colors.foam, colors.rubber, colors.accent]
}
