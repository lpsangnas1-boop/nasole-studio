import * as T from 'three'
import { Batch, grid, texture } from './geometry'
import { relief } from './Surfaces'
import type { Vec } from '../data/products'

const { sin, cos, PI } = Math
let twill: T.Texture

export function setInsertAnisotropy(level: number) {
  if (!twill) return
  twill.anisotropy = Math.max(1, Math.floor(level))
  twill.needsUpdate = true
}

export function addInserts(batch: Batch, rim: (p: number) => number, rich = true) {
  twill ??= texture(256, 256, (c) => {
    for (let x = 0; x < 32; x++) {
      for (let y = 0; y < 32; y++) {
        const cross = (x + y) % 4 < 2
        const g = c.createLinearGradient(
          x * 8,
          y * 8,
          x * 8 + (cross ? 8 : 0),
          y * 8 + (cross ? 0 : 8),
        )
        g.addColorStop(0, '#0f1215')
        g.addColorStop(0.48, cross ? '#828a94' : '#464a4f')
        g.addColorStop(1, '#121519')
        c.fillStyle = g
        c.fillRect(8 * x, 8 * y, 8, 8)
      }
    }
  })

  const shankMat = rich
    ? (() => {
        const m = new T.MeshPhysicalMaterial({
          color: 0xf4f7fc,
          metalness: 0.36,
          roughness: 0.38,
          map: twill,
          ...relief('carbon'),
          clearcoat: 0.48,
          clearcoatRoughness: 0.24,
          iridescence: 0.26,
          iridescenceIOR: 1.4,
          side: T.DoubleSide,
        })
        m.normalScale.setScalar(0.54)
        return m
      })()
    : new T.MeshStandardMaterial({
        color: 0xf4f7fc,
        metalness: 0.32,
        map: twill,
        roughness: 0.44,
        side: T.DoubleSide,
      })

  const coreMat = (color: number) =>
    new T.MeshStandardMaterial({ color, metalness: 0, roughness: 0.44, side: T.DoubleSide })

  function insert(start: number, end: number, width: number, depth: number, y: number, mat: T.Material) {
    // Rounded transverse sections with a scalloped waist and raised toe.
    const surface = (u: number, v: number): Vec => {
      const p = start + (end - start) * u
      const taper = Math.pow(Math.max(0, sin(PI * u)), 0.35)
      const wave = (a: number) => Math.sign(a) * Math.pow(Math.abs(a), 0.42)
      return [
        p - 1.5,
        rim(p) - y + depth * taper * wave(sin(2 * PI * v)),
        width * taper * wave(cos(2 * PI * v)) * (0.9 + 0.16 * cos(2 * PI * u)),
      ]
    }
    batch.add(mat, grid(40, 16, surface, 4, 2))
  }
  batch.part = 'Shank'
  insert(0.48, 2.58, 0.29, 0.026, 0.046, shankMat)
  batch.part = 'Core'
  insert(0.26, 2.87, 0.4, 0.058, 0.112, coreMat(0x93bd12))
  insert(0.39, 2.78, 0.344, 0.071, 0.09, coreMat(0xdbff46))
}
