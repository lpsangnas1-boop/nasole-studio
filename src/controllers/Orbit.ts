export const orbitSettings = {
  dragSensitivity: 3.2,
  momentum: 0.13,
  friction: 9,
  snapSpeed: 12,
  idleSeconds: 22,
  idleSpeed: 0.48,
}
export const wrap = (n: number, count: number) => ((n % count) + count) % count
export const activeIndex = (position: number, count: number) => wrap(Math.round(position), count)
export const nearest = (position: number, index: number, count: number) =>
  index + Math.round((position - index) / count) * count
export const snap = (pos: number, speed: number) =>
  Math.round(pos + Math.max(-1, Math.min(1, speed * orbitSettings.momentum)))
export class Orbit {
  position = 0
  target = 0
  velocity = 0
  dragging = false
  idle = 0
  automatic = false
  count: number
  constructor(count: number) {
    this.count = count
  }
  get current() {
    return activeIndex(this.position, this.count)
  }
  reset() {
    this.automatic = false
    this.idle = 0
  }
  select(index: number, immediate = false) {
    this.reset()
    this.velocity = 0
    this.target = nearest(this.position, index, this.count)
    if (immediate) this.position = this.target
  }
  move(delta: number, elapsed: number) {
    this.reset()
    this.dragging = true
    const step = -delta * orbitSettings.dragSensitivity
    this.position += step
    const alpha = 1 - Math.exp(-28 * elapsed)
    this.velocity += (step / elapsed - this.velocity) * alpha
  }
  release(delay: number, immediate: boolean) {
    this.velocity *= Math.exp(-orbitSettings.friction * delay)
    this.target = snap(this.position, immediate ? 0 : this.velocity)
    if (immediate) this.position = this.target
    this.dragging = false
    this.reset()
  }
  update(dt: number, allowIdle: boolean) {
    if (this.dragging) return false
    if (allowIdle) this.idle += dt
    else this.reset()
    if (this.idle > orbitSettings.idleSeconds) {
      this.automatic = true
      this.target++
      this.idle = 0
    }
    if (this.position === this.target) return false
    const diff = this.target - this.position
    const decay = Math.exp(-orbitSettings.friction * dt)
    if (this.velocity * diff > 0)
      this.position +=
        Math.sign(diff) *
        Math.min(Math.abs(diff), (Math.abs(this.velocity) * (1 - decay)) / orbitSettings.friction)
    this.velocity *= decay
    this.position +=
      (this.target - this.position) *
      (1 - Math.exp(-dt * (this.automatic ? orbitSettings.idleSpeed * 5 : orbitSettings.snapSpeed)))
    if (Math.abs(this.target - this.position) < 0.0008) this.position = this.target
    return true
  }
}
