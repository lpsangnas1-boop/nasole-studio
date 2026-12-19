import { products, slots, type Slot } from './products.ts'
import { isCustomValid } from '../core/bespoke.ts'

export interface StudioBuild {
  id: string
  productId: string
  tag: string
  titleEn: string
  titleVi: string
  noteEn: string
  noteVi: string
  palette: Record<Slot, string>
}

function makePalette(values: string): Record<Slot, string> {
  const list = values.split(' ').map((s) => '#' + s.toLowerCase())
  const palette = Object.fromEntries(slots.map((s, i) => [s, list[i]])) as Record<Slot, string>
  if (!isCustomValid(palette)) throw Error('Invalid studio build palette: ' + values)
  return palette
}

export const studioBuilds: readonly StudioBuild[] = [
  {
    id: 'night-tempo',
    productId: 'velocity-x',
    tag: 'LAB 01 · NIGHT TEMPO',
    titleEn: 'Cobalt Velocity',
    titleVi: 'Cobalt Velocity',
    noteEn: 'Deep cobalt mesh over smoked carbon midsole with acid-lime heel strike.',
    noteVi: 'Lưới xanh cobalt đậm kết hợp đế giữa than chì và điểm nhấn gót xanh chanh.',
    palette: makePalette('2b59c3 1f356e 172448 eeeee8 202226 111214 d0ff00 d0ff00 10182b'),
  },
  {
    id: 'chrome-court',
    productId: 'court-01',
    tag: 'LAB 02 · HARDWOOD',
    titleEn: 'Glacier Crimson',
    titleVi: 'Glacier Crimson',
    noteEn: 'Cool ice-grey collar paired with crimson overlays and bone rubber cupsole.',
    noteVi: 'Cổ giày xám băng tương phản mảng đỏ thẫm và đế cao su trắng ngà.',
    palette: makePalette('9cbacb cd3123 8a1f16 f5f5ef eeeee8 232427 cd3123 cd3123 324152'),
  },
  {
    id: 'tokyo-chalk',
    productId: 'street-90',
    tag: 'LAB 03 · ARCHIVE',
    titleEn: 'Copper Chalk',
    titleVi: 'Copper Chalk',
    noteEn: 'Warm chalk suede vamp accented by burnished copper trim and gum-dark rubber.',
    noteVi: 'Mũi da lộn màu phấn ấm nhấn đường viền đồng đánh bóng và đế cao su trầm.',
    palette: makePalette('ddd5c8 c86d3b 8c4824 eeeee8 e8e3d9 2e241d c86d3b c86d3b 4b453f'),
  },
  {
    id: 'volt-slide',
    productId: 'drift',
    tag: 'LAB 04 · RECOVERY',
    titleEn: 'Stealth Volt',
    titleVi: 'Stealth Volt',
    noteEn: 'Matte obsidian sculpted strap over a high-visibility acid-lime recovery bed.',
    noteVi: 'Quai đúc đen nhám obsidian kết hợp lòng đế phục hồi xanh chanh nổi bật.',
    palette: makePalette('232427 2f3136 1a1b1e 232427 cafa0c 161714 d0ff00 d0ff00 141517'),
  },
  {
    id: 'alpine-moss',
    productId: 'terrain',
    tag: 'LAB 05 · RIDGE',
    titleEn: 'Sandstone Copper',
    titleVi: 'Sandstone Copper',
    noteEn: 'Desert sandstone upper fortified with obsidian guards and burnt copper lugs.',
    noteVi: 'Thân giày cát sa mạc gia cố viền đen obsidian và vấu đế sắc đồng cháy.',
    palette: makePalette('bf9062 2a2b2e 1d1e20 c86d3b 3b322a 191817 c86d3b c86d3b 3b2c20'),
  },
  {
    id: 'carbon-proto',
    productId: 'velocity-x',
    tag: 'LAB 06 · PROTO',
    titleEn: 'Carbon Prototype',
    titleVi: 'Carbon Prototype',
    noteEn: 'Graphite engineering prototype built for low-light track testing.',
    noteVi: 'Bản thử nghiệm màu than chì tối giản dành cho đường chạy thiếu sáng.',
    palette: makePalette('232427 4b4e54 323438 d0ff00 1b1c1f 101113 d0ff00 d0ff00 121315'),
  },
]

export function studioBuildProduct(build: StudioBuild) {
  const index = products.findIndex((p) => p.id === build.productId)
  return { index, product: products[index] }
}
