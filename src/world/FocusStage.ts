import * as T from 'three'
import { texture } from './geometry'
import { shadow } from './Platform'
import type { StudioMode } from './StudioMode'

function dialTexture(lightBg: boolean) {
  return texture(1024, 1024, (c) => {
    c.translate(512, 512)
    for (const radius of [400, 445, 486]) {
      c.strokeStyle = lightBg
        ? radius === 445
          ? '#1a1c1eaa'
          : '#1a1c1e52'
        : radius === 445
          ? '#e6e6ddac'
          : '#eeeee661'
      c.lineWidth = 1.6
      c.beginPath()
      c.arc(0, 0, radius, 0, Math.PI * 2)
      c.stroke()
    }
    c.font = 'bold 21px monospace'
    c.textAlign = 'center'
    for (let i = 0; i < 360; i += 2) {
      c.save()
      c.rotate((i * Math.PI) / 180)
      const h = i % 30 === 0 ? 26 : i % 10 === 0 ? 16 : 7
      c.fillStyle =
        i === 0
          ? lightBg
            ? '#4d6600'
            : '#d0ff00'
          : lightBg
            ? '#1a1c1eb8'
            : '#ecece1bf'
      c.fillRect(-1, 444 - h, i % 30 === 0 ? 4 : 2, h)
      if (i % 30 === 0) c.fillText((i > 180 ? i - 360 : i) + '°', 0, 474)
      c.restore()
    }
  })
}

export class FocusStage extends T.Group {
  private plane: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private contact = shadow(3.48, 1.48, 0.85)
  private diffuse = shadow(4.4, 2.18, 0.54)
  private shadowCatcher: T.Mesh<T.PlaneGeometry, T.ShadowMaterial>
  private darkMap = dialTexture(false)
  private lightMap = dialTexture(true)
  private mode: StudioMode = 'dark'
  // A pool of light on the dial that follows the color sweep.
  private spill = new T.Mesh(
    new T.PlaneGeometry(1.5, 3).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color() }, strength: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
      vertexShader:
        'varying vec2 vP;void main(){vP=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform vec3 tint;uniform float strength;varying vec2 vP;void main(){float d=max(0.,1.-length(vP));gl_FragColor=vec4(tint,d*d*strength);}',
    }),
  )

  constructor() {
    super()
    this.name = 'FocusStage'
    const mat = new T.MeshBasicMaterial({
      map: this.darkMap,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: T.DoubleSide,
    })
    this.plane = new T.Mesh(new T.PlaneGeometry(3.91, 3.91).rotateX(-Math.PI / 2), mat)
    const catcherMat = new T.ShadowMaterial({ opacity: 0.34, depthWrite: false })
    this.shadowCatcher = new T.Mesh(new T.PlaneGeometry(5.6, 5.6).rotateX(-Math.PI / 2), catcherMat)
    this.shadowCatcher.receiveShadow = true
    this.shadowCatcher.position.y = 0.018
    this.shadowCatcher.visible = false
    this.contact.position.y = 0.015
    this.diffuse.position.y = 0.009
    this.spill.position.y = 0.021
    this.spill.visible = false
    this.add(this.plane, this.contact, this.diffuse, this.shadowCatcher, this.spill)
    this.visible = false
  }

  /** Strength of the shoe's reflection in the floor. Clay and X-ray have none. */
  get gloss() {
    if (!this.visible) return 0
    return (this.plane.material.opacity / 0.72) * (this.mode === 'dark' ? 0.64 : this.mode === 'daylight' ? 0.5 : 0)
  }

  setMode(mode: StudioMode) {
    this.mode = mode
    this.plane.material.map = mode === 'daylight' || mode === 'clay' ? this.lightMap : this.darkMap
    this.plane.material.needsUpdate = true
  }

  update(
    focus: number,
    elevation: number,
    spread: number,
    z: number,
    offset: number,
    realShadow = false,
  ) {
    const k = T.MathUtils.smoothstep(focus, 0.76, 1) * T.MathUtils.smoothstep(elevation, -0.09, 0.23)
    this.visible = k > 0.003
    this.position.set(0, 0.994 + spread * offset, z)
    const useCatcher = realShadow && this.mode !== 'xray' && k > 0.02
    this.shadowCatcher.visible = useCatcher
    if (useCatcher) {
      const baseAlpha = this.mode === 'daylight' ? 0.24 : this.mode === 'clay' ? 0.28 : 0.34
      this.shadowCatcher.material.opacity = k * baseAlpha * (1 - 0.42 * spread)
    }
    const shadowScale =
      this.mode === 'xray'
        ? 0.28
        : this.mode === 'daylight'
          ? useCatcher
            ? 0.22
            : 0.42
          : this.mode === 'clay'
            ? useCatcher
              ? 0.26
              : 0.48
            : useCatcher
              ? 0.56
              : 1
    this.plane.material.opacity = k * (0.72 - 0.24 * spread)
    this.contact.material.opacity = k * 0.84 * shadowScale
    this.diffuse.material.opacity = k * 0.44 * shadowScale
  }

  glow(x: number, strength: number, color: T.Color) {
    this.spill.visible = strength > 0.004
    this.spill.position.x = x
    this.spill.material.uniforms.strength.value = strength
    this.spill.material.uniforms.tint.value.copy(color)
  }

  dispose() {
    this.darkMap.dispose()
    this.lightMap.dispose()
  }
}
