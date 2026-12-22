import * as T from 'three'
import { baseRimColor, lightLevels } from './Lighting'
import { shoeEffects } from './ShoeEffects'
import type { Mount, World } from './World'

export type StudioMode = 'dark' | 'daylight' | 'xray' | 'clay'

interface SavedMaterial {
  colorHex: number
  roughness: number
  metalness: number
  map: T.Texture | null
  transparent: boolean
  opacity: number
  depthWrite: boolean
  wireframe: boolean
  emissiveHex: number
  emissiveIntensity: number
  clearcoat: number
  sheen: number
  iridescence: number
}

const darkFog = new T.Color(0x101113)
const lightFog = new T.Color(0xe2e4df)
const clayFog = new T.Color(0xd2d1cb)
const xrayFog = new T.Color(0x0b1015)

export class StudioController {
  mode: StudioMode = 'dark'
  private saved = new WeakMap<T.MeshStandardMaterial, SavedMaterial>()
  private styledSlot?: Mount

  private snapshot(mat: T.MeshStandardMaterial) {
    if (!this.saved.has(mat)) {
      const phys = mat as Partial<T.MeshPhysicalMaterial>
      this.saved.set(mat, {
        colorHex: mat.color.getHex(),
        roughness: mat.roughness,
        metalness: mat.metalness,
        map: mat.map,
        transparent: mat.transparent,
        opacity: mat.opacity,
        depthWrite: mat.depthWrite,
        wireframe: mat.wireframe,
        emissiveHex: mat.emissive.getHex(),
        emissiveIntensity: mat.emissiveIntensity,
        clearcoat: phys.clearcoat ?? 0,
        sheen: phys.sheen ?? 0,
        iridescence: phys.iridescence ?? 0,
      })
    }
  }

  private restoreSlot(slot: Mount, spread: number) {
    const effects = shoeEffects(slot.model)
    effects?.hologram(false, () => {})
    effects?.setMatte(false)
    const root = slot.model.children[0]
    if (!root) return
    for (const layer of root.children) {
      if (layer.name === 'Core' || layer.name === 'Shank') {
        layer.visible = spread > 0.03
      }
      layer.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        for (const m of mats) {
          if (!(m instanceof T.MeshStandardMaterial)) continue
          const prev = this.saved.get(m)
          if (!prev) continue
          m.color.setHex(prev.colorHex)
          m.roughness = prev.roughness
          m.metalness = prev.metalness
          m.map = prev.map
          m.transparent = prev.transparent
          m.opacity = prev.opacity
          m.depthWrite = prev.depthWrite
          m.wireframe = prev.wireframe
          m.emissive.setHex(prev.emissiveHex)
          m.emissiveIntensity = prev.emissiveIntensity
          if (m instanceof T.MeshPhysicalMaterial) {
            m.clearcoat = prev.clearcoat
            m.sheen = prev.sheen
            m.iridescence = prev.iridescence
          }
          m.needsUpdate = true
          // Colors can change before the next visit, so take a new snapshot then.
          this.saved.delete(m)
        }
      })
    }
  }

  private applyXray(slot: Mount, redraw: () => void) {
    const root = slot.model.children[0]
    if (!root) return
    const effects = shoeEffects(slot.model)
    if (effects) {
      this.showInserts(slot)
      effects.hologram(true, redraw)
      return
    }
    const hasInserts = root.children.some((c) => c.name === 'Core' || c.name === 'Shank')
    for (const layer of root.children) {
      const insert = layer.name === 'Core' || layer.name === 'Shank'
      if (insert) layer.visible = true
      layer.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        for (const m of mats) {
          if (!(m instanceof T.MeshStandardMaterial)) continue
          this.snapshot(m)
          if (insert) {
            m.transparent = false
            m.opacity = 1
            m.depthWrite = true
            m.wireframe = false
            m.emissive.setHex(layer.name === 'Core' ? 0x9bd600 : 0x3b6c8a)
            m.emissiveIntensity = layer.name === 'Core' ? 0.44 : 0.38
          } else {
            const ghost =
              layer.name === 'Upper' || (hasInserts && layer.name === 'Midsole') || !hasInserts
            m.transparent = true
            m.opacity =
              layer.name === 'Outsole' ? 0.34 : layer.name === 'Insole' ? (hasInserts ? 0.24 : 0.56) : 0.22
            m.depthWrite = false
            m.wireframe = ghost && (layer.name === 'Upper' || (hasInserts && layer.name === 'Midsole'))
            m.emissive.setHex(0x3a6f8f)
            m.emissiveIntensity = 0.24
          }
          m.needsUpdate = true
        }
      })
    }
  }

  private applyClay(slot: Mount) {
    shoeEffects(slot.model)?.setMatte(true)
    const root = slot.model.children[0]
    if (!root) return
    for (const layer of root.children) {
      layer.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        for (const m of mats) {
          if (!(m instanceof T.MeshStandardMaterial)) continue
          this.snapshot(m)
          m.color.setHex(layer.name === 'Outsole' ? 0xb4b3ac : 0xcac9c2)
          m.roughness = 0.86
          m.metalness = 0.02
          m.map = null
          m.transparent = false
          m.opacity = 1
          m.depthWrite = true
          m.wireframe = false
          m.emissive.setHex(0x000000)
          m.emissiveIntensity = 0
          if (m instanceof T.MeshPhysicalMaterial) {
            m.clearcoat = 0
            m.sheen = 0.08
            m.iridescence = 0
          }
          m.needsUpdate = true
        }
      })
    }
  }

  keepInsertsVisible(slot: Mount) {
    if (this.mode === 'xray') this.showInserts(slot)
  }

  private showInserts(slot: Mount) {
    const root = slot.model.children[0]
    if (!root) return
    for (const layer of root.children) {
      if (layer.name === 'Core' || layer.name === 'Shank') layer.visible = true
    }
  }

  applyLighting(world: World, focus: number) {
    world.inspection.setMode(this.mode)
    const brightEnv = focus > 0 && (this.mode === 'daylight' || this.mode === 'clay')
    world.useEnvironment(brightEnv ? 'daylight' : 'dark')

    if (focus <= 0 || this.mode === 'dark') {
      if (world.scene.fog instanceof T.Fog) world.scene.fog.color.copy(darkFog)
      world.syncAccentRim(focus > 0 ? 0.24 : 0.16)
      return
    }
    if (this.mode === 'daylight') {
      world.scene.environmentIntensity = 0.78
      if (world.lights) {
        world.lights.key.intensity = 2.34
        world.lights.rim.intensity = 1.42
        world.lights.rim.color.copy(baseRimColor)
        world.lights.fill.intensity = 1.06
        world.lights.hemi.intensity = 1.16
      }
      if (world.scene.fog instanceof T.Fog) {
        world.scene.fog.color.copy(lightFog)
        world.scene.fog.near = 13
        world.scene.fog.far = 30
      }
    } else if (this.mode === 'clay') {
      world.scene.environmentIntensity = 0.62
      if (world.lights) {
        world.lights.key.intensity = 2.48
        world.lights.rim.intensity = 1.72
        world.lights.rim.color.copy(baseRimColor)
        world.lights.fill.intensity = 0.78
        world.lights.hemi.intensity = 0.88
      }
      if (world.scene.fog instanceof T.Fog) {
        world.scene.fog.color.copy(clayFog)
        world.scene.fog.near = 13
        world.scene.fog.far = 30
      }
    } else if (this.mode === 'xray') {
      world.scene.environmentIntensity = 0.42
      if (world.lights) {
        world.lights.key.intensity = lightLevels.key * 0.8
        world.lights.rim.intensity = lightLevels.rim * 1.28
        world.lights.rim.color.setHex(0x6ec5f0)
        world.lights.fill.intensity = lightLevels.fill * 1.5
        world.lights.hemi.intensity = lightLevels.hemi * 1.15
      }
      if (world.scene.fog instanceof T.Fog) {
        world.scene.fog.color.copy(xrayFog)
        world.scene.fog.near = 9.5
        world.scene.fog.far = 22
      }
    }
  }

  apply(
    world: World,
    slot: Mount | undefined,
    mode: StudioMode,
    focus: number,
    spread: number,
    redraw: () => void = () => {},
  ) {
    if (this.styledSlot) {
      this.restoreSlot(this.styledSlot, this.styledSlot === slot ? spread : 0)
      this.styledSlot = undefined
    }
    this.mode = mode
    if (slot && focus > 0) {
      if (mode === 'xray') {
        this.applyXray(slot, redraw)
        this.styledSlot = slot
      } else if (mode === 'clay') {
        this.applyClay(slot)
        this.styledSlot = slot
      }
    }
    this.applyLighting(world, focus)
  }

  // Called before recoloring a shoe so live color changes aren't overwritten if leaving Clay.
  clearStyle(slot: Mount, spread: number) {
    if (this.styledSlot === slot && this.mode === 'clay') {
      this.restoreSlot(slot, spread)
      this.styledSlot = undefined
      this.mode = 'dark'
    }
  }

  reset(world: World, spread = 0) {
    if (this.styledSlot) {
      this.restoreSlot(this.styledSlot, spread)
      this.styledSlot = undefined
    }
    this.mode = 'dark'
    this.applyLighting(world, 0)
  }
}
