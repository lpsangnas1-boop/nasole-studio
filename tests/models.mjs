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
// Expose the app's own Three.js instance to the page.
const three = {
  name: 'harness-three',
  resolveId: (id) => (id === '/harness-three.js' ? id : undefined),
  load: (id) => (id === '/harness-three.js' ? "export * from 'three'" : undefined),
}
const server = await createServer({
  plugins: [three],
  server: { host: '127.0.0.1', port: 5179, strictPort: true },
})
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
  // Browser tests use the software path, so compile and drive the hardware shaders here.
  const effects = await page.evaluate(async () => {
    const T = await import('/harness-three.js')
    const { World } = await import('/src/world/World.ts')
    const { StudioController } = await import('/src/world/StudioMode.ts')
    const { shoeEffects } = await import('/src/world/ShoeEffects.ts')
    const { recolor, separate } = await import('/src/controllers/ProductControls.ts')
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const renderer = new T.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true })
    renderer.setSize(160, 100, false)
    const world = new World(renderer, false, 64, false)
    const slot = world.mounts[0]
    const fx = shoeEffects(slot.model)
    const studio = new StudioController()
    const camera = new T.PerspectiveCamera(38, 1.6, 0.025, 60)
    camera.position.set(0, 1.87, 6.66)
    camera.lookAt(0, 0.9, 2.35)
    camera.updateMatrixWorld()
    const gl = renderer.getContext()
    const draw = () => {
      renderer.render(world.scene, camera)
      const px = new Uint8Array(160 * 100 * 4)
      gl.readPixels(0, 0, 160, 100, gl.RGBA, gl.UNSIGNED_BYTE, px)
      return px
    }
    const differs = (a, b) => a.reduce((n, v, i) => n + (Math.abs(v - b[i]) > 12 ? 1 : 0), 0) > 200
    const fabric = () => {
      let mat
      slot.model.traverse((o) => {
        if (o.material?.userData.slot === 'fabric') mat ??= o.material
      })
      return mat
    }
    const hex = () => '#' + fabric().color.getHexString()
    const colors = slot.p.colorways.map((c) => c.colors.fabric)
    const report = {}

    world.pose(0, 0)
    const start = draw()
    let ready = false
    for (let i = 0; i < 200 && !ready; i++) {
      world.mirror.update(renderer, camera, 0, 1, 0.5, () => {})
      ready = world.mirror.cost.triangles > 0
      if (!ready) await wait(20)
    }
    report.reflection = ready && differs(start, draw())

    recolor(slot, 2, () => {})
    report.sweepStarts = fx.sweeping && hex() === colors[2]
    // Follow the front itself. A fixed delay can land after it has left the shoe.
    for (let i = 0; i < 200 && fx.sweeping && fx.front.x < -0.2; i++) await wait(10)
    const during = draw()
    await wait(1300)
    report.sweepEnds = !fx.sweeping && differs(during, draw())

    const plain = draw()
    for (const mode of ['xray', 'clay']) {
      studio.apply(world, slot, mode, 1, 0)
      report[mode] = differs(plain, draw())
      studio.apply(world, slot, 'dark', 1, 0)
      report[mode + 'Restored'] = hex() === colors[2] && !fabric().transparent && fabric().depthWrite
    }
    // A color chosen between two visits must survive the second one.
    recolor(slot, 1, () => {}, false)
    for (const mode of ['xray', 'clay']) {
      studio.apply(world, slot, mode, 1, 0)
      studio.apply(world, slot, 'dark', 1, 0)
      report[mode + 'KeepsColor'] = hex() === colors[1]
    }
    studio.apply(world, slot, 'xray', 1, 0)
    separate(slot, 0)
    studio.keepInsertsVisible(slot)
    report.inserts = slot.model.getObjectByName('Core').visible
    studio.apply(world, slot, 'dark', 1, 0)
    report.insertsHidden = !slot.model.getObjectByName('Core').visible
    // Flex with real shadows, so the depth shader is compiled as well.
    renderer.shadowMap.enabled = world.lights.key.castShadow = true
    const rest = draw()
    fx.flex({ heel: 1, mid: 0.4, fore: 0.8, bend: 1 })
    report.flex = differs(rest, draw())
    fx.flex({ heel: 0, mid: 0, fore: 0, bend: 0 })
    report.flexRestored = !differs(rest, draw())
    const heights = () => slot.model.children[0].children.map((o) => o.position.y)
    separate(slot, 1)
    const open = heights()
    const shown = draw()
    fx.setGlow(1, 1, 0)
    report.edgeLight = differs(shown, draw())
    separate(slot, [1, 1, 1, 1, 1, 1])
    report.fractions = heights().every((y, i) => y === open[i])
    separate(slot, [0.5, 0, 0, 0, 0, 0.5])
    report.insertsStay = slot.model.getObjectByName('Core').visible
    separate(slot, 0)
    fx.setGlow(0, 0)
    report.programs = renderer.info.programs.every((p) => !p.diagnostics)
    report.gl = gl.getError() === 0
    // One hologram draw later must not add a program that the warm-up missed.
    const { ShaderWarmup } = await import('/src/core/ShaderWarmup.ts')
    const warm = new ShaderWarmup(renderer, world.scene, camera)
    warm.start()
    report.warmupFinishes = (await warm.finish(8000)) === true
    const count = renderer.info.programs.length
    draw()
    report.warmupCovers = renderer.info.programs.length === count
    warm.stop()
    report.warmupStops = (await warm.finish(50)) === false

    // The side facing the camera gets light from behind the shoe as well as in front of it.
    const { fill } = world.lights
    world.aimLights(0, 0.2, 1)
    const front = fill.intensity
    world.aimLights(Math.PI, 0.2, 1)
    report.fillFollows = fill.intensity > front + 0.5 && fill.position.z < 0
    world.aimLights(Math.PI, 0.2, 0)
    report.fillRests = fill.intensity === world.fillLevel && fill.position.z > 0

    // Only the leading shoe takes part in shadows.
    const casts = (i) => {
      let on = false
      world.mounts[i].model.traverse((o) => (on ||= o.isMesh && o.castShadow))
      return on
    }
    world.pose(0, 0)
    report.leadCasts = casts(0) && !casts(1)
    world.disposeEnvs()
    renderer.dispose()
    return report
  })
  for (const [name, ok] of Object.entries(effects)) assert.equal(ok, true, 'Shader effects: ' + name)
  console.log('Sweep, hologram, clay, reflection, flex, edge light and restored finishes passed')
  console.log('GLB load, reuse, material isolation, layer checks, assembly and missing file passed')
} finally {
  await browser.close()
  await server.close()
}
