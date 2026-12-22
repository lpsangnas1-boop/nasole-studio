// Checks the scroll story in a browser. It has its own port, so it can run beside browser.mjs.
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { sizes } from './layout.mjs'
const server = await preview({ preview: { port: 4176, host: '127.0.0.1', strictPort: true } })
const url = 'http://127.0.0.1:4176/'
const executablePath =
  process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  // Scrolling tells the story of the shoe in front, on both reduced and full motion.
  for (const reducedMotion of ['reduce', 'no-preference']) {
    const tale = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion })
    tale.setDefaultTimeout(35000)
    tale.on('pageerror', (e) => errors.push(e))
    tale.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await tale.goto(url + '#collection')
    await tale.waitForSelector('.webgl')
    const chapter = (n) =>
      tale.evaluate((n) => {
        const box = document.querySelector(`.chapter:nth-child(${n})`).getBoundingClientRect()
        window.scrollTo({ top: box.top + scrollY + (box.height - innerHeight) / 2, behavior: 'instant' })
      }, n)
    await chapter(2)
    await tale.waitForSelector('#pins .layer:not([hidden])')
    assert.equal(await tale.locator('#pins .layer:not([hidden])').count(), 6)
    assert.equal(await tale.evaluate(() => document.getElementById('hero').inert), true)
    const place = await tale.evaluate(() => scrollY)
    // A layer opens the exploded inspector, and leaving it returns to the same chapter.
    await tale.click('#pins .layer >> nth=0')
    await tale.waitForSelector('.ready #explode[aria-pressed="true"]')
    await tale.click('#back')
    await tale.waitForSelector('body:not(.focus)')
    await tale.waitForFunction((y) => Math.abs(scrollY - y) < 3, place)
    await tale.waitForSelector('.chapter:nth-child(2).on')
    await tale.waitForSelector('#pins .layer:not([hidden])')
    // Labels go away with the next chapter, and arrow keys change the shoe that is shown.
    await chapter(3)
    await tale.waitForSelector('.chapter:nth-child(3).on')
    await tale.waitForFunction(() => !document.querySelector('#pins .layer'))
    await tale.keyboard.press('ArrowRight')
    await tale.waitForFunction(() => /Court 01/.test(document.getElementById('story-inspect').textContent))
    await tale.click('#story-steps button:nth-child(5)')
    await tale.waitForSelector('.chapter:nth-child(5).on')
    await tale.click('#story-inspect')
    await tale.waitForSelector('.ready')
    assert.match(tale.url(), /#shoe\/court-01$/)
    // The logo leads to the showroom itself, not to the end of the story.
    await tale.evaluate(() => document.querySelector('header .logo').click())
    await tale.waitForSelector('body:not(.focus)')
    await tale.waitForFunction(() => scrollY === 0 && !document.body.classList.contains('telling'))
    await tale.click('#view-all')
    await tale.waitForFunction(
      () => Math.abs(document.getElementById('collection').getBoundingClientRect().top) < 90,
    )
    await tale.click('footer a[href="#home"]')
    await tale.waitForFunction(() => scrollY === 0)
    await tale.waitForFunction(() => !document.getElementById('hero').inert)
    await tale.close()
  }
  console.log('Scroll story passed')
  // At every screen size the text and buttons fit between the header and the chapter controls.
  const fit = await browser.newPage({ reducedMotion: 'reduce' })
  await fit.addInitScript(() => localStorage.setItem('sole.lang.v1', 'vi'))
  await fit.goto(url)
  await fit.waitForSelector('.webgl')
  for (const [width, height] of sizes) {
    await fit.setViewportSize({ width, height })
    const problems = await fit.evaluate(async () => {
      await document.fonts.ready
      const problems = []
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
      for (const [i, chapter] of [...document.querySelectorAll('.chapter')].entries()) {
        const box = chapter.getBoundingClientRect()
        window.scrollTo({ top: box.top + scrollY + (box.height - innerHeight) / 2, behavior: 'instant' })
        await frame()
        await frame()
        const header = document.querySelector('header').getBoundingClientRect().bottom
        const controls = [...document.querySelectorAll('#story-nav :is(a, button)')]
        for (const node of chapter.querySelectorAll('.kicker, h2, p, ol, .hero-links > *')) {
          const r = node.getBoundingClientRect()
          if (!r.width) continue
          const name = i + 1 + ' ' + (node.id || node.tagName)
          if (r.top < header - 1 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth)
            problems.push(name + ' outside')
          for (const control of controls) {
            const c = control.getBoundingClientRect()
            if (r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top)
              problems.push(name + ' under controls')
          }
        }
        for (const control of controls) {
          const c = control.getBoundingClientRect()
          if (c.left < 0 || c.right > innerWidth || c.bottom > innerHeight || c.width < 24 || c.height < 24)
            problems.push(i + 1 + ' control')
        }
      }
      if (document.documentElement.scrollWidth > innerWidth) problems.push('wide page')
      return problems
    })
    assert.deepEqual(problems, [], 'Story text at ' + width + ' × ' + height)
  }
  await fit.close()
  console.log('Story text fits at ' + sizes.length + ' viewport sizes')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
