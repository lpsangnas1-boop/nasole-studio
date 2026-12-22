import type { Vec } from '../data/products'
import * as T from 'three'
import { Batch, grid, shade, fine, cord, smooth } from './geometry'
type Section = (p: number) => number
const { sin, cos, abs, PI, exp } = Math
export function footbed(
  b: Batch,
  m: Record<'panel' | 'lining' | 'mark' | 'trim', T.Material>,
  slide: boolean,
  width: Section,
  rim: Section,
  offset: Section,
) {
  // A recessed heel bowl, raised lateral rim and medial arch follow the foot.
  const at = (u: number, v: number, extra = 0): Vec => {
    const t = 0.5 - 0.5 * cos(PI * u),
      p = slide ? 0.036 + 2.928 * t : 0.109 + 2.765 * t
    const edge = Math.pow(abs(v), 4)
    const arch = exp(-(((p - 1.71) / 0.38) ** 2)) * (1 - v) * 0.5
    const lip = slide ? 0.037 + 0.056 * smooth((p - 1.42) / 0.94) : 0.031
    const cap = 1 - smooth(Math.min(u, 1 - u) / 0.125)
    const heel = exp(-(((p - 2.49) / 0.32) ** 2))
    const y = rim(p) + 0.042 + lip * (edge + (1 - edge) * cap) + 0.071 * arch - 0.022 * heel + extra
    return [
      p - 1.5,
      y,
      // Narrow the closed footbed at the toe, where the cap curves inward.
      offset(p) +
        v *
          width(p) *
          (slide ? 0.917 : 0.821 * (0.74 + 0.26 * smooth((p - 0.1) / 0.42))) *
          Math.min(1, sin(PI * u) * 4.4),
    ]
  }
  const mat = slide ? m.panel : m.lining
  const surface = grid(48, 16, (u, v) => at(u, 2 * v - 1))
  b.add(
    mat,
    shade(surface, (u, v) => {
      const wall = 0.36 * Math.pow(abs(2 * v - 1), 3)
      const shadow = slide ? 0.62 * smooth((u - 0.225) * 10) * smooth((0.55 - u) * 11) : 0.67
      return (1 - wall) * (1 - shadow)
    }),
  )
  surface.getAttribute('uv').array.forEach((x, i, a) => (a[i] = x * (i % 2 ? 4 : 12)))
  for (const s of [-1, 1]) {
    const lip = (u: number) => at(u, s)
    b.add(
      mat,
      shade(
        grid(48, 3, (u, v) => {
          const [x, y, z] = lip(u)
          return [x, T.MathUtils.lerp(y, rim(x + 1.5) - 0.002, v), z]
        }),
        (_, v) => 1 - 0.48 * v,
      ),
    )
    b.add(
      mat,
      grid(48, 1, (u, v) => {
        const [x, , z] = lip(u)
        return [x, rim(x + 1.5) - 0.002, T.MathUtils.lerp(z, offset(x + 1.5), v)]
      }),
    )
    if (slide) {
      const line = Array.from({ length: 41 }, (_, i) => at(0.01 + (0.98 * i) / 40, s * 0.96))
      b.add(m.trim, cord(line, 0.009, 48, 5))
    }
  }
  if (!slide) {
    for (let i = 0; i < 3; i++) {
      b.add(
        mat,
        fine(
          grid(3, 5, (u, v) => at(0.732 + 0.016 * i + 0.009 * u - 0.019 * v, v * 0.572 - 0.286, 0.004)),
        ),
      )
    }
  }
  if (slide) {
    for (let i = 0; i < 11; i++) {
      b.add(
        mat,
        fine(
          shade(
            grid(2, 14, (u, v) =>
              at(
                0.079 + 0.016 * i + 0.012 * u + 0.014 * sin(PI * v),
                v * 1.56 - 0.78,
                0.003 + 0.007 * sin(PI * u),
              ),
            ),
            (u) => 0.68 + 0.32 * sin(PI * u),
          ),
        ),
      )
    }
    // Recessed, molded chevrons in the heel of the slide.
    for (let i = 0; i < 3; i++)
      b.add(
        m.trim,
        grid(2, 10, (u, v) => at(0.708 + 0.015 * i + 0.009 * u - 0.017 * v, v * 0.62 - 0.31, 0.005)),
      )
  }
}
