// Bake only the inspection geometry. Level of detail indices are exclusive to
// the live carousel. The companion GLBs keep each layer independently editable.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import { packUsdz, readUsdz } from './usdz.mjs'

const out = resolve(process.argv[2] || 'exports')
await mkdir(out, { recursive: true })
const server = await createServer({
  cacheDir: 'node_modules/.vite-footwear',
  server: { host: '127.0.0.1', port: 5189 },
  optimizeDeps: {
    include: [
      'three',
      'three/addons/utils/BufferGeometryUtils.js',
      'three/addons/loaders/GLTFLoader.js',
      'three/addons/exporters/GLTFExporter.js',
    ],
  },
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  })
  const page = await browser.newPage()
  await page.route('**/model-export', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>SOLE</title>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'model-export')
  page.on('console', (msg) => {
    if (['error', 'info'].includes(msg.type())) console.log(msg.text())
  })
  await page.exposeFunction('storeGLB', async (slug, data) => {
    assert.match(slug, /^[a-z0-9-]+$/)
    const buf = Buffer.from(data.split(',')[1], 'base64')
    assert.equal(buf.readUInt32LE(0), 0x46546c67)
    assert.equal(buf.readUInt32LE(8), buf.length)
    const manifest = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)))
    assert.ok(manifest.images.every((i) => i.bufferView !== undefined))
    assert.ok(manifest.buffers.every((i) => i.uri === undefined))
    await writeFile(join(out, slug + '.glb'), buf)
    console.log(slug, buf.length, 'bytes')
  })
  // iPhone and iPad open USDZ instead.
  await page.exposeFunction('storeUSDZ', async (slug, usda, textures) => {
    assert.match(slug, /^[a-z0-9-]+$/)
    const buf = packUsdz([
      ['model.usda', Buffer.from(usda)],
      ...Object.entries(textures).map(([name, data]) => [name, Buffer.from(data, 'base64')]),
    ])
    assert.equal(readUsdz(buf).size, 1 + Object.keys(textures).length)
    await writeFile(join(out, slug + '.usdz'), buf)
    console.log(slug, buf.length, 'bytes USDZ')
  })
  await page.evaluate(async () => {
    const { describe } = await import('/scripts/usd-scene.js')
    const { T, GLTFExporter, GLTFLoader } = await import('/scripts/export-modules.js')
    const { footwear } = await import('/src/world/ProceduralFootwear.ts')
    const { products } = await import('/src/data/products.ts')
    for (const p of products) {
      const source = footwear(p, true, false)
      const scene = new T.Scene()
      scene.name = p.name
      scene.add(...source.children)
      for (const layer of scene.children) {
        // Store dimensions in metres using a nominal 30 cm last.
        layer.scale.setScalar(0.1)
        for (const [index, mesh] of layer.children.entries()) {
          mesh.name = [layer.name, mesh.material.name || 'insert', index].join('_')
          const g = mesh.geometry
          // Supply an explicit tangent frame for normal maps, including the
          // poles of the sole where one side of the UV cell collapses.
          if (!mesh.material.bumpMap) mesh.material.bumpScale = 1
          // The maps are opaque noise, which JPEG stores in a fraction of the size of PNG.
          const { map, normalMap, roughnessMap, metalness } = mesh.material
          for (const tex of [map, normalMap, roughnessMap]) if (tex) tex.userData.mimeType = 'image/jpeg'
          // Without metal, reuse the gray roughness map. Otherwise the exporter bakes a copy per part.
          if (!metalness) mesh.material.metalnessMap = roughnessMap
          // The exporter writes the sheen color without its strength, which would bleach dark laces.
          const { sheen, sheenColor } = mesh.material
          if (sheen > 0 && sheen < 1) {
            sheenColor.multiplyScalar(sheen)
            mesh.material.sheen = 1
          }
          if (mesh.material.normalMap) {
            g.computeTangents()
            const { tangent, normal } = g.attributes
            const axis = new T.Vector3(),
              n = new T.Vector3()
            for (let i = 0; i < tangent.count; i++) {
              if (axis.fromBufferAttribute(tangent, i).lengthSq() > 0.99) continue
              n.fromBufferAttribute(normal, i)
              if (Math.abs(n.y) < 0.9) axis.set(0, 1, 0)
              else axis.set(1, 0, 0)
              axis.cross(n).normalize()
              tangent.setXYZW(i, axis.x, axis.y, axis.z, 1)
            }
          }
          const colors = g.getAttribute('color')
          if (colors)
            g.setAttribute(
              'color',
              new T.Uint8BufferAttribute(
                Uint8Array.from(colors.array, (v) => Math.round(255 * Math.max(0, Math.min(1, v)))),
                3,
                true,
              ),
            )
        }
      }
      const glb = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: false })
      const imported = (await new GLTFLoader().parseAsync(glb, '')).scene
      const expected = scene.children.map((o) => o.name).join()
      if (imported.children.map((o) => o.name).join() !== expected)
        throw Error(
          p.id + ' layer mismatch ' + expected + ' vs ' + imported.children.map((o) => o.name).join(),
        )
      for (const layer of imported.children)
        for (const mesh of layer.children) {
          const g = mesh.geometry
          if (!g.index || !g.attributes.normal || !g.attributes.uv)
            throw Error(mesh.name + ' missing geometry')
          for (const attribute of Object.values(g.attributes)) {
            if (!attribute.array.every(Number.isFinite)) throw Error(mesh.name + ' invalid geometry')
          }
          const original = scene.getObjectByName(mesh.name)
          if (
            g.index.count !== original.geometry.index.count ||
            original.material.name !== mesh.material.name
          )
            throw Error(mesh.name + ' round-trip failed')
        }
      const data = await new Promise((ok, fail) => {
        const reader = new FileReader()
        reader.onload = () => ok(reader.result)
        reader.onerror = () => fail(reader.error)
        reader.readAsDataURL(new Blob([glb], { type: 'model/gltf-binary' }))
      })
      await window.storeGLB(p.slug, data)
      const usd = await describe(T, scene)
      if (Math.abs(usd.size[0] - 0.3) > 0.06) throw Error(p.slug + ' is not life-size: ' + usd.size)
      await window.storeUSDZ(p.slug, usd.usda, usd.files)
      console.info(p.slug, usd.parts, 'parts', usd.size.map((v) => v.toFixed(3)).join(' x '), 'm')
    }
  })
} finally {
  await browser?.close()
  await server.close()
}
