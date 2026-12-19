import { MotionBuffer } from '../world/MotionBuffer'
import * as T from 'three'
import { gsap } from 'gsap'
import { World } from '../world/World'
import { StudioController, type StudioMode } from '../world/StudioMode'
import { setSurfaceAnisotropy } from '../world/Surfaces'
import { setFootwearAnisotropy } from '../world/ProceduralFootwear'
import { setInsertAnisotropy } from '../world/InnerLayers'
import { CameraController } from '../controllers/CameraController'
import { applyColors, layers, materialsOf, recolor, separate } from '../controllers/ProductControls'
import { HotspotManager } from '../controllers/HotspotManager'
import { duration, motion, reduced } from './motion'
import { INTRO_DURATION, SETTLED_INTRO, sampleIntro, type IntroState } from './intro'
import {
  loadQuality,
  resolveQuality,
  saveQuality,
  type QualitySettings,
  type QualityTier,
} from './quality'
import { NEUTRAL_STRIDE, TURNTABLE_SPEED, sampleStride } from './motion3d'
import { recordTurntableClip, type ClipHandle } from './recorder'
import type { ResourceManager } from './ResourceManager'
import type { Hotspot, View, Layer, Product, Slot } from '../data/products'
import type { Orbit } from '../controllers/Orbit'

export interface TelemetrySnapshot {
  fps: number
  calls: number
  triangles: number
  textures: number
  geometries: number
  dpr: number
  tier: QualityTier
  shadows: boolean
}

export class Experience {
  world: World
  rig: CameraController
  renderer: T.WebGLRenderer
  pins: HotspotManager
  dirty = true
  amount = { focus: 0, intro: 1, spread: 0 }
  studio = new StudioController()
  private introActive = false
  private introState: IntroState = SETTLED_INTRO
  private cameraAnimation?: gsap.core.Timeline
  private observer: ResizeObserver
  private resources?: ResourceManager
  private disposed = false
  private stats = { fps: 0, calls: 0, triangles: 0, textures: 0, geometries: 0, assetTime: 0 }
  private buffer?: MotionBuffer
  private software = false
  private moving = false
  private lastDraw = 0
  private frames = 0
  private elapsed = 0
  private dpr = 1
  private quality: QualitySettings
  private orbit: Orbit
  private hydrateTimer?: number
  private spinActive = false
  private onSpinChange?: (on: boolean) => void
  private flexActive = false
  private flexPhase = 0
  private onFlexEnergy?: (pct: number) => void
  private activeClip?: ClipHandle
  private raycaster = new T.Raycaster()
  private pointer = new T.Vector2()
  private hitTarget = new T.Vector3()
  private anglesEl: HTMLElement | null

  get current() {
    this.world.ensure(this.orbit.current)
    return this.world.mounts[this.orbit.current]
  }

  redraw = () => {
    this.dirty = true
  }

  constructor(canvas: HTMLCanvasElement, pins: HTMLElement, orbit: Orbit) {
    const start = performance.now()
    this.orbit = orbit
    this.anglesEl = document.getElementById('angles')
    const ctx = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!ctx) throw Error('WebGL2 unavailable')
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      context: ctx,
      alpha: true,
      antialias: true,
    }))
    renderer.outputColorSpace = T.SRGBColorSpace
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.81
    renderer.shadowMap.type = T.PCFSoftShadowMap
    renderer.shadowMap.enabled = false

    const debug = ctx.getExtension('WEBGL_debug_renderer_info')
    const soft = debug && /swiftshader|llvmpipe/i.test(ctx.getParameter(debug.UNMASKED_RENDERER_WEBGL))
    this.software = !!soft
    if (soft) this.buffer = new MotionBuffer()
    if (soft) gsap.ticker.lagSmoothing(0)

    this.quality = resolveQuality(loadQuality(), {
      devicePixelRatio,
      hardwareConcurrency: navigator.hardwareConcurrency || 4,
      software: this.software,
      maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
    })
    this.dpr = this.quality.maxDpr
    this.applyAnisotropy(this.quality.anisotropy)

    // Eagerly build all 5 when reduced motion is on; otherwise build hero first and hydrate 1..4 progressively.
    this.world = new World(renderer, !!soft, this.quality.pmremSize, reduced.matches)
    this.rig = new CameraController(canvas, this.redraw, () => {
      if (this.spinActive) this.setSpin(false)
    })
    this.pins = new HotspotManager(pins)

    const resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h || (w === this.rig.width && h === this.rig.height)) return
      renderer.setPixelRatio(this.dpr)
      renderer.setSize(w, h, false)
      this.rig.resize(w, h)
      if (this.amount.focus === 1 && this.rig.controls.enabled)
        this.rig.matchProduct(...this.heights(this.current))
      else this.rig.layout(this.amount.focus, this.introState)
      this.redraw()
    }
    this.observer = new ResizeObserver(resize)
    this.observer.observe(canvas)
    resize()
    this.scheduleHydrate()
    this.stats.assetTime = Math.round(performance.now() - start)
    if (import.meta.env.DEV) Object.assign(window, { soleMetrics: this.stats })
  }

  private applyAnisotropy(level: number) {
    setSurfaceAnisotropy(level)
    setFootwearAnisotropy(level)
    setInsertAnisotropy(level)
  }

  private scheduleHydrate() {
    if (this.disposed) return
    const step = () => {
      if (this.disposed) return
      const more = this.world.ensureNext()
      this.applyAnisotropy(this.quality.anisotropy)
      this.redraw()
      if (more) this.hydrateTimer = window.setTimeout(step, 42)
    }
    if (this.world.mounts.some((s) => !s.ready)) {
      this.hydrateTimer = window.setTimeout(step, 55)
    }
  }

  getQuality(): QualityTier {
    return this.quality.tier
  }

  setQuality(tier: QualityTier) {
    saveQuality(tier)
    this.quality = resolveQuality(tier, {
      devicePixelRatio,
      hardwareConcurrency: navigator.hardwareConcurrency || 4,
      software: this.software,
      maxAnisotropy: this.renderer.capabilities.getMaxAnisotropy(),
    })
    this.dpr = this.quality.maxDpr
    this.renderer.setPixelRatio(this.dpr)
    this.applyAnisotropy(this.quality.anisotropy)
    this.syncShadowState()
    this.redraw()
  }

  getMetrics(): TelemetrySnapshot {
    return {
      fps: this.stats.fps,
      calls: this.stats.calls,
      triangles: this.stats.triangles,
      textures: this.stats.textures,
      geometries: this.stats.geometries,
      dpr: Number(this.dpr.toFixed(2)),
      tier: this.quality.tier,
      shadows: this.shadowsActive(),
    }
  }

  private shadowsActive() {
    return (
      !this.software &&
      this.quality.shadows &&
      this.amount.focus >= 0.92 &&
      this.studio.mode !== 'xray'
    )
  }

  private syncShadowState() {
    const on = this.shadowsActive()
    if (this.renderer.shadowMap.enabled !== on) {
      this.renderer.shadowMap.enabled = on
      this.renderer.shadowMap.needsUpdate = on
    }
    if (this.world.lights) {
      this.world.lights.key.castShadow = on
    }
  }

  setSpin(on: boolean, onChange?: (active: boolean) => void) {
    if (onChange) this.onSpinChange = onChange
    const next = on && this.amount.focus > 0.9 && !reduced.matches
    if (this.spinActive === next) return
    this.spinActive = next
    this.onSpinChange?.(next)
    this.redraw()
  }

  get spinning() {
    return this.spinActive
  }

  setFlex(on: boolean, onEnergy?: (pct: number) => void) {
    if (onEnergy) this.onFlexEnergy = onEnergy
    const next = on && this.amount.focus > 0.9 && this.amount.spread < 0.05
    this.flexActive = next
    if (!next) {
      this.flexPhase = 0
      this.applyFlexPose(this.current, NEUTRAL_STRIDE)
      this.onFlexEnergy?.(0)
    }
    this.redraw()
  }

  get flexing() {
    return this.flexActive
  }

  private applyFlexPose(slot: World['mounts'][number], sample = NEUTRAL_STRIDE) {
    if (!slot.ready) return
    slot.model.rotation.z = sample.pitch
    slot.model.position.y = sample.lift
    slot.model.scale.y = slot.model.scale.x * sample.squashY
    const root = slot.model.children[0]
    if (!root) return
    const mid = root.getObjectByName('Midsole')
    if (mid && this.amount.spread < 0.02) {
      mid.userData.origin ??= mid.position.clone()
      mid.position.y = (mid.userData.origin as T.Vector3).y + sample.midsoleCompress
    }
  }

  async upgrade(progress: HTMLElement, colors: number[]) {
    const pending = this.world.mounts.filter((slot) => slot.p.modelUrl)
    if (!pending.length) return
    const start = performance.now()
    const { ResourceManager } = await import('./ResourceManager')
    const resources = (this.resources = new ResourceManager(this.renderer))
    for (const slot of pending) {
      if (this.disposed) return
      try {
        const next = await resources.load(slot.p, (bytes, total) => {
          progress.textContent =
            'Loading ' + slot.p.name + (total ? ' ' + Math.round((100 * bytes) / total) + '%' : '')
        })
        if (this.disposed) return
        if ((this.amount.focus > 0 && slot === this.current) || this.introActive) {
          await new Promise<void>((resolve) => {
            const id = setInterval(() => {
              if ((!this.amount.focus && !this.introActive) || this.disposed) {
                clearInterval(id)
                resolve()
              }
            }, 300)
          })
        }
        if (this.disposed) return
        slot.pivot.remove(slot.model)
        slot.model.traverse((o) => {
          if (o instanceof T.Mesh) o.geometry.dispose()
        })
        materialsOf(slot.model).forEach((m) => m.dispose())
        slot.model = next
        slot.ready = true
        slot.pivot.add(next)
        recolor(slot, colors[this.world.mounts.indexOf(slot)], this.redraw, false)
      } catch {
        console.warn('Using built-in model for ' + slot.p.name)
      }
    }
    this.stats.assetTime = Math.round(performance.now() - start)
    progress.textContent = ''
  }

  hit(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(
      (2 * (e.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (e.clientY - rect.top)) / rect.height,
    )
    this.raycaster.setFromCamera(this.pointer, this.rig.camera)
    const targets: T.Object3D[] = []
    for (const s of this.world.mounts) {
      if (!s.group.visible) continue
      targets.push(s.pivot, s.base)
    }
    const hit = this.raycaster.intersectObjects(targets, true)[0]
    return hit ? this.world.mounts.findIndex((s) => s.group.getObjectById(hit.object.id)) : -1
  }

  layout = () => {
    const { focus, intro } = this.amount
    const state = (this.introState = this.introActive ? sampleIntro(intro) : SETTLED_INTRO)
    if (focus === 0 && this.introActive) separate(this.world.mounts[0], state.spread)
    this.world.pose(this.orbit.position, focus, state)
    this.studio.applyLighting(this.world, focus)
    this.syncShadowState()
    this.rig.layout(focus, state)
    this.redraw()
  }

  intro(done: () => void, onStep?: (state: IntroState) => void) {
    this.cameraAnimation?.kill()
    this.introActive = true
    this.amount.intro = 0
    this.layout()
    onStep?.(this.introState)
    this.draw(0)
    this.cameraAnimation = gsap
      .timeline({
        onUpdate: () => {
          this.layout()
          onStep?.(this.introState)
        },
        onComplete: () => {
          this.introActive = false
          this.amount.intro = 1
          this.introState = SETTLED_INTRO
          separate(this.world.mounts[0], 0)
          this.layout()
          onStep?.(SETTLED_INTRO)
          done()
        },
      })
      .to(this.amount, { intro: 1, duration: duration(INTRO_DURATION), ease: 'none' })
  }

  finish() {
    this.cameraAnimation?.progress(1)
  }

  transition(index: number, into: boolean, done: () => void) {
    this.cameraAnimation?.kill()
    this.activeClip?.cancel()
    this.activeClip = undefined
    this.setSpin(false)
    this.setFlex(false)
    if (this.introActive) {
      this.introActive = false
      this.amount.intro = 1
      this.introState = SETTLED_INTRO
      separate(this.world.mounts[0], 0)
    }
    if (!into) this.studio.reset(this.world, this.amount.spread)
    const slot = this.world.ensure(index)
    this.world.setAccentColor(slot.p.colorways[0].colors.accent)
    this.rig.enable(false)
    this.pins.clear()
    this.rig.expand(false)
    this.rig.configure(...this.heights(slot))
    this.orbit.select(index)
    if (reduced.matches) {
      this.orbit.position = this.orbit.target
      this.amount.focus = into ? 1 : 0
      this.layout()
      this.rig.captureExit(false)
      this.rig.enable(into)
      done()
      return
    }
    this.rig.captureExit(!into)
    const timeline = gsap.timeline({
      onUpdate: this.layout,
      onComplete: () => {
        this.layout()
        this.rig.captureExit(false)
        this.rig.enable(into)
        done()
      },
    })
    this.cameraAnimation = timeline
    if (into)
      timeline.to(this.orbit, {
        position: this.orbit.target,
        duration: duration(Math.min(0.7, Math.abs(this.orbit.position - this.orbit.target) * 0.42)),
        ease: motion.ease,
      })
    timeline.to(
      this.amount,
      {
        focus: into ? 1 : 0,
        duration: duration(into ? motion.focus : motion.return),
        ease: motion.ease,
      },
      into ? '>' : 0,
    )
  }

  color(index: number, variant: number) {
    const slot = this.world.ensure(index)
    this.studio.clearStyle(slot, this.amount.spread)
    recolor(slot, variant, this.redraw)
    const accent = slot.p.colorways[variant]?.colors.accent
    if (accent) {
      this.world.setAccentColor(accent)
      this.studio.applyLighting(this.world, this.amount.focus)
    }
  }

  customColor(index: number, palette: Record<Slot, string>, animate = true) {
    const slot = this.world.ensure(index)
    this.studio.clearStyle(slot, this.amount.spread)
    applyColors(slot, palette, this.redraw, animate)
    this.world.setAccentColor(palette.accent)
    this.studio.applyLighting(this.world, this.amount.focus)
  }

  setStudioMode(mode: StudioMode) {
    this.studio.apply(this.world, this.current, mode, this.amount.focus, this.amount.spread)
    this.syncShadowState()
    this.redraw()
  }

  private composeStudioFrame(
    ctx: CanvasRenderingContext2D,
    out: HTMLCanvasElement,
    product: Product,
    label: string,
  ) {
    const { renderer: r, world, rig } = this
    const pose = rig.angles()
    this.syncShadowState()
    world.inspection.update(
      this.amount.focus,
      pose.elevation,
      this.amount.spread,
      rig.center.z,
      this.current.p.explosion?.Outsole ?? 0,
      this.shadowsActive(),
    )
    r.render(world.scene, rig.camera)
    const src = r.domElement
    const dpr = rig.width > 0 ? src.width / rig.width : 1
    const cropW = Math.round((rig.mobile ? rig.width : rig.area.w) * dpr)
    const srcW = Math.max(1, Math.min(src.width, cropW || src.width))
    const mode = this.studio.mode
    const bg = ctx.createRadialGradient(
      out.width * 0.5,
      out.height * 0.44,
      out.width * 0.05,
      out.width * 0.5,
      out.height * 0.48,
      Math.max(out.width, out.height) * 0.72,
    )
    if (mode === 'daylight') {
      bg.addColorStop(0, '#f4f5f1')
      bg.addColorStop(0.6, '#dfe1dc')
      bg.addColorStop(1, '#c5c7c1')
    } else if (mode === 'clay') {
      bg.addColorStop(0, '#e3e2dc')
      bg.addColorStop(0.58, '#cccac3')
      bg.addColorStop(1, '#b5b4ad')
    } else if (mode === 'xray') {
      bg.addColorStop(0, '#182b3a')
      bg.addColorStop(0.55, '#0c141c')
      bg.addColorStop(1, '#06090c')
    } else {
      bg.addColorStop(0, '#3c3d3f')
      bg.addColorStop(0.57, '#171819')
      bg.addColorStop(1, '#0a0a0a')
    }
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, out.width, out.height)
    ctx.drawImage(src, 0, 0, srcW, src.height, 0, 0, out.width, out.height)
    const scale = Math.max(0.8, out.width / 1280)
    const pad = Math.round(32 * scale)
    const lightText = mode === 'daylight' || mode === 'clay'
    ctx.fillStyle = lightText ? '#141517' : '#edede8'
    ctx.font = `700 ${Math.round(18 * scale)}px monospace`
    ctx.fillText(`NASOLE.®  //  ${product.name.toUpperCase()}`, pad, out.height - Math.round(44 * scale))
    ctx.fillStyle = lightText ? '#4d6600' : '#d0ff00'
    ctx.font = `500 ${Math.round(13 * scale)}px monospace`
    ctx.fillText(`${label.toUpperCase()}  ·  ${pose.text}`, pad, out.height - Math.round(22 * scale))
  }

  captureSnapshot(product: Product, label: string) {
    const src = this.renderer.domElement
    const dpr = this.rig.width > 0 ? src.width / this.rig.width : 1
    const cropW = Math.round((this.rig.mobile ? this.rig.width : this.rig.area.w) * dpr)
    const out = document.createElement('canvas')
    out.width = Math.max(1, Math.min(src.width, cropW || src.width))
    out.height = src.height
    const c = out.getContext('2d')
    if (!c) return ''
    this.composeStudioFrame(c, out, product, label)
    return out.toDataURL('image/png')
  }

  recordClip(
    product: Product,
    label: string,
    onProgress: (pct: number) => void,
    onDone: (ok: boolean, reason?: string) => void,
  ) {
    if (this.activeClip) {
      this.activeClip.cancel()
      this.activeClip = undefined
      return false
    }
    const wasSpinning = this.spinActive
    this.setSpin(false)
    const src = this.renderer.domElement
    const dpr = this.rig.width > 0 ? src.width / this.rig.width : 1
    const cropW = Math.round((this.rig.mobile ? this.rig.width : this.rig.area.w) * dpr)
    const w = Math.max(480, Math.min(960, cropW || src.width))
    const h = Math.round((w * src.height) / Math.max(1, cropW || src.width))
    let prevProgress = 0
    this.activeClip = recordTurntableClip({
      width: w,
      height: h,
      filename: `nasole-${product.slug}-${this.studio.mode}-360.webm`,
      renderStep: (progress, ctx, out) => {
        const stepAngle = (progress - prevProgress) * Math.PI * 2
        prevProgress = progress
        if (stepAngle > 0) this.rig.spin(stepAngle)
        this.composeStudioFrame(ctx, out, product, `${label} · 360°`)
      },
      onProgress,
      onDone: (ok, reason) => {
        this.activeClip = undefined
        if (wasSpinning) this.setSpin(true)
        this.redraw()
        onDone(ok, reason)
      },
    })
    return true
  }

  private heights(slot: World['mounts'][number]): [number, number] {
    const height = slot.model.userData.height,
      offsets = slot.p.explosion
    return [height, height + (offsets ? offsets.Upper - offsets.Outsole : 0)]
  }

  layerNames(i: number) {
    return layers(this.world.ensure(i)).map((o) => o.name as Layer)
  }

  compare(index: number, exploded: boolean) {
    this.setFlex(false)
    const progress = this.amount.spread
    this.pins.clear()
    this.spread(0)
    this.orbit.select(index, true)
    const slot = this.world.ensure(index)
    this.world.setAccentColor(slot.p.colorways[0].colors.accent)
    this.world.pose(this.orbit.position, 1)
    this.world.scene.updateMatrixWorld(true)
    this.rig.expand(exploded)
    this.rig.matchProduct(...this.heights(slot))
    this.spread(exploded ? progress || 1 : 0)
    this.studio.apply(this.world, slot, this.studio.mode, 1, this.amount.spread)
    this.syncShadowState()
    this.redraw()
  }

  explode(open: boolean, changed: (v: number) => void, choose: (layer: Layer) => void) {
    if (open) this.setFlex(false)
    this.pins.clear()
    this.rig.expand(open)
    const slot = this.current
    if (open) this.pins.labels(slot, choose)
    this.rig.look(open ? 'EXPLODED_VIEW' : 'PRODUCT_FOCUS', slot.p)
    gsap.killTweensOf(this.amount, 'spread')
    gsap.to(this.amount, {
      spread: open ? 1 : 0,
      duration: duration(0.82),
      ease: motion.ease,
      onUpdate: () => {
        separate(slot, this.amount.spread)
        this.studio.keepInsertsVisible(slot)
        changed(this.amount.spread)
        this.redraw()
      },
    })
  }

  pickLayer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(
      (2 * (e.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (e.clientY - rect.top)) / rect.height,
    )
    this.raycaster.setFromCamera(this.pointer, this.rig.camera)
    const groups = layers(this.current).filter((o) => o.visible)
    const hit = this.raycaster.intersectObjects(groups, true)[0]
    return hit
      ? (groups.find((o) => o.getObjectById(hit.object.id))?.name as Layer | undefined)
      : undefined
  }

  spread(value: number) {
    if (value > 0.02 && this.flexActive) this.setFlex(false)
    gsap.killTweensOf(this.amount, 'spread')
    this.amount.spread = value
    separate(this.current, value)
    this.studio.keepInsertsVisible(this.current)
    this.redraw()
  }

  view(view: View | 'PRODUCT_FOCUS' | 'EXPLODED_VIEW') {
    this.rig.look(view, this.current.p)
  }

  detail(spot: Hotspot) {
    this.hitTarget.set(...(spot.target ?? spot.position))
    this.current.pivot.localToWorld(this.hitTarget)
    this.rig.look('HOTSPOT_FOCUS', this.current.p, this.hitTarget, spot.camera)
  }

  draw(dt: number) {
    const clampedDt = Math.min(0.05, Math.max(0, dt || 0))
    if (this.spinActive && this.amount.focus >= 0.99 && this.rig.controls.enabled && !this.activeClip) {
      this.rig.spin(TURNTABLE_SPEED * (clampedDt || 1 / 60))
    }
    if (this.flexActive && this.amount.focus >= 0.99 && this.amount.spread < 0.05) {
      this.flexPhase = (this.flexPhase + (clampedDt || 1 / 60) * 0.72) % 1
      const sample = sampleStride(this.flexPhase)
      this.applyFlexPose(this.current, sample)
      this.onFlexEnergy?.(sample.energyPct)
      this.dirty = true
    }
    this.rig.tick()
    if (this.disposed) return
    if (this.software) {
      const motionActive =
        this.orbit.dragging ||
        this.orbit.position !== this.orbit.target ||
        !!this.cameraAnimation?.isActive()
      if (motionActive !== this.moving) {
        this.moving = motionActive
        this.renderer.setPixelRatio(this.moving ? 0.52 : this.quality.maxDpr)
        this.dirty = true
      }
    }
    if (!this.dirty) return
    const now = performance.now()
    if (!this.lastDraw || now - this.lastDraw > 1500) {
      this.elapsed = 0
      this.frames = 0
    } else dt = (now - this.lastDraw) / 1000
    this.lastDraw = now
    const { renderer: r, world, rig } = this
    const pose = rig.angles()
    if (this.amount.focus > 0 && this.anglesEl) this.anglesEl.textContent = pose.text
    world.inspection.update(
      this.amount.focus,
      pose.elevation,
      this.amount.spread,
      rig.center.z,
      this.current.p.explosion?.Outsole ?? 0,
      this.shadowsActive(),
    )
    if (this.buffer && this.moving) this.buffer.render(r, world.scene, rig.camera)
    else r.render(world.scene, rig.camera)
    this.pins.update(this.current, rig)
    this.dirty = false
    const { render, memory } = r.info
    Object.assign(this.stats, {
      calls: render.calls,
      triangles: render.triangles,
      textures: memory.textures,
      geometries: memory.geometries,
    })
    this.elapsed += dt
    this.frames++
    if (this.elapsed >= 1 && this.frames > 3) {
      const rate = (this.stats.fps = Math.round(this.frames / this.elapsed))
      if (!this.software && this.quality.adaptive) {
        const next = T.MathUtils.clamp(
          this.dpr + (rate < 30 ? -0.2 : rate > 55 ? 0.1 : 0),
          this.quality.minDpr,
          this.quality.maxDpr,
        )
        if (Math.abs(this.dpr - next) > 0.01) {
          this.dpr = next
          r.setPixelRatio(next)
          this.redraw()
        }
      }
      this.frames = 0
      this.elapsed = 0
    }
  }

  dispose() {
    this.disposed = true
    if (this.hydrateTimer) window.clearTimeout(this.hydrateTimer)
    this.activeClip?.cancel()
    this.cameraAnimation?.kill()
    gsap.killTweensOf(this.amount)
    this.observer.disconnect()
    this.rig.dispose()
    this.pins.clear()
    this.resources?.dispose()
    this.buffer?.dispose()
    this.world.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    for (const m of materialsOf(this.world.scene)) {
      for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose()
      m.dispose()
    }
    this.world.disposeEnvs()
    this.world.inspection.dispose()
    this.renderer.dispose()
  }
}
