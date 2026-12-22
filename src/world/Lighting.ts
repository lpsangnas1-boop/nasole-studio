import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

function softboxes(daylight: boolean) {
  const set = new T.Scene()
  set.background = new T.Color(daylight ? 0xe4e6e1 : 0x202229)
  function box(x: number, y: number, z: number, w: number, h: number, color: number, intensity: number) {
    const m = new T.MeshBasicMaterial({ color, side: T.DoubleSide })
    m.color.multiplyScalar(intensity)
    const panel = new T.Mesh(new T.PlaneGeometry(w, h), m)
    panel.position.set(x, y, z)
    panel.lookAt(0, 0, 0)
    set.add(panel)
  }
  if (daylight) {
    box(0, 6, 0, 10, 8, 0xffffff, 2.6)
    box(-4.5, 3, 2.5, 5, 4, 0xfffbf2, 2.1)
    box(4.5, 2.5, -2, 5, 4, 0xeef5ff, 1.9)
    box(0, 1.5, -5, 8, 3, 0xf4f7fb, 1.45)
    box(0, -3.5, 0, 10, 10, 0xd8dad5, 0.95)
  } else {
    box(-3, 5, 1, 6, 3, 0xfff8ed, 4.5)
    box(1, 4, -3, 7, 0.85, 0xd5e6ff, 5.5)
    box(3, 1, 1, 1.25, 5, 0xe9f3ff, 2.7)
    box(-4, 0.2, -1, 0.7, 6, 0xffffff, 2.9)
    box(0, 5.5, 3, 4.5, 1.4, 0xf8f6f0, 1.65)
    box(0, -3, 1, 6, 4, 0xd5d7de, 0.34)
    // Narrow strips in front draw crisp highlights along coated and curved parts.
    box(-1.6, 2.7, 5, 5.5, 0.3, 0xffffff, 7)
    box(4.6, 1.6, 3, 0.35, 4, 0xe9f3ff, 5)
  }
  return set
}

function buildEnv(renderer: T.WebGLRenderer, daylight: boolean, size: number) {
  const pmrem = new T.PMREMGenerator(renderer)
  const set = softboxes(daylight)
  try {
    return pmrem.fromScene(set, daylight ? 0.04 : 0.05, 0.1, 80, { size })
  } catch {
    const room = new RoomEnvironment()
    const env = pmrem.fromScene(room, 0, 0.1, 100, { size: 64 })
    room.dispose()
    return env
  } finally {
    set.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    pmrem.dispose()
  }
}

export interface StudioLights {
  key: T.DirectionalLight
  rim: T.DirectionalLight
  fill: T.DirectionalLight
  hemi: T.HemisphereLight
}

// The key light keeps this offset from its target, so its direction never changes.
export const keyOffset = new T.Vector3(-2.8, 4.7, 2.17)
export const rimDirection = new T.Vector3(1, 3, -4)
export const fillDirection = new T.Vector3(4, 2, 3)

export const baseRimColor = new T.Color(0xd0e3ff)

export const lightLevels = {
  key: 1.93,
  rim: 2.32,
  fill: 0.34,
  hemi: 0.37,
} as const

export function createDaylightEnv(renderer: T.WebGLRenderer, pmremSize = 256) {
  return buildEnv(renderer, true, pmremSize)
}

export function studio(renderer: T.WebGLRenderer, scene: T.Scene, pmremSize = 256) {
  const env = buildEnv(renderer, false, pmremSize)
  scene.environment = env.texture
  scene.environmentIntensity = 0.39
  const rig = new T.Group()
  const key = new T.DirectionalLight(0xfff8eb, lightLevels.key)
  const rim = new T.DirectionalLight(0xd0e3ff, lightLevels.rim)
  const fill = new T.DirectionalLight(0xf9faff, lightLevels.fill)
  const hemi = new T.HemisphereLight(0xf1f4ff, 0x807661, lightLevels.hemi)
  key.target.position.set(0, 1.1, 3.23)
  key.position.copy(key.target.position).add(keyOffset)
  key.castShadow = false
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.camera.near = 1.2
  key.shadow.camera.far = 13.5
  key.shadow.camera.left = -2.4
  key.shadow.camera.right = 2.4
  key.shadow.camera.top = 2.4
  key.shadow.camera.bottom = -2.4
  key.shadow.bias = -0.00055
  key.shadow.normalBias = 0.024
  key.shadow.radius = 3.5
  rim.position.copy(rimDirection)
  fill.position.copy(fillDirection)
  rig.add(key, key.target, rim, fill, hemi)
  rig.name = 'LightingRig'
  scene.add(rig)
  return { env, lights: { key, rim, fill, hemi } as StudioLights }
}
