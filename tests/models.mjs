import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
// One tetrahedron per part, assembled in memory so no proprietary test models ship.
const tetra = new Float32Array([
  0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0,
  1, 0,
])
const json = JSON.stringify({
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [0, 1, 2, 3] }],
  nodes: ['Upper', 'Insole', 'Midsole', 'Outsole'].map((name, i) => ({
    name,
    mesh: 0,
    translation: [0, 1 - i / 3, 0],
  })),
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
  materials: [{ name: 'fabric' }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 12, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 1] },
  ],
  bufferViews: [{ buffer: 0, byteLength: tetra.byteLength }],
  buffers: [{ byteLength: tetra.byteLength }],
})
const data = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4))
const header = (...words) => Buffer.from(new Uint32Array(words).buffer)
const file = Buffer.concat([
  header(0x46546c67, 2, data.length + tetra.byteLength + 28, data.length, 0x4e4f534a),
  data,
  header(tetra.byteLength, 0x004e4942),
  Buffer.from(tetra.buffer),
])
const server = await createServer({ server: { host: '127.0.0.1', port: 5179, strictPort: true } })
await server.listen()
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  let requests = 0
  await page.route('**/harness', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>NASOLE model test</title>' }),
  )
  await page.route('**/fixture.glb', (r) => {
    requests++
    return r.fulfill({ contentType: 'model/gltf-binary', body: file })
  })
  await page.route('**/missing.glb', (r) => r.fulfill({ status: 404, body: '' }))
  await page.goto('http://127.0.0.1:5179/harness')
  const result = await page.evaluate(async () => {
    const { ResourceManager } = await import('/src/core/ResourceManager.ts')
    const { products } = await import('/src/data/products.ts')
    const { layers, recolor, separate } = await import('/src/controllers/ProductControls.ts')
    const manager = new ResourceManager({
      extensions: { has: () => false },
      capabilities: { isWebGL2: true },
    })
    const p = { ...products[0], modelUrl: '/fixture.glb' }
    const load = () => manager.load(p, () => {})
    const model = await load(),
      other = await load(),
      slot = { model, p }
    const parts = layers(slot)
    const start = parts[0].position.y
    separate(slot, 1)
    const moved = parts[0].position.y > start
    separate(slot, 0)
    recolor(slot, 1, () => {}, false)
    const independent =
      parts[0].material.color.getHex() !== other.getObjectByName('Upper').material.color.getHex()
    const rejected = await manager
      .load({ ...p, modelUrl: '/missing.glb' }, () => {})
      .then(
        () => false,
        () => true,
      )
    model.children[0].remove(parts[0])
    const partial = layers(slot).length
    const extra = model.children[0]
    extra.add(parts[0])
    const optional = parts.slice(1, 3).map((part, i) => {
      const node = part.clone()
      node.name = ['Shank', 'Core'][i]
      extra.add(node)
      return node
    })
    separate(slot, 0)
    const hidden = optional.every((n) => !n.visible)
    separate(slot, 1)
    const shown = optional.every((n) => n.visible)
    separate(slot, 0)
    manager.dispose()
    return [
      parts.length,
      moved,
      parts[0].position.y === start,
      independent,
      rejected,
      partial,
      hidden,
      shown,
    ]
  })
  assert.deepEqual(result, [4, true, true, true, true, 0, true, true])
  assert.equal(requests, 1)
  const stats = await page.evaluate(async () => {
    const { products } = await import('/src/data/products.ts')
    const { footwear } = await import('/src/world/ProceduralFootwear.ts')
    const { setFootwearDetail } = await import('/src/world/geometry.ts')
    const { normalize } = await import('/src/world/World.ts')
    const { layers, recolor, separate } = await import('/src/controllers/ProductControls.ts')
    const report = []
    function check(ok, reason) {
      if (!ok) throw Error(reason)
    }
    for (const rich of [true, false])
      for (const p of products) {
        const raw = footwear(p, rich)
        const slot = { p, model: normalize(raw, p) }
        check(layers(slot).length === (p.profile === 'slide' ? 4 : 6), p.slug + ' incomplete assembly')
        raw.traverse((mesh) => {
          if (!mesh.isMesh) return
          const g = mesh.geometry
          for (const a of Object.values(g.attributes)) {
            check(a.array.every(Number.isFinite), p.slug + ' invalid attribute')
            check(a.count === g.attributes.position.count, p.slug + ' vertex count')
          }
          check(!!g.attributes.color === mesh.material.vertexColors, p.slug + ' vertex colors')
          check(
            g.index.array.every((x) => x < g.attributes.position.count),
            p.slug + ' out of range',
          )
        })
        function triangles(near) {
          setFootwearDetail(raw, near)
          let count = 0
          raw.traverseVisible((mesh) => {
            if (!mesh.isMesh) return
            const g = mesh.geometry,
              { start, count: size } = g.drawRange
            check(size > 0 && size % 3 === 0 && start + size <= g.index.count, p.slug + ' draw range')
            count += size / 3
          })
          return count
        }
        const full = triangles(true),
          far = triangles(false)
        check(far > 0 && far < 0.55 * full, p.slug + ' distant detail budget')
        check(triangles(true) === full, p.slug + ' detail restoration')
        for (const [i, c] of p.colorways.entries()) {
          recolor(slot, i, () => {}, false)
          raw.traverse((o) => {
            const name = o.material?.userData.slot
            if (name)
              check(
                '#' + o.material.color.getHexString() === c.colors[name],
                p.slug + ' ' + name + ' color',
              )
          })
        }
        separate(slot, 1)
        check(
          layers(slot).every((o) => o.visible),
          p.slug + ' visible in exploded view',
        )
        separate(slot, 0)
        check(triangles(true) === full, p.slug + ' hidden inserts')
        if (rich) report.push({ name: p.slug, full, far })
      }
    return report
  })
  console.table(stats)
  console.log('GLB load, reuse, material isolation, layer checks, assembly and missing file passed')
} finally {
  await browser.close()
  await server.close()
}
