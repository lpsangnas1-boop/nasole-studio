// Render the transparent catalog images from the live models, finishes and studio lights,
// then set the 1200 x 630 link preview of every shoe from the same renders.
// Usage: npm run render:thumbnails [-- thumbnail folder, preview folder]
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'

const out = resolve(process.argv[2] || 'public/assets/thumbnails')
const shareOut = resolve(process.argv[3] || 'public/assets/share')
await mkdir(out, { recursive: true })
await mkdir(shareOut, { recursive: true })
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
  const shoes = await page.evaluate(async () => {
    const shoes = []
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
        if (!variant)
          shoes.push({
            slug: p.slug,
            name: p.name.replace('NASOLE ', ''),
            category: p.category,
            image: renderer.domElement.toDataURL('image/png'),
          })
      }
    }
    return shoes
  })

  const card = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await card.route('**/share-card', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>NASOLE</title>' }),
  )
  await card.goto(server.resolvedUrls.local[0] + 'share-card')
  const fonts = '/node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2'
  const shoot = async (name, kicker, title, shoe, behind = []) => {
    await card.evaluate(
      async ({ kicker, title, shoe, behind, fonts }) => {
        const style = `
          @font-face { font-family: Anton; src: url(${fonts}) }
          @font-face { font-family: Inter; src: url(/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2) }
          * { margin: 0; box-sizing: border-box }
          body { width: 1200px; height: 630px; overflow: hidden; position: relative; color: #edede8; font-family: Anton;
            background: radial-gradient(circle at 66% 38%, #4a4c4e 0, #242628 30%, #101112 58%, #0a0a0a 80%) }
          .logo { position: absolute; left: 60px; top: 48px; font-size: 40px; letter-spacing: -.04em; transform: skewX(-10deg) scaleX(1.14); transform-origin: left }
          b, .dot { color: #d0ff00; font-weight: 400 }
          .copy { position: absolute; left: 60px; bottom: 56px }
          p { font: 600 19px Inter; letter-spacing: .12em; text-transform: uppercase; display: flex; align-items: center; gap: 16px; margin-bottom: 18px }
          i { width: 34px; height: 15px; transform: skewX(-22deg); background: repeating-linear-gradient(90deg, #d0ff00 0 9px, transparent 9px 12.5px) }
          h1 { font-size: ${behind.length ? 88 : 118}px; line-height: .98; font-weight: 400; letter-spacing: -.015em; text-transform: uppercase; white-space: pre-line }
          .floor { position: absolute; left: 420px; top: 338px; width: 770px; height: 196px; border-radius: 50%; border: 3px solid #d0ff00;
            background: radial-gradient(#0a0a0a 20%, #1b1d1e 72%); box-shadow: 0 0 44px #d0ff0055, inset 0 0 40px #000 }
          img { position: absolute }
          .shoe { width: 860px; left: 395px; top: -8px; filter: drop-shadow(0 22px 16px #000a) }
          .back { filter: brightness(.55) drop-shadow(0 10px 10px #000a) }`
        document.body.innerHTML = `<style>${style}</style><div class="floor"></div>
          ${behind.map((src, i) => `<img class="back" src="${src}" style="width:300px;left:${[395, 720, 905, 555][i]}px;top:${[112, 6, 34, 18][i]}px">`).join('')}
          <img class="shoe" src="${shoe}"><div class="logo">NASOLE<b>.</b></div>
          <div class="copy"><p><i></i>${kicker}</p><h1>${title}<span class="dot">.</span></h1></div>`
        await Promise.all([...document.images].map((img) => img.decode()))
        await Promise.all(['Anton', 'Inter'].map((f) => document.fonts.load('40px ' + f)))
      },
      { kicker, title, shoe, behind, fonts },
    )
    const file = await card.screenshot({ type: 'jpeg', quality: 86 })
    await writeFile(join(shareOut, name + '.jpg'), file)
    console.log('share/' + name, file.length, 'bytes')
  }
  for (const s of shoes) await shoot(s.slug, s.category, s.name.replace(' ', '\n'), s.image)
  await shoot(
    'showroom',
    'Interactive 3D showroom',
    'Beyond\nthe surface',
    shoes[0].image,
    shoes.slice(1).map((s) => s.image),
  )
} finally {
  await browser?.close()
  await server.close()
}
