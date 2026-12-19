import { slots, type Slot } from './products.ts'
import { isCustomValid } from '../core/bespoke.ts'

export interface DropItem {
  id: string
  code: string
  productId: string
  offsetDays: number
  titleEn: string
  titleVi: string
  subtitleEn: string
  subtitleVi: string
  editionEn: string
  editionVi: string
  featured?: boolean
  palette: Record<Slot, string>
}

export interface LookbookEntry {
  id: string
  index: string
  productId: string
  variant: number
  tagEn: string
  tagVi: string
  titleEn: string
  titleVi: string
  noteEn: string
  noteVi: string
  palette?: Record<Slot, string>
}

function makePalette(values: string): Record<Slot, string> {
  const list = values.split(' ').map((s) => '#' + s.toLowerCase())
  const palette = Object.fromEntries(slots.map((s, i) => [s, list[i]])) as Record<Slot, string>
  if (!isCustomValid(palette)) throw Error('Invalid drop palette: ' + values)
  return palette
}

export const studioDrops: readonly DropItem[] = [
  {
    id: 'drop-06-neon-proto',
    code: 'DROP 06',
    productId: 'velocity-x',
    offsetDays: 4,
    featured: true,
    titleEn: 'NASOLE Velocity X — Neon Proto',
    titleVi: 'NASOLE Velocity X — Neon Proto',
    subtitleEn: 'Limited studio colorway pairing matte carbon knit with full-energy acid-lime chassis.',
    subtitleVi: 'Phiên bản giới hạn kết hợp lưới carbon mờ với khung đế xanh chanh phản quang.',
    editionEn: '300 numbered pairs · Studio Proto',
    editionVi: '300 đôi đánh số · Bản thử nghiệm Studio',
    palette: makePalette('1e2024 34373e 23252a d0ff00 cafa0c 111214 d0ff00 d0ff00 101114'),
  },
  {
    id: 'drop-07-carbon-eclipse',
    code: 'DROP 07',
    productId: 'court-01',
    offsetDays: 11,
    titleEn: 'NASOLE Court 01 — Carbon Eclipse',
    titleVi: 'NASOLE Court 01 — Carbon Eclipse',
    subtitleEn: 'Triple-dark court silhouette with copper eyelet accents and translucent traction pads.',
    subtitleVi: 'Phom bóng rổ đen tuyền nhấn khoen dây ánh đồng và mặt đế bám tối ưu.',
    editionEn: '200 pairs · Hardwood Capsule',
    editionVi: '200 đôi · Bộ sưu tập Sân gỗ',
    palette: makePalette('1b1c20 2f3136 222428 c86d3b 25262a 111214 c86d3b c86d3b 121316'),
  },
  {
    id: 'drop-08-alpine-volt',
    code: 'DROP 08',
    productId: 'terrain',
    offsetDays: 18,
    titleEn: 'NASOLE Terrain — Alpine Volt',
    titleVi: 'NASOLE Terrain — Alpine Volt',
    subtitleEn: 'High-visibility mountain boot with glacier overlays and acid-lime trail laces.',
    subtitleVi: 'Giày địa hình dễ nhận diện với mảng xanh băng và dây giày xanh chanh.',
    editionEn: '150 pairs · Expedition Series',
    editionVi: '150 đôi · Dòng Thám hiểm',
    palette: makePalette('2c3540 9cbacb 5d788f d0ff00 373e47 16181c d0ff00 d0ff00 1a2026'),
  },
]

export const lookbookEntries: readonly LookbookEntry[] = [
  {
    id: 'look-night-tempo',
    index: '01',
    productId: 'velocity-x',
    variant: 1,
    tagEn: 'NIGHT TEMPO · RUNNING',
    tagVi: 'CHẠY ĐÊM · TỐC ĐỘ',
    titleEn: 'Sub-Zero Interval Kit',
    titleVi: 'Cấu hình chạy biến tốc đêm',
    noteEn: 'Obsidian open-knit paired with high-contrast carbon propulsion.',
    noteVi: 'Lưới đen Obsidian kết hợp tấm carbon đẩy lực tương phản cao.',
  },
  {
    id: 'look-hardwood',
    index: '02',
    productId: 'court-01',
    variant: 0,
    tagEn: 'HARDWOOD · CONTROL',
    tagVi: 'SÂN GỖ · KIỂM SOÁT',
    titleEn: 'Crimson Collar Lockdown',
    titleVi: 'Cổ cao đỏ thẫm khóa cổ chân',
    noteEn: 'High-collar stability built for lateral cuts and sudden stops.',
    noteVi: 'Cổ giày cao bảo vệ cổ chân cho những pha chuyển hướng gắt.',
  },
  {
    id: 'look-concrete',
    index: '03',
    productId: 'street-90',
    variant: 0,
    tagEn: 'CONCRETE · UNIFORM',
    tagVi: 'ĐÔ THỊ · TỐI GIẢN',
    titleEn: 'Chalk Suede Everyday',
    titleVi: 'Da lộn màu phấn thường nhật',
    noteEn: 'Tonal suede panels and flat cupsole made for all-day city miles.',
    noteVi: 'Mảng da lộn đồng tông và đế bằng êm nhẹ cho cả ngày dạo phố.',
  },
  {
    id: 'look-ridge',
    index: '04',
    productId: 'terrain',
    variant: 0,
    tagEn: 'RIDGE · EXPEDITION',
    tagVi: 'ĐỊA HÌNH · DÃ NGOẠI',
    titleEn: 'Sandstone Trail Armor',
    titleVi: 'Giáp mũi cát sa mạc vượt địa hình',
    noteEn: 'Deep rubber lugs and wrapped toe guard engineered for wet rock.',
    noteVi: 'Vấu cao su sâu và viền bảo vệ mũi chuyên trị địa hình đá ướt.',
  },
]

// Anchors countdown cleanly to a deterministic future UTC window so drops are always live.
export function dropTargetMs(offsetDays: number, now = Date.now()): number {
  const dayMs = 86_400_000
  const utcMidnight = Math.floor(now / dayMs) * dayMs
  const target = utcMidnight + offsetDays * dayMs + 18 * 3_600_000
  return target > now ? target : target + dayMs
}

export function formatCountdown(remainingMs: number) {
  const clamped = Math.max(0, Math.floor(remainingMs / 1000))
  const days = Math.floor(clamped / 86400)
  const hours = Math.floor((clamped % 86400) / 3600)
  const mins = Math.floor((clamped % 3600) / 60)
  const secs = clamped % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    days: pad(days),
    hours: pad(hours),
    mins: pad(mins),
    secs: pad(secs),
  }
}
