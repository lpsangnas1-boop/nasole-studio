import * as T from 'three'
// SwiftShader spends most of the frame multisampling small triangles.
// During orbit motion use a single-sample buffer and a simple copy to the canvas.
export class MotionBuffer {
  private target = new T.WebGLRenderTarget(1, 1, { depthBuffer: true, stencilBuffer: false })
  private quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { source: { value: this.target.texture } },
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'uniform sampler2D source;varying vec2 tex;void main(){gl_FragColor=texture2D(source,tex);}',
    }),
  )
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  constructor() {
    this.quad.frustumCulled = false
  }
  render(r: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
    this.target.setSize(r.domElement.width, r.domElement.height)
    r.setRenderTarget(this.target)
    r.render(scene, camera)
    r.setRenderTarget(null)
    r.info.autoReset = false
    r.render(this.quad, this.camera)
    r.info.autoReset = true
  }
  dispose() {
    this.target.dispose()
    this.quad.geometry.dispose()
    this.quad.material.dispose()
  }
}
