import * as T from 'three'
import { Batch, fine, grid, shade } from './geometry'
import type { Profile, Vec } from '../data/products'

type Sole = (p: number) => number
type Finishes = Record<'rubber' | 'accent' | 'foam' | 'trim', T.Material>
const { cos, sin, PI, abs } = Math

// Coordinates follow the individual last: longitudinal station and signed
// transverse fraction. Each block has a chamfer and follows the toe spring.
export function tread(
  b: Batch,
  m: Finishes,
  style: Profile,
  width: Sole,
  offset: Sole,
  base: Sole,
  depth: number,
) {
  type Point = [number, number]
  function block(mat: T.Material, outline: Point[], distant = false) {
    const g = new T.BufferGeometry(),
      pos: number[] = [],
      uv: number[] = [],
      tri: number[] = []
    const n = outline.length
    const center = outline.reduce((q, p) => q.add(new T.Vector2(...p)), new T.Vector2()).divideScalar(n)
    const points = outline.map(([p, w]) => new T.Vector2(p, offset(p) + w * width(p)))
    // Build all rings in consistent order so the bevel receives smooth normals.
    if (T.ShapeUtils.isClockWise(points)) {
      points.reverse()
      outline.reverse()
    }
    const faces = T.ShapeUtils.triangulateShape(points, [])
    for (const [scale, y] of [
      [1, depth + 0.006],
      [0.95, 0.012],
      [0.84, 0],
    ]) {
      for (const [p, z] of outline) {
        const x = T.MathUtils.lerp(center.x, p, scale),
          w = T.MathUtils.lerp(center.y, z, scale)
        const side = offset(x) + w * width(x)
        pos.push(x - 1.5, base(x) + y, side)
        uv.push((x - 1.5) * 3, side * 3)
      }
    }
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < n; i++) {
        const a = i + j * n,
          c = ((i + 1) % n) + j * n
        tri.push(a, c, a + n, c, c + n, a + n)
      }
    for (const [i, j, k] of faces) tri.push(2 * n + i, 2 * n + j, 2 * n + k)
    g.setIndex(tri)
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    const colors = new Float32Array(9 * n).fill(0.32)
    colors.fill(0.76, 3 * n, 6 * n)
    colors.fill(1, 6 * n)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.computeVertexNormals()
    b.add(mat, distant ? g : fine(g))
  }
  function lug(
    p: number,
    length: number,
    s: number,
    inner: number,
    outer: number,
    sweep: number,
    mat = m.rubber,
    distant = false,
  ) {
    const h = length / 2
    block(
      mat,
      [
        [p - h, inner * s],
        [p + h, inner * s],
        [p + h + sweep, (outer - 0.065) * s],
        [p + h * 0.65 + sweep, outer * s],
        [p - h * 0.64 + sweep, outer * s],
        [p - h + sweep, (outer - 0.06) * s],
      ],
      distant,
    )
  }
  // A ring of pivot ribs and outward herringbone on the court outsole.
  if (style === 'court') {
    for (let i = 0; i < 4; i++) {
      const r = 0.06 + i * 0.084
      const ring = grid(44, 4, (u, v): Vec => {
        const a = 2 * PI * u,
          radius = r - 0.027 * cos(PI * v)
        const p = 0.765 + radius * cos(a)
        return [p - 1.5, base(p) + depth * (1.08 - 1.06 * sin(PI * v)), offset(0.765) + radius * sin(a)]
      })
      b.add(i === 0 ? m.accent : m.rubber, fine(shade(ring, (_, v) => 0.36 + 0.64 * sin(PI * v))))
    }
    for (let i = 0; i < 20; i++) {
      const p = 0.126 + i * 0.143
      const inner = abs(p - 0.765) < 0.39 ? 0.72 * Math.sqrt(1 - ((p - 0.765) / 0.39) ** 2) : 0.02
      for (const s of [-1, 1]) {
        const drift = p < 0.765 ? -0.05 : 0.05
        if (inner < 0.45) {
          lug(p, 0.107, s, inner, 0.52, drift, i === 11 ? m.trim : m.rubber)
          lug(p + drift, 0.107, s, 0.54, 0.958, -drift)
        } else lug(p, 0.11, s, inner, 0.958, drift)
      }
    }
  } else if (style === 'boot') {
    for (let i = 0; i < 12; i++) {
      if (i === 7) continue
      const p = 0.19 + i * 0.236,
        sign = i < 7 ? 1 : -1
      for (const s of [-1, 1]) {
        lug(p, 0.174, s, 0.52, 1.008, -0.068 * sign, m.rubber, true)
        lug(p - 0.016 * sign, 0.132, s, 0.044, 0.462, 0.061 * sign, i === 6 ? m.accent : m.rubber)
      }
    }
  } else if (style === 'slide') {
    for (let i = 0; i < 26; i++) {
      const p = 0.1 + i * 0.112
      for (const s of [-1, 1]) lug(p, 0.071, s, 0.018, 0.936, 0.055 * cos((PI * p) / 1.5))
    }
  } else if (style === 'street') {
    for (let i = 0; i < 16; i++) {
      const p = 0.15 + i * 0.18
      for (const s of [-1, 1]) {
        lug(p, 0.125, s, 0.705, 0.965, 0)
        for (let j = 0; j < 2; j++) {
          const w = s * (0.17 + j * 0.33)
          block(m.rubber, [
            [p - 0.071, w],
            [p, w + 0.146],
            [p + 0.071, w],
            [p, w - 0.146],
          ])
        }
      }
    }
  } else {
    for (let i = 0; i < 14; i++) {
      if (i === 8 || i === 9) continue
      const p = 0.154 + i * 0.205,
        sweep = i < 8 ? -0.061 : 0.056
      for (const s of [-1, 1]) {
        lug(p, 0.168, s, 0.48, 0.976, sweep, m.rubber, true)
        lug(p - sweep * 0.7, 0.149, s, 0.085, 0.441, sweep, i === 3 || i === 11 ? m.accent : m.rubber)
      }
    }
    for (const s of [-1, 1])
      block(m.foam, [
        [1.593, 0.37 * s],
        [1.73, 0.128 * s],
        [2.193, 0.18 * s],
        [2.04, 0.67 * s],
        [1.86, 0.75 * s],
      ])
  }
}
