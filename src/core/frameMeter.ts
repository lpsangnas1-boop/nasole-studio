/**
 * Measures frame rate from animation-frame intervals that follow a drawn frame.
 * The scene redraws on demand, so the time between draws mostly measures idling.
 */
export class FrameMeter {
  private frames = 0
  private elapsed = 0
  private drew = false

  /** Call on every animation frame with its interval. Returns a rate about once a second of drawing. */
  tick(dt: number): number | undefined {
    const counted = this.drew && Number.isFinite(dt) && dt > 0
    this.drew = false
    if (!counted) return undefined
    // One stall, such as a shader compile or a hidden tab, must not outweigh steady frames.
    this.elapsed += Math.min(dt, 0.1)
    this.frames++
    if (this.elapsed < 1) return undefined
    const rate = Math.round(this.frames / this.elapsed)
    this.frames = 0
    this.elapsed = 0
    return rate
  }

  drawn() {
    this.drew = true
  }
}
