// Describe a shoe as USD text and JPEG maps for Quick Look on iPhone and iPad. Runs in the browser.
// UsdPreviewSurface has no vertex tint and Quick Look ignores normal strength, so both are baked:
// faces are grouped by their mean occlusion, and normal maps are rewritten at the wanted strength.
const EDGES = [0.12, 0.28, 0.42, 0.55, 0.66, 0.76, 0.85, 0.94]
const short = (v, digits) => String(+v.toFixed(digits))
const tuples = (values, size, digits) => {
  const out = []
  for (let i = 0; i < values.length; i += size)
    out.push('(' + values.slice(i, i + size).map((v) => short(v, digits)).join(',') + ')')
  return out.join(',')
}

/**
 * Find which sides of each face can be seen, by drawing the shoe from all around.
 * Quick Look may draw one side only, and many panels on the site rely on both.
 * Returns two bits for each face: 1 for the front and 2 for the back. Hidden faces get 0.
 */
function visibleSides(T, meshes) {
  const size = 1100
  const renderer = new T.WebGLRenderer()
  const target = new T.WebGLRenderTarget(size, size, { magFilter: T.NearestFilter, minFilter: T.NearestFilter })
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `attribute vec3 face; varying vec3 vFace;
      void main() { vFace = face; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vFace;
      void main() { gl_FragColor = vec4(vFace, gl_FrontFacing ? 1.0 : 0.5); }`,
  })
  const scene = new T.Scene()
  let total = 0
  const first = meshes.map((mesh) => {
    const start = total
    const g = mesh.geometry.toNonIndexed()
    const count = g.attributes.position.count
    const ids = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const id = 1 + start + Math.floor(i / 3)
      ids.set([(id & 255) / 255, ((id >> 8) & 255) / 255, (id >> 16) / 255], i * 3)
    }
    g.setAttribute('face', new T.BufferAttribute(ids, 3))
    const copy = new T.Mesh(g, material)
    copy.matrixAutoUpdate = false
    copy.matrix.copy(mesh.matrixWorld)
    scene.add(copy)
    total += count / 3
    return start
  })
  scene.updateMatrixWorld(true)
  const ball = new T.Box3().setFromObject(scene).getBoundingSphere(new T.Sphere())
  const r = ball.radius
  const camera = new T.OrthographicCamera(-r, r, r, -r, 0, 4 * r)
  const pixels = new Uint8Array(size * size * 4)
  const seen = [new Uint32Array(total), new Uint32Array(total)]
  const views = 90
  for (let i = 0; i < views; i++) {
    const y = 1 - (2 * i + 1) / views
    const turn = i * Math.PI * (3 - Math.sqrt(5))
    const flat = Math.sqrt(1 - y * y)
    camera.position.set(Math.cos(turn) * flat, y, Math.sin(turn) * flat).multiplyScalar(2 * r).add(ball.center)
    camera.lookAt(ball.center)
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
    for (let k = 0; k < pixels.length; k += 4) {
      const id = pixels[k] | (pixels[k + 1] << 8) | (pixels[k + 2] << 16)
      if (id) seen[pixels[k + 3] > 200 ? 0 : 1][id - 1]++
    }
  }
  renderer.dispose()
  renderer.forceContextLoss()
  return meshes.map((mesh, m) => {
    const index = mesh.geometry.index
    const sides = new Uint8Array(index.count / 3)
    for (let f = 0; f < sides.length; f++)
      sides[f] = (seen[0][first[m] + f] > 2 ? 1 : 0) | (seen[1][first[m] + f] > 2 ? 2 : 0)
    // Keep the neighbors as well. Slivers and deep corners can fall between the pixels.
    for (let ring = 0; ring < 2; ring++) {
      const corner = new Uint8Array(mesh.geometry.attributes.position.count)
      for (let i = 0; i < index.count; i++) corner[index.getX(i)] |= sides[Math.floor(i / 3)]
      for (let f = 0; f < sides.length; f++)
        if (!sides[f]) sides[f] = corner[index.getX(3 * f)] | corner[index.getX(3 * f + 1)] | corner[index.getX(3 * f + 2)]
    }
    return sides
  })
}

export async function describe(T, root) {
  root.updateMatrixWorld(true)
  const visible = []
  root.traverseVisible((o) => o.isMesh && visible.push(o))
  const faces = visibleSides(T, visible)
  const surfaces = new Map()
  const box = new T.Box3()
  const [p, n, face, a, b] = Array.from({ length: 5 }, () => new T.Vector3())
  for (const [m, mesh] of visible.entries()) {
    const { geometry: g, material: mat } = mesh
    for (const map of [mat.map, mat.normalMap, mat.roughnessMap])
      if (map && (map.repeat.x !== 1 || map.repeat.y !== 1 || map.offset.x || map.offset.y || !map.flipY))
        throw Error(mat.name + ' has a texture transform that USD export does not write')
    const { position, normal, uv, color } = g.attributes
    const turn = new T.Matrix3().getNormalMatrix(mesh.matrixWorld)
    for (let i = 0; i < g.index.count; i += 3) {
      const sides = faces[m][i / 3]
      if (!sides) continue
      const corners = [0, 1, 2].map((k) => g.index.getX(i + k))
      const light = color ? corners.reduce((sum, v) => sum + color.getX(v), 0) / 3 : 1
      const bin = EDGES.filter((edge) => light > edge).length
      const key = [
        mat.color.getHexString(),
        mat.map?.source.uuid,
        mat.normalMap?.source.uuid,
        mat.roughnessMap?.source.uuid,
        ...[mat.normalScale.x, mat.roughness, mat.metalness, mat.clearcoat, mat.clearcoatRoughness].map((v) =>
          short(v ?? 0, 3),
        ),
        bin,
      ].join()
      let s = surfaces.get(key)
      if (!s)
        surfaces.set(
          key,
          (s = { mat, points: [], normals: [], uvs: [], index: [], seen: new Map(), light: 0 }),
        )
      for (const side of [1, -1]) {
      if (!(sides & (side > 0 ? 1 : 2))) continue
      const out = corners.map((v) => {
        const id = side * v + ':' + mesh.id + side
        let at = s.seen.get(id)
        if (at === undefined) {
          s.seen.set(id, (at = s.points.length / 3))
          p.fromBufferAttribute(position, v).applyMatrix4(mesh.matrixWorld)
          n.fromBufferAttribute(normal, v).applyMatrix3(turn).normalize().multiplyScalar(side)
          box.expandByPoint(p)
          s.points.push(p.x, p.y, p.z)
          s.normals.push(n.x, n.y, n.z)
          s.uvs.push(uv.getX(v), uv.getY(v))
        }
        return at
      })
      const corner = (target, k) => target.fromArray(s.points, out[k] * 3)
      face.crossVectors(corner(a, 1).sub(corner(p, 0)), corner(b, 2).sub(p))
      if (!face.lengthSq()) continue
      s.index.push(...(side > 0 ? out : [out[0], out[2], out[1]]))
      s.light += light
      }
    }
  }

  // Stand the shoe on the floor, centered on its anchor.
  const shift = [-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2]
  const files = {}
  const maps = new Map()
  const store = async (tex, strength) => {
    const key = tex.source.uuid + ':' + (strength ?? '')
    if (!maps.has(key)) {
      const { width, height } = tex.image
      const canvas = Object.assign(document.createElement('canvas'), { width, height })
      const ctx = canvas.getContext('2d')
      ctx.drawImage(tex.image, 0, 0)
      if (strength !== undefined) {
        const image = ctx.getImageData(0, 0, width, height)
        const d = image.data
        for (let i = 0; i < d.length; i += 4) {
          n.set((d[i] / 127.5 - 1) * strength, (d[i + 1] / 127.5 - 1) * strength, d[i + 2] / 127.5 - 1)
          n.normalize().addScalar(1).multiplyScalar(127.5)
          ;[d[i], d[i + 1], d[i + 2]] = [n.x, n.y, n.z]
        }
        ctx.putImageData(image, 0, 0)
      }
      const name = `textures/map_${maps.size}.jpg`
      maps.set(key, name)
      files[name] = canvas.toDataURL('image/jpeg', 0.9).split(',')[1]
    }
    return maps.get(key)
  }

  const meshes = []
  const looks = []
  for (const s of surfaces.values()) {
    if (!s.index.length) continue
    const id = meshes.length
    const { mat } = s
    const tint = mat.color.clone().multiplyScalar(s.light / (s.index.length / 3))
    const base = `/Root/Materials/M${id}`
    const sampler = (name, file, space, extra = '') => `
        def Shader "${name}"
        {
            uniform token info:id = "UsdUVTexture"
            asset inputs:file = @${file}@
            float2 inputs:st.connect = <${base}/UV.outputs:result>
            token inputs:sourceColorSpace = "${space}"
            token inputs:wrapS = "repeat"
            token inputs:wrapT = "repeat"${extra}
            float3 outputs:rgb
            float outputs:g
        }`
    const scale = (r, g, bl) =>
      `\n            float4 inputs:scale = (${[r, g, bl].map((v) => short(v, 4)).join(', ')}, 1)`
    const shaders = []
    const inputs = []
    if (mat.map) {
      shaders.push(sampler('Color', await store(mat.map), 'sRGB', scale(...tint.toArray())))
      inputs.push(`color3f inputs:diffuseColor.connect = <${base}/Color.outputs:rgb>`)
    } else inputs.push(`color3f inputs:diffuseColor = (${tuples(tint.toArray(), 3, 4).slice(1, -1)})`)
    if (mat.normalMap) {
      const file = await store(mat.normalMap, +short(mat.normalScale.x, 3))
      shaders.push(sampler('Relief', file, 'raw', scale(2, 2, 2) + '\n            float4 inputs:bias = (-1, -1, -1, 0)'))
      inputs.push(`normal3f inputs:normal.connect = <${base}/Relief.outputs:rgb>`)
    }
    if (mat.roughnessMap) {
      const r = mat.roughness
      shaders.push(sampler('Rough', await store(mat.roughnessMap), 'raw', scale(r, r, r)))
      inputs.push(`float inputs:roughness.connect = <${base}/Rough.outputs:g>`)
    } else inputs.push(`float inputs:roughness = ${short(mat.roughness, 3)}`)
    inputs.push(
      `float inputs:metallic = ${short(mat.metalness, 3)}`,
      `float inputs:clearcoat = ${short(mat.clearcoat ?? 0, 3)}`,
      `float inputs:clearcoatRoughness = ${short(mat.clearcoatRoughness ?? 0, 3)}`,
    )
    looks.push(`
    def Material "M${id}"
    {
        token outputs:surface.connect = <${base}/Surface.outputs:surface>

        def Shader "Surface"
        {
            uniform token info:id = "UsdPreviewSurface"
            ${inputs.join('\n            ')}
            token outputs:surface
        }

        def Shader "UV"
        {
            uniform token info:id = "UsdPrimvarReader_float2"
            string inputs:varname = "st"
            float2 outputs:result
        }
${shaders.join('\n')}
    }`)
    const points = s.points.map((v, i) => v + shift[i % 3])
    meshes.push(`
        def Mesh "Part${id}" (
            prepend apiSchemas = ["MaterialBindingAPI"]
        )
        {
            uniform bool doubleSided = 1
            int[] faceVertexCounts = [${Array(s.index.length / 3).fill(3).join(',')}]
            int[] faceVertexIndices = [${s.index.join(',')}]
            rel material:binding = <${base}>
            normal3f[] normals = [${tuples(s.normals, 3, 3)}] (
                interpolation = "vertex"
            )
            point3f[] points = [${tuples(points, 3, 5)}]
            texCoord2f[] primvars:st = [${tuples(s.uvs, 2, 4)}] (
                interpolation = "vertex"
            )
            uniform token subdivisionScheme = "none"
        }`)
  }
  const usda = `#usda 1.0
(
    customLayerData = {
        string creator = "NASOLE Studio"
    }
    defaultPrim = "Root"
    metersPerUnit = 1
    upAxis = "Y"
)

def Xform "Root" (
    kind = "component"
)
{
    token preliminary:anchoring:type = "plane"
    token preliminary:planeAnchoring:alignment = "horizontal"

    def Xform "Shoe"
    {${meshes.join('\n')}
    }

    def Scope "Materials"
    {${looks.join('\n').replace(/^(?=.)/gm, '    ')}
    }
}
`
  return { usda, files, size: box.getSize(new T.Vector3()).toArray(), parts: meshes.length }
}
