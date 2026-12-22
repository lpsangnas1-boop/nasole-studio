import { knit, physical } from './Surfaces'
import { lacing } from './Lacing'
import { tread } from './Tread'
import { footbed } from './Footbed'
import { addInserts } from './InnerLayers'
import * as T from 'three'
import { Batch, cord, curve, grid, smooth, texture, fine, shade } from './geometry'
import type { Product, Slot, Vec } from '../data/products'
const { sin, cos, PI, sqrt, abs, pow, max, exp } = Math
const sequence = (n: number, f: (u: number) => Vec) => Array.from({ length: n + 1 }, (_, i) => f(i / n))
// Tint of the open knit. It samples the same field as its relief, so the holes line up.
function textile() {
  return texture(256, 256, (c) => {
    const image = c.createImageData(256, 256)
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const { open, yarn } = knit(x, y)
        const v = 38 + open * (178 + 38 * yarn)
        const i = (x + 256 * y) * 4
        image.data[i] = image.data[i + 1] = image.data[i + 2] = v
        image.data[i + 3] = 255
      }
    c.putImageData(image, 0, 0)
  })
}
function grain() {
  return texture(256, 256, (c) => {
    let seed = 123
    const data = c.createImageData(256, 256)
    for (let i = 0; i < data.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647
      data.data[i] = data.data[i + 1] = data.data[i + 2] = (seed % 31) + 225
      data.data[i + 3] = 255
    }
    c.putImageData(data, 0, 0)
  })
}
let weave: T.Texture, noise: T.Texture
export function setFootwearAnisotropy(level: number) {
  const clean = Math.max(1, Math.floor(level))
  if (weave) {
    weave.anisotropy = clean
    weave.needsUpdate = true
  }
  if (noise) {
    noise.anisotropy = clean
    noise.needsUpdate = true
  }
}
function materials(p: Product, rich: boolean) {
  weave ??= textile()
  noise ??= grain()
  function mat(
    slot: Slot,
    roughness = 0.7,
    metalness = 0,
    map: T.Texture | null = noise,
    bumpScale = 0.004,
  ) {
    const options = {
      name: slot,
      color: p.colorways[0].colors[slot],
      roughness,
      metalness,
      side: T.DoubleSide,
      map,
      bumpMap: map,
      bumpScale,
    } satisfies T.MeshStandardMaterialParameters
    const material = rich ? physical(slot, options, p.profile) : new T.MeshStandardMaterial(options)
    material.userData.slot = slot
    return material
  }
  const woven = p.profile === 'runner' || p.profile === 'street'
  return {
    fabric: mat('fabric', 0.86, 0, woven ? weave : noise, woven ? 0.003 : 0.01),
    panel: mat(
      'panel',
      p.profile === 'street' || p.profile === 'boot' ? 0.81 : p.profile === 'slide' ? 0.72 : 0.54,
    ),
    trim: mat('trim', p.profile === 'boot' ? 0.43 : 0.52, p.profile === 'boot' ? 0.32 : 0.14),
    laces: mat('laces', 0.75, 0, noise, 0.002),
    foam: mat('foam', 0.76),
    rubber: mat('rubber', 0.71),
    accent: mat('accent', 0.42),
    mark: mat('mark', 0.39, 0.12),
    lining: mat('lining', 0.94, 0, noise),
    stitch: mat('panel', 0.8),
  }
}

// Longitudinal last. Distances are in model space, with p=0 at the tip and p=3 at the heel.
export function footwear(product: Product, rich = true, withDistanceMesh = true) {
  const b = new Batch(),
    m = materials(product, rich)
  const style = product.profile,
    run = style === 'runner',
    high = style === 'court',
    boot = style === 'boot',
    slide = style === 'slide',
    street = style === 'street'
  const toe = boot ? 0.34 : street ? 0.385 : high ? 0.405 : 0.495
  const waist = run ? 0.387 : boot ? 0.457 : 0.439
  const heel = run ? 0.487 : high || boot ? 0.472 : 0.446
  const outline = [
    0.488,
    0.513,
    0.544,
    0.546,
    0.498,
    (0.495 + waist) / 2,
    waist,
    waist * 0.4 + heel * 0.6,
    heel,
    heel * 0.965,
    heel * 0.92,
  ]
  function width(p: number) {
    const tip = max(0, 1 - p / toe, (p - 2.55) / 0.45)
    return sqrt(max(0, 1 - tip * tip)) * curve(outline, p / 3) * (boot || slide ? 1.043 : 1)
  }
  const rounded = (u: number) => 0.5 - 0.5 * cos(PI * u)
  const offset = (p: number) => 0.026 * sin((p - 0.11) * PI * 0.84)
  const base = (p: number) =>
    (run ? 0.205 : boot ? 0.148 : street ? 0.084 : 0.108) * pow(max(0, 1 - p / 0.78), 2) +
    (run ? 0.145 : 0.055) * pow(max(0, (p - 2.48) / 0.52), 2) +
    (run ? 0.062 : boot ? 0.087 : slide ? 0.042 : 0.01) * exp(-pow((p - 1.75) / 0.36, 2))
  const rim = (p: number) =>
    curve(
      run
        ? [0.424, 0.309, 0.291, 0.315, 0.332, 0.344, 0.379, 0.425, 0.456, 0.49, 0.49]
        : boot
          ? [0.38, 0.31, 0.305, 0.318, 0.33, 0.365, 0.37, 0.39, 0.4, 0.4, 0.4]
          : [0.33, 0.27, 0.251, 0.247, 0.25, 0.257, 0.268, 0.28, 0.29, 0.3, 0.33],
      p / 3,
    )
  const sole = (p: number, h: number) => base(p) + (rim(p) - base(p)) * h
  // Cluster stations around the toe and heel to close the rolled ends.
  function band(
    mat: T.Material,
    lo: (p: number) => number,
    hi: (p: number) => number,
    w: number,
    round: number,
    cap = true,
    segments = 6,
  ) {
    const n = 52
    for (const s of [-1, 1]) {
      const at = (u: number, v: number): Vec => {
        const p = 3 * rounded(u)
        return [
          p - 1.5 + (cap ? 0 : 0.012) * (smooth((p - 2.68) / 0.32) - smooth((0.32 - p) / 0.32)),
          T.MathUtils.lerp(lo(p), hi(p), v),
          offset(p) + s * width(p) * (w + round * sin(v * PI)),
        ]
      }
      b.add(
        mat,
        shade(grid(n, segments, at, 10, 1), (_, v) => 0.78 + 0.22 * sin(PI * v)),
      )
    }
    if (cap)
      for (const t of [0, 1]) {
        const surface = grid(
          n,
          1,
          (u, v) => {
            const p = 3 * rounded(u)
            return [p - 1.5, t ? hi(p) : lo(p), offset(p) + (2 * v - 1) * width(p) * w]
          },
          5,
          2,
        )
        b.add(
          mat,
          shade(surface, () => (mat === m.rubber && !t ? 0.26 : 0.84)),
        )
      }
  }
  const depth = boot ? 0.088 : run ? 0.048 : street ? 0.024 : 0.035
  const rubberTop = (p: number) => base(p) + (boot ? 0.15 : street ? 0.066 : run ? 0.095 : 0.082)
  b.part = 'Outsole'
  band(m.rubber, (p) => base(p) + depth, rubberTop, 0.976, 0.028)
  tread(b, m, style, width, offset, base, depth)
  b.part = 'Midsole'
  band(m.foam, (p) => rubberTop(p) - 0.004, rim, 1, 0.041)
  if (run) {
    for (const s of [-1, 1]) {
      function stripe(
        mat: T.Material,
        a: number,
        z: number,
        heights: number[],
        thick: number[],
        lift: number,
      ) {
        b.add(
          mat,
          grid(z - a < 0.2 ? 4 : 32, z - a < 0.2 ? 1 : 3, (u, v) => {
            const p = a + (z - a) * (z - a < 0.2 ? u : rounded(u)),
              t = (p - a) / (z - a),
              h = curve(heights, t) + curve(thick, t) * v
            return [
              p - 1.5 + (lift + 0.009) * (smooth((p - 2.68) / 0.32) - smooth((0.32 - p) / 0.32)),
              sole(p, h),
              offset(p) +
                s * width(p) * (1.014 + 0.039 * sin((h - 0.22) * 4) + lift + 0.014 * sin(v * PI)),
            ]
          }),
        )
      }
      stripe(
        m.rubber,
        1.2,
        3,
        [0.51, 0.35, 0.33, 0.54, 0.59, 0.5],
        [0.0, 0.097, 0.27, 0.294, 0.29, 0.33],
        0.012,
      )
      stripe(m.accent, 1.6, 3, [0.395, 0.387, 0.542, 0.61, 0.55], [0.0, 0.09, 0.23, 0.194, 0.18], 0.038)
      stripe(
        m.trim,
        0,
        1.95,
        [0.51, 0.468, 0.47, 0.567, 0.7, 0.71, 0.766],
        [0.1, 0.056, 0.036, 0.03, 0.07, 0.054, 0],
        0.012,
      )
      stripe(
        m.panel,
        0.01,
        2.95,
        [0.74, 0.66, 0.743, 0.86, 0.86, 0.82],
        [0.01, 0.083, 0.076, 0.071, 0.055, 0.035],
        0.01,
      )
      for (let i = 0; i < 19; i++) {
        const p = 0.28 + i * 0.063
        stripe(m.panel, p, p + 0.1, [0.33, 0.38, 0.52], [0.014, 0.033, 0], 0.006)
      }
    }
  } else {
    band(
      boot ? m.trim : m.panel,
      (p) => rim(p) - 0.054,
      (p) => rim(p) + 0.002,
      1.014,
      0.028,
      false,
      4,
    )
    if (!slide) {
      // Recessed welt around the cupsole. Stitching follows the sole rocker.
      for (const s of [-1, 1]) {
        const welt = (u: number, v: number): Vec => {
          const p = 3 * rounded(u)
          return [
            p - 1.5,
            rim(p) - 0.067 + 0.016 * v,
            offset(p) + s * width(p) * (1.048 + 0.004 * sin(PI * v)),
          ]
        }
        b.add(
          boot ? m.rubber : m.foam,
          shade(grid(54, 2, welt), (_, v) => 0.31 + 0.31 * sin(PI * v)),
        )
        for (let i = 0; i < 52; i++) {
          b.add(
            m.foam,
            fine(
              grid(1, 1, (u, v) => {
                const q = welt((i + 0.12 + u * 0.62) / 52, 0.27 + v * 0.48)
                q[2] += 0.002 * s
                return q
              }),
            ),
          )
        }
      }
    }
  }
  if (!slide) addInserts(b, rim, rich)
  b.part = 'Insole'
  footbed(b, m, slide, width, rim, offset)
  b.part = 'Upper'
  if (slide) {
    function strap(u: number, v: number, lift = 0): Vec {
      const p = 0.548 + 0.93 * u + 0.13 * sin(v * PI) - 0.12 * u * sin(v * PI)
      return [
        p - 1.5,
        rim(p) + (0.53 + 0.21 * u + lift) * sin(PI * v),
        offset(p) + (width(p) * 0.95 + lift) * cos(PI * v),
      ]
    }
    b.add(
      m.fabric,
      shade(
        grid(12, 28, (u, v) => strap(u, v), 3, 4),
        (_, v) => 0.59 + 0.41 * sin((PI * v) / 4),
      ),
    )
    for (const t of [0, 1])
      b.add(
        m.panel,
        cord(
          sequence(32, (v) => strap(t, v)),
          0.034,
          32,
        ),
      )
    for (let i = 1; i <= 13; i++)
      b.add(
        m.panel,
        shade(
          grid(3, 24, (u, v) =>
            strap(i / 14 + 0.024 * (u - 0.5), 0.027 + 0.946 * v, 0.002 + 0.011 * sin(PI * u)),
          ),
          (u) => 0.39 + 0.61 * sin(PI * u),
        ),
      )
    for (const edge of [0, 1]) {
      const logo = (u: number, v: number) => strap(0.22 + 0.55 * u, edge ? 1 - v : v, 0.015)
      b.add(
        m.mark,
        grid(20, 5, (u, v) => logo(u, 0.095 + u * 0.16 + 0.085 * v)),
      )
      b.add(
        m.mark,
        grid(20, 5, (u, v) => logo(0.31 + 0.69 * u, 0.325 - 0.075 * u + 0.045 * v)),
      )
      b.add(
        m.accent,
        grid(12, 4, (u, v) => logo(0.21 + 0.33 * u, 0.258 + 0.05 * u + 0.024 * v)),
      )
    }
    return b.build(withDistanceMesh)
  }
  const height = (p: number) =>
    curve(
      run
        ? [0.47, 0.57, 0.626, 0.68, 0.819, 0.97, 1.14, 1.17, 1.047, 0.99, 1.089, 1.199, 1.145]
        : boot
          ? [0.488, 0.654, 0.714, 0.754, 0.822, 0.954, 1.25, 1.64, 1.879, 1.874, 1.798, 1.735, 1.724]
          : high
            ? [0.414, 0.556, 0.62, 0.649, 0.734, 0.91, 1.16, 1.46, 1.625, 1.555, 1.525, 1.502, 1.473]
            : [0.411, 0.514, 0.575, 0.609, 0.702, 0.808, 0.954, 1.067, 0.975, 0.862, 0.903, 1.008, 0.99],
      p / 3,
    )
  const start = boot || high ? 2.036 : 1.92,
    end = 2.934
  const opening = (p: number) => sqrt(max(0, 1 - ((p - (start + end) / 2) / ((end - start) / 2)) ** 2))
  const side = (p: number, v: number, s: number, lift = 0): Vec => {
    const a = 0.5 * PI * v
    const taper = 1 - (boot ? 0.085 : 0.155) * sin(a) ** 2 + 0.024 * sin(2 * a)
    const toeBox = boot || high ? 0.73 : street ? 0.81 : 0.9
    const w = width(p) * taper * (0.966 * pow(abs(cos(a)), toeBox) + 0.68 * opening(p) * sin(a) ** 4)
    // Continue raised panels around the curved tips, meeting on the centreline.
    const edge = smooth((p - 2.76) / 0.24) - smooth((0.25 - p) / 0.25)
    const heelBend = max(0, p - 2.45) * (boot ? 0.12 : high ? 0.095 : 0.066)
    const front = max(0, 0.41 - p) * v * 0.067
    return [
      (p - 1.5) * (0.967 - heelBend * v) + edge * lift + front,
      rim(p) - 0.012 + (height(p) - rim(p) + 0.01 + lift) * sin(a),
      offset(p) +
        s * (w + lift * (0.49 + 0.51 * cos(a)) * Math.min(1, width(p) * 5) * Math.min(1, w * 19)),
    ]
  }
  // Both halves meet along the crown. Drop the sideways part of the normals there,
  // or the light breaks along a hard line down the middle of the toe.
  function crown(g: T.BufferGeometry) {
    const { position, normal } = g.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      if (x > start - 1.5 || Math.abs(position.getZ(i) - offset(x + 1.5)) > 0.004) continue
      const length = Math.hypot(normal.getX(i), normal.getY(i)) || 1
      normal.setXYZ(i, normal.getX(i) / length, normal.getY(i) / length, 0)
    }
    return g
  }
  // Align stations with the two ends of the collar and sample both tight radii.
  const station = (u: number) => {
    const i = u * 72
    if (i < 40) return start * (i / 40) * (1 - 0.94 * (1 - i / 40) ** 4)
    if (i <= 66) return start + (end - start) * rounded((i - 40) / 26)
    return end + (3 - end) * rounded((i - 66) / 6)
  }
  for (const s of [-1, 1]) {
    const fabric = grid(72, 16, (u, v) => side(station(u), v, s))
    shade(fabric, (u, v) => {
      const p = station(u)
      const laceShadow =
        0.49 * smooth((v - 0.47) / 0.22) * smooth((p - 0.615) / 0.31) * (1 - smooth((p - 1.87) / 0.21))
      const underCollar = 0.6 * smooth((v - 0.74) / 0.23) * smooth((p - 1.91) / 0.21)
      return (0.5 + 0.5 * smooth(v / 0.38)) * (1 - laceShadow - underCollar)
    })
    const uv = fabric.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      const p = station(uv.getX(i)),
        v = uv.getY(i)
      // One tile of the open knit holds half as many cells as the other finishes.
      const tile = run || street ? 2 : 1
      uv.setXY(
        i,
        p * (street ? 5.7 : 4.54) * tile,
        v * (2.8 + (height(p) - rim(p)) * 2.46) * tile,
      )
    }
    b.add(m.fabric, crown(fabric))
    if (high) {
      // Recessed ventilators sit flush with the curved leather toe box.
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3 + (i % 2); j++) {
          const p = 0.34 + i * 0.087 + (0.044 * j * j) / 10
          const at = (a: number, d: number) =>
            side(p + 0.016 * cos(a) * d, 0.949 - 0.092 * j + 0.023 * sin(a) * d, s, 0.005)
          const hole = grid(9, 2, (u, v) => at(2 * PI * u, 0.03 + v))
          b.add(m.trim, fine(shade(hole, (_, v) => 0.026 + 0.9 * v ** 4)))
        }
    }
    // Quarter panels conform to the curved last.
    function overlay(
      mat: T.Material,
      a: number,
      z: number,
      low: number[],
      up: number[],
      lift = 0.012,
      seam = false,
      round = false,
    ) {
      const cap = a === 0 && seam
      const n = cap ? 30 : max(6, Math.ceil((z - a) * (z === 3 ? 22 : round ? 34 : 17)))
      const nose = cap ? (run ? 6 : 10) / n : 0
      const station = (u: number) =>
        a +
        (z - a) * (a === 0 ? u * u * (1.77 - 0.77 * u) : z === 3 ? 1 - (1 - u) ** 2 * (1 + 0.77 * u) : u)
      const at = (u: number, v: number, extra = 0) => {
        const t = (station(u) - a) / (z - a)
        // The two half panels share the crown. Only the perimeter gets a
        // welt, otherwise the stitching runs down the centre of the toe.
        const upper = cap ? curve(up, sqrt(max(0, (u - nose) / (1 - nose)))) : curve(up, t)
        // Free ends sink into the upper instead of stopping as a raised, blunt edge.
        const near = Math.min(a === 0 ? 1 : u, z === 3 || round ? 1 : 1 - u)
        const rise = T.MathUtils.lerp(Math.min(lift, 0.008), lift, smooth(near / 0.09))
        let bottom = curve(low, t),
          top = Math.min(1, upper)
        if (round && u < 0.09) {
          const half = ((top - bottom) / 2) * sqrt(1 - (1 - u / 0.09) ** 2)
          const middle = (top + bottom) / 2
          bottom = middle - half
          top = middle + half
        }
        return side(station(u), T.MathUtils.lerp(bottom, top, v), s, rise + extra)
      }
      const pad = boot && mat === m.lining
      const surface = grid(
        n,
        pad ? 10 : seam ? 6 : 3,
        (u, v) => at(u, v, pad ? 0.038 * sin(v * 2 * PI) ** 2 : 0.004 * sin(v * PI)),
        Math.max(0.5, z - a) * 2,
        1,
      )
      b.add(
        mat,
        shade(crown(surface), (_, v) =>
          pad
            ? 0.63 + 0.37 * sin(2 * PI * v) ** 2
            : 0.72 + 0.28 * smooth(Math.min(v, cap ? 1 : 1 - v) * 5),
        ),
      )
      if (round)
        b.add(
          mat,
          shade(
            grid(6, 1, (u, v) => at(1, u, -0.024 * (1 - v))),
            (_, v) => 0.5 + 0.4 * v,
          ),
        )
      if (seam) {
        const border = (u: number) => nose + (1 - nose) * u
        const count = Math.round(n * (1 - nose))
        if (cap)
          b.add(
            mat,
            shade(
              // Slope the edge back so that it catches light instead of ending in a cliff.
              grid(count, 1, (u, v) => at(Math.min(1, border(u) + 0.045 * (1 - v)), 1, -lift * (1 - v))),
              (_, v) => 0.72 + 0.28 * v,
            ),
          )
        b.add(
          mat,
          shade(
            grid(count, 1, (u, v) => at(border(u), 0.974 + 0.026 * v, 0.003)),
            () => 0.45,
          ),
        )
        for (let i = 0; i < count; i++) {
          // No room for a seam where the panel tapers to a point.
          const t = (station(border((i + 0.5) / count)) - a) / (z - a)
          if (cap ? !i : curve(up, t) - curve(low, t) < 0.05 || (round && i < 3)) continue
          const thread = grid(1, 1, (u, v) => {
            const t = (i + 0.13 + 0.65 * u) / count
            const drop = cap ? smooth(t * 7) : 1
            const point = at(border(t), 1 - (0.131 - v * 0.041) * drop, cap ? 0.0045 : 0.007)
            if (cap) point[0] -= (1 - drop) * (0.023 - 0.008 * v)
            return point
          })
          b.add(pad ? m.trim : m.stitch, fine(thread))
        }
      }
    }
    overlay(
      boot ? m.rubber : m.panel,
      0,
      run ? 1.14 : boot ? 1.19 : 0.968,
      [0],
      boot
        ? [1, 0.822, 0.557, 0.34, 0.21, 0.13, 0.004]
        : street
          ? [1, 0.874, 0.681, 0.498, 0.32, 0.18, 0.004]
          : high
            ? [1, 0.85, 0.635, 0.412, 0.296, 0.17, 0.004]
            : [1, 0.906, 0.705, 0.425, 0.225, 0.108, 0.018],
      0.014,
      true,
    )
    overlay(m.panel, 1.84, 3, [0], [0.025, 0.195, 0.32, 0.4, 0.5, 0.615], run ? 0.016 : 0.022, true)
    if (boot) {
      overlay(m.rubber, 0.723, 3, [0.002], [0.155, 0.107, 0.092, 0.131, 0.138, 0.196, 0.31], 0.029, true)
      overlay(m.trim, 1.99, 3, [0.171, 0.186, 0.214, 0.3], [0.215, 0.29, 0.36, 0.38], 0.034, true)
    }
    if (high) {
      overlay(m.trim, 1.622, 3, [0.23, 0.32, 0.33, 0.294], [0.242, 0.457, 0.57, 0.54], 0.03, true)
      overlay(m.panel, 1.756, 3, [0.545, 0.492, 0.466, 0.41], [0.606, 0.62, 0.698, 0.674], 0.039, true)
    }
    if (street)
      overlay(m.trim, 2.04, 3, [0.035, 0.119, 0.157, 0.226], [0.057, 0.152, 0.228, 0.316], 0.032, true)
    if (run) {
      overlay(
        m.trim,
        0,
        1.46,
        [0.33, 0.21, 0.142, 0.058, 0.028, 0.0],
        [0.47, 0.303, 0.18, 0.121, 0.087, 0.005],
        0.022,
      )
      overlay(
        m.trim,
        0.43,
        2.43,
        [0.16, 0.105, 0.1, 0.18, 0.4, 0.42, 0.3, 0.29],
        [0.16, 0.164, 0.175, 0.34, 0.562, 0.49, 0.44, 0.29],
        0.018,
      )
      overlay(
        m.panel,
        0.46,
        2.59,
        [0.285, 0.211, 0.27, 0.49, 0.555, 0.48, 0.371],
        [0.292, 0.268, 0.35, 0.55, 0.624, 0.562, 0.372],
        0.021,
        true,
      )
      overlay(
        m.trim,
        1.23,
        2.99,
        [0.052, 0.095, 0.185, 0.205, 0.33, 0.365],
        [0.052, 0.15, 0.25, 0.341, 0.432, 0.41],
        0.03,
      )
      overlay(m.mark, 2.23, 3, [0.042, 0.16, 0.19, 0.206], [0.044, 0.206, 0.297, 0.338], 0.044)
      overlay(m.accent, 2.52, 3, [0.093, 0.124, 0.109], [0.093, 0.174, 0.21], 0.04)
      for (let i = 0; i < 5; i++)
        overlay(
          m.trim,
          2.25 + i * 0.075,
          2.423 + i * 0.075,
          [0.43, 0.518, 0.75],
          [0.46, 0.573, 0.75],
          0.021,
        )
    } else {
      overlay(m.panel, 1.04, 2.35, [0.005], [0.025, 0.35, 0.45, 0.31, 0.12], 0.01, true)
      overlay(
        boot ? m.lining : m.trim,
        1.89,
        3,
        [0.72, 0.56, 0.55, 0.54],
        [0.8, 0.99, 0.99, 0.98],
        0.023,
        true,
      )
    }
    // The molded waist bridge forks at the arch. Its open center reveals the knit.
    const profile = (s > 0 ? 1 : 0.9) * (boot ? 0.77 : high ? 0.9 : 1)
    function bridge(
      material: T.Material,
      start: number,
      end: number,
      lower: number[],
      upper: number[],
      lift: number,
      notch = 0,
    ) {
      const n = Math.max(12, Math.ceil((end - start) * 26))
      const at = (u: number, w: number, rise: number) => {
        // Bunch samples at the sides, where a notch turns sharply.
        const v = notch ? rounded(w) : w
        const y = T.MathUtils.lerp(curve(lower, u), curve(upper, u), v)
        // A notched end curves back between the two arms of the fork.
        const p = start + (end - start) * u - notch * u ** 6 * sin(PI * v) ** 0.7
        return side(
          boot ? 1.203 + (p - 0.86) * 0.812 : p,
          y * profile + (boot ? 0.104 : high ? 0.054 : 0),
          s,
          rise,
        )
      }
      b.add(
        material,
        shade(
          grid(n, notch ? 16 : 6, (u, v) => at(u, v, lift + 0.006 * sin(PI * v)), 3, 1),
          (_, v) => 0.89 + 0.11 * sin(PI * v),
        ),
      )
      if (notch)
        b.add(
          material,
          shade(
            grid(16, 1, (u, v) => at(1, 0.07 + 0.86 * u, T.MathUtils.lerp(0.002, lift + 0.006 * sin(PI * u), v))),
            (_, v) => 0.3 + 0.5 * v,
          ),
        )
      // Wrap the molded mark back to the upper so its edge reads from above.
      for (const edge of [0, 1]) {
        b.add(
          material,
          shade(
            grid(n, 1, (u, v) =>
              at(u, edge, T.MathUtils.lerp(material === m.mark ? 0.008 : 0.044, lift, v)),
            ),
            (_, v) => 0.37 + 0.43 * v,
          ),
        )
      }
    }
    bridge(
      m.mark,
      0.86,
      2.59,
      [0.06, 0.052, 0.104, 0.332, 0.405, 0.323, 0.27],
      [0.065, 0.16, 0.34, 0.553, 0.506, 0.391, 0.279],
      0.051,
    )
    bridge(
      m.mark,
      1.24,
      2.53,
      [0.054, 0.076, 0.149, 0.197, 0.246, 0.295],
      [0.16, 0.19, 0.214, 0.266, 0.307, 0.3],
      0.055,
    )
    bridge(m.mark, 1.46, 2.06, [0.12, 0.115, 0.17, 0.215], [0.125, 0.31, 0.45, 0.452], 0.05, 0.2)
    bridge(m.accent, 1.12, 1.82, [0.094, 0.135, 0.276, 0.422], [0.102, 0.17, 0.308, 0.429], 0.074)
    bridge(m.trim, 1.8, 2.51, [0.224, 0.276, 0.315, 0.301], [0.232, 0.304, 0.334, 0.307], 0.068)
    overlay(
      m.panel,
      0.778,
      2.006,
      [0.63, 0.6, 0.573, 0.53, 0.517, 0.52, 0.528],
      [0.8, 0.798, 0.786, 0.8, 0.83, 0.89, 0.97],
      0.026,
      true,
      true,
    )
    if (run)
      overlay(
        m.trim,
        0.84,
        1.976,
        [0.606, 0.58, 0.546, 0.518, 0.548, 0.556],
        [0.612, 0.614, 0.59, 0.57, 0.608, 0.561],
        0.036,
      )
    // Return the collar into the lining and darken the inner heel gradually.
    const lip = sequence(26, (u) => side(start + (end - start) * rounded(u), 1, s))
    const inner = grid(
      26,
      6,
      (u, v) => {
        const p = start + (end - start) * rounded(u)
        const [x, y, z] = lip[Math.round(26 * u)]
        return [x, T.MathUtils.lerp(y, rim(p), v), z * (1 + v * 0.2)]
      },
      5,
      4,
    )
    b.add(
      m.lining,
      shade(inner, (_, v) => 0.055 + 0.68 * (1 - v / 4) ** 3),
    )
    b.add(m.lining, cord(lip, boot ? 0.07 : high ? 0.063 : 0.046, 44, 12))
    b.add(
      m.panel,
      cord(
        lip.map(([x, y, z]) => [x, y - 0.027, z + 0.022 * s]),
        0.026,
        32,
        6,
      ),
    )
  }
  lacing(b, m, style, side, height, offset)
  // Backstay bridges the heel seam. Attach both ends of the pull tab.
  const stay = (u: number, v: number, lift: number): Vec => {
    const d = v * 2 - 1
    const seat = 0.25 + 0.75 * smooth(u / 0.14)
    const q = side(3 - 0.022 * d * d, 0.056 + 0.813 * u, d > 0 ? 1 : -1, (0.048 + lift) * seat)
    return q
  }
  const backing = boot ? m.trim : m.panel
  b.add(
    backing,
    shade(
      grid(18, 8, (u, v) => stay(u, v, 0), 2, 1),
      (_, v) => 0.66 + 0.34 * sin(PI * v),
    ),
  )
  for (const v of [0, 1])
    b.add(
      backing,
      shade(
        grid(14, 1, (u, t) => stay(u, v, -0.048 * t)),
        (_, t) => 0.74 - 0.44 * t,
      ),
    )
  for (const s of [0.12, 0.88])
    for (let i = 0; i < 13; i++)
      b.add(m.stitch, fine(grid(1, 1, (u, v) => stay((i + 0.64 * u) / 13, s + 0.035 * v, 0.005))))
  if (!street) {
    const bottom = stay(0.599, 0.5, 0),
      top = stay(0.934, 0.5, 0)
    const rise = boot ? 0.222 : run ? 0.174 : 0.098
    const loop = (u: number, v: number, d = 0): Vec => {
      const a = sin(PI * u)
      return [
        T.MathUtils.lerp(bottom[0], top[0], u) + a * (0.065 + 0.105 * cos(PI * u)) + 0.002 + d,
        T.MathUtils.lerp(bottom[1], top[1], u) + rise * a * a,
        bottom[2] + (v - 0.5) * (boot ? 0.126 : 0.106),
      ]
    }
    b.add(
      run ? m.accent : m.mark,
      grid(18, 3, (u, v) => loop(u, v), 2, 1),
    )
    if (boot)
      b.add(
        m.accent,
        grid(18, 1, (u, v) => loop(u, 0.36 + 0.28 * v, 0.002)),
      )
  }
  return b.build(withDistanceMesh)
}
