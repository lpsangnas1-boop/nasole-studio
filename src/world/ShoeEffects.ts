import * as T from 'three'
import { gsap } from 'gsap'
import { duration, reduced } from '../core/motion'
import { keyOffset } from './Lighting'

// Shader effects for the procedural shoes. Every shoe shares one longitudinal axis in
// model space: the toe is near x = -1.5 and the heel near x = 1.5.
const FRONT_START = -2.2
const FRONT_END = 2.4
const HOLO_LOOP = 3.4
// Longitudinal centers and widths of the heel, midfoot and forefoot pressure zones.
export const LOAD_CENTERS = [1.02, 0.1, -0.86] as const

export interface FlexLoad {
  heel: number
  mid: number
  fore: number
  bend: number
}

interface Finish {
  from: { value: T.Color }
  gain: { value: number }
}
interface Blend {
  transparent: boolean
  depthWrite: boolean
  blending: T.Blending
  forceSinglePass: boolean
}

const finishes = new WeakMap<T.Material, Finish>()
const effects = new WeakMap<T.Object3D, ShoeEffects>()

// Foam gives under each loaded zone while the tread stays on the floor. Behind the ball
// of the foot the whole shoe follows an arc, so the heel lifts from a planted toe.
const deformation = /* glsl */ `
#include <common>
uniform vec3 fxLoad;
uniform float fxBend;
float fxPressure(float x) {
  vec3 d = (vec3(x) - vec3(${LOAD_CENTERS.map((x) => x.toFixed(2)).join(', ')})) / vec3(0.5, 0.62, 0.42);
  return dot(fxLoad, exp(-d * d));
}
float fxAngle(float x) {
  return fxBend * 0.33 * clamp((x + 0.95) / 0.6, 0.0, 1.0);
}
vec3 fxDeform(vec3 p) {
  float load = fxPressure(p.x);
  float wall = smoothstep(0.0, 0.16, p.y) * (1.0 - smoothstep(0.2, 0.46, p.y));
  p.z *= 1.0 + 0.1 * load * wall;
  p.y -= 0.1 * load * smoothstep(0.03, 0.42, p.y);
  float total = fxBend * 0.33;
  if (total > 0.001) {
    float a = fxAngle(p.x);
    float r = 0.6 / total;
    float beyond = max(p.x + 0.35, 0.0);
    p.xy = vec2(min(p.x, -0.95) + (r - p.y) * sin(a), r - (r - p.y) * cos(a))
      + beyond * vec2(cos(a), sin(a));
  }
  return p;
}`

// Panels are single sheets whose normals may point inward. The offset that prevents shadow
// acne has to go toward the light on both kinds.
const shadowOffset = T.ShaderChunk.shadowmap_vertex.replace(
  /(vec3 shadowWorldNormal = [^;]+;)/,
  (line) =>
    `${line}
    if (dot(shadowWorldNormal, vec3(${keyOffset.toArray().map((n) => n.toFixed(2)).join(', ')})) < 0.0)
      shadowWorldNormal = -shadowWorldNormal;`,
)

const declarations = /* glsl */ `
#include <common>
varying float vFxHeat;
uniform float fxEdge, fxEnergy, fxMatte, fxFoam;
uniform vec3 fxEdgeTint;
vec3 fxHeatColor(float h) {
  vec3 c = mix(vec3(0.03, 0.42, 1.0), vec3(0.55, 1.0, 0.0), smoothstep(0.12, 0.45, h));
  c = mix(c, vec3(1.0, 0.32, 0.01), smoothstep(0.42, 0.74, h));
  return mix(c, vec3(1.0, 0.03, 0.02), smoothstep(0.74, 1.0, h));
}
varying vec3 vFx;
varying float vFxUp;
uniform float fxSweep, fxFront, fxHolo, fxReveal, fxScan, fxInsert, fxGain;
uniform vec3 fxFrom, fxGlow, fxTint;`

// The colour wipe leans forward slightly, so it reads as a sheet of light.
const wipe = /* glsl */ `
float fxDistance = fxFront - (vFx.x - 0.3 * vFx.y);
vec3 fxBase = fxSweep > 0.0 ? mix(fxFrom, diffuse, smoothstep(-0.012, 0.012, fxDistance)) : diffuse;
float fxHeat = vFxHeat * fxFoam;
float fxHot = 0.88 * smoothstep(0.05, 0.36, fxHeat);
vec3 fxHeatTint = fxHeatColor(fxHeat);
fxBase = mix(fxBase, fxHeatTint, fxHot);
vec4 diffuseColor = vec4(fxBase, opacity);`

const band = /* glsl */ `
#include <emissivemap_fragment>
float fxBand = fxSweep * (exp(-pow(fxDistance / 0.032, 2.0)) * 2.6
  + step(0.0, fxDistance) * exp(-fxDistance * 5.5) * 0.42);
totalEmissiveRadiance += fxGlow * fxBand + fxHeatTint * fxHot * 0.3;
float fxFacing = abs(dot(nonPerturbedNormal, normalize(vViewPosition)));
float fxScanLine = exp(-pow((vFx.x - fxScan) / 0.045, 2.0));
float fxTrail = step(vFx.x, fxScan) * exp((vFx.x - fxScan) * 3.2);
// Level faces turn edge-on all at once, which would tint a whole insole. Leave them out.
float fxWall = 1.0 - smoothstep(0.55, 0.9, vFxUp);
totalEmissiveRadiance += fxEdgeTint * fxEdge * fxWall * pow(1.0 - fxFacing, 3.0) * fxGain * (1.0 - fxMatte);
totalEmissiveRadiance += fxTint * fxInsert * fxEnergy * (1.0 - fxMatte) * fxGain
  * (0.1 + 0.45 * fxTrail + 1.3 * fxScanLine);`

const hologram = /* glsl */ `
if (fxHolo > 0.0) {
  float rim = pow(1.0 - fxFacing, 2.6);
  float lit = smoothstep(-0.04, 0.3, fxReveal - vFx.x);
  float scan = fxScanLine;
  float trail = fxTrail;
  if (fxInsert > 0.5) {
    outgoingLight = outgoingLight * 0.3
      + fxTint * lit * (0.42 + 0.5 * rim + 0.45 * trail + 0.7 * scan) * fxGain;
  } else {
    float spacing = vFx.y * 26.0;
    // Drop the scan lines where they would alias or smear across level surfaces.
    float detail = (1.0 - smoothstep(0.18, 0.5, fwidth(spacing))) * (1.0 - smoothstep(0.4, 0.8, vFxUp));
    float lines = 1.0 - 0.34 * detail * smoothstep(0.35, 0.5, abs(fract(spacing) - 0.5));
    vec3 tint = mix(vec3(0.16, 0.6, 1.0), max(fxBase, vec3(0.1)), 0.2);
    tint = mix(tint, fxHeatTint, fxHot);
    outgoingLight = tint * (1.0 + 0.7 * scan) + fxGlow * fxBand;
    diffuseColor.a = (0.022 + 0.6 * rim) * lines * mix(0.2, 1.0, lit)
      + 0.085 * scan + 0.022 * trail + 0.3 * fxBand;
    // Overlapping glass adds up to white, so thin it where pressure colors must stay readable.
    diffuseColor.a = mix(diffuseColor.a, 0.16 * diffuseColor.a + 0.07, fxHot);
    diffuseColor.a *= fxGain;
  }
}
#include <opaque_fragment>`

export class ShoeEffects {
  holo = false
  private blends = new Map<T.Material, Blend>()
  private materials: T.MeshPhysicalMaterial[] = []
  private inserts = new Set<T.Material>()
  private tween?: gsap.core.Tween
  private reveal?: gsap.core.Tween
  private glow?: gsap.core.Timeline
  private depth: T.MeshDepthMaterial
  private clock = 0
  private shared = {
    fxSweep: { value: 0 },
    fxFront: { value: FRONT_END },
    fxGlow: { value: new T.Color() },
    fxHolo: { value: 0 },
    fxReveal: { value: FRONT_END },
    fxScan: { value: -9 },
    fxEdge: { value: 0 },
    fxEdgeTint: { value: new T.Color(0xd8ff5c) },
    fxEnergy: { value: 0 },
    fxMatte: { value: 0 },
    fxLoad: { value: new T.Vector3() },
    fxBend: { value: 0 },
  }

  constructor(model: T.Object3D) {
    // Cast shadows have to follow the flexed shape too.
    this.depth = new T.MeshDepthMaterial()
    this.depth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { fxLoad: this.shared.fxLoad, fxBend: this.shared.fxBend })
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', deformation)
        .replace('#include <begin_vertex>', 'vec3 transformed = fxDeform(position);')
    }
    this.depth.customProgramCacheKey = () => 'shoe-depth'
    model.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      o.customDepthMaterial = this.depth
      const mat = o.material
      if (!(mat instanceof T.MeshPhysicalMaterial || mat instanceof T.MeshStandardMaterial)) return
      if (this.materials.includes(mat as T.MeshPhysicalMaterial)) return
      const layer = o.parent?.name
      const insert = layer === 'Core' || layer === 'Shank'
      const foam = layer === 'Midsole' ? 1 : layer === 'Outsole' || layer === 'Insole' ? 0.85 : 0
      this.patch(mat as T.MeshPhysicalMaterial, insert, foam, layer === 'Core' ? 0x9be600 : 0x4db4ff)
    })
    effects.set(model, this)
  }

  private patch(mat: T.MeshPhysicalMaterial, insert: boolean, foam: number, tint: number) {
    const finish = { from: { value: mat.color.clone() }, gain: { value: 1 } }
    const own = {
      fxFrom: finish.from,
      fxGain: finish.gain,
      fxFoam: { value: foam },
      fxInsert: { value: insert ? 1 : 0 },
      fxTint: { value: new T.Color(tint) },
    }
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.shared, own)
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          deformation + '\nvarying vec3 vFx;\nvarying float vFxUp;\nvarying float vFxHeat;',
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          float fxTurn = fxAngle(position.x);
          objectNormal.xy = mat2(cos(fxTurn), sin(fxTurn), -sin(fxTurn), cos(fxTurn)) * objectNormal.xy;`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = fxDeform(position);
          vFx = position;
          vFxUp = abs(normal.y);
          vFxHeat = fxPressure(position.x) * (1.0 - 0.4 * smoothstep(0.0, 0.5, position.y));`,
        )
        .replace('#include <shadowmap_vertex>', shadowOffset)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', declarations)
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', wipe)
        .replace('#include <emissivemap_fragment>', band)
        .replace('#include <opaque_fragment>', hologram)
    }
    mat.customProgramCacheKey = () => 'shoe-effects'
    finishes.set(mat, finish)
    this.materials.push(mat)
    if (insert) this.inserts.add(mat)
  }

  get sweeping() {
    return this.shared.fxSweep.value > 0
  }

  /** Front of the colour wipe in model space, with a 0..1 envelope for nearby glow. */
  get front() {
    const x = this.shared.fxFront.value
    const strength = this.sweeping
      ? T.MathUtils.smoothstep(x, -1.9, -1.2) * (1 - T.MathUtils.smoothstep(x, 1.2, 2))
      : 0
    return { x, strength, color: this.shared.fxGlow.value }
  }

  /** Call before changing material colors. The current ones stay ahead of the front. */
  startSweep(glow: string, redraw: () => void) {
    // Restarting early keeps the older color, since it still covers most of the shoe.
    const early = this.sweeping && this.shared.fxFront.value < 0
    this.tween?.kill()
    if (!early)
      for (const mat of this.materials) finishes.get(mat)!.from.value.copy(mat.color)
    this.shared.fxGlow.value.set(glow).lerp(new T.Color(0xffffff), 0.3)
    this.shared.fxSweep.value = 1
    this.shared.fxFront.value = FRONT_START
    this.tween = gsap.to(this.shared.fxFront, {
      value: FRONT_END,
      duration: duration(1.05),
      ease: 'sine.inOut',
      onUpdate: redraw,
      onComplete: () => {
        this.shared.fxSweep.value = 0
        redraw()
      },
    })
  }

  stopSweep() {
    this.tween?.kill()
    this.shared.fxSweep.value = 0
  }

  /** Run a compile step with the hologram's blending, then put the finish back. */
  prewarmHologram(compile: () => void) {
    if (this.holo) return
    this.setBlending(true)
    compile()
    this.setBlending(false)
  }

  private setBlending(on: boolean) {
    for (const mat of this.materials) {
      if (this.inserts.has(mat)) continue
      if (on) {
        const { transparent, depthWrite, blending, forceSinglePass } = mat
        this.blends.set(mat, { transparent, depthWrite, blending, forceSinglePass })
        Object.assign(mat, {
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          forceSinglePass: true,
        })
      } else Object.assign(mat, this.blends.get(mat))
      mat.needsUpdate = true
    }
    if (!on) this.blends.clear()
  }

  hologram(on: boolean, redraw: () => void) {
    if (on === this.holo) return
    this.holo = on
    this.reveal?.kill()
    this.shared.fxHolo.value = on ? 1 : 0
    this.shared.fxReveal.value = FRONT_END
    this.shared.fxScan.value = -9
    this.clock = 0
    this.setBlending(on)
    if (on && !reduced.matches)
      this.reveal = gsap.fromTo(
        this.shared.fxReveal,
        { value: -1.7 },
        {
          value: FRONT_END,
          duration: duration(1.1),
          ease: 'sine.inOut',
          onUpdate: () => {
            this.shared.fxScan.value = this.shared.fxReveal.value
            redraw()
          },
        },
      )
    redraw()
  }

  /** Set edge light, core energy and scan position directly, as the intro does. */
  setGlow(edge: number, energy: number, scan = -9) {
    this.glow?.kill()
    this.shared.fxEdge.value = edge
    this.shared.fxEnergy.value = energy
    if (!this.holo) this.shared.fxScan.value = scan
  }

  /** Flash the edges, then hold the separated or assembled level. */
  flare(peak: number, open: boolean, redraw: () => void) {
    this.glow?.kill()
    const edge = open ? 0.22 : 0
    if (reduced.matches) {
      this.setGlow(edge, open ? 1 : 0)
      redraw()
      return
    }
    this.glow = gsap
      .timeline({ onUpdate: redraw })
      .to(this.shared.fxEdge, { value: peak, duration: 0.16, ease: 'power2.out' }, 0)
      .to(this.shared.fxEdge, { value: edge, duration: 0.75, ease: 'power2.inOut' }, 0.16)
      .to(this.shared.fxEnergy, { value: open ? 1 : 0, duration: 0.5, ease: 'none' }, 0)
  }

  /** Clay shows form only, without edge light or energy. */
  setMatte(on: boolean) {
    this.shared.fxMatte.value = on ? 1 : 0
  }

  flex({ heel, mid, fore, bend }: FlexLoad) {
    this.shared.fxLoad.value.set(heel, mid, fore)
    this.shared.fxBend.value = bend
  }

  /** Advance the looping scan. Returns whether another frame is needed. */
  tick(dt: number) {
    if (reduced.matches || !(this.holo || this.shared.fxEnergy.value > 0.01)) return false
    if (this.holo && this.reveal?.isActive()) return true
    this.clock = (this.clock + dt) % HOLO_LOOP
    // Sweep for two thirds of the loop, then rest beyond the heel.
    this.shared.fxScan.value = -1.9 + (this.clock / (HOLO_LOOP * 0.66)) * 3.8
    return true
  }

  dispose() {
    this.tween?.kill()
    this.reveal?.kill()
    this.glow?.kill()
    this.depth.dispose()
  }
}

export const shoeEffects = (model: T.Object3D) => effects.get(model)
export function setEffectGain(mat: T.Material, gain: number) {
  const finish = finishes.get(mat)
  if (finish) finish.gain.value = gain
}
