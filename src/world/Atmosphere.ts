import * as T from 'three'
import { radius } from './World'

const MOTES = 150
const HEIGHT = 4.6

// Localized additive light around the lead pedestal: a soft shaft, slow dust and a floor
// halo. There is no full-screen pass, so the cost stays with the pixels they cover.
export class Atmosphere extends T.Group {
  private uniforms = {
    time: { value: 0 },
    level: { value: 1 },
    pulse: { value: 0 },
    wave: { value: 1 },
    pixels: { value: 800 },
    tint: { value: new T.Color(0xd0ff00) },
  }

  private shock = new T.Group()
  private wall: T.Mesh

  constructor() {
    super()
    this.name = 'Atmosphere'
    this.position.z = radius
    const light = (options: T.ShaderMaterialParameters) =>
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        toneMapped: false,
        ...options,
      })

    const shaft = new T.Mesh(
      new T.CylinderGeometry(0.5, 1.62, HEIGHT, 64, 1, true),
      light({
        side: T.DoubleSide,
        vertexShader: /* glsl */ `
          varying vec3 vN, vV;
          varying float vH;
          void main() {
            vec4 p = modelViewMatrix * vec4(position, 1.0);
            vN = normalMatrix * normal;
            vV = -p.xyz;
            vH = uv.y;
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: /* glsl */ `
          uniform float level, pulse;
          varying vec3 vN, vV;
          varying float vH;
          void main() {
            float body = pow(abs(dot(normalize(vN), normalize(vV))), 2.6);
            float fade = smoothstep(0.0, 0.3, vH) * smoothstep(1.0, 0.55, vH);
            gl_FragColor = vec4(0.86, 0.93, 1.0, body * fade * (0.085 + 0.06 * pulse) * level);
          }`,
      }),
    )
    shaft.position.y = 0.42 + HEIGHT / 2

    const seeds = new Float32Array(MOTES * 3)
    const traits = new Float32Array(MOTES * 2)
    let seed = 7919
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < MOTES; i++) {
      const angle = random() * Math.PI * 2
      const r = Math.sqrt(random()) * 2
      seeds.set([Math.cos(angle) * r, random() * 3.2, Math.sin(angle) * r], i * 3)
      traits.set([random(), 0.5 + random()], i * 2)
    }
    const dust = new T.BufferGeometry()
    dust.setAttribute('position', new T.BufferAttribute(seeds, 3))
    dust.setAttribute('trait', new T.BufferAttribute(traits, 2))
    const motes = new T.Points(
      dust,
      light({
        vertexShader: /* glsl */ `
          uniform float time, pixels, pulse;
          attribute vec2 trait;
          varying float vGlow;
          void main() {
            vec3 p = position;
            float phase = trait.x * 6.2832;
            p.y = mod(p.y + time * 0.045 * trait.y, 3.2);
            p.x += 0.16 * sin(time * 0.21 * trait.y + phase);
            p.z += 0.16 * cos(time * 0.17 * trait.y + phase);
            float inside = 1.0 - smoothstep(0.55, 1.75, length(p.xz));
            float ends = smoothstep(0.0, 0.35, p.y) * smoothstep(3.2, 2.3, p.y);
            vGlow = (0.16 + 0.84 * inside) * ends * (0.62 + 0.38 * sin(time * 0.7 + phase * 3.0));
            vec4 view = modelViewMatrix * vec4(p.x, p.y + 0.5, p.z, 1.0);
            gl_PointSize = pixels * (0.014 + 0.018 * trait.x) * (1.0 + 0.5 * pulse) / -view.z;
            gl_Position = projectionMatrix * view;
          }`,
        fragmentShader: /* glsl */ `
          uniform float level;
          varying float vGlow;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(0.93, 0.97, 1.0, pow(max(0.0, 1.0 - d), 1.8) * vGlow * 0.85 * level);
          }`,
      }),
    )
    motes.frustumCulled = false

    const halo = new T.Mesh(
      new T.PlaneGeometry(6.2, 6.2).rotateX(-Math.PI / 2),
      light({
        vertexShader:
          'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: /* glsl */ `
          uniform float level, pulse;
          uniform vec3 tint;
          varying vec2 vP;
          void main() {
            float r = length(vP);
            float glow = exp(-max(0.0, r - 1.6) * 3.4) * smoothstep(3.1, 2.2, r);
            float wave = exp(-pow((r - 1.6 - 1.4 * (1.0 - pulse)) / 0.09, 2.0)) * pulse;
            gl_FragColor = vec4(tint, (glow * (0.13 + 0.2 * pulse) + wave * 0.32) * level);
          }`,
      }),
    )
    halo.position.y = 0.012

    // The intro wave crosses the platform as a ring on the floor and a low wall of light.
    const onPlatform = /* glsl */ `
      uniform float level, wave;
      uniform vec3 tint;
      varying vec3 vWorld;
      float platform() {
        return smoothstep(4.46, 4.3, length(vWorld.xz));
      }
      float envelope() {
        return smoothstep(0.0, 0.05, wave) * pow(1.0 - wave, 0.8);
      }`
    const ring = new T.Mesh(
      new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2),
      light({
        vertexShader:
          'varying vec3 vWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: /* glsl */ `
          ${onPlatform}
          void main() {
            float behind = 1.6 + 5.6 * wave - length(vWorld.xz - vec2(0.0, ${radius.toFixed(2)}));
            float crest = exp(-pow(behind / 0.075, 2.0));
            float wake = step(0.0, behind) * exp(-behind * 1.5);
            vec3 color = mix(tint, vec3(1.0), 0.55 * crest);
            gl_FragColor = vec4(color, (crest * 0.95 + wake * 0.3) * envelope() * platform() * level);
          }`,
      }),
    )
    ring.position.set(0, 0.016, -radius)
    this.wall = new T.Mesh(
      new T.CylinderGeometry(1, 1, 0.7, 96, 1, true).translate(0, 0.35, 0),
      light({
        side: T.DoubleSide,
        vertexShader:
          'varying vec3 vWorld;varying float vH;void main(){vH=uv.y;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: /* glsl */ `
          ${onPlatform}
          varying float vH;
          void main() {
            gl_FragColor = vec4(tint, pow(1.0 - vH, 2.6) * 0.42 * envelope() * platform() * level);
          }`,
      }),
    )
    this.wall.position.y = 0.016
    this.shock.add(ring, this.wall)
    this.add(halo, shaft, motes, this.shock)
  }

  set(level: number, pulse: number, pixels: number, wave = 1) {
    this.shock.visible = wave > 0 && wave < 1
    this.uniforms.wave.value = wave
    const reach = 1.6 + 5.6 * wave
    this.wall.scale.set(reach, 1, reach)
    this.visible = level > 0.004
    this.uniforms.level.value = level
    this.uniforms.pulse.value = pulse
    this.uniforms.pixels.value = pixels
  }

  advance(dt: number) {
    this.uniforms.time.value = (this.uniforms.time.value + dt) % 3600
  }
}
