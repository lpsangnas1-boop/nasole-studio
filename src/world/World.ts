import * as T from 'three'
import { products, type Product, type Slot } from '../data/products'
import { platform, pedestal, shadow, piston } from './Platform'
import { setFootwearDetail } from './geometry'
import { footwear } from './ProceduralFootwear'
import { simplifyLighting } from './SoftwareLighting'
import { FocusStage } from './FocusStage'
import {
  baseRimColor,
  createDaylightEnv,
  fillDirection,
  keyOffset,
  lightLevels,
  rimDirection,
  studio,
  type StudioLights,
} from './Lighting'
import { ShoeEffects, shoeEffects } from './ShoeEffects'
import { Atmosphere } from './Atmosphere'
import { FloorMirror } from './FloorMirror'
import { SETTLED_INTRO, type IntroState } from '../core/intro'

const acid = new T.Color(0xd0ff00)
const scratchSize = new T.Vector3()
const scratchMid = new T.Vector3()
const scratchBox = new T.Box3()
const scratchAccent = new T.Color(0xc6fd00)
const vertical = new T.Vector3(0, 1, 0)
const keyDirection = keyOffset.clone().normalize()

export function normalize(model: T.Object3D, p: Product) {
  const root = new T.Group()
  model.rotation.set(...p.orientation)
  scratchBox.setFromObject(model)
  scratchBox.getSize(scratchSize)
  if (
    !Number.isFinite(scratchSize.length()) ||
    scratchSize.x <= 0 ||
    scratchSize.y <= 0 ||
    scratchSize.z <= 0
  )
    throw Error('Invalid model bounds')
  scratchBox.getCenter(scratchMid)
  model.position.sub(scratchMid.setY(scratchBox.min.y))
  root.add(model)
  root.scale.setScalar((p.scale * 3) / Math.max(scratchSize.x, scratchSize.z))
  root.userData.height = scratchSize.y * root.scale.x
  return root
}

const shaded = new WeakMap<T.Object3D, boolean>()
/** Only the shoe in front lies inside the shadow map. Others would be cut by its border. */
function setShadows(root: T.Object3D, on: boolean) {
  if (shaded.get(root) === on) return
  shaded.set(root, on)
  root.traverse((o) => {
    if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = on
  })
}

export function mount(p: Product, i: number, rich = true, buildNow = true) {
  const group = new T.Group(),
    pivot = new T.Group(),
    shafts = new T.Group(),
    { base, light, run } = pedestal(i, rich)
  const lift = piston(),
    contact = shadow(3.66, 1.49, 0.95),
    direct = shadow(3.25, 1.28, 0.99),
    ground = shadow(4.78, 4.78, 0.92)
  ground.position.y = 0.009
  const model = buildNow ? normalize(footwear(p, rich), p) : new T.Group()
  if (buildNow && rich) new ShoeEffects(model)
  else model.userData.height = 1.15
  pivot.add(model)
  pivot.position.y = 0.432
  contact.position.y = 0.427
  direct.position.y = 0.429
  shafts.add(pivot, contact, direct)
  shafts.rotation.y = 0.36
  group.add(base, shafts, ground, lift)
  group.name = 'ProductSlot_' + (i + 1)
  pivot.name = 'ProductPivot'
  return {
    p,
    lift,
    group,
    base,
    light,
    run,
    pivot,
    shafts,
    model,
    contact,
    direct,
    ground,
    ready: buildNow,
    pendingPalette: undefined as Record<Slot, string> | undefined,
  }
}

export type Mount = ReturnType<typeof mount>
export const radius = 2.35

export class World {
  scene = new T.Scene()
  shelf = new T.Group()
  base = platform()
  env?: T.WebGLRenderTarget
  daylightEnv?: T.WebGLRenderTarget
  lights?: StudioLights
  mounts: Mount[]
  inspection = new FocusStage()
  atmosphere?: Atmosphere
  mirror?: FloorMirror
  /** Fill light in front of the shoe. It rises when the camera leaves the key light's side. */
  fillLevel: number = lightLevels.fill
  private renderer: T.WebGLRenderer
  private soft: boolean
  private pmremSize: number
  private activeEnv: 'dark' | 'daylight' = 'dark'
  private accentColor = new T.Color(0xc6fd00)

  constructor(renderer: T.WebGLRenderer, soft = false, pmremSize = 256, eagerAll = true) {
    this.renderer = renderer
    this.soft = soft
    this.pmremSize = pmremSize
    this.mounts = products.map((p, i) => mount(p, i, !soft, eagerAll || i === 0))
    this.scene.fog = new T.Fog(0x101113, 4.45, 11.6)
    if (!soft) {
      const lit = studio(renderer, this.scene, pmremSize)
      this.env = lit.env
      this.lights = lit.lights
    }
    this.shelf.name = 'RotatingShelfGroup'
    this.scene.add(this.shelf, this.base, this.inspection)
    this.mounts.forEach((slot) => this.shelf.add(slot.group))
    if (soft) simplifyLighting(this.scene)
    else {
      this.atmosphere = new Atmosphere()
      this.scene.add(this.atmosphere)
      this.mirror = new FloorMirror(this)
    }
    this.setAccentColor(products[0].colorways[0].colors.accent)
    this.pose(0)
  }

  ensure(index: number) {
    const slot = this.mounts[index]
    if (!slot || slot.ready) return slot
    const built = normalize(footwear(slot.p, !this.soft), slot.p)
    if (this.soft) simplifyLighting(built)
    else new ShoeEffects(built)
    slot.pivot.remove(slot.model)
    slot.model = built
    slot.pivot.add(built)
    slot.ready = true
    return slot
  }

  ensureNext(): boolean {
    const idx = this.mounts.findIndex((s) => !s.ready)
    if (idx < 0) return false
    this.ensure(idx)
    return this.mounts.some((s) => !s.ready)
  }

  useEnvironment(kind: 'dark' | 'daylight') {
    if (this.soft || this.activeEnv === kind) return
    if (kind === 'daylight') {
      if (!this.daylightEnv) this.daylightEnv = createDaylightEnv(this.renderer, this.pmremSize)
      this.scene.environment = this.daylightEnv.texture
    } else if (this.env) {
      this.scene.environment = this.env.texture
    }
    this.activeEnv = kind
  }

  setAccentColor(hex: string) {
    scratchAccent.set(hex)
    this.accentColor.copy(scratchAccent)
  }

  syncAccentRim(blend: number) {
    if (!this.lights) return
    this.lights.rim.color.copy(baseRimColor).lerp(this.accentColor, T.MathUtils.clamp(blend, 0, 0.35))
  }

  /** Keep the rim behind the shoe and light the visible side as the camera circles it. */
  aimLights(azimuth: number, elevation: number, focus: number) {
    if (!this.lights) return
    const { rim, fill } = this.lights
    rim.position.copy(rimDirection).applyAxisAngle(vertical, azimuth * focus)
    const flat = Math.sqrt(Math.max(0, 1 - elevation * elevation))
    scratchMid.set(Math.sin(azimuth) * flat, elevation, Math.cos(azimuth) * flat)
    const away = focus * (1 - T.MathUtils.smoothstep(scratchMid.dot(keyDirection), -0.35, 0.45))
    // From below, light the tread at an angle so that its blocks stand out.
    scratchMid.x += 0.45 * away
    scratchMid.y += elevation > -0.5 ? 0.5 : 0
    fill.position.copy(fillDirection).lerp(scratchMid.multiplyScalar(5), away)
    fill.intensity = this.fillLevel + 1.25 * away
  }

  disposeEnvs() {
    for (const slot of this.mounts) shoeEffects(slot.model)?.dispose()
    this.mirror?.dispose()
    this.env?.dispose()
    this.daylightEnv?.dispose()
  }

  pose(index: number, focus = 0, intro: IntroState = SETTLED_INTRO) {
    const angle = (Math.PI * 2) / this.mounts.length
    this.shelf.rotation.y = -index * angle
    this.base.rotation.y = -index * angle - intro.spin * angle * 1.45 * (1 - focus)
    this.base.position.y = -2 * focus - 0.95 * (1 - intro.stage)
    this.base.visible = focus < 0.98
    this.scene.environmentIntensity = (0.39 + 0.11 * focus) * (0.26 + 0.74 * intro.lights + 0.5 * intro.pulse)
    if (this.lights) {
      this.lights.key.intensity = lightLevels.key * (0.2 + 0.8 * intro.lights + 0.55 * intro.pulse)
      this.lights.rim.intensity = lightLevels.rim * (1.32 - 0.32 * intro.lights + 0.8 * intro.pulse)
      this.fillLevel = lightLevels.fill * (0.16 + 0.84 * intro.lights)
      this.lights.hemi.intensity = lightLevels.hemi * (0.18 + 0.82 * intro.lights)
      // Move the key light with the lead shoe. Its direction, and so the shading, is constant.
      const y = 0.56 + 0.54 * focus,
        z = radius + 0.88 * focus
      this.lights.key.target.position.set(0, y, z)
      this.lights.key.position.copy(this.lights.key.target.position).add(keyOffset)
    }
    if (this.scene.fog instanceof T.Fog) {
      const veil = (1 - intro.lights) * (1 - focus)
      this.scene.fog.near = 4.45 + 5 * focus - 1.15 * veil
      this.scene.fog.far = 11.6 + 5 * focus - 3.6 * veil
    }
    for (const [i, slot] of this.mounts.entries()) {
      const yaw = (i - index) * angle
      const weight = T.MathUtils.smoothstep(Math.cos(yaw), 0.28, 1)
      const leadIntro = i === 0 && intro.progress < 1
      const ringDist = Math.min(i, this.mounts.length - i)
      const outerReveal =
        i === 0
          ? 1
          : // Each pedestal rises as the light wave reaches it.
            T.MathUtils.smoothstep(intro.wave, 0.02 + 0.26 * (ringDist - 1), 0.74 + 0.24 * (ringDist - 1))
      const active = weight > 0.999
      if (!this.soft && slot.ready) setShadows(slot.model, weight > 0.5)
      const visible = (focus < 0.95 || active) && (i === 0 || outerReveal > 0.005)
      if (visible && !slot.ready) this.ensure(i)
      if (slot.ready && slot.model.children[0]) {
        setFootwearDetail(slot.model.children[0], leadIntro || weight > 0.26)
      }
      const scale = 0.458 - 0.031 * Math.cos(yaw) + 0.573 * weight
      slot.group.position.set(Math.sin(i * angle) * radius, 0, Math.cos(i * angle) * radius)
      slot.group.rotation.y = index * angle
      slot.group.visible = visible
      slot.group.position.z += focus * 0.88 * Math.cos(i * angle)
      slot.group.position.x += focus * 0.88 * Math.sin(i * angle)
      slot.group.scale.setScalar(scale * (active ? 1 : 1 - 0.78 * focus))
      const shadowFade =
        i === 0 ? 1 - T.MathUtils.smoothstep(intro.hover, 0.06, 0.42) : outerReveal
      slot.contact.material.opacity = 0.95 * shadowFade
      slot.direct.material.opacity = 0.99 * shadowFade
      slot.ground.visible = !focus && (i === 0 ? intro.stage > 0.85 : outerReveal > 0.85)
      slot.base.visible = slot.contact.visible = slot.direct.visible = focus < 0.98
      slot.shafts.rotation.y =
        (0.32 + Math.sin(yaw) * 0.29 - (i === 0 ? 0.22 * intro.hover : 0)) * (1 - focus)
      const sink = i === 0 ? (1 - intro.stage) * 1.05 : (1 - outerReveal) * 1.15
      slot.shafts.position.y = slot.base.position.y =
        ((1 - weight) * (1.447 - 0.72 * Math.cos(yaw))) / scale + focus * weight * 0.3
      slot.base.position.y -= focus * focus * 2.6 + sink
      if (i > 0) slot.shafts.position.y -= sink
      slot.contact.position.y = 0.427 - focus * focus * 2.6 - (i === 0 ? sink : 0)
      slot.direct.position.y = 0.429 - focus * focus * 2.6 - (i === 0 ? sink : 0)
      slot.lift.visible = focus < 0.98 && slot.base.position.y > 0.02
      slot.lift.scale.y = Math.max(0.001, slot.base.position.y)
      slot.pivot.position.y = 0.433 + focus * weight * 0.28 + (i === 0 ? 0.88 * intro.hover : 0)
      slot.pivot.scale.setScalar(i === 0 ? 1 : 0.001 + 0.999 * outerReveal)
      slot.light.color.setRGB(0.076, 0.082, 0.08).lerp(acid, weight)
      if (leadIntro) {
        slot.light.color.multiplyScalar(0.55 + 0.45 * intro.lights + 0.55 * intro.pulse)
      }
    }
  }
}
