import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { checkLayout } from './layout.mjs'
const server = await preview({ preview: { port: 4173, host: '127.0.0.1', strictPort: true } })
const url = 'http://127.0.0.1:4173/'
const executablePath =
  process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
const errors = []
async function makePage(options) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
    ...options,
  })
  page.setDefaultTimeout(35000)
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  return page
}
// The intro lasts under three seconds, so find, check and press the button in a single step.
const skipIntro = (page) =>
  page.waitForFunction(() => {
    const skip = document.getElementById('skip')
    if (!skip.checkVisibility()) return false
    const { x, y, width, height } = skip.getBoundingClientRect()
    if (!skip.contains(document.elementFromPoint(x + width / 2, y + height / 2))) return false
    const hud = document.getElementById('intro-hud').checkVisibility()
    skip.click()
    return hud
  })
async function capture(page, name) {
  if (!process.env.CAPTURES) return
  mkdirSync(process.env.CAPTURES, { recursive: true })
  await page.waitForTimeout(300)
  await page.screenshot({ path: process.env.CAPTURES + '/' + name + '.png' })
}
async function mobileFraming(page) {
  const boxes = await page.evaluate(() => {
    const rect = (id) => document.getElementById(id).getBoundingClientRect()
    return {
      visible: rect('add').bottom <= innerHeight && rect('add').top >= rect('details').top,
      small: [...document.querySelectorAll('#inspector button, #drawer button, #cart, #pins button')]
        .filter((b) => b.offsetWidth && (b.offsetWidth < 44 || b.offsetHeight < 44))
        .map((b) => b.outerHTML),
      collision: [...document.querySelectorAll('#pins button:not([hidden])')].some((b) => {
        const r = b.getBoundingClientRect()
        return (
          r.bottom > rect('hud').top || r.top < rect('compare').bottom || r.x < 0 || r.right > innerWidth
        )
      }),
    }
  })
  assert.equal(boxes.visible, true)
  assert.deepEqual(boxes.small, [])
  assert.equal(boxes.collision, false)
}
// Validate the composited viewport, not just WebGL draw calls. The crimson
// Court 01 shoe must be visible between the top bar and the camera buttons.
async function crimsonVisible(page) {
  const png = await page.screenshot()
  const count = await page.evaluate(async (data) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + data
    await img.decode()
    const c = document.createElement('canvas')
    c.width = innerWidth
    c.height = innerHeight
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0, c.width, c.height)
    const pixels = g.getImageData(50, 70, 290, 245).data
    let red = 0
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i] > 110 && pixels[i] > pixels[i + 1] * 1.65 && pixels[i] > pixels[i + 2] * 1.5) red++
    return red
  }, png.toString('base64'))
  assert.ok(count > 800, 'Court 01 was missing from the mobile screenshot')
}
try {
  const p = await makePage()
  const start = Date.now()
  await p.goto(url)
  await p.waitForSelector('.webgl')
  assert.equal(await p.locator('#grid article').count(), 5)
  assert.equal(await p.evaluate(() => window.soleMetrics), undefined)
  assert.equal(await p.locator('#skip').isVisible(), false)
  console.log('Production showroom visible after', Date.now() - start, 'ms')
  await capture(p, 'landing')
  await p.mouse.click(895, 387)
  await p.waitForSelector('.ready')
  await p.click('#add')
  assert.match(await p.innerText('#validation'), /size/)
  await p.click('#features')
  await p.locator('.pin:visible').first().click()
  await p.waitForSelector('#info p')
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('#info p').count(), 0)
  await p.click('#explode')
  await p.waitForFunction(() => document.querySelector('#slider').value === '100')
  await capture(p, 'layers')
  assert.equal(
    await p.evaluate(() => {
      const ids = Array.from(document.querySelectorAll('[id]'), (e) => e.id)
      return ids.length === new Set(ids).size
    }),
    true,
  )
  assert.equal(await p.locator('#pins .layer').count(), 6)
  await p.click('#pins button[aria-label="Shank"]')
  assert.match(await p.innerText('#material-note'), /carbon/i)
  await p.click('[data-layer="Core"]')
  assert.match(await p.innerText('#material-note'), /densities/)
  await p.keyboard.press('2')
  await p.waitForFunction(() => document.querySelector('#angles').textContent.includes('180°'))
  const pose = await p.innerText('#angles')
  await p.locator('#slider').press('PageDown')
  const partial = await p.inputValue('#slider')
  await p.click('#compare-next')
  await p.click('#compare-next')
  assert.match(p.url(), /#shoe\/street-90$/)
  assert.equal(await p.inputValue('#slider'), partial)
  assert.equal(await p.innerText('#angles'), pose)
  await p.click('#compare-prev')
  await p.click('#compare-prev')
  await p.click('#reset')
  await p.waitForFunction(() => document.querySelector('#angles').textContent.includes('012°'))
  await p.keyboard.press('ArrowRight')
  await p.waitForFunction(() => document.querySelector('#angles').textContent.includes('000°'))
  await p.locator('#slider').press('Home')
  assert.equal(await p.inputValue('#slider'), '0')
  assert.equal(await p.getAttribute('#explode', 'aria-pressed'), 'false')
  assert.equal(await p.isVisible('#separation'), false)
  for (const view of ['Front', 'Heel', 'Top', 'Outsole', 'Medial', 'Lateral']) {
    const button = p.locator('#presets').getByRole('button', { name: view, exact: true })
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
  }
  await p.mouse.move(330, 400)
  await p.mouse.down()
  await p.mouse.move(630, 300, { steps: 3 })
  await p.mouse.up()
  await p.click('#swatches button:nth-child(2)')
  await p.click('#sizes button[data-size="39"].sold')
  assert.match(await p.innerText('#validation'), /sold out/)
  await p.click('#validation button')
  assert.equal(await p.innerText('#color'), 'Bone White')
  assert.equal(await p.getAttribute('[data-size="39"]', 'aria-pressed'), 'true')
  await p.click('[data-unit="US"]')
  assert.equal(await p.innerText('[data-size="39"]'), '6.5')
  await p.click('[data-unit="UK"]')
  assert.equal(await p.innerText('[data-size="39"]'), '5.5')
  await p.click('[data-unit="EU"]')
  await p.click('#swatches button:nth-child(2)')
  assert.match(await p.innerText('#validation'), /sold out/)
  await p.click('#sizes button[data-size="40"]')
  await p.click('#add')
  await p.waitForSelector('#drawer[open]')
  assert.match(await p.innerText('#items'), /Obsidian.*EU 40/)
  const increase = p.getByRole('button', { name: 'Increase quantity' })
  await increase.press('Enter')
  await increase.press('Space')
  await p.getByRole('button', { name: 'Decrease quantity' }).press('Enter')
  await p.locator('.remove').press('Space')
  await p.waitForSelector('#drawer[open] #undo')
  assert.equal(await p.isVisible('#subtotal'), false)
  await p.locator('#restore').press('Enter')
  assert.match(await p.innerText('#subtotal'), /298.00/)
  await p.keyboard.press('Escape')
  await p.click('#back')
  await p.waitForSelector('body:not(.focus)')
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.innerText('#number'), '02')
  await p.keyboard.press('ArrowLeft')
  assert.equal(await p.innerText('#number'), '01')
  console.log('Raycast, detail, inspection, separation, variants, cart and keyboard return passed')
  await p.mouse.move(900, 410)
  await p.mouse.down()
  await p.mouse.move(490, 415, { steps: 4 })
  await p.mouse.up()
  assert.equal(await p.innerText('#number'), '02')
  assert.equal(await p.isVisible('#inspector'), false)
  await p.click('#index button:nth-child(3)')
  assert.equal(await p.innerText('#number'), '03')
  await p.click('#prev')
  await p.click('#next')
  await p.click('#hero .primary')
  await p.waitForSelector('.ready')
  assert.match(p.url(), /#shoe\/street-90$/)
  await p.goBack()
  await p.waitForSelector('body:not(.focus)')
  await p.goForward()
  await p.waitForSelector('.ready')
  await p.click('#swatches button:nth-child(2)')
  await p.reload()
  await p.waitForSelector('.ready')
  assert.match(await p.innerText('#details'), /Street 90/i)
  assert.equal(await p.innerText('#color'), 'Glacier Blue')
  await p.click('#back')
  await p.waitForSelector('body:not(.focus)')
  await p.click('#view-all')
  await p.waitForSelector('.scrolled')
  await capture(p, 'collection')
  await p.click('#grid article:nth-child(4) h3')
  await p.waitForSelector('.ready')
  assert.match(await p.innerText('#details'), /DRIFT/i)
  assert.doesNotMatch(await p.innerText('#details'), /lac(e|ing)/i)
  await p.click('#explode')
  assert.equal(await p.locator('#pins .layer').count(), 4)
  await p.click('#back')
  await p.waitForSelector('body:not(.focus)')
  assert.ok((await p.evaluate(() => scrollY)) > 0)
  await p.click('header [href="#about"]')
  await p.click('#textures button:nth-child(3)')
  assert.match(await p.innerText('#sample-info'), /twill/)
  await p.reload()
  await p.waitForSelector('.webgl')
  assert.equal(await p.innerText('#count'), '2')
  await p.click('#cart')
  await p.click('.remove')
  await p.waitForSelector('.empty')
  await p.click('#dismiss')
  await p.evaluate(() => {
    window.scrollTo(0, 0)
    document
      .querySelector('canvas')
      .getContext('webgl2')
      .getExtension('WEBGL_lose_context')
      .loseContext()
  })
  await p.waitForSelector('.fallback')
  await p.waitForSelector('#poster')
  console.log(
    'Drag, comparison, history, material samples, keyboard cart, persistence and context loss passed',
  )
  await p.close()
  const mobile = await makePage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await mobile.goto(url)
  await mobile.waitForSelector('.webgl')
  await capture(mobile, 'mobile')
  const session = await mobile.context().newCDPSession(mobile)
  for (const [type, x] of [
    ['touchStart', 295],
    ['touchMove', 242],
    ['touchMove', 174],
    ['touchEnd', 0],
  ]) {
    await session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 540 }] : [] })
  }
  await mobile.waitForFunction(() => document.querySelector('#number').textContent === '02')
  await mobile.tap('#featured')
  await mobile.waitForSelector('.ready')
  assert.equal(await mobile.evaluate(() => document.body.scrollWidth <= innerWidth), true)
  await mobile.waitForTimeout(300)
  await crimsonVisible(mobile)
  await mobileFraming(mobile)
  await capture(mobile, 'phone-focus')
  await mobile.tap('#explode')
  await mobile.waitForFunction(() => document.querySelector('#slider').value === '100')
  await mobileFraming(mobile)
  await mobile.tap('#compare-next')
  await mobileFraming(mobile)
  await capture(mobile, 'phone-street')
  await mobile.tap('#compare-next')
  await mobile.tap('#features')
  await mobile.tap('#swatches button:nth-child(2)')
  await mobileFraming(mobile)
  await capture(mobile, 'phone-lime')
  await mobile.tap('#features')
  await mobile.tap('#size-jump')
  await mobile.tap('#sizes button[data-size="41"]')
  await mobile.tap('#add')
  await mobile.waitForSelector('#drawer[open]')
  await mobileFraming(mobile)
  await mobile.tap('#continue')
  await mobile.waitForSelector('#drawer.receipt')
  assert.match(await mobile.innerText('#items'), /no payment processed/i)
  assert.equal(await mobile.innerText('#compact-count'), '0')
  await capture(mobile, 'phone-receipt')
  await mobile.tap('#continue')
  await mobile.waitForSelector('body:not(.focus)')
  await mobile.tap('#toggle')
  await mobile.tap('header [data-tech]')
  await mobile.waitForSelector('#technology')
  await mobile.close()
  console.log('Touch swipe, mobile cart and technology navigation passed')
  const gallery = await makePage()
  await gallery.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : original.call(this, type, ...args)
    }
  })
  await gallery.goto(url)
  await gallery.waitForSelector('.fallback')
  // The story turns into plain text, without a tall empty scroll area.
  const plain = await gallery.evaluate(() => ({
    height: document.getElementById('story').offsetHeight,
    shown: [...document.querySelectorAll('.chapter-copy')].filter(
      (n) => n.offsetHeight && getComputedStyle(n).opacity === '1',
    ).length,
  }))
  assert.ok(plain.height < 800, 'static story height ' + plain.height)
  assert.equal(plain.shown, 4)
  await gallery.click('#story-inspect')
  await gallery.waitForSelector('.ready')
  await gallery.click('#back')
  await gallery.waitForSelector('body:not(.focus)')
  await gallery.click('#cart')
  await gallery.click('#continue')
  await gallery.waitForSelector('.ready')
  assert.match(gallery.url(), /#shoe\/velocity-x$/)
  await gallery.click('#features')
  await gallery.click('#parts button:first-child')
  await gallery.waitForSelector('#info p')
  await gallery.click('#back')
  await gallery.waitForSelector('body:not(.focus)')
  await gallery.click('#next')
  await gallery.click('#poster')
  await gallery.click('#swatches button:nth-child(2)')
  await gallery.click('#sizes button[data-size="41"]')
  await gallery.click('#add')
  assert.match(await gallery.innerText('#items'), /Bone White/)
  await gallery.close()
  console.log('WebGL-free shopping passed')
  const normal = await makePage({
    reducedMotion: 'no-preference',
    viewport: { width: 1024, height: 720 },
  })
  await normal.addInitScript(() => {
    window.__preIntro = null
    document.addEventListener('DOMContentLoaded', () => {
      window.__preIntro = {
        pending: document.documentElement.classList.contains('intro-pending'),
        bodyOpacity: getComputedStyle(document.body).opacity,
        heroOpacity: getComputedStyle(document.getElementById('hero')).opacity,
        railOpacity: getComputedStyle(document.getElementById('rail')).opacity,
        posterOpacity: getComputedStyle(document.getElementById('poster')).opacity,
      }
    })
  })
  await normal.goto(url)
  await normal.waitForSelector('.webgl')
  await normal.waitForSelector('#skip', { state: 'hidden' })
  assert.deepEqual(
    await normal.evaluate(() => window.__preIntro),
    { pending: true, bodyOpacity: '0', heroOpacity: '0', railOpacity: '0', posterOpacity: '0' },
  )
  assert.equal(
    await normal.evaluate(() => document.documentElement.classList.contains('intro-pending')),
    false,
  )
  assert.equal(await normal.locator('#intro-hud').isVisible(), false)
  assert.equal(
    await normal.evaluate(() => document.body.classList.contains('intro')),
    false,
  )
  assert.equal(
    await normal.evaluate(() => getComputedStyle(document.querySelector('#hero h1 span')).opacity),
    '1',
  )
  await normal.evaluate(() => {
    for (let i = 0; i < 5; i++) document.querySelector('#featured').click()
  })
  await normal.waitForSelector('.ready')
  await normal.click('#swatches button:nth-child(3)')
  await normal.click('#explode')
  await normal.waitForFunction(() => document.querySelector('#slider').value === '100')
  await normal.click('#compare-next')
  await normal.click('#compare-prev')
  await normal.click('#back')
  await normal.waitForSelector('body:not(.focus)')
  await normal.click('#next')
  await normal.waitForFunction(() => document.querySelector('#number').textContent === '02')
  // Verify intro replays on fresh top-of-page load and skips cleanly mid-assembly.
  await normal.goto(url)
  await skipIntro(normal)
  await normal.waitForSelector('#skip', { state: 'hidden' })
  assert.equal(await normal.locator('#intro-hud').isVisible(), false)
  assert.equal(
    await normal.evaluate(() => document.body.classList.contains('intro')),
    false,
  )
  await normal.click('#inspect')
  await normal.waitForSelector('.ready')
  // Verify Group A: Bespoke Lab coloring, shareable URL, custom cart line, Daylight & X-Ray modes, Dual Compare, Material Loupe & Replay intro.
  await normal.click('#studio-bar button[data-studio="daylight"]')
  assert.equal(await normal.evaluate(() => document.body.classList.contains('daylight')), true)
  await normal.click('#studio-bar button[data-studio="xray"]')
  assert.equal(await normal.evaluate(() => document.body.classList.contains('xray')), true)
  await normal.click('#studio-bar button[data-studio="clay"]')
  assert.equal(await normal.evaluate(() => document.body.classList.contains('clay')), true)
  await normal.click('#studio-bar button[data-studio="dark"]')
  assert.equal(await normal.evaluate(() => document.body.classList.contains('clay')), false)
  assert.equal(await normal.evaluate(() => document.body.classList.contains('xray')), false)
  // Verify 3D Studio Pro controls: Auto-Spin, Flex Test, Quality cycle & Telemetry HUD.
  await normal.click('#spin-toggle')
  assert.equal(await normal.getAttribute('#spin-toggle', 'aria-pressed'), 'true')
  await normal.click('#spin-toggle')
  assert.equal(await normal.getAttribute('#spin-toggle', 'aria-pressed'), 'false')
  await normal.click('#flex-toggle')
  assert.equal(await normal.getAttribute('#flex-toggle', 'aria-pressed'), 'true')
  await normal.click('#flex-toggle')
  assert.equal(await normal.getAttribute('#flex-toggle', 'aria-pressed'), 'false')
  // Flex reassembles a separated shoe first, and technology pins stop it.
  await normal.click('#explode')
  await normal.waitForFunction(() => document.querySelector('#slider').value === '100')
  await normal.click('#flex-toggle')
  assert.equal(await normal.getAttribute('#flex-toggle', 'aria-pressed'), 'true')
  await normal.waitForFunction(() => document.querySelector('#slider').value === '0')
  await normal.waitForFunction(() => /[1-9]\d*%/.test(document.querySelector('#flex-toggle').textContent))
  await normal.click('#features')
  assert.equal(await normal.getAttribute('#flex-toggle', 'aria-pressed'), 'false')
  await normal.click('#features')
  await normal.click('#quality-cycle')
  assert.match(await normal.innerText('#quality-cycle'), /ultra/i)
  await normal.click('#quality-cycle')
  assert.match(await normal.innerText('#quality-cycle'), /eco/i)
  await normal.click('#quality-cycle')
  assert.match(await normal.innerText('#quality-cycle'), /auto/i)
  await normal.click('#stats-toggle')
  await normal.waitForSelector('#perf-hud:not([hidden])')
  assert.match(await normal.innerText('#perf-hud'), /FPS.*TRIS.*DPR/)
  await normal.click('#stats-toggle')
  await normal.waitForSelector('#perf-hud', { state: 'hidden' })
  await normal.click('#custom-toggle')
  await normal.waitForSelector('#bespoke:not([hidden])')
  await normal.click('#zones button[data-zone="Upper"]')
  await normal.click('#pigments button[data-hex="#2b59c3"]')
  await normal.click('#zones button[data-zone="Accent"]')
  await normal.click('#pigments button[data-hex="#cd3123"]')
  assert.match(normal.url(), /#shoe\/velocity-x\?b=[0-9a-f]{54}$/)
  await normal.click('#sizes button[data-size="42"]')
  await normal.click('#add')
  await normal.waitForSelector('#drawer[open]')
  assert.match(await normal.innerText('#items'), /custom lab/i)
  await normal.click('#dismiss')
  await normal.waitForSelector('#drawer', { state: 'hidden' })
  const customUrl = normal.url()
  await normal.goto(customUrl)
  await normal.waitForSelector('.ready')
  assert.equal(await normal.innerText('#color'), 'Custom Lab')
  await normal.click('#open-dual-compare')
  await normal.waitForSelector('#compare-dialog[open]')
  await normal.selectOption('#cmp-sel-1', '4')
  await normal.click('#compare-body button[data-inspect="4"]')
  await normal.waitForSelector('#compare-dialog', { state: 'hidden' })
  assert.match(normal.url(), /#shoe\/terrain/)
  await normal.click('#back')
  await normal.waitForSelector('body:not(.focus)')
  await normal.waitForSelector('#replay', { state: 'visible' })
  await normal.click('#replay')
  await skipIntro(normal)
  await normal.waitForSelector('#skip', { state: 'hidden' })
  await normal.locator('#sample').scrollIntoViewIfNeeded()
  await normal.click('#textures button:nth-child(4)')
  await normal.click('#sample-link')
  await normal.waitForSelector('.ready')
  assert.match(normal.url(), /#shoe\/terrain/)
  await normal.click('#explode')
  await normal.waitForFunction(() => document.querySelector('#slider').value === '100')
  // Verify Group B: Size Finder, AR dialog + offline QR + GLB HTTP 200, Wishlist, Checkout promo/shipping/Orders, Collection filters & EN/VI i18n.
  await normal.click('#explode')
  await normal.waitForFunction(() => document.querySelector('#slider').value === '0')
  await normal.click('#finder-toggle')
  await normal.waitForSelector('#size-finder:not([hidden])')
  await normal.click('#foot-fits button[data-fit="wide"]')
  await normal.click('#finder-apply')
  const focusGeometry = await normal.evaluate(() => ({
    scrollY: window.scrollY,
    headerBottom: document.querySelector('header').getBoundingClientRect().bottom,
    worktopTop: document.getElementById('worktop').getBoundingClientRect().top,
  }))
  assert.equal(focusGeometry.scrollY, 0)
  assert.ok(focusGeometry.worktopTop >= focusGeometry.headerBottom - 1)
  await normal.click('#save-wish')
  assert.equal(await normal.getAttribute('#save-wish', 'aria-pressed'), 'true')
  await normal.click('#open-ar')
  await normal.waitForSelector('#ar-dialog[open]')
  assert.equal(await normal.locator('#ar-body .ar-qr svg path').count(), 1)
  const glbStatus = await normal.evaluate(async () => {
    const href = document.querySelector('#ar-body .ar-download').getAttribute('href')
    const r = await fetch(href, { method: 'HEAD' })
    return r.status
  })
  assert.equal(glbStatus, 200)
  await normal.click('#ar-close')
  await normal.waitForSelector('#ar-dialog', { state: 'hidden' })
  await normal.click('#add')
  await normal.waitForSelector('#drawer[open]')
  await normal.click('#checkout-options summary')
  await normal.fill('#promo-input', 'NASOLE10')
  await normal.click('#promo-apply')
  await normal.click('.ship-group button[data-ship="express"]')
  assert.match(await normal.innerText('#subtotal'), /NASOLE10/)
  // Recipient text must stay text, both in the re-rendered inputs and on the receipt.
  const hostile = '"><img class="injected" alt="x">'
  for (const id of ['name', 'email', 'city']) await normal.fill('#rec-' + id, hostile)
  await normal.click('.ship-group button[data-ship="express"]')
  for (const id of ['name', 'email', 'city'])
    assert.equal(await normal.inputValue('#rec-' + id), hostile)
  assert.equal(await normal.locator('.injected').count(), 0)
  await normal.click('#continue')
  await normal.waitForSelector('#drawer.receipt')
  assert.equal(await normal.locator('.injected').count(), 0)
  assert.ok((await normal.innerText('#items')).includes(hostile + ' · ' + hostile))
  assert.match(await normal.innerText('#items'), /NASOLE10/)
  await normal.click('#drawer-tabs button[data-tab="orders"]')
  assert.ok((await normal.locator('#items .order-card').count()) >= 1)
  await normal.click('#drawer-tabs button[data-tab="saved"]')
  assert.ok((await normal.locator('#items .wish-open').count()) >= 1)
  await normal.click('#dismiss')
  await normal.waitForSelector('#drawer', { state: 'hidden' })
  await normal.click('#back')
  await normal.waitForSelector('body:not(.focus)')
  await normal.click('#filter-cats button[data-prof="boot"]')
  assert.equal(await normal.locator('#grid article:not([hidden])').count(), 1)
  await normal.click('#filter-cats button[data-prof="all"]')
  assert.equal(await normal.locator('#grid article:not([hidden])').count(), 5)
  await normal.click('#lang')
  assert.equal(await normal.innerText('#lang'), 'VI')
  assert.match(await normal.innerText('#collection-title'), /Bộ sưu tập/i)
  await normal.click('#lang')
  assert.equal(await normal.innerText('#lang'), 'EN')
  // Verify Group C: Command Palette (Ctrl+K), Fit Finder 4-step + Radar + preselected EU size, Bespoke Save Build + 4th Drawer tab + Studio Builds gallery, Drops countdown/notify, Journal & Care FAQ.
  await normal.keyboard.press('Control+k')
  await normal.waitForSelector('#search-dialog[open]')
  await normal.fill('#search-input', 'EU 42')
  await normal.keyboard.press('Enter')
  await normal.waitForSelector('.ready')
  assert.equal(await normal.getAttribute('#sizes button[data-size="42"]', 'aria-pressed'), 'true')
  await normal.click('#custom-toggle')
  await normal.waitForSelector('#bespoke:not([hidden])')
  await normal.fill('#custom-build-name', 'Test Cobalt')
  await normal.click('#custom-save')
  assert.match(await normal.innerText('#bespoke-status'), /test cobalt/i)
  await normal.click('#cart')
  await normal.waitForSelector('#drawer[open]')
  await normal.click('#drawer-tabs button[data-tab="builds"]')
  assert.match(await normal.innerText('#items'), /Test Cobalt/)
  await normal.click('#dismiss')
  await normal.waitForSelector('#drawer', { state: 'hidden' })
  await normal.click('#back')
  await normal.waitForSelector('body:not(.focus)')
  await normal.locator('#fit-finder').scrollIntoViewIfNeeded()
  await normal.click('#fit-shell [data-act="basketball"]')
  await normal.click('#fit-shell [data-surf="court"]')
  await normal.click('#fit-shell [data-feel="locked"]')
  await normal.click('#fit-shell [data-qfit="wide"]')
  assert.ok((await normal.locator('#fit-shell .radar-svg polygon').count()) >= 5)
  await normal.click('#fit-launch')
  await normal.waitForSelector('.ready')
  assert.match(normal.url(), /#shoe\/court-01/)
  assert.equal(await normal.getAttribute('#sizes button[data-size="43"]', 'aria-pressed'), 'true')
  await normal.click('#back')
  await normal.waitForSelector('body:not(.focus)')
  await normal.locator('#builds').scrollIntoViewIfNeeded()
  await normal.click('#builds-filters button[data-bfilter="mine"]')
  assert.match(await normal.innerText('#builds-grid'), /test cobalt/i)
  await normal.click('#builds-filters button[data-bfilter="studio"]')
  await normal.click('#builds-grid button[data-studio-load="night-tempo"]')
  await normal.waitForSelector('.ready')
  assert.equal(await normal.innerText('#color'), 'Custom Lab')
  await normal.click('#back')
  await normal.waitForSelector('body:not(.focus)')
  await normal.locator('#drops').scrollIntoViewIfNeeded()
  await normal.fill('#drops-email', 'tester@sole.studio')
  await normal.click('#drops-notify-btn')
  assert.match(await normal.innerText('#drops-status'), /tester@sole\.studio/i)
  await normal.locator('#care').scrollIntoViewIfNeeded()
  await normal.fill('#faq-search', 'NASOLE10')
  assert.equal(await normal.locator('#faq-list .faq-item').count(), 1)
  // Palette actions chosen in the inspector run after the animated return, from
  // a showroom visit and from a direct link.
  const paletteRun = async (query, page = normal) => {
    await page.keyboard.press('Control+k')
    await page.waitForSelector('#search-dialog[open]')
    await page.fill('#search-input', query)
    await page.keyboard.press('Enter')
  }
  const dropsInView = (page = normal) =>
    page.waitForFunction(() => {
      const top = document.getElementById('drops').getBoundingClientRect().top
      return !document.body.classList.contains('focus') && scrollY > 0 && top >= 0 && top < 150
    })
  await paletteRun('EU 42')
  await normal.waitForSelector('.ready')
  await paletteRun('drops')
  await dropsInView()
  await normal.goto(url + '#shoe/drift')
  await normal.waitForSelector('.ready')
  await paletteRun('drops')
  await dropsInView()
  await paletteRun('EU 42')
  await normal.waitForSelector('.ready')
  await paletteRun('replay')
  await skipIntro(normal)
  await normal.waitForSelector('#skip', { state: 'hidden' })
  // With reduced motion the return is immediate, so browser scroll restoration must not win.
  const still = await makePage()
  await still.goto(url)
  await still.waitForSelector('body.webgl')
  await still.click('#inspect')
  await still.waitForSelector('.ready')
  await paletteRun('drops', still)
  await dropsInView(still)
  await still.waitForTimeout(300)
  await dropsInView(still)
  await still.close()
  // Opening a shoe while the scene is still being prepared must not wait or fall back to the gallery.
  const early = await makePage({ reducedMotion: 'no-preference' })
  await early.goto(url, { waitUntil: 'commit' })
  await early.waitForSelector('#grid article', { state: 'attached' })
  await early.evaluate(() => (location.hash = '#shoe/velocity-x'))
  await early.waitForSelector('body.webgl.ready')
  assert.equal(
    await early.evaluate(() => document.documentElement.classList.contains('intro-pending')),
    false,
  )
  await early.close()
  // Closing a shoe leaves #home in the address. A reload there still plays the intro, even when
  // the page is slightly scrolled. A reload further down keeps the reader's place.
  const again = await makePage({ reducedMotion: 'no-preference' })
  await again.goto(url + '#shoe/velocity-x')
  await again.waitForSelector('.ready')
  await again.click('#back')
  await again.waitForSelector('body:not(.focus)')
  assert.match(again.url(), /#home$/)
  await again.evaluate(() => window.scrollTo({ top: 40, behavior: 'instant' }))
  await again.reload()
  await again.waitForSelector('#skip', { state: 'visible' })
  assert.equal(await again.evaluate(() => scrollY), 0)
  await again.waitForSelector('#skip', { state: 'hidden' })
  await again.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }))
  await again.waitForTimeout(300)
  await again.reload()
  await again.waitForSelector('body.webgl')
  assert.equal(await again.locator('#skip').isVisible(), false)
  assert.ok((await again.evaluate(() => scrollY)) > 1000)
  // A link to a section lands there, without the intro.
  await again.goto('about:blank')
  await again.goto(url + '#collection')
  await again.waitForSelector('body.webgl')
  await again.waitForFunction(() => {
    const top = document.getElementById('collection').getBoundingClientRect().top
    return scrollY > 200 && Math.abs(top) < 150
  })
  assert.equal(await again.locator('#skip').isVisible(), false)
  await again.close()
  // Each shoe has a page with its own preview, which opens that shoe. A shared build keeps its colors.
  const preview = await (await fetch(url + 'shoe/court-01/')).text()
  assert.match(preview, /<title>NASOLE Court 01/)
  const image = preview.match(/property="og:image" content="([^"]+)"/)[1]
  assert.match(image, /\/assets\/share\/court-01\.jpg$/)
  const served = await fetch(new URL(new URL(image, url).pathname, url))
  assert.match(served.headers.get('content-type'), /jpeg/)
  const code = 'cd3123'.repeat(9)
  // Pretend to be Safari on an iPhone, the only browser with Quick Look.
  const iphone = await makePage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await iphone.addInitScript(() => {
    const supports = DOMTokenList.prototype.supports
    DOMTokenList.prototype.supports = function (token) {
      return token === 'ar' || supports.call(this, token)
    }
    window.__ar = []
    HTMLAnchorElement.prototype.click = function () {
      window.__ar.push([this.rel, this.getAttribute('href'), this.children.length, this.firstElementChild?.tagName])
    }
    navigator.share = async (data) => void (window.__shared = data)
  })
  await iphone.goto(url + 'shoe/court-01/')
  await iphone.waitForSelector('.ready')
  assert.match(iphone.url(), /\/#shoe\/court-01$/)
  assert.match(await iphone.innerText('#details'), /Court 01/i)
  await iphone.tap('#share-shoe')
  await iphone.waitForFunction(() => window.__shared)
  assert.equal(await iphone.evaluate(() => window.__shared.url), url + 'shoe/court-01/')
  await iphone.tap('#open-ar')
  await iphone.tap('#ar-quick-look')
  const [launch] = await iphone.evaluate(() => window.__ar)
  assert.deepEqual(launch, ['ar', '/assets/ar/court-01.usdz#allowsContentScaling=0', 1, 'IMG'])
  assert.equal(await iphone.locator('#ar-body .ar-qr').count(), 0)
  const model = await fetch(new URL(launch[1], url), { method: 'HEAD' })
  assert.equal(model.status, 200)
  assert.equal(model.headers.get('content-type'), 'model/vnd.usdz+zip')
  await iphone.goto('about:blank')
  await iphone.goto(url + 'shoe/court-01/#b=' + code)
  await iphone.waitForSelector('.ready')
  assert.match(iphone.url(), new RegExp('#shoe/court-01\\?b=' + code + '$'))
  assert.equal(await iphone.innerText('#color'), 'Custom Lab')
  await iphone.close()
  console.log(
    'Cinematic intro, early skip, Group A + Group B + Group C Flagship Tabs & Search suite passed',
  )
  await normal.close()
  const layout = await makePage()
  await checkLayout(layout, url)
  await layout.close()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
