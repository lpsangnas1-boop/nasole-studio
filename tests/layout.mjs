import assert from 'node:assert/strict'
export async function checkLayout(p, url) {
  await p.goto(url + '#shoe/velocity-x')
  await p.waitForSelector('.ready')
  await p.click('#explode')
  await p.waitForFunction(() => document.querySelector('#slider').value === '100')
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 844],
    [430, 932],
    [600, 800],
    [768, 1024],
    [568, 320],
    [667, 375],
    [760, 412],
    [790, 390],
    [844, 390],
    [801, 690],
    [885, 690],
    [980, 720],
    [981, 720],
    [1024, 768],
    [1141, 800],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height })
    await p.evaluate(async () => {
      await document.fonts.ready
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      )
    })
    const check = await p.evaluate(() => {
      const errors = []
      const panel = document.getElementById('details').getBoundingClientRect()
      const isPhone = panel.left < 1
      const rects = [
        ...document.querySelectorAll(
          '#worktop button,#presets button,#reset,#add,#size-jump,#angles,#pins button',
        ),
      ]
        .map((b) => [b, b.getBoundingClientRect()])
        .filter(([, r]) => r.width > 0)
      for (const [b, r] of rects) {
        if (r.x < -0.1 || r.right > innerWidth + 0.1 || r.top < 0 || r.bottom > innerHeight + 0.1)
          errors.push('outside ' + (b.id || b.ariaLabel))
        if (!isPhone && !b.closest('#details') && r.right > panel.left + 0.1)
          errors.push('panel ' + (b.id || b.ariaLabel))
        for (const [c, t] of rects)
          if (
            b !== c &&
            r.left < t.right - 0.2 &&
            r.right > t.left + 0.2 &&
            r.top < t.bottom - 0.2 &&
            r.bottom > t.top + 0.2
          )
            errors.push('covered ' + (b.id || b.ariaLabel) + '/' + (c.id || c.ariaLabel))
      }
      for (const id of ['panel-scroll', 'details', 'home']) {
        const el = document.getElementById(id)
        if (el.scrollWidth > el.clientWidth + 1)
          errors.push(id + ' overflow ' + (el.scrollWidth - el.clientWidth))
      }
      return [document.querySelectorAll('.layer:not([hidden])').length, errors]
    })

    assert.deepEqual(check, [6, []], 'Overlapping or missing controls at ' + width + ' × ' + height)
  }
  console.log('Exploded inspection controls passed at 21 viewport sizes')
}
