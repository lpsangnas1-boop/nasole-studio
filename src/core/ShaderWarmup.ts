import * as T from 'three'

type Program = { isReady?: () => boolean }

/**
 * Compiles shader programs before they are first drawn. Drivers link them in parallel,
 * while drawing with an unfinished program would block the page until it is done.
 */
export class ShaderWarmup {
  private renderer: T.WebGLRenderer
  private scene: T.Scene
  private camera: T.Camera
  private stopped = false

  constructor(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
    this.renderer = renderer
    this.scene = scene
    this.camera = camera
  }

  /** Start compiling everything below root, hidden parts included, in its current state. */
  start(root: T.Object3D = this.scene) {
    if (!this.stopped) this.renderer.compile(root, this.camera, this.scene)
  }

  /** Resolves when all started programs are linked, or after the time limit. */
  async finish(limit = 3000) {
    const end = performance.now() + limit
    while (!this.stopped && performance.now() < end) {
      const programs = (this.renderer.info.programs ?? []) as unknown as Program[]
      if (programs.every((p) => p.isReady?.() ?? true)) return true
      await new Promise((resolve) => setTimeout(resolve, 12))
    }
    return false
  }

  stop() {
    this.stopped = true
  }
}
