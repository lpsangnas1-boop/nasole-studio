import * as T from 'three'
import { Batch, smooth, grid, fine, cord, shade } from './geometry'
import type { Profile, Vec } from '../data/products'
type Last = (p: number, v: number, s: number, lift?: number) => Vec
type Finishes = Record<'laces' | 'trim' | 'accent' | 'mark' | 'panel', T.Material>
const { PI, cos, sin, abs, pow } = Math
const V = (p: Vec) => new T.Vector3(...p)
const span = (segments: number, point: (u: number) => Vec) =>
  Array.from({ length: segments + 1 }, (_, i) => point(i / segments))

// Rounded woven tape swept along a curve. The width vector lies on the
// vamp, even as the ends dip into an eyelet or the tongue turns upward.
function tape(points: Vec[], width: number, radius: number, slope: number) {
  const spline = new T.CatmullRomCurve3(points.map(V))
  const up = new T.Vector3(-slope, 1, 0).normalize()
  const section = (x: number) => Math.sign(x) * pow(abs(x), 0.61)
  const steps = 22
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps,
      tangent = spline.getTangent(t)
    const w = new T.Vector3().crossVectors(tangent, up).normalize()
    const h = new T.Vector3().crossVectors(w, tangent).normalize()
    return { c: spline.getPoint(t), w, h }
  })
  const strap = shade(
    grid(
      steps,
      10,
      (u, v) => {
        const { c, w, h } = frames[Math.round(u * steps)]
        const taper = 0.48 + 0.52 * smooth(Math.min(u, 1 - u) * 6)
        return c
          .clone()
          .addScaledVector(w, taper * width * section(cos(2 * PI * v)))
          .addScaledVector(h, radius * section(sin(2 * PI * v)))
          .toArray()
      },
      3,
      1,
    ),
    (u, v) => (0.82 + 0.18 * sin(2 * PI * v)) * (0.38 + 0.62 * smooth(Math.min(u, 3 - u) * 2)),
  )
  // Scale the weave to the width of a lace.
  const uv = strap.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i))
  return strap
}

export function lacing(
  b: Batch,
  m: Finishes,
  style: Profile,
  side: Last,
  height: (p: number) => number,
  offset: (p: number) => number,
) {
  const boot = style === 'boot',
    court = style === 'court',
    street = style === 'street'
  const end = boot || court ? 2.078 : 2.012
  const first = street ? 0.81 : 0.866,
    last = boot || court ? 1.91 : 1.796
  const rows = boot || court ? 8 : street ? 6 : 7
  const step = (last - first) / (rows - 1)
  const tongue = (p: number, z: number, lift = 0): Vec => {
    const tip = smooth((p - 1.47) / 0.53)
    const arc = 0.216 + 0.06 * tip
    return [
      (p - 1.5) * 0.965 - 0.021 * tip - 0.018 * z * z,
      height(Math.min(p, 1.986)) +
        0.016 +
        0.118 * tip -
        0.11 * z * z +
        lift -
        0.061 * (1 - smooth((p - 0.72) / 0.146)),
      offset(p) + arc * z,
    ]
  }
  // A padded end rolls back into the opening, with a stitched label on top.
  b.add(
    m.panel,
    shade(
      grid(30, 14, (u, v) => tongue(0.72 + (end - 0.72) * u, 2 * v - 1), 3, 1),
      (u, v) => 0.41 + 0.4 * smooth(u - 2) + 0.14 * sin(PI * v),
    ),
  )
  const roll = span(16, (v) => tongue(end, 2 * v - 1))
  b.add(m.panel, cord(roll, 0.029, 18, 8))
  b.add(
    m.panel,
    grid(16, 4, (u, v) => {
      const [x, y, z] = roll[Math.round(u * 16)]
      return [x + 0.025 + 0.095 * v, y - 0.26 * v, z * (1 - 0.27 * v)]
    }),
  )
  const label = (u: number, v: number, d = 0.009) => tongue(end - 0.217 + 0.174 * u, 0.96 * (v - 0.5), d)
  b.add(
    m.mark,
    grid(8, 6, (u, v) => label(u, v)),
  )
  for (let i = 0; i < 3; i++)
    b.add(
      m.accent,
      grid(3, 2, (u, v) => label(0.19 + 0.59 * u, 0.11 + i * 0.238 + 0.123 * v + 0.164 * u, 0.015)),
    )
  const eyeV = (p: number) => 0.682 + (boot ? 0.043 : 0.021) * smooth((p - 1.44) * 3)
  function eye(p: number, s: number) {
    return side(p, eyeV(p), s, 0.04)
  }
  for (let i = 0; i < rows; i++) {
    const p = first + i * step
    for (const s of [-1, 1]) {
      const c = V(eye(p, s))
      const along = V(eye(p + 0.003, s)).sub(c)
      const across = V(side(p, eyeV(p) + 0.003, s, 0.04)).sub(c)
      const normal = along.cross(across).normalize().multiplyScalar(s)
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), normal)
      const radius = boot ? 0.041 : 0.031
      const ring = new T.TorusGeometry(radius, boot ? 0.011 : 0.0075, 5, 12)
        .applyQuaternion(q)
        .translate(...c.toArray())
      b.add(i === rows - 1 && !boot ? m.accent : m.trim, fine(ring))
      b.add(
        m.trim,
        fine(
          shade(
            new T.CircleGeometry(radius, 12).applyQuaternion(q).translate(...c.toArray()),
            () => 0.08,
          ),
        ),
      )
      if (boot && i >= rows - 3) {
        // Webbing beneath the top three sets of boot hardware.
        b.add(
          m.trim,
          grid(3, 4, (u, v) => side(p - 0.042 + 0.084 * u, eyeV(p) - 0.145 * (1 - v), s, 0.033)),
        )
      }
    }
  }
  function cross(p: number, n: number, s: number, over: boolean) {
    const a = eye(p, s),
      e = eye(n, -s)
    const delta = height(p + 0.03) - height(p - 0.03)
    // Exit each grommet along the surface normal before crossing the vamp.
    const path = span(12, (u) => {
      const t = p + (n - p) * u
      const v = s * (1 - 2 * u)
      const q = tongue(t, v)
      const rise = smooth(Math.min(u, 1 - u) * 9)
      const peak = sin(PI * u) ** 2
      const h = (boot ? 0.061 : 0.046) + (over ? (boot ? 0.064 : 0.039) : 0) * peak
      const y = Math.max(q[1] + h, height(t) + 0.041 - 0.074 * v * v)
      const shoulder = sin(PI * Math.min(1, Math.min(u, 1 - u) * 4))
      return [
        T.MathUtils.lerp(a[0], e[0], u) - 0.008 * peak - 0.22 * delta * shoulder,
        T.MathUtils.lerp(T.MathUtils.lerp(a[1], e[1], u), y, rise),
        T.MathUtils.lerp(a[2], e[2], u) + 0.027 * s * Math.sign(v) * shoulder,
      ]
    })
    const slope = (height(p + 0.03) - height(p - 0.03)) / 0.06
    if (boot) b.add(m.laces, cord(path, 0.0255, 18, 8))
    else b.add(m.laces, tape(path, street ? 0.04 : court ? 0.037 : 0.031, 0.0125, slope))
  }
  cross(first, first, 1, false)
  for (let i = 0; i < rows - 1; i++) {
    const p = first + i * step
    for (const s of [-1, 1]) cross(p, p + step, s, s === (i % 2 ? 1 : -1))
  }
}
