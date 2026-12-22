import * as T from 'three'
import type { World } from './World'

const LAYER = 1
// Heights in pedestal space: the polished face and the overlay just above its shadows.
const FACE = 0.423
const OVERLAY = 0.4312

const _plane = new T.Vector3()
const _size = new T.Vector2()
const _size3 = new T.Vector3()

// Reflects only the lead shoe, in its own pedestal or in the inspection floor, at half resolution.
export class FloorMirror {
  private target = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType })
  private camera = new T.PerspectiveCamera()
  private matrix = new T.Matrix4()
  private lift = new T.Matrix4()
  private surface: T.Mesh<T.CircleGeometry, T.ShaderMaterial>
  private world: World
  private lead = -1
  private model?: T.Object3D
  private state: 'idle' | 'compiling' | 'ready' = 'idle'
  private fade = 0
  /** Draw calls and triangles of the last reflection pass. */
  cost = { calls: 0, triangles: 0 }

  constructor(world: World) {
    this.world = world
    this.camera.layers.set(LAYER)
    if (world.lights) for (const light of Object.values(world.lights)) light.layers.enable(LAYER)
    this.surface = new T.Mesh(
      new T.CircleGeometry(1.6, 72).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        uniforms: {
          map: { value: this.target.texture },
          projector: { value: this.matrix },
          strength: { value: 0 },
          texel: { value: new T.Vector2() },
        },
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          uniform mat4 projector;
          varying vec4 vUv4;
          varying vec2 vP;
          varying vec3 vWorld;
          void main() {
            vec4 world = modelMatrix * vec4(position, 1.0);
            vUv4 = projector * world;
            vP = position.xz;
            vWorld = world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map;
          uniform float strength;
          uniform vec2 texel;
          varying vec4 vUv4;
          varying vec2 vP;
          varying vec3 vWorld;
          void main() {
            vec2 at = vUv4.xy / vUv4.w;
            vec4 sum = texture2D(map, at) * 2.0;
            for (int i = 0; i < 8; i++) {
              float a = float(i) * 0.7854;
              float r = i % 2 == 0 ? 1.4 : 2.8;
              sum += texture2D(map, at + vec2(cos(a), sin(a)) * r * texel);
            }
            sum *= 0.1;
            float grazing = 1.0 - max(0.0, normalize(cameraPosition - vWorld).y);
            float k = strength * (0.24 + 0.56 * grazing * grazing) * smoothstep(1.6, 1.3, length(vP));
            // Convert the color before weighting it, or bright shoes would add up to more than white.
            gl_FragColor = vec4(sum.rgb / max(sum.a, 0.001), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            gl_FragColor *= sum.a * k;
          }`,
      }),
    )
    this.surface.name = 'PedestalReflection'
    this.surface.matrixAutoUpdate = false
    this.surface.matrixWorldAutoUpdate = false
    this.surface.renderOrder = 1
    this.surface.visible = false
    world.scene.add(this.surface)
  }

  private assign(index: number) {
    const { model } = this.world.mounts[index]
    if (this.lead === index && this.model === model) return
    this.model?.traverse((o) => o.layers.disable(LAYER))
    model.traverse((o) => o.layers.enable(LAYER))
    this.lead = index
    this.model = model
    this.state = 'idle'
    this.fade = 0
  }

  private aim(camera: T.PerspectiveCamera, height: number) {
    const m = this.camera
    // Look from below with a mirrored up vector, as if through the surface.
    camera.getWorldDirection(_plane)
    m.position.copy(camera.position).setY(2 * height - camera.position.y)
    m.up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    m.up.y *= -1
    m.lookAt(m.position.x + _plane.x, m.position.y - _plane.y, m.position.z + _plane.z)
    m.updateMatrixWorld()
    // The view is flipped sideways, so the off-axis shift has to be flipped too.
    m.projectionMatrix.copy(camera.projectionMatrix)
    m.projectionMatrix.elements[8] *= -1
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert()
    this.matrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(m.projectionMatrix)
      .multiply(m.matrixWorldInverse)
  }

  /** Render the reflection when visible. `wanted` is its strength before the fade-in. */
  update(
    renderer: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    index: number,
    wanted: number,
    dt: number,
    redraw: () => void,
    floor?: T.Object3D,
  ) {
    this.cost.calls = this.cost.triangles = 0
    this.surface.visible = false
    const slot = this.world.mounts[index]
    if (wanted < 0.01 || !slot.ready) return
    this.assign(index)
    const { scene } = this.world
    const face = floor ?? slot.base
    face.updateWorldMatrix(true, false)
    _plane.set(0, floor ? 0.018 : FACE, 0).applyMatrix4(face.matrixWorld)
    if (camera.position.y <= _plane.y) return
    this.aim(camera, _plane.y)

    if (this.state === 'idle') {
      // Rendering to a texture needs its own programs. Build them without stalling a frame.
      this.state = 'compiling'
      const model = this.model
      const previous = renderer.getRenderTarget()
      renderer.setRenderTarget(this.target)
      const compiled = renderer.compileAsync(slot.pivot, this.camera, scene)
      renderer.setRenderTarget(previous)
      void compiled.then(() => {
        if (this.model !== model || this.state !== 'compiling') return
        this.state = 'ready'
        redraw()
      })
    }
    if (this.state !== 'ready') return
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + Math.max(dt, 1 / 120) / 0.35)
      redraw()
    }

    renderer.getDrawingBufferSize(_size).multiplyScalar(0.5).floor()
    if (this.target.width !== _size.x || this.target.height !== _size.y) {
      this.target.setSize(Math.max(2, _size.x), Math.max(2, _size.y))
      this.surface.material.uniforms.texel.value.set(1 / _size.x, 1 / _size.y)
    }
    renderer.setRenderTarget(this.target)
    renderer.render(scene, this.camera)
    renderer.setRenderTarget(null)
    this.cost.calls = renderer.info.render.calls
    this.cost.triangles = renderer.info.render.triangles

    this.lift.makeTranslation(0, floor ? 0.0185 : OVERLAY, 0)
    if (floor) this.lift.scale(_size3.set(1.3, 1, 1.3))
    this.surface.matrix.copy(face.matrixWorld).multiply(this.lift)
    this.surface.matrixWorld.copy(this.surface.matrix)
    this.surface.material.uniforms.strength.value = wanted * this.fade
    this.surface.visible = true
  }

  dispose() {
    this.state = 'idle'
    this.model = undefined
    this.target.dispose()
  }
}
