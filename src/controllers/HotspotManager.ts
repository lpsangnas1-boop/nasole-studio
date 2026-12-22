import * as T from 'three'
import type { Mount } from '../world/World'
import type { CameraController } from './CameraController'
import { layers, emphasize } from './ProductControls'
import { num, type Layer, type Hotspot } from '../data/products'

interface Anchor {
  button: HTMLButtonElement
  leader: SVGPathElement
  point: () => T.Vector3
  layer: boolean
}
type Area = CameraController['area'] & { left?: number }
export class HotspotManager {
  private container: HTMLElement
  private ray = new T.Raycaster()
  private nodes: Anchor[] = []
  private current?: Mount
  private lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  constructor(container: HTMLElement) {
    this.container = container
    this.lines.setAttribute('aria-hidden', 'true')
    container.append(this.lines)
  }
  clear() {
    if (this.current) emphasize(this.current)
    this.current = undefined
    this.nodes = []
    this.lines.replaceChildren()
    this.container.replaceChildren(this.lines)
  }
  private create(name: string, point: Anchor['point'], click: () => void, layer = false) {
    const button = document.createElement('button'),
      leader = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    button.className = layer ? 'layer' : 'pin'
    button.innerHTML = '<b>' + num(this.nodes.length + 1) + '</b><span>' + name + '</span>'
    button.ariaLabel = name
    button.title = name
    button.onclick = click
    button.hidden = true
    this.container.append(button)
    this.lines.append(leader)
    this.nodes.push({ button, leader, point, layer })
  }
  show(slot: Mount, activate: (spot: Hotspot) => void) {
    this.clear()
    this.current = slot
    for (const spot of slot.p.hotspots)
      this.create(
        spot.title,
        () => slot.pivot.localToWorld(new T.Vector3(...spot.position)),
        () => activate(spot),
      )
  }
  labels(slot: Mount, activate: (part: Layer) => void) {
    this.clear()
    this.current = slot
    for (const [i, node] of layers(slot).entries()) {
      const box = new T.Box3().setFromObject(node, true)
      const point = box.getCenter(new T.Vector3())
      point.x = T.MathUtils.lerp(box.min.x, box.max.x, i % 2 ? 0.26 : 0.75)
      node.worldToLocal(point)
      this.create(
        node.name,
        () => node.localToWorld(point.clone()),
        () => activate(node.name as Layer),
        true,
      )
    }
  }
  mark(name?: string, part?: Layer) {
    if (this.current) emphasize(this.current, part)
    for (const { button, leader } of this.nodes) {
      button.ariaPressed = String(button.title === name)
      leader.classList.toggle('selected', button.title === name)
    }
  }
  get empty() {
    return !this.nodes.length
  }
  update(slot: Mount, rig: CameraController, area: Area = rig.area) {
    if (!this.nodes.length) return
    const { camera } = rig
    const left = area.left ?? 0
    const visible: { anchor: Anchor; x: number; y: number; side: number }[] = []
    const top = area.y - area.h / 2 + 23,
      bottom = area.y + area.h / 2 - 23
    for (const [i, anchor] of this.nodes.entries()) {
      const { button, point, layer, leader } = anchor
      const p = point(),
        ndc = p.clone().project(camera)
      const x = ((1 + ndc.x) * rig.width) / 2,
        y = ((1 - ndc.y) * rig.height) / 2
      let hidden =
        ndc.z > 1 || ndc.z < -1 || x < left || x > area.w || y < top - 22 || y > bottom + 22 || bottom < top
      if (!hidden && !layer) {
        this.ray.setFromCamera(new T.Vector2(ndc.x, ndc.y), camera)
        this.ray.far = Math.max(0.01, camera.position.distanceTo(p) - 0.157)
        hidden = this.ray.intersectObject(slot.model, true).some((hit) => {
          for (let n: T.Object3D | null = hit.object; n; n = n.parent) if (!n.visible) return false
          return true
        })
      }
      button.hidden = hidden
      leader.style.display = hidden ? 'none' : ''
      if (hidden) continue
      // Keep the two stacks balanced even when the shoe is end-on.
      visible.push({
        anchor,
        x,
        y,
        side: layer && Math.abs(x - area.x) < area.w * 0.05 ? (i % 2 ? -1 : 1) : x >= area.x ? 1 : -1,
      })
    }
    // Project first, then sort vertically per side. Reserve enough room for the
    // remaining callouts before placing each one so lines do not cross.
    const gap = 46
    for (const side of [-1, 1]) {
      const stack = visible.filter((v) => v.side === side).sort((a, b) => a.y - b.y)
      const capacity = Math.floor((bottom - top) / gap) + 1
      const count = Math.min(stack.length, capacity)
      let minY = top
      for (const [
        i,
        {
          anchor: { button, layer, leader },
          x,
          y,
        },
      ] of stack.entries()) {
        if (i >= count) {
          button.hidden = true
          leader.style.display = 'none'
          continue
        }
        const width = button.offsetWidth,
          pad = area.w < 650 ? 5 : 18
        const bx = side > 0 ? area.w - width - pad : left + pad
        const aim = y + (layer ? 0 : (y > area.y ? 1 : -1) * area.h * 0.16)
        const by = T.MathUtils.clamp(aim, minY, bottom - (count - i - 1) * gap)
        minY = by + gap
        button.style.left = bx + 'px'
        button.style.top = by + 'px'
        const end = side > 0 ? bx + 10 : bx + width - 10
        const elbow = end - side * Math.min(Math.abs(end - x) * 0.35, 30)
        leader.setAttribute('d', `M${end} ${by}H${elbow}L${x} ${y}m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0`)
      }
    }
  }
}
