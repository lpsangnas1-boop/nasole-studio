// Render the transparent catalog images from the live models, finishes and studio lights.
// Usage: npm run render:thumbnails [-- output folder]
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'

const out = resolve(process.argv[2] || 'public/assets/thumbnails')
await mkdir(out, { recursive: true })
const server = await createServer({
  cacheDir: 'node_modules/.vite-thumbnails',
  server: { host: '127.0.0.1', port: 5190 },
  optimizeDeps: { include: ['three', 'three/addons/utils/BufferGeometryUtils.js', 'gsap'] },
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text())
  })
  await page.route('**/thumbnail-studio', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>NASOLE</title>' }),
  )
  await page.goto(server.resolvedUrls.local[0] + 'thumbnail-studio')
  await page.exposeFunction('storeImage', async (name, data) => {
    assert.match(name, /^[a-z0-9-]+$/)
    assert.ok(data.startsWith('data:image/webp;base64,'))
    const file = Buffer.from(data.split(',')[1], 'base64')
    await writeFile(join(out, name + '.webp'), file)
    console.log(name, file.length, 'bytes')
  })
  await page.evaluate(async () => {
    const { T } = await import('/scripts/export-modules.js')
    const { World } = await import('/src/world/World.ts')
    const { products } = await import('/src/data/products.ts')
    const { recolor } = await import('/src/controllers/ProductControls.ts')
    const [width, height, detail] = [840, 520, 2]
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(width * detail, height * detail, false)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.94
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const world = new World(renderer)
    world.lights.key.castShadow = true
    world.lights.key.shadow.intensity = 0.8
    const camera = new T.PerspectiveCamera(19, width / height, 0.1, 40)
    const azimuth = -0.4,
      elevation = 0.3
    const out = Object.assign(document.createElement('canvas'), { width, height })
    const ctx = out.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    const shoot = () => {
      renderer.render(world.scene, camera)
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(renderer.domElement, 0, 0, width, height)
    }
    for (const [i, p] of products.entries()) {
      world.pose(i, 1)
      world.aimLights(azimuth, elevation, 1)
      // Leave only the shoe. The page supplies the background and shadow.
      world.scene.traverse((o) => {
        if (o.isMesh || o.isPoints) o.layers.set(1)
      })
      world.mounts[i].model.traverse((o) => o.layers.set(0))
      world.scene.updateMatrixWorld(true)
      const center = new T.Box3().setFromObject(world.mounts[i].model).getCenter(new T.Vector3())
      camera.clearViewOffset()
      camera.position
        .set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
        .multiplyScalar(6.9)
        .add(center)
      camera.lookAt(center)
      shoot()
      // Center the silhouette, so that every pair sits at the same place in its card.
      const { data } = ctx.getImageData(0, 0, width, height)
      let [left, right, top, bottom] = [width, 0, height, 0]
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
          if (data[(x + y * width) * 4 + 3] > 8) {
            left = Math.min(left, x)
            right = Math.max(right, x)
            top = Math.min(top, y)
            bottom = Math.max(bottom, y)
          }
      camera.setViewOffset(width, height, (left + right) / 2 - 403, (top + bottom) / 2 - 282, width, height)
      for (const variant of p.colorways.keys()) {
        recolor(world.mounts[i], variant, () => {}, false)
        world.setAccentColor(p.colorways[variant].colors.accent)
        world.syncAccentRim(0.16)
        shoot()
        await window.storeImage(p.slug + (variant ? '-' + variant : ''), out.toDataURL('image/webp', 0.86))
      }
    }
  })
} finally {
  await browser?.close()
  await server.close()
}
