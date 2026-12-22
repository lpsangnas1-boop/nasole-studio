import * as T from 'three'
import { gsap } from 'gsap'
import { parts, type Layer, type Slot } from '../data/products'
import type { Mount } from '../world/World'
import { motion, reduced } from '../core/motion'
import { setEffectGain, shoeEffects } from '../world/ShoeEffects'

const _color = new T.Color()
const _box = new T.Box3()
const _diff = new T.Vector3()
const _invQuat = new T.Quaternion()

export function materialsOf(root: T.Object3D) {
  const result = new Set<T.Material>()
  root.traverse((o) => {
    if (o instanceof T.Mesh)
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) result.add(mat)
  })
  return result
}

const colors = new WeakMap<T.MeshStandardMaterial, T.Color>()
function source(m: T.MeshStandardMaterial) {
  if (!colors.has(m)) colors.set(m, m.color.clone())
  return colors.get(m)!
}

function apply(m: T.MeshStandardMaterial) {
  m.color.copy(source(m)).multiplyScalar(m.userData.gain ?? 1)
}

export function emphasize(slot: Mount, layer?: Layer) {
  const target = layer ? slot.model.getObjectByName(layer) : undefined
  const selected = target ? materialsOf(target) : undefined
  for (const m of materialsOf(slot.model)) {
    if (!(m instanceof T.MeshStandardMaterial)) continue
    m.userData.gain = selected && !selected.has(m) ? 0.32 : 1
    setEffectGain(m, m.userData.gain)
    apply(m)
  }
}

export function applyColors(
  slot: Mount,
  palette: Record<Slot, string>,
  redraw: () => void,
  animate = true,
) {
  // Shoes with shader effects switch color behind a moving front. Others blend by layer.
  const effects = shoeEffects(slot.model)
  const sweep = !!effects && animate && !reduced.matches
  if (sweep) effects.startSweep(palette.accent, redraw)
  else effects?.stopSweep()
  for (const mat of materialsOf(slot.model)) {
    const color = palette[mat.userData.slot as Slot]
    if (!color || !(mat instanceof T.MeshStandardMaterial)) continue
    const base = source(mat)
    _color.set(color)
    const { r, g, b } = _color
    const { layer, slot: finish } = mat.userData
    const order =
      finish === 'accent'
        ? 3
        : layer === 'Outsole' || (!layer && finish === 'rubber')
          ? 0
          : layer === 'Midsole' || (!layer && finish === 'foam')
            ? 1
            : 2
    gsap.killTweensOf(base)
    if (animate && !sweep && !reduced.matches) {
      const tween = gsap.to(base, {
        r,
        g,
        b,
        delay: 0.045 * order,
        duration: motion.color,
        onUpdate: () => {
          apply(mat)
          if (finish === 'trim' || finish === 'accent')
            mat.color.multiplyScalar(1 + 0.23 * Math.sin(Math.PI * tween.progress()))
          redraw()
        },
        ease: motion.quick,
      })
    } else {
      base.setRGB(r, g, b)
      apply(mat)
    }
  }
  redraw()
}

export function recolor(slot: Mount, index: number, redraw: () => void, animate = true) {
  const variant = slot.p.colorways[index]
  if (!variant) return
  applyColors(slot, variant.colors, redraw, animate)
}

const layerOrder: Layer[] = ['Upper', 'Insole', 'Shank', 'Core', 'Midsole', 'Outsole']

export function layers(slot: Pick<Mount, 'model' | 'p'>) {
  const root = slot.model.children[0]
  if (!root || !slot.p.explosion) return []
  const found = root.children.filter(
    (o) =>
      layerOrder.includes(o.name as Layer) &&
      slot.p.explosion?.[o.name as Layer] !== undefined &&
      !_box.setFromObject(o).isEmpty(),
  )
  if (!parts.every((name) => found.some((o) => o.name === name))) return []
  return found.sort((a, b) => layerOrder.indexOf(a.name as Layer) - layerOrder.indexOf(b.name as Layer))
}

/** Move layers to one shared separation, or to individual fractions of their travel. */
export function separate(slot: Pick<Mount, 'model' | 'p'>, t: number | readonly number[]) {
  const nodes = layers(slot)
  const shared = typeof t === 'number' ? t : Math.max(0, ...t)
  const fractions = nodes.map((_, i) =>
    typeof t === 'number'
      ? T.MathUtils.smoothstep(t, i * 0.025, 1 - (nodes.length - 1 - i) * 0.025)
      : (t[i] ?? 0),
  )
  for (const [i, node] of nodes.entries()) {
    node.userData.origin ??= node.position.clone()
    if (node.name === 'Core' || node.name === 'Shank') node.visible = shared > 0.03
    const amount = slot.p.explosion![node.name as Layer]! * fractions[i]
    _invQuat.copy(node.parent!.quaternion).invert()
    _diff.set(0, amount / slot.model.scale.x, 0).applyQuaternion(_invQuat)
    node.position.copy(node.userData.origin).add(_diff)
  }
  return fractions
}
