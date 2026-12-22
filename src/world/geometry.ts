import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Layer, Vec } from '../data/products'
const { floor, min, max } = Math
// A second index range reuses the same vertex data in the back of the showroom.
// Details below a pixel there (thread, perforations and tread relief) drop out.
const topology = new WeakMap<T.BufferGeometry, [number, number]>()
const details = new WeakSet<T.BufferGeometry>()
const selectors = new WeakMap<T.Object3D, (near: boolean) => void>()
export function setFootwearDetail(model: T.Object3D, near: boolean) {
  selectors.get(model)?.(near)
}
export function fine(g: T.BufferGeometry) {
  details.add(g)
  return g
}
export function shade(g: T.BufferGeometry, fn: (u: number, v: number) => number) {
  const uv = g.getAttribute('uv')
  const colors = new Float32Array(3 * uv.count)
  for (let i = 0; i < uv.count; i++) {
    const value = fn(uv.getX(i), uv.getY(i))
    colors.fill(value, i * 3, i * 3 + 3)
  }
  g.setAttribute('color', new T.BufferAttribute(colors, 3))
  return g
}
function coarse(list: T.BufferGeometry[]) {
  let base = 0
  const indices: number[] = []
  for (const geom of list) {
    const dims = topology.get(geom)
    if (!details.has(geom)) {
      if (!dims) {
        for (const i of geom.index!.array) indices.push(base + i)
      } else {
        const [n, m] = dims
        const dx = n > 4 ? 2 : 1,
          dy = m > 3 ? 2 : 1
        for (let j = 0; j < m; j += dy)
          for (let i = 0; i < n; i += dx) {
            const a = base + j * (n + 1) + i,
              b = a + min(dy, m - j) * (n + 1),
              d = min(dx, n - i)
            indices.push(a, b, a + d, a + d, b, b + d)
          }
      }
    }
    base += geom.getAttribute('position').count
  }
  return indices
}
// Cubic interpolation through points sampled at uniform intervals.
export function curve(a: number[], u: number) {
  if (a.length === 1) return a[0]
  const x = min(0.999999, max(0, u)) * (a.length - 1),
    i = floor(x),
    t = x - i
  const b = a[i],
    c = a[i + 1],
    d = (c - (a[i - 1] ?? b)) / 2,
    e = ((a[i + 2] ?? c) - b) / 2
  return b + t * (d + t * (3 * (c - b) - 2 * d - e + t * (2 * (b - c) + d + e)))
}
export const smooth = (t: number) => T.MathUtils.smoothstep(t, 0, 1)
export function grid(n: number, m: number, fn: (u: number, v: number) => Vec, uvX = 1, uvY = 1) {
  const g = new T.BufferGeometry(),
    pos = [],
    uv = [],
    indices = []
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = j / m,
        k = i + j * (n + 1)
      pos.push(...fn(u, v))
      uv.push(u * uvX, v * uvY)
      if (i < n && j < m) indices.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2)
    }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  topology.set(g, [n, m])
  g.computeVertexNormals()
  // The ends of a closed profile may collapse to a single station.
  // Borrow a neighbouring normal at that pole to keep the shading continuous.
  const normal = g.getAttribute('normal')
  for (let i = 0; i < normal.count; i++) {
    if (normal.getX(i) === 0 && normal.getY(i) === 0 && normal.getZ(i) === 0) {
      const j = i + (i % (n + 1) === 0 ? 1 : -1)
      normal.setXYZ(i, normal.getX(j), normal.getY(j), normal.getZ(j))
    }
  }
  return g
}
export function cord(points: Vec[], r: number, steps = 18, sides = 6) {
  const g = new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v))),
    steps,
    r,
    sides,
    false,
  )
  topology.set(g, [sides, steps])
  return g
}
export class Batch {
  groups = new Map<Layer, Map<T.Material, T.BufferGeometry[]>>()
  part: Layer = 'Upper'
  add(mat: T.Material, g: T.BufferGeometry) {
    if (!this.groups.has(this.part)) this.groups.set(this.part, new Map())
    const group = this.groups.get(this.part)!
    if (!group.has(mat)) group.set(mat, [])
    group.get(mat)!.push(g)
  }
  build(withDistanceMesh = true) {
    const ranges: { mesh: T.Mesh; full: number; reduced: number }[] = []
    const root = new T.Group()
    // Each layer owns its tint, even if the base finish is used on two layers.
    // Texture objects stay shared when materials are cloned.
    const used = new Set<T.Material>()
    for (const [name, group] of this.groups) {
      const layer = new T.Group()
      layer.name = name
      if (name === 'Shank' || name === 'Core') layer.visible = false
      for (const [mat, list] of group) {
        // Every part carries occlusion, so that all finishes share one shader variant.
        for (const item of list) if (!item.hasAttribute('color')) shade(item, () => 1)
        const g = mergeGeometries(list)
        const mesh = new T.Mesh(g, mat)
        if (withDistanceMesh) {
          const full = g.index!.count
          const low = coarse(list)
          const data =
            g.getAttribute('position').count >= 65535
              ? new Uint32Array(full + low.length)
              : new Uint16Array(full + low.length)
          data.set(g.index!.array)
          data.set(low, full)
          g.setIndex(new T.BufferAttribute(data, 1))
          g.setDrawRange(0, full)
          ranges.push({ mesh, full, reduced: low.length })
        }
        const local = used.has(mat) ? mat.clone() : mat
        used.add(mat)
        local.vertexColors = g.hasAttribute('color')
        local.userData.layer = name
        mesh.material = local
        layer.add(mesh)
        list.forEach((b) => b.dispose())
      }
      root.add(layer)
    }
    let current = true
    if (withDistanceMesh)
      selectors.set(root, (near) => {
        if (near === current) return
        current = near
        for (const { mesh, full, reduced } of ranges) {
          mesh.geometry.setDrawRange(near ? 0 : full, near ? full : reduced)
          mesh.visible = near || reduced > 0
        }
      })
    return root
  }
}
export function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  draw(c.getContext('2d')!)
  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  map.colorSpace = T.SRGBColorSpace
  return map
}
