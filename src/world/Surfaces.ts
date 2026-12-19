import * as T from 'three'
import { texture } from './geometry'
import type { Slot, Profile } from '../data/products'

export type Finish = 'knit' | 'foam' | 'grip' | 'satin' | 'nubuck' | 'leather' | 'carbon'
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
      const knit = sin((x * PI) / 6 + 0.9 * cos((y * PI) / 12)) * sin((y * PI) / 12)
      const leather = sin((x * PI) / 12 + cos((y * PI) / 6) * 0.48) * sin((y * PI) / 12 + cos((x * PI) / 12))
      const cellX = x >> 3
      const cellY = y >> 3
      const twillDir = (cellX + cellY) % 4 < 2 ? 1 : -1
      const twillWave = sin(((twillDir > 0 ? x : y) * PI) / 8)
      height[x + n * y] =
        finish === 'carbon'
          ? 0.58 * twillWave * twillDir + 0.14 * grain
          : finish === 'leather'
            ? 0.28 * leather + 0.28 * grain
            : finish === 'nubuck'
              ? 0.68 * grain + 0.12 * leather
              : finish === 'knit'
                ? knit * 0.88 + grain * 0.18
                : finish === 'foam'
                  ? grain * 0.66
                  : finish === 'grip'
                    ? cos(((x + y) * PI) / 6) * 0.26 + grain * 0.3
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
    sheen: soft ? 0.25 : matte ? 0.16 : 0,
    sheenColor: 0xe4e5e1,
    sheenRoughness: 0.74,
    clearcoat: polished ? 0.36 : finish === 'leather' ? 0.16 : 0,
    clearcoatRoughness: polished ? 0.28 : 0.54,
    iridescence: slot === 'accent' || slot === 'mark' ? 0.2 : 0,
    iridescenceIOR: 1.38,
  })
  mat.normalScale.setScalar(soft ? 0.48 : matte ? 0.49 : 0.41)
  return mat
}
