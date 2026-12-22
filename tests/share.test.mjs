import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sharePage } from '../scripts/share-pages.ts'
import { packUsdz, readUsdz } from '../scripts/usdz.mjs'
import { shareUrl } from '../src/core/share.ts'
import { products } from '../src/data/products.ts'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const value = (page, key) => page.match(new RegExp(`(?:property|name)="${key}"\\s+content="([^"]*)"`))?.[1]

test('every shoe gets its own link preview with absolute addresses', () => {
  const site = 'https://nasole.example'
  for (const p of products) {
    const page = sharePage(html, site, p)
    assert.equal(value(page, 'og:url'), `${site}/shoe/${p.slug}/`)
    assert.equal(value(page, 'og:image'), `${site}/assets/share/${p.slug}.jpg`)
    assert.equal(value(page, 'twitter:image'), value(page, 'og:image'))
    assert.ok(value(page, 'og:title').startsWith(p.name))
    const data = JSON.parse(page.match(/ld\+json">([\s\S]*?)<\/script>/)[1])
    assert.equal(data.offers.price, p.price.toFixed(2))
    // The move to the shoe must come before the check that starts the intro.
    assert.ok(page.indexOf('replaceState') < page.indexOf('intro-pending'))
  }
  const home = sharePage(html, site)
  assert.equal(value(home, 'og:url'), site + '/')
  assert.ok(!home.includes('replaceState'))
  assert.ok(!sharePage(html, '').includes('canonical'))
})

test('product text cannot break out of the preview markup', () => {
  const page = sharePage(html, '', { ...products[0], description: '"><script>alert(1)</script>' })
  assert.ok(!page.includes('<script>alert(1)'))
})

test('shared links carry custom colors after the page address', () => {
  assert.equal(shareUrl('drift', undefined, 'https://x.test'), 'https://x.test/shoe/drift/')
  assert.match(
    shareUrl('drift', products[3].colorways[0].colors, 'https://x.test'),
    /^https:\/\/x\.test\/shoe\/drift\/#b=[0-9a-f]{54}$/,
  )
})

test('USDZ packages are aligned, uncompressed and reject damage', () => {
  const files = [
    ['model.usda', Buffer.from('#usda 1.0\n')],
    ['textures/a.jpg', Buffer.alloc(1000, 7)],
    ['textures/longer-name.jpg', Buffer.alloc(63, 9)],
  ]
  const packed = packUsdz(files)
  assert.deepEqual([...readUsdz(packed)].map(([n, d]) => [n, d.length]), files.map(([n, d]) => [n, d.length]))
  const damaged = Buffer.from(packed)
  damaged[70]++
  assert.throws(() => readUsdz(damaged))
  assert.throws(() => readUsdz(packUsdz(files.slice(1))), /USD layer/)
})

test('every shoe ships a life-size USDZ for iPhone', () => {
  for (const p of products) {
    const files = readUsdz(readFileSync(new URL(`../public/assets/ar/${p.slug}.usdz`, import.meta.url)))
    const usda = files.get('model.usda').toString()
    assert.match(usda, /metersPerUnit = 1\b/)
    for (const [, file] of usda.matchAll(/inputs:file = @([^@]+)@/g)) assert.ok(files.has(file), file)
    let [low, high, floor] = [Infinity, -Infinity, Infinity]
    for (const [, points] of usda.matchAll(/points = \[(.*)\]/g))
      for (const [, x, y] of points.matchAll(/\(([^,]+),([^,]+),[^)]+\)/g)) {
        low = Math.min(low, +x)
        high = Math.max(high, +x)
        floor = Math.min(floor, +y)
      }
    assert.ok(high - low > 0.28 && high - low < 0.33, p.slug + ' length ' + (high - low))
    assert.ok(Math.abs(floor) < 0.0005, p.slug + ' floats at ' + floor)
  }
})
