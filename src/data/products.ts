export type Profile = 'runner' | 'court' | 'street' | 'slide' | 'boot'
export type Vec = [number, number, number]
export const parts = ['Upper', 'Insole', 'Midsole', 'Outsole'] as const
export type Layer = Part | 'Shank' | 'Core'
export type Part = (typeof parts)[number]
export const slots = [
  'fabric',
  'panel',
  'trim',
  'laces',
  'foam',
  'rubber',
  'accent',
  'mark',
  'lining',
] as const
export type Slot = (typeof slots)[number]
export type View = 'Lateral' | 'Medial' | 'Front' | 'Heel' | 'Top' | 'Outsole'
export interface Variant {
  name: string
  swatch: string
  colors: Record<Slot, string>
  sizes: number[]
}
export interface Hotspot {
  id: string
  productId: string
  part: Part
  position: Vec
  title: string
  description: string
  camera?: Vec
  target?: Vec
}
export interface Product {
  id: string
  slug: string
  name: string
  category: string
  profile: Profile
  description: string
  price: number
  weight: number
  currency: 'USD'
  available: boolean
  availableSizes: number[]
  colorways: Variant[]
  thumbnailUrl: string
  modelUrl?: string
  orientation: Vec
  scale: number
  materials: Record<string, Slot>
  hotspots: Hotspot[]
  presets: Partial<Record<View, Vec>>
  explosion?: Record<Part, number> & Partial<Record<Layer, number>>
}
const palettes = {
  'Bone White': 'eeeee8 fffffb adb1b2 f7f7ed f5f5eb 17181a c6fd00 121319 26272b',
  Obsidian: '27282a 38383a 616268 232326 38393d 121215 bbc1c6 f4f4ef 161618',
  'Acid Lime': 'cafa0c d7ff28 8f9e5f 161719 deff60 161714 e4ff40 151715 191a19',
  Crimson: 'cd3123 e54935 9c1714 f7eee6 f1eadc 321715 ff7955 f9f5e8 301819',
  'Glacier Blue': '9cbacb c3d9ea 6689a7 eefaff e1eff4 23364b 9df4ff 22324b 34435c',
  Sandstone: 'bf9062 d2ac7d 91633f 443627 bf9867 31261e ff9528 422c1b 463326',
  Chalk: 'ddd5c8 eee9dc b9ad9c ece5d5 e9e4dc 9f774f e19b52 3e4a42 9d9588',
}
type Palette = keyof typeof palettes
export function variant(name: Palette, sizes: number[]): Variant {
  const values = palettes[name].split(' ').map((s) => '#' + s)
  return {
    name,
    swatch: values[0],
    sizes,
    colors: Object.fromEntries(slots.map((s, i) => [s, values[i]])) as Variant['colors'],
  }
}
type Feature = [Part, Vec, string, string]
function shoe(
  profile: Profile,
  slug: string,
  name: string,
  category: string,
  price: number,
  description: string,
  colors: Palette[],
  features: Feature[],
  scale = 1,
): Product {
  const availableSizes =
    profile === 'slide' ? [37, 38, 39, 40, 41, 42, 43, 44] : [37, 38, 39, 40, 41, 42, 43, 44, 45, 46]
  return {
    id: slug,
    slug,
    name: 'NASOLE ' + name,
    description,
    profile,
    category,
    price,
    weight: { runner: 248, court: 396, street: 332, slide: 176, boot: 548 }[profile],
    currency: 'USD',
    available: true,
    availableSizes,
    colorways: colors.map((n, i) =>
      variant(
        n,
        availableSizes.filter((s) => s !== [45, 39, 41][i]),
      ),
    ),
    thumbnailUrl: '/assets/thumbnails/' + slug + '.webp',
    orientation: [0, 0, 0],
    scale,
    materials: Object.fromEntries(slots.map((s) => [s, s])),
    presets: {},
    explosion:
      profile === 'slide'
        ? { Upper: 0.69, Insole: 0.22, Midsole: -0.25, Outsole: -0.69 }
        : { Upper: 0.99, Insole: 0.64, Shank: 0.32, Core: 0.02, Midsole: -0.39, Outsole: -0.86 },
    hotspots: features.map(([part, position, title, description], i) => ({
      id: slug + '-' + i,
      productId: slug,
      part,
      position,
      title,
      description,
    })),
  }
}
const mesh: Feature = [
  'Upper',
  [-0.91, 0.56, 0.47],
  'Knit upper',
  'An open knit wraps the forefoot. Curved overlays trace the edge of the toe box.',
]
const foam: Feature = [
  'Midsole',
  [0.76, 0.22, 0.49],
  'Sculpted midsole',
  'A continuous foam layer sits between the footbed and the segmented rubber tread.',
]
const tread: Feature = [
  'Outsole',
  [-0.76, 0.063, 0.48],
  'Rubber tread',
  'Separate rubber pads follow the heel and forefoot, leaving a recessed channel under the arch.',
]
const laces: Feature = [
  'Upper',
  [0.01, 0.974, 0.31],
  'Lace bridge',
  'Crossover laces pass through paired eyelets along the padded tongue.',
]
export const products: Product[] = [
  shoe(
    'runner',
    'velocity-x',
    'Velocity X',
    'Performance Running',
    149,
    'A low-cut runner with an open-knit upper, a sculpted foam sole and a flash of acid lime under the heel.',
    ['Bone White', 'Obsidian', 'Acid Lime'],
    [mesh, laces, foam, tread],
  ),
  shoe(
    'court',
    'court-01',
    'Court 01',
    'Basketball',
    169,
    'A high collar and layered side panels give this court shoe its signature profile. A flat rubber base finishes the silhouette.',
    ['Crimson', 'Bone White', 'Obsidian'],
    [
      [
        'Upper',
        [0.93, 1.28, 0.44],
        'High collar',
        'Thick padding surrounds the ankle opening above the leather quarter panel.',
      ],
      laces,
      tread,
    ],
    0.94,
  ),
  shoe(
    'street',
    'street-90',
    'Street 90',
    'Lifestyle Sneaker',
    129,
    'A low-profile sneaker with tonal stitching, layered suede and a classic cupsole.',
    ['Chalk', 'Glacier Blue', 'Obsidian'],
    [
      [
        'Upper',
        [-0.78, 0.48, 0.5],
        'Suede toe cap',
        'A curved suede panel borders the front of the woven vamp.',
      ],
      [
        'Midsole',
        [0.85, 0.17, 0.46],
        'Cupsole',
        'A textured sidewall wraps around the footbed and meets the upper along a raised seam.',
      ],
      tread,
    ],
  ),
  shoe(
    'slide',
    'drift',
    'Drift',
    'Slide',
    69,
    'An open-toe slide built around one broad strap, a contoured footbed and a gently curved sole.',
    ['Obsidian', 'Acid Lime', 'Chalk'],
    [
      [
        'Upper',
        [-0.28, 0.69, 0.39],
        'Molded strap',
        'A single arched band crosses the foot, with shallow ribs molded into its surface.',
      ],
      [
        'Insole',
        [0.89, 0.36, 0.28],
        'Footbed',
        'A shallow lip follows the outside of the heel and frames the textured footbed.',
      ],
      foam,
    ],
    0.94,
  ),
  shoe(
    'boot',
    'terrain',
    'Terrain',
    'Outdoor Boot',
    199,
    'A lace-up boot with a padded ankle, contrast hardware and a deep, block-patterned outsole.',
    ['Sandstone', 'Obsidian', 'Glacier Blue'],
    [
      [
        'Upper',
        [0.91, 1.49, 0.46],
        'Ankle cuff',
        'A double layer of padding forms the top edge of the boot.',
      ],
      [
        'Upper',
        [-0.85, 0.52, 0.51],
        'Toe guard',
        'A reinforced band of rubber wraps the leading edge and both sides of the forefoot.',
      ],
      [
        'Outsole',
        [-0.86, 0.08, 0.5],
        'Lug sole',
        'Deep rubber blocks form staggered rows below the toe and heel.',
      ],
    ],
    0.9,
  ),
]
export function validateCatalog(catalog: Product[]) {
  if (!catalog.length || new Set(catalog.map((p) => p.id)).size !== catalog.length)
    throw Error('Invalid product IDs')
  for (const p of catalog) {
    if (
      !p.id ||
      !p.name ||
      !p.thumbnailUrl ||
      !Number.isFinite(p.price) ||
      p.price <= 0 ||
      !(p.scale > 0) ||
      !p.colorways.length ||
      new Set(p.colorways.map((c) => c.name)).size !== p.colorways.length ||
      p.colorways.some(
        (c) =>
          !c.sizes.every((s) => p.availableSizes.includes(s)) ||
          slots.some((s) => !/^#[0-9a-f]{6}$/i.test(c.colors[s])),
      ) ||
      p.hotspots.some((h) => h.productId !== p.id || !h.position.every(Number.isFinite))
    )
      throw Error('Invalid product ' + p.id)
  }
}
validateCatalog(products)
export const money = (amount: number) => '$' + amount.toFixed(2)
export const num = (n: number) => String(n).padStart(2, '0')
export const thumbnail = (p: Product, i: number) =>
  p.thumbnailUrl.replace('.webp', i ? '-' + i + '.webp' : '.webp')
