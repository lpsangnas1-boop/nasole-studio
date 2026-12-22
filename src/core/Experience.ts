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
import { RESTING_STORY, type StoryState } from './story'
import { INTRO_DURATION, SETTLED_INTRO, sampleIntro, type IntroState } from './intro'
import {
  loadQuality,
  resolveQuality,
  saveQuality,
  type QualitySettings,
  type QualityTier,
} from './quality'
import {
  LAYER_CLOSE_SEC,
  LAYER_OPEN_SEC,
  NEUTRAL_STRIDE,
  TURNTABLE_SPEED,
  blendStride,
  layerTravel,
  sampleStride,
} from './motion3d'
import { recordTurntableClip, type ClipHandle } from './recorder'
import { FrameMeter } from './frameMeter'
import { ShaderWarmup } from './ShaderWarmup'
import { LOAD_CENTERS, shoeEffects } from '../world/ShoeEffects'
import type { ResourceManager } from './ResourceManager'
import type { Hotspot, View, Layer, Product, Slot } from '../data/products'
import type { Orbit } from '../controllers/Orbit'

const _white = new T.Color(0xffffff)
const _load = new T.Color(0xb8ff2e)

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
  private story: StoryState = RESTING_STORY
  private scrolling = false
  /** The shoe that the story has posed. */
  private told?: World['mounts'][number]
  private chooseLayer: (layer: Layer) => void = () => {}
  private cameraAnimation?: gsap.core.Timeline
  private observer: ResizeObserver
  private resources?: ResourceManager
  private disposed = false
  private stats = { fps: 0, calls: 0, triangles: 0, textures: 0, geometries: 0, assetTime: 0 }
  private buffer?: MotionBuffer
  private software = false
  private moving = false
  private meter = new FrameMeter()
  private ambient = 0
  private lit = 0
  private pulse = { value: 1 }
  private dpr = 1
  private quality: QualitySettings
  private orbit: Orbit
  private hydrateTimer?: number
  private warmup: ShaderWarmup
  private shadowStale = true
  private spinActive = false
  private onSpinChange?: (on: boolean) => void
  private flexActive = false
  private flexPhase = 0
  private flexLevel = 0
  private stride = NEUTRAL_STRIDE
  private fractions: number[] = []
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

  /** How far the shoe has left the showroom, in the inspector or in the story. */
  private get presence() {
    return Math.max(this.amount.focus, this.story.enter)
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
    renderer.toneMappingExposure = 0.87
    renderer.shadowMap.type = T.PCFShadowMap
    // Redrawn only when something other than the camera has moved.
    renderer.shadowMap.autoUpdate = false
    // Reading the logs waits for the compiler, which defeats compiling in the background.
    renderer.debug.checkShaderErrors = import.meta.env.DEV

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
    this.warmup = new ShaderWarmup(renderer, this.world.scene, this.rig.camera)
    this.syncShadowState()

    const resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h || (w === this.rig.width && h === this.rig.height)) return
      renderer.setPixelRatio(this.dpr)
      renderer.setSize(w, h, false)
      this.rig.resize(w, h)
      if (this.amount.focus === 1 && this.rig.controls.enabled)
        this.rig.matchProduct(...this.heights(this.current))
      else this.rig.layout(this.amount.focus, this.introState, this.story)
      this.redraw()
    }
    this.observer = new ResizeObserver(resize)
    this.observer.observe(canvas)
    resize()
    if (soft) this.scheduleHydrate()
    this.stats.assetTime = Math.round(performance.now() - start)
    if (import.meta.env.DEV) Object.assign(window, { soleMetrics: this.stats })
  }

  /** Build the remaining shoes and compile the showroom, so that the intro runs without stalls. */
  async prepare() {
    if (this.software) return
    this.warmup.start()
    do {
      await new Promise((resolve) => setTimeout(resolve))
      if (this.disposed) return
    } while (this.world.ensureNext())
    this.applyAnisotropy(this.quality.anisotropy)
    this.shadowStale = true
    this.warmup.start()
    await this.warmup.finish()
    if (this.disposed) return
    // Some drivers finish a program only when it first draws. Do that before the intro too.
    // Part the lead shoe for this one frame, so that its inner layers are drawn as well.
    const lead = this.world.mounts[0]
    separate(lead, 0.5)
    this.renderer.shadowMap.needsUpdate = true
    this.renderer.render(this.world.scene, this.rig.camera)
    separate(lead, 0)
    this.hydrateTimer = window.setTimeout(this.warmHologram, 500)
  }

  /** Compile the X-ray while the showroom is at rest. All shoes share its programs. */
  private warmHologram = () => {
    if (this.disposed) return
    if (this.introActive || this.cameraAnimation?.isActive() || this.orbit.dragging) {
      this.hydrateTimer = window.setTimeout(this.warmHologram, 300)
      return
    }
    shoeEffects(this.world.mounts[0].model)?.prewarmHologram(() =>
      this.warmup.start(this.world.mounts[0].pivot),
    )
    this.redraw()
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
    this.shadowStale = true
    this.syncShadowState()
    this.syncAtmosphere()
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
      !this.software && this.quality.shadows && !(this.presence > 0 && this.studio.mode === 'xray')
    )
  }

  private get livelyShowroom() {
    return this.quality.effects && this.presence < 0.5
  }

  private syncAtmosphere() {
    const { stage, lights, pulse } = this.introState
    const ring = this.pulse.value < 1 ? Math.sin(Math.PI * this.pulse.value) : 0
    const level = this.quality.effects
      ? stage * lights * (1 - T.MathUtils.smoothstep(this.presence, 0, 0.45))
      : 0
    const buffer = this.renderer.domElement
    this.world.atmosphere?.set(level, Math.max(ring, pulse), buffer.height, this.introState.wave)
  }

  // Run light around the ring of the shoe that has just come to the front.
  private lightRing(index: number) {
    if (this.lit === index) return
    this.world.mounts[this.lit].run.value = 1
    this.lit = index
    gsap.killTweensOf(this.pulse)
    this.pulse.value = 1
    if (reduced.matches || this.software || !this.livelyShowroom) return
    const { run } = this.world.mounts[index]
    run.value = this.pulse.value = 0
    gsap.to(this.pulse, {
      value: 1,
      duration: 0.95,
      ease: 'power2.out',
      onUpdate: () => {
        run.value = this.pulse.value
        this.syncAtmosphere()
        this.redraw()
      },
    })
  }

  private syncShadowState() {
    // Shadows stay on in every view. Switching them would need another set of shaders.
    const on = !this.software && this.quality.shadows
    this.renderer.shadowMap.enabled = on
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
    // From a separated shoe this waits for the layers to close. See updateFlex.
    this.flexActive = on && this.amount.focus > 0.9
    if (!this.flexActive) this.onFlexEnergy?.(0)
    this.redraw()
  }

  /** Stop at once, before another shoe becomes current. */
  private haltFlex() {
    this.setFlex(false)
    this.flexLevel = this.flexPhase = 0
    this.applyFlexPose(this.current, NEUTRAL_STRIDE)
  }

  private updateFlex(dt: number) {
    const wanted = this.flexActive && this.amount.focus >= 0.99 && this.amount.spread < 0.05 ? 1 : 0
    if (!wanted && !this.flexLevel) return
    if (reduced.matches) {
      // Show one loaded midstance pose instead of a loop.
      if (this.flexLevel === wanted) return
      this.flexLevel = wanted
      this.flexPhase = 0.4
    } else {
      if (!this.flexLevel) this.flexPhase = 0.92
      const step = (dt || 1 / 60) / 0.3
      this.flexLevel = T.MathUtils.clamp(this.flexLevel + (wanted ? step : -step), 0, 1)
      this.flexPhase = (this.flexPhase + (dt || 1 / 60) * 0.62) % 1
    }
    const sample = blendStride(sampleStride(this.flexPhase), this.flexLevel)
    this.applyFlexPose(this.current, sample)
    if (this.flexActive) this.onFlexEnergy?.(Math.round(sample.energyPct))
    this.dirty = true
  }

  get flexing() {
    return this.flexActive
  }

  private applyFlexPose(slot: World['mounts'][number], sample = NEUTRAL_STRIDE) {
    if (!slot.ready) return
    this.shadowStale = true
    this.stride = sample
    const effects = shoeEffects(slot.model)
    if (effects) {
      // The shader compresses and bends the shoe. The body only rocks on its heel and lifts.
      const tilt = 0.15 * sample.rock
      effects.flex(sample)
      slot.model.rotation.z = -tilt
      slot.model.position.y = 1.42 * slot.model.scale.x * Math.sin(tilt) + 0.17 * sample.flight
      return
    }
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
    this.shadowStale = true
    const { focus, intro } = this.amount
    const state = (this.introState = this.introActive ? sampleIntro(intro) : SETTLED_INTRO)
    if (focus === 0 && this.introActive) {
      const lead = this.world.mounts[0]
      separate(lead, state.spread)
      // Edge light draws the layers out of the dark, and a scan runs to the heel before lock-in.
      shoeEffects(lead.model)?.setGlow(
        0.5 * Math.min(1, state.spread * 1.4) + 1.5 * state.pulse,
        Math.min(1, state.spread * 1.6),
        -1.9 + 3.8 * (state.progress / 0.6),
      )
    }
    this.poseStory()
    this.world.pose(this.orbit.position, this.presence, state)
    this.studio.applyLighting(this.world, this.presence)
    this.syncShadowState()
    this.lightRing(this.orbit.current)
    this.syncAtmosphere()
    this.rig.layout(focus, state, this.story)
    this.redraw()
  }

  /** Show one moment of the scroll story. Choosing a labeled layer calls back. */
  setStory(state: StoryState, choose: (layer: Layer) => void) {
    this.chooseLayer = choose
    const same = (Object.keys(state) as (keyof StoryState)[]).every((k) => state[k] === this.story[k])
    this.scrolling = !same
    if (same && (!this.told || this.told === this.current)) return
    this.story = state
    this.layout()
  }

  /** Apply layers, X-ray and stride. They ease back to a whole shoe as the inspector opens. */
  private poseStory() {
    const { story } = this
    const keep = 1 - this.amount.focus
    const slot = this.current
    if (this.told && (this.told !== slot || !story.enter || !keep)) this.endStory()
    if (!story.enter || !keep) return
    if (this.told !== slot) {
      this.told = slot
      this.rig.configure(...this.heights(slot))
    }
    const spread = story.spread * keep
    if (spread !== this.amount.spread) {
      this.amount.spread = spread
      this.fractions = separate(slot, spread)
    }
    shoeEffects(slot.model)?.setGlow(0.4 * spread, spread)
    const mode = story.xray && keep === 1 ? 'xray' : 'dark'
    if (mode !== this.studio.mode)
      this.studio.apply(this.world, slot, mode, story.enter, spread, this.redraw)
    const level = story.stride * keep
    if (level || this.stride !== NEUTRAL_STRIDE)
      this.applyFlexPose(
        slot,
        level ? blendStride(sampleStride(story.phase), level) : NEUTRAL_STRIDE,
      )
    const labels = story.spread > 0.8 && keep === 1
    if (labels && this.pins.empty) this.pins.labels(slot, (layer) => this.chooseLayer(layer))
    else if (!labels && !this.pins.empty) this.pins.clear()
  }

  private endStory() {
    const slot = this.told
    if (!slot) return
    this.told = undefined
    this.pins.clear()
    this.amount.spread = 0
    this.fractions = separate(slot, 0)
    shoeEffects(slot.model)?.setGlow(0, 0)
    this.applyFlexPose(slot, NEUTRAL_STRIDE)
    if (this.studio.mode !== 'dark') this.studio.reset(this.world)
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
          this.closeIntro()
          this.layout()
          onStep?.(SETTLED_INTRO)
          done()
        },
      })
      .to(this.amount, { intro: 1, duration: duration(INTRO_DURATION), ease: 'none' })
  }

  private closeIntro() {
    const lead = this.world.mounts[0]
    separate(lead, 0)
    shoeEffects(lead.model)?.setGlow(0, 0)
  }

  finish() {
    this.cameraAnimation?.progress(1)
  }

  /** Open or leave the inspector. The camera starts from or returns to the given story moment. */
  transition(index: number, into: boolean, done: () => void, story?: StoryState) {
    this.cameraAnimation?.kill()
    this.activeClip?.cancel()
    this.activeClip = undefined
    this.setSpin(false)
    this.haltFlex()
    if (this.introActive) {
      this.introActive = false
      this.amount.intro = 1
      this.introState = SETTLED_INTRO
      this.closeIntro()
    }
    if (!into) this.studio.reset(this.world, this.amount.spread)
    this.story = story ?? RESTING_STORY
    if (!this.story.enter) this.endStory()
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
      this.settle(into)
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
        this.settle(into)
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

  /** The inspector poses the shoe itself, so nothing of the story may remain under it. */
  private settle(into: boolean) {
    if (!into) return
    this.endStory()
    this.story = RESTING_STORY
  }

  color(index: number, variant: number) {
    const slot = this.world.ensure(index)
    this.studio.clearStyle(slot, this.amount.spread)
    recolor(slot, variant, this.redraw)
    const accent = slot.p.colorways[variant]?.colors.accent
    if (accent) {
      this.world.setAccentColor(accent)
      this.studio.applyLighting(this.world, this.presence)
    }
  }

  customColor(index: number, palette: Record<Slot, string>, animate = true) {
    const slot = this.world.ensure(index)
    this.studio.clearStyle(slot, this.amount.spread)
    applyColors(slot, palette, this.redraw, animate)
    this.world.setAccentColor(palette.accent)
    this.studio.applyLighting(this.world, this.presence)
  }

  setStudioMode(mode: StudioMode) {
    this.studio.apply(this.world, this.current, mode, this.amount.focus, this.amount.spread, this.redraw)
    this.syncShadowState()
    this.redraw()
  }

  private composeStudioFrame(
    ctx: CanvasRenderingContext2D,
    out: HTMLCanvasElement,
    product: Product,
    label: string,
  ) {
    const { renderer: r, rig } = this
    const pose = rig.angles()
    this.syncShadowState()
    this.renderScene(0, pose)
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
    this.haltFlex()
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
    this.studio.apply(this.world, slot, this.studio.mode, 1, this.amount.spread, this.redraw)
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
    const effects = shoeEffects(slot.model)
    const target = open ? 1 : 0
    const from = [...this.fractions]
    effects?.flare(open ? 0.95 : 0.4, open, this.redraw)
    const { redraw } = this
    const move = (time: number) => {
      const count = layers(slot).length
      this.fractions = separate(
        slot,
        time >= 1
          ? target
          : Array.from({ length: count }, (_, i) => {
              const start = from[i] ?? 1 - target
              return start + (target - start) * layerTravel(time, i, count, open)
            }),
      )
      this.studio.keepInsertsVisible(slot)
      this.shadowStale = true
      changed(this.amount.spread)
      redraw()
    }
    gsap.to(this.amount, {
      spread: target,
      duration: duration(open ? LAYER_OPEN_SEC : LAYER_CLOSE_SEC),
      ease: open ? 'power2.out' : 'power2.in',
      // The slider follows the eased value. Each layer keeps its own timing.
      onUpdate(this: gsap.core.Tween) {
        move(reduced.matches ? 1 : this.progress())
      },
      onComplete: () => {
        if (!open) effects?.flare(1.5, false, redraw)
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
    this.fractions = separate(this.current, value)
    shoeEffects(this.current.model)?.setGlow(value > 0.05 ? 0.22 : 0, value > 0.05 ? 1 : 0)
    this.studio.keepInsertsVisible(this.current)
    this.shadowStale = true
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
    const rate = this.meter.tick(dt)
    if (rate !== undefined) this.adapt(rate)
    this.animateAmbient(clampedDt)
    if (this.spinActive && this.amount.focus >= 0.99 && this.rig.controls.enabled && !this.activeClip) {
      this.rig.spin(TURNTABLE_SPEED * (clampedDt || 1 / 60))
    }
    this.updateFlex(clampedDt)
    this.rig.tick()
    if (this.disposed) return
    if (this.software) {
      const motionActive =
        this.orbit.dragging ||
        this.orbit.position !== this.orbit.target ||
        !!this.cameraAnimation?.isActive() ||
        this.scrolling
      if (motionActive !== this.moving) {
        this.moving = motionActive
        this.renderer.setPixelRatio(this.moving ? 0.52 : this.quality.maxDpr)
        this.dirty = true
      }
    }
    if (!this.dirty) return
    this.dirty = false
    const { renderer: r, world, rig } = this
    const pose = rig.angles()
    if (this.amount.focus > 0 && this.anglesEl) this.anglesEl.textContent = pose.text
    this.renderScene(clampedDt, pose)
    this.pins.update(this.current, rig, this.told ? rig.storyArea : rig.area)
    this.meter.drawn()
    const { render, memory } = r.info
    Object.assign(this.stats, {
      calls: render.calls + (world.mirror?.cost.calls ?? 0),
      triangles: render.triangles + (world.mirror?.cost.triangles ?? 0),
      textures: memory.textures,
      geometries: memory.geometries,
    })
  }

  private renderScene(dt: number, pose: { azimuth: number; elevation: number }) {
    const { renderer: r, world, rig } = this
    const { spread } = this.amount
    const focus = this.presence
    world.inspection.update(
      focus,
      pose.elevation,
      spread,
      rig.center.z,
      this.current.p.explosion?.Outsole ?? 0,
      this.shadowsActive(),
    )
    world.aimLights(pose.azimuth, pose.elevation, focus)
    this.syncSweepGlow()
    const inspecting = focus > 0.5
    let gloss = 0
    if (this.quality.effects && !this.introActive) {
      const offset = Math.abs(this.orbit.position - Math.round(this.orbit.position))
      gloss = inspecting
        ? world.inspection.gloss
        : (1 - T.MathUtils.smoothstep(focus, 0, 0.3)) * (1 - T.MathUtils.smoothstep(offset, 0.02, 0.3))
    }
    world.mirror?.update(
      r,
      rig.camera,
      this.orbit.current,
      gloss,
      dt,
      this.redraw,
      inspecting ? world.inspection : undefined,
    )
    if (world.lights) {
      // Fade while two shoes trade places, since only the one in front has shadows.
      const turning = Math.abs(this.orbit.position - Math.round(this.orbit.position))
      world.lights.key.shadow.intensity = this.shadowsActive()
        ? 0.86 * (1 - T.MathUtils.smoothstep(turning, 0.05, 0.4))
        : 0
    }
    // The reflection sees only one shoe, so leave the shadow pass to the main view.
    r.shadowMap.needsUpdate = this.shadowStale
    this.shadowStale = false
    if (this.buffer && this.moving) this.buffer.render(r, world.scene, rig.camera)
    else r.render(world.scene, rig.camera)
  }

  private adapt(rate: number) {
    this.stats.fps = rate
    if (this.software || !this.quality.adaptive) return
    const { minDpr, maxDpr } = this.quality
    const step = rate < 30 ? -0.2 : rate > 55 ? 0.1 : 0
    // The maximum drops below the usual minimum on displays under 0.85x, as when zoomed out.
    const next = T.MathUtils.clamp(this.dpr + step, Math.min(minDpr, maxDpr), maxDpr)
    if (Math.abs(this.dpr - next) <= 0.01) return
    this.dpr = next
    this.renderer.setPixelRatio(next)
    this.syncAtmosphere()
    this.redraw()
  }

  // Continuous motion: dust in the showroom at up to 30 fps, and the scan that runs
  // through an X-ray or separated shoe.
  private animateAmbient(dt: number) {
    if (this.quality.effects && this.presence > 0) {
      if (shoeEffects(this.current.model)?.tick(dt)) this.redraw()
    }
    if (!this.livelyShowroom || reduced.matches || !this.world.atmosphere?.visible) return
    this.ambient += dt
    if (this.ambient < 1 / 31) return
    this.world.atmosphere.advance(this.ambient)
    this.ambient = 0
    this.redraw()
  }

  private syncSweepGlow() {
    const slot = this.current
    const sweep = shoeEffects(slot.model)?.front
    const root = slot.model.children[0]
    if (!sweep || !root) return this.world.inspection.glow(0, 0, _white)
    const place = (x: number) => (x + root.position.x) * slot.model.scale.x
    if (sweep.strength > 0) {
      const strength = 0.5 * sweep.strength * (1 - this.amount.spread)
      return this.world.inspection.glow(place(sweep.x), strength, sweep.color)
    }
    // During a stride the pool follows the center of pressure.
    const loads = [this.stride.heel, this.stride.mid, this.stride.fore]
    const total = loads[0] + loads[1] + loads[2]
    const center = loads.reduce((sum, load, i) => sum + load * LOAD_CENTERS[i], 0) / (total || 1)
    this.world.inspection.glow(place(center), 0.42 * Math.min(1, total), _load)
  }

  dispose() {
    this.disposed = true
    this.warmup.stop()
    if (this.hydrateTimer) window.clearTimeout(this.hydrateTimer)
    this.activeClip?.cancel()
    this.cameraAnimation?.kill()
    gsap.killTweensOf(this.amount)
    gsap.killTweensOf(this.pulse)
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
