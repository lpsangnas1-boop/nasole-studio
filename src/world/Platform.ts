import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { grid, texture } from './geometry'
const { PI, cos, sin } = Math
const steel = (color: number, roughness = 0.46, metalness = 0.76) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
const black = steel(0x121315),
  graphite = steel(0x292b2d),
  edge = steel(0x56595b, 0.3),
  rim = steel(0x87898a, 0.27, 0.85)
const plain = (color: number) => new T.MeshBasicMaterial({ color, toneMapped: false })
const ink = plain(0x0c0d0e),
  etched = plain(0x7d8080),
  lime = plain(0xd0ff00)
const memo = new Map<string, T.BufferGeometry>()
function disc(root: T.Group, material: T.Material, r: number, h: number, y: number, bevel = 0) {
  const open = !(material instanceof T.MeshStandardMaterial && material.map) && r !== 1.29 && r !== 1.31
  const key = [r, h, bevel, open].join('_')
  let g = memo.get(key)
  if (!g) {
    g = new T.CylinderGeometry(r - bevel, r, h, r > 3 ? 128 : 88, 1, open)
    memo.set(key, g)
  }
  const mesh = new T.Mesh(g, material)
  mesh.position.y = y + h / 2
  root.add(mesh)
  return mesh
}
function ring(root: T.Group, material: T.Material, r: number, y: number, w = 0.006) {
  const key = 'r' + r + w
  if (!memo.has(key)) memo.set(key, new T.RingGeometry(r - w, r, r > 3 ? 144 : 88).rotateX(-PI / 2))
  const mesh = new T.Mesh(memo.get(key), material)
  mesh.position.y = y
  root.add(mesh)
  return mesh
}
function ticks(root: T.Group, r: number, y: number, total: number, mat: T.Material, width: number) {
  const geom = new T.PlaneGeometry(0.007, 1).rotateX(-PI / 2)
  const ticks = new T.InstancedMesh(geom, mat, total)
  for (let i = 0; i < total; i++) {
    const a = (i * 2 * PI) / total,
      l = width * (i % 10 === 0 ? 1 : i % 5 === 0 ? 0.55 : 0.24)
    const o = new T.Object3D()
    o.rotation.y = a
    o.scale.set(i % 10 === 0 ? 2 : 1, 1, l)
    o.position.set((r - l / 2) * sin(a), y, (r - l / 2) * cos(a))
    o.updateMatrix()
    ticks.setMatrixAt(i, o.matrix)
  }
  root.add(ticks)
}
let shade: T.Texture, metal: T.Texture
export function shadow(w: number, d: number, opacity: number) {
  shade ??= texture(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    g.addColorStop(0, '#000')
    g.addColorStop(0.48, '#000d')
    g.addColorStop(0.78, '#0005')
    g.addColorStop(1, '#0000')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  })
  const p = new T.Mesh(
    new T.PlaneGeometry(w, d).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ map: shade, transparent: true, opacity, depthWrite: false }),
  )
  return p
}
function brushed(color: number) {
  metal ??= texture(1024, 1024, (c) => {
    c.fillStyle = '#dedede'
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 1800; i++) {
      c.strokeStyle = i % 2 ? '#0000000d' : '#ffffff19'
      c.beginPath()
      c.arc(512, 512, i * 0.403, 0, PI * 2)
      c.stroke()
    }
  })
  return new T.MeshStandardMaterial({
    map: metal,
    color,
    roughness: 0.64,
    metalness: 0.48,
    envMapIntensity: 0.54,
  })
}
// Combine static pieces sharing one finish, leaving the light and ticks independent.
function batch(root: T.Group, kind: string) {
  const groups = new Map<T.Material, T.Mesh[]>()
  for (const child of root.children) {
    if (!(child instanceof T.Mesh) || child instanceof T.InstancedMesh) continue
    const m = child.material
    if (!groups.has(m)) groups.set(m, [])
    groups.get(m)!.push(child)
  }
  for (const [mat, objects] of groups) {
    if (objects.length === 1) continue
    const key = kind + mat.uuid
    if (!memo.has(key)) {
      const parts = objects.map((o) => {
        o.updateMatrix()
        return o.geometry.clone().applyMatrix4(o.matrix)
      })
      memo.set(key, mergeGeometries(parts))
      for (const part of parts) part.dispose()
    }
    root.remove(...objects)
    root.add(new T.Mesh(memo.get(key), mat))
  }
}
export function platform() {
  const root = new T.Group()
  root.name = 'CentralBase'
  disc(root, black, 4.48, 0.5, -0.7)
  disc(root, edge, 4.5, 0.023, -0.212)
  disc(root, ink, 4.49, 0.128, -0.19)
  disc(root, edge, 4.5, 0.044, -0.062, 0.031)
  disc(root, brushed(0x222325), 4.465, 0.023, -0.023)
  for (const r of [1.25, 1.42, 1.48, 2.44, 2.55, 2.66, 3.59, 3.88, 3.94, 4.09, 4.36, 4.42]) {
    ring(root, ink, r, 0.002, 0.018)
    ring(root, edge, r + 0.006, 0.002)
  }
  ticks(root, 4.32, 0.004, 480, etched, 0.174)
  ticks(root, 3.85, 0.004, 180, black, 0.13)
  for (let i = 0; i < 10; i++) {
    const t = (i * PI) / 5
    const line = new T.Mesh(new T.BoxGeometry(0.012, 0.003, 3.15), ink)
    line.rotation.y = t
    line.position.set(sin(t) * 2.83, 0.002, cos(t) * 2.83)
    root.add(line)
    const strip = new T.Mesh(new T.RingGeometry(4.37, 4.384, 24, 1, t, 0.112).rotateX(-PI / 2), lime)
    strip.position.y = 0.005
    root.add(strip)
  }
  disc(root, graphite, 1.34, 0.09, 0)
  disc(root, black, 1.29, 0.022, 0.09)
  ring(root, edge, 1.2, 0.113)
  const floor = shadow(13, 13, 0.94)
  floor.position.y = -0.71
  root.add(floor)
  batch(root, 'base')
  return root
}
const face = brushed(0x2b2c2d)
// A lit arc runs from the back of the ring around both sides and meets at the front.
function runner(light: T.MeshBasicMaterial) {
  const run = { value: 1 }
  light.onBeforeCompile = (shader) => {
    shader.uniforms.run = run
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRing;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRing = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRing;\nuniform float run;')
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        `float ringGap = run * 1.25 - (1.0 - abs(atan(vRing.x, vRing.y)) / PI);
        float ringHead = run < 1.0 ? exp(-pow(ringGap / 0.07, 2.0)) : 0.0;
        vec4 diffuseColor = vec4(diffuse * mix(0.16, 1.0, smoothstep(-0.03, 0.05, ringGap))
          + vec3(0.9, 1.0, 0.6) * ringHead, opacity);`,
      )
  }
  return run
}
export function pedestal(index: number, rich = true) {
  const base = new T.Group()
  base.name = 'Pedestal'
  disc(base, black, 1.56, 0.12, 0)
  disc(base, edge, 1.644, 0.03, 0.115, 0.014)
  disc(base, graphite, 1.64, 0.18, 0.144)
  disc(base, ink, 1.65, 0.038, 0.305)
  const light = plain(0xd0ff00)
  const run = rich ? runner(light) : { value: 1 }
  disc(base, light, 1.655, 0.02, 0.32)
  disc(base, black, 1.656, 0.044, 0.34)
  disc(base, rim, 1.657, 0.018, 0.383, 0.017)
  disc(base, face, 1.637, 0.023, 0.4)
  for (const r of [1.598, 1.57, 1.53, 1.44, 1.405, 1.33]) ring(base, ink, r, 0.424, 0.008)
  ring(base, edge, 1.443, 0.425)
  ticks(base, 1.564, 0.426, 180, etched, 0.102)
  const map = texture(256, 80, (c) => {
    c.fillStyle = '#efefec'
    c.font = 'bold 55px monospace'
    c.fillText(String(index + 1).padStart(2, '0'), 125, 59)
    c.fillStyle = '#d0ff00'
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      const x = 53 + i * 20
      c.moveTo(x, 58)
      c.lineTo(x + 14, 19)
      c.lineTo(x + 27, 19)
      c.lineTo(x + 13, 58)
      c.fill()
    }
  })
  const label = new T.Mesh(
    grid(16, 1, (u, v) => [
      sin((u - 0.5) * 0.39) * 1.643,
      0.141 + 0.183 * v,
      cos((u - 0.5) * 0.39) * 1.643,
    ]),
    new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, toneMapped: false }),
  )
  base.add(label)
  batch(base, 'disc')
  return { base, light, run }
}
export function piston() {
  const cylinder = new T.Group()
  disc(cylinder, black, 1.23, 1, 0)
  disc(cylinder, graphite, 1.31, 0.25, 0)
  disc(cylinder, edge, 1.32, 0.008, 0.24)
  disc(cylinder, edge, 1.234, 0.005, 0.82)
  batch(cylinder, 'support')
  return cylinder
}
