import * as T from 'three'
import { texture } from './geometry'
import type { Slot, Profile } from '../data/products'

export type Finish =
  | 'knit'
  | 'mesh'
  | 'foam'
  | 'grip'
  | 'satin'
  | 'rib'
  | 'nubuck'
  | 'leather'
  | 'carbon'
const maps = new Map<Finish, { normalMap: T.Texture; roughnessMap: T.Texture }>()
let anisotropyLevel = 4

export function setSurfaceAnisotropy(level: number) {
  anisotropyLevel = Math.max(1, Math.floor(level))
  for (const pair of maps.values()) {
    pair.normalMap.anisotropy = anisotropyLevel
    pair.normalMap.needsUpdate = true
    pair.roughnessMap.anisotropy = anisotropyLevel
    pair.roughnessMap.needsUpdate = true
  }
}

const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Open engineered knit, 4 x 4 staggered cells on a 256 px tile. */
export function knit(x: number, y: number) {
  const row = Math.floor(y / 64)
  const px = ((x + (row % 2) * 32) % 64) - 32
  const py = (y % 64) - 32
  const [c, s] = [0.96, 0.28]
  const d = Math.hypot((px * c + py * s) / 14, (py * c - px * s) / 21)
  // Plied yarn runs in two directions and swells around every opening.
  const ply = Math.sin(((x + y) * Math.PI) / 8) * Math.sin(((x - y) * Math.PI) / 8)
  return { open: step(0.72, 1.08, d), yarn: 0.5 + 0.5 * ply, lip: Math.exp(-(((d - 1.2) / 0.2) ** 2)) }
}

// Tileable noise on a wrapping lattice.
const hash = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return v - Math.floor(v)
}
function clouds(x: number, y: number, cell: number) {
  const n = 256 / cell
  const i = Math.floor(x / cell),
    j = Math.floor(y / cell)
  const u = step(0, 1, x / cell - i),
    v = step(0, 1, y / cell - j)
  const at = (a: number, b: number) => hash((i + a) % n, (j + b) % n)
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v - 0.5
}
/** Height of rounded pebbles with creases between them. */
function pebbles(x: number, y: number, cell: number) {
  const n = 256 / cell
  const i = Math.floor(x / cell),
    j = Math.floor(y / cell)
  let first = 9,
    second = 9
  for (let b = -1; b <= 1; b++)
    for (let a = -1; a <= 1; a++) {
      const gx = (i + a + n) % n,
        gy = (j + b + n) % n
      const d = Math.hypot(
        i + a + 0.15 + 0.7 * hash(gx, gy) - x / cell,
        j + b + 0.15 + 0.7 * hash(gx + 57, gy + 113) - y / cell,
      )
      if (d < first) {
        second = first
        first = d
      } else if (d < second) second = d
    }
  return step(0, 0.32, second - first) - 0.5
}

export function relief(finish: Finish) {
  const cached = maps.get(finish)
  if (cached) return cached
  const { PI, sin, cos, hypot } = Math
  const n = 256
  const height = new Float32Array(n * n)
  let seed = 3137
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      seed = (seed * 16807) % 2147483647
      const grain = seed / 2147483647 - 0.5
      const weave = sin((x * PI) / 8 + 0.9 * cos((y * PI) / 16)) * sin((y * PI) / 16)
      const cellX = x >> 3
      const cellY = y >> 3
      const twillDir = (cellX + cellY) % 4 < 2 ? 1 : -1
      const twillWave = sin(((twillDir > 0 ? x : y) * PI) / 8)
      height[x + n * y] =
        finish === 'carbon'
          ? 0.58 * twillWave * twillDir + 0.14 * grain
          : finish === 'leather'
            ? 0.95 * pebbles(x, y, 16) + 0.5 * clouds(x, y, 32) + 0.1 * grain
            : finish === 'nubuck'
              ? 0.46 * grain + 0.55 * clouds(x, y, 8) + 0.6 * clouds(x, y, 32)
              : finish === 'knit'
                ? weave * 0.88 + grain * 0.18
                : finish === 'mesh'
                  ? mesh(x, y) + grain * 0.16
                  : finish === 'foam'
                    ? 0.6 * clouds(x, y, 4) + 0.7 * clouds(x, y, 8) + 0.2 * grain
                    : finish === 'grip'
                      ? cos(((x + y) * PI) / 8) * 0.26 + grain * 0.3
                      : finish === 'rib'
                        ? cos(((x + y) * PI) / 8) * 0.3 + grain * 0.05
                        : grain * 0.08
    }
  }
  function make(normal: boolean) {
    const tex = texture(n, n, (c) => {
      const image = c.createImageData(n, n)
      const d = image.data
      const mask = n - 1
      const get = (x: number, y: number) => height[(x & mask) + ((y & mask) << 8)]
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const i = (x + (y << 8)) << 2
          if (normal) {
            const nx = get(x - 1, y) - get(x + 1, y)
            const ny = get(x, y + 1) - get(x, y - 1)
            const nz = 1.45
            const inv = 1 / hypot(nx, ny, nz)
            d[i] = 128 + 127 * nx * inv
            d[i + 1] = 128 + 127 * ny * inv
            d[i + 2] = 128 + 127 * nz * inv
          } else {
            const v = 216 + get(x, y) * 48
            d[i] = d[i + 1] = d[i + 2] = v < 0 ? 0 : v > 255 ? 255 : v
          }
          d[i + 3] = 255
        }
      }
      c.putImageData(image, 0, 0)
    })
    tex.colorSpace = T.NoColorSpace
    tex.anisotropy = anisotropyLevel
    return tex
  }
  const result = { normalMap: make(true), roughnessMap: make(false) }
  maps.set(finish, result)
  return result
}

function mesh(x: number, y: number) {
  const { open, yarn, lip } = knit(x, y)
  return 2.6 * open + 0.55 * yarn * open + 0.7 * lip
}

/** Bright midsole foam, in the same shader variant as the other matte parts. */
export function foamCore(color: number) {
  const mat = new T.MeshPhysicalMaterial({
    color,
    roughness: 0.5,
    map: blank(),
    ...relief('foam'),
    side: T.DoubleSide,
  })
  mat.normalScale.setScalar(0.5)
  return mat
}

let white: T.Texture | undefined
/** A white map. It keeps the shader variant when a finish or studio mode needs no texture. */
export function blank() {
  return (white ??= texture(4, 4, (c) => {
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 4, 4)
  }))
}

export function physical(slot: Slot, options: T.MeshStandardMaterialParameters, profile: Profile) {
  const upper = slot === 'panel' || slot === 'fabric'
  const matte = upper && (profile === 'boot' || (profile === 'street' && slot === 'panel'))
  const soft =
    (slot === 'fabric' && (profile === 'runner' || profile === 'street')) ||
    slot === 'lining' ||
    slot === 'laces'
  const polished = slot === 'accent' || slot === 'mark' || slot === 'trim'
  const finish: Finish = matte
    ? 'nubuck'
    : slot === 'fabric' && soft
      ? 'mesh'
      : slot === 'mark'
      ? 'rib'
      : upper && profile === 'court'
      ? 'leather'
      : upper && profile === 'slide'
        ? 'foam'
        : soft
          ? 'knit'
          : slot === 'rubber'
            ? 'grip'
            : slot === 'foam'
              ? 'foam'
              : 'satin'
  const mat = new T.MeshPhysicalMaterial({
    ...options,
    ...relief(finish),
    bumpMap: null,
    // Three variants cover every part: soft with sheen, coated, and plain.
    sheen: soft ? 0.3 : matte ? 0.34 : 0,
    sheenColor: 0xe4e5e1,
    sheenRoughness: matte ? 0.52 : 0.74,
    clearcoat: slot === 'mark' ? 0.78 : polished ? 0.5 : finish === 'leather' ? 0.24 : 0,
    clearcoatRoughness: slot === 'mark' ? 0.2 : polished ? 0.26 : 0.46,
  })
  mat.normalScale.setScalar(finish === 'mesh' ? 0.85 : soft ? 0.48 : matte ? 0.49 : 0.41)
  return mat
}
