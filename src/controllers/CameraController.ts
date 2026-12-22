import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { gsap } from 'gsap'
import { duration, motion, reduced } from '../core/motion'
import { SETTLED_INTRO, type IntroState } from '../core/intro'
import { RESTING_STORY, type StoryState } from '../core/story'
import type { View, Vec, Product } from '../data/products'
import { radius } from '../world/World'

const presets: Record<View, Vec> = {
  Lateral: [0, 0.02, 1],
  Medial: [0, 0.02, -1],
  Front: [-1, 0.04, 0],
  Heel: [1, 0.04, 0],
  Top: [0, 1, 0.0005],
  Outsole: [0, -1, 0.0005],
}
const dir = new T.Vector3(-0.32, 0.235, 1).normalize()
const focusZ = radius + 0.88

// Pre-allocated scratch math objects for zero-GC per-frame updates.
const _vec = new T.Vector3()
const _delta = new T.Vector3()
const _dir = new T.Vector3()
const _center = new T.Vector3()
const _showTarget = new T.Vector3(0, 0.43, radius)
const _showPos = new T.Vector3(0, 1.87, radius + 4.31)
const _startTarget = new T.Vector3()
const _startPos = new T.Vector3()
const _macroTarget = new T.Vector3()
const _macroPos = new T.Vector3()
const _sph = new T.Spherical()

export class CameraController {
  camera = new T.PerspectiveCamera(38, 1, 0.025, 60)
  controls: OrbitControls
  width = 1
  height = 1
  productHeight = 1
  private tween?: gsap.core.Tween
  private exit?: { target: T.Vector3; angle: T.Spherical }
  private request: () => void

  captureExit(returning: boolean) {
    this.exit = returning
      ? {
          target: this.controls.target.clone(),
          angle: new T.Spherical().setFromVector3(
            this.camera.position.clone().sub(this.controls.target),
          ),
        }
      : undefined
  }

  constructor(canvas: HTMLCanvasElement, request: () => void, onInteract?: () => void) {
    this.request = request
    const controls = (this.controls = new OrbitControls(this.camera, canvas))
    controls.enabled = false
    controls.enableDamping = true
    controls.dampingFactor = 0.12
    controls.enablePan = false
    controls.enableZoom = true
    controls.zoomSpeed = 0.7
    controls.addEventListener('change', request)
    controls.addEventListener('start', () => {
      this.tween?.kill()
      onInteract?.()
      request()
    })
    canvas.style.touchAction = 'pan-y'
  }

  get mobile() {
    return matchMedia(
      '(max-width:800px) and (min-height:561px), (max-width:800px) and (orientation:portrait)',
    ).matches
  }

  area = { w: 1, h: 1, x: 0.5, y: 0.5 }
  /** The part of the screen beside the story text. Here w is the right edge, as in area. */
  storyArea = { left: 0, w: 1, h: 1, x: 0.5, y: 0.5 }
  private extended = false
  private heightExtended = 0

  get span() {
    return Math.max(2.54, this.productHeight + 1.01, (4.22 * this.area.h) / this.area.w)
  }

  get distance() {
    return 4.85
  }

  get fit() {
    const span = this.extended
      ? Math.max(this.heightExtended * 1.28 + 0.15, (4.78 * this.area.h) / this.area.w)
      : this.span
    return (this.distance * span) / this.span
  }

  get center() {
    return _center.set(0, 1.013 + this.productHeight * 0.48 + (this.extended ? 0.075 : 0), focusZ)
  }

  configure(productHeight: number, extendedHeight: number) {
    this.productHeight = productHeight
    this.heightExtended = extendedHeight
    this.resize(this.width, this.height)
  }

  expand(on: boolean) {
    this.extended = on
    this.controls.minDistance = this.fit * (on ? 0.95 : 0.56)
    this.controls.maxDistance = this.fit * 1.82
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.camera.aspect = width / height
    const box = (id: string) => document.getElementById(id)!.getBoundingClientRect()
    const panel = box('details'),
      tools = box('worktop'),
      hud = box('hud'),
      compare = box('compare')
    const w = this.mobile ? width : panel.left || width * 0.66
    const top = Math.max(0, (this.mobile ? compare : tools).bottom) + 6
    const angles = box('angles')
    const bottom = (angles.top > top ? angles.top : hud.top || height) - 6
    this.area = { x: w / 2, y: (top + bottom) / 2, w, h: Math.max(60, bottom - top) }
    this.expand(this.extended)
  }

  matchProduct(height: number, extendedHeight: number) {
    _delta.copy(this.camera.position).sub(this.controls.target)
    this.tween?.kill()
    this.configure(height, extendedHeight)
    this.frame(this.area.x, this.area.y, (this.span * this.height) / this.area.h, this.distance)
    const c = this.center
    this.controls.target.copy(c)
    this.camera.position.copy(c).add(_delta.setLength(this.fit))
    this.camera.lookAt(c)
    this.request()
  }

  rotate(dx: number, dy: number) {
    this.tween?.kill()
    const { camera, controls } = this
    _delta.copy(camera.position).sub(controls.target)
    _sph.setFromVector3(_delta)
    _sph.theta += T.MathUtils.degToRad(dx)
    _sph.phi = T.MathUtils.clamp(_sph.phi + T.MathUtils.degToRad(dy), 0.001, Math.PI - 0.001)
    camera.position.setFromSpherical(_sph).add(controls.target)
    camera.lookAt(controls.target)
    this.request()
  }

  spin(deltaRad: number) {
    if (this.tween?.isActive()) return
    const { camera, controls } = this
    _delta.copy(camera.position).sub(controls.target)
    _sph.setFromVector3(_delta)
    _sph.theta += deltaRad
    camera.position.setFromSpherical(_sph).add(controls.target)
    camera.lookAt(controls.target)
    this.request()
  }

  angles() {
    _dir.copy(this.camera.position).sub(this.controls.target).normalize()
    const azimuth = Math.atan2(_dir.x, _dir.z)
    const az = Math.round(T.MathUtils.radToDeg(azimuth))
    const el = Math.round(T.MathUtils.radToDeg(Math.asin(T.MathUtils.clamp(_dir.y, -1, 1))))
    return {
      azimuth,
      elevation: _dir.y,
      text:
        'AZ ' +
        (az < 0 ? '−' : '') +
        String(Math.abs(az)).padStart(3, '0') +
        '° · EL ' +
        (el >= 0 ? '+' : '−') +
        String(Math.abs(el)).padStart(2, '0') +
        '°',
    }
  }

  private frame(x: number, y: number, verticalSpan: number, distance: number) {
    const { camera: c, width: w, height: h } = this
    c.fov = T.MathUtils.radToDeg(2 * Math.atan(verticalSpan / (2 * distance)))
    c.setViewOffset(w, h, w / 2 - x, h / 2 - y, w, h)
    c.updateProjectionMatrix()
  }

  private placeStory(side: number) {
    const { width: w, storyArea: a } = this
    // On low screens the showroom is taller than the window and is cut off at the bottom.
    const h = Math.min(this.height, innerHeight)
    // The same shape decides where the text goes. See .chapter-copy.
    if (w / h <= 0.94) {
      Object.assign(a, { left: 0, w, x: w / 2, y: h * 0.345, h: h * 0.5 })
      return w
    }
    const width = w * 0.56
    a.x = T.MathUtils.lerp(w * 0.675, w * 0.305, side)
    a.left = a.x - width / 2
    a.w = a.x + width / 2
    a.y = h * 0.535
    a.h = h * 0.84
    return width
  }

  layout(t: number, intro: IntroState = SETTLED_INTRO, story: StoryState = RESTING_STORY) {
    const { width: w, height: h, camera: c, area, controls } = this
    const portrait = this.mobile && h / w > 1.06
    const span = portrait ? Math.max((4.4 * h) / w, 9.55) : Math.max((8.36 * h) / w, 4.77)
    const x = portrait ? w * 0.5 : w * 0.704,
      y = portrait ? h * 0.674 : h * 0.597
    const lerp = T.MathUtils.lerp
    const d = this.distance
    _startTarget.copy(_showTarget)
    _startPos.copy(_showPos)
    let startX = x
    let startY = y
    let startSpan = span
    if (intro.camera < 1 && t === 0) {
      const k = intro.camera
      _macroTarget.set(0, 1.32, radius)
      const macroDist = portrait ? 5.15 : 4.55
      _macroPos.set(
        Math.sin(intro.orbitYaw) * macroDist,
        1.18,
        radius + Math.cos(intro.orbitYaw) * macroDist,
      )
      _startTarget.copy(_macroTarget).lerp(_showTarget, k)
      _startPos.copy(_macroPos).lerp(_showPos, k)
      startX = lerp(w * 0.5, x, k)
      startY = lerp(portrait ? h * 0.5 : h * 0.555, y, k)
      const macroSpan = portrait ? Math.max((4.5 * h) / w, 6.2) : Math.max((5.4 * h) / w, 5.15)
      // A slight push-in marks the moment the layers lock.
      startSpan = lerp(macroSpan, span, k) * (1 - 0.024 * intro.pulse)
    }
    let startDistance = 4.55
    const cen = this.center
    if (story.enter > 0 && t < 1) {
      const k = story.enter
      const room = this.placeStory(story.side)
      // A shoe seen at an angle comes closer to the camera, so leave it some space.
      const scale = Math.min(
        room / 3.75,
        this.storyArea.h /
          (this.productHeight * 1.22 + 0.5 + (this.heightExtended - this.productHeight) * story.spread),
      )
      _macroTarget.copy(cen)
      _macroTarget.y += 0.075 * story.spread
      _sph.set(d, T.MathUtils.degToRad(90 - story.pitch), T.MathUtils.degToRad(story.yaw))
      _macroPos.setFromSpherical(_sph).add(_macroTarget)
      _startTarget.lerp(_macroTarget, k)
      _startPos.lerp(_macroPos, k)
      startX = lerp(startX, this.storyArea.x, k)
      startY = lerp(startY, this.storyArea.y, k)
      startSpan = lerp(startSpan, h / (scale * story.zoom), k)
      startDistance = lerp(startDistance, d, k)
    }
    const target = controls.target.copy(_startTarget).lerp(cen, t)
    c.position.copy(_startPos).lerp(_vec.copy(dir).multiplyScalar(d).add(cen), t)
    if (this.exit && t > 0.54) {
      const f = T.MathUtils.smoothstep(t, 0.54, 1)
      _delta.copy(c.position).sub(target)
      _sph.setFromVector3(_delta)
      const start = this.exit.angle
      _sph.theta +=
        f * (T.MathUtils.euclideanModulo(start.theta - _sph.theta + Math.PI, Math.PI * 2) - Math.PI)
      _sph.phi += (start.phi - _sph.phi) * f
      _sph.radius += (start.radius - _sph.radius) * f
      target.lerp(this.exit.target, f)
      c.position.setFromSpherical(_sph).add(target)
    }
    c.lookAt(target)
    this.frame(
      lerp(startX, area.x, t),
      lerp(startY, area.y, t),
      lerp(startSpan, (this.span * h) / area.h, t),
      lerp(startDistance, d, t),
    )
  }

  enable(value: boolean) {
    this.tween?.kill()
    this.controls.enabled = value
    ;(this.controls.domElement as HTMLElement).style.touchAction = value ? 'none' : 'pan-y'
    this.controls.enableDamping = !reduced.matches
    if (value) this.controls.update()
  }

  look(
    view: View | 'EXPLODED_VIEW' | 'PRODUCT_FOCUS' | 'HOTSPOT_FOCUS',
    p: Product,
    point?: T.Vector3,
    from?: Vec,
  ) {
    const { controls, camera } = this
    this.tween?.kill()
    const start = controls.target.clone()
    const end = point ? point.clone() : this.center.clone()
    const a = new T.Spherical().setFromVector3(camera.position.clone().sub(start))
    const direction =
      view === 'EXPLODED_VIEW'
        ? new T.Vector3(-0.22, 0.125, 1)
        : view === 'PRODUCT_FOCUS'
          ? dir
          : view === 'HOTSPOT_FOCUS'
            ? from
              ? new T.Vector3(...from)
              : camera.position.clone().sub(start)
            : new T.Vector3(...(p.presets[view] ?? presets[view]))
    const dest = new T.Spherical().setFromVector3(direction.clone().normalize())
    dest.radius = this.fit * (point ? 0.82 : 1)
    if (this.extended && (view === 'Front' || view === 'Heel')) dest.radius *= 1.17
    const turn = T.MathUtils.euclideanModulo(dest.theta - a.theta + Math.PI, Math.PI * 2) - Math.PI
    this.tween = gsap.to(a, {
      phi: dest.phi,
      theta: a.theta + turn,
      radius: dest.radius,
      duration: duration(motion.camera),
      ease: motion.ease,
      onUpdate: () => {
        const k = this.tween?.ratio ?? 1
        controls.target.lerpVectors(start, end, k)
        camera.position.setFromSpherical(a).add(controls.target)
        camera.lookAt(controls.target)
        this.request()
      },
      onComplete: () => {
        controls.target.copy(end)
        this.request()
      },
    })
  }

  tick() {
    return this.controls.enabled && !this.tween?.isActive() && this.controls.update()
  }

  dispose() {
    this.tween?.kill()
    this.controls.dispose()
  }
}
