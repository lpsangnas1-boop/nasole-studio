import test from 'node:test'
import assert from 'node:assert/strict'
import { products } from '../src/data/products.ts'
import { recommendSize } from '../src/commerce/Sizing.ts'
import { calculateTotals, validatePromo } from '../src/commerce/Checkout.ts'
import { WishlistStore, wishKey } from '../src/commerce/WishlistStore.ts'
import { OrderStore, orderKey } from '../src/commerce/OrderStore.ts'
import { encodeQR, qrSvg } from '../src/core/qr.ts'
import { translations, formatText, productCopy } from '../src/core/i18n.ts'

const memoryStorage = () => {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) }
}

test('recommendSize maps foot length in cm and fit width to available EU sizes', () => {
  const closed = products[0].availableSizes // 37..46
  const slide = products[3].availableSizes // 37..44
  assert.deepEqual(recommendSize(23.0, 'standard', closed), { eu: 37, clipped: null })
  assert.deepEqual(recommendSize(26.5, 'standard', closed), { eu: 42, clipped: null })
  assert.deepEqual(recommendSize(26.5, 'wide', closed), { eu: 43, clipped: null })
  assert.deepEqual(recommendSize(29.5, 'standard', slide), { eu: 44, clipped: 'high' })
  assert.deepEqual(recommendSize(21.5, 'standard', closed), { eu: 37, clipped: 'low' })
})

test('checkout validates promo codes and calculates totals with shipping cleanly', () => {
  assert.equal(validatePromo('  nasole10 ')?.rate, 0.1)
  assert.equal(validatePromo('  sole10 ')?.rate, 0.1)
  assert.equal(validatePromo('STUDIO20')?.rate, 0.2)
  assert.equal(validatePromo('INVALID'), null)

  const base = calculateTotals(298, 'standard')
  assert.deepEqual(
    { subtotal: base.subtotal, discount: base.discount, shippingCost: base.shippingCost, total: base.total },
    { subtotal: 298, discount: 0, shippingCost: 0, total: 298 },
  )

  const discounted = calculateTotals(200, 'express', 'NASOLE10')
  assert.equal(discounted.discount, 20)
  assert.equal(discounted.shippingCost, 15)
  assert.equal(discounted.total, 195)

  const empty = calculateTotals(0, 'express', 'STUDIO20')
  assert.equal(empty.total, 0)
  assert.equal(empty.shippingCost, 0)
})

test('WishlistStore toggles presets and custom builds, persists and handles corrupt storage', () => {
  const db = memoryStorage()
  db.setItem(wishKey, '{bad json')
  const store = new WishlistStore(db)
  assert.equal(store.count, 0)

  const custom = { ...products[0].colorways[0].colors, fabric: '#2b59c3' }
  assert.equal(store.toggle(products[0], 0), true)
  assert.equal(store.toggle(products[0], 0, custom), true)
  assert.equal(store.count, 2)
  assert.equal(store.has(products[0].id, 0), true)
  assert.equal(store.has(products[0].id, 0, custom), true)
  assert.equal(store.toggle(products[0], 0), false)
  assert.equal(store.count, 1)

  const restored = new WishlistStore(db)
  assert.equal(restored.count, 1)
  assert.deepEqual(restored.items[0].custom, custom)
})

test('OrderStore records orders, caps history at 20, finds by code and persists', () => {
  const db = memoryStorage()
  db.setItem(orderKey, 'not-array')
  const store = new OrderStore(db)
  assert.equal(store.count, 0)
  for (let i = 0; i < 23; i++) {
    store.record({
      code: '#NASOLE-' + String(i).padStart(4, '0'),
      createdAt: '2026-12-19T10:00:00.000Z',
      lines: [{ id: 'velocity-x', variant: 0, size: 42, quantity: 1 }],
      subtotal: 149,
      discount: 14.9,
      promoCode: 'NASOLE10',
      shipping: 'express',
      shippingCost: 15,
      total: 149.1,
      recipient: { name: 'Demo Guest', email: 'studio@nasole.test', city: 'Ho Chi Minh City' },
    })
  }
  assert.equal(store.count, 20)
  assert.equal(store.orders[0].code, '#NASOLE-0022')
  assert.equal(store.find('#NASOLE-0022')?.promoCode, 'NASOLE10')
  const restored = new OrderStore(db)
  assert.equal(restored.count, 20)
  restored.clear()
  assert.equal(restored.count, 0)
})

test('offline QR encoder builds valid ISO matrix with 3 finder patterns and crisp SVG', () => {
  const qr = encodeQR('https://sole.studio/#shoe/velocity-x')
  assert.ok(qr.size >= 25 && (qr.size - 21) % 4 === 0)
  assert.equal(qr.modules.length, qr.size)
  // Verify top-left, top-right, bottom-left 7x7 finder cores (center 3x3 solid dark).
  for (const [ox, oy] of [
    [0, 0],
    [qr.size - 7, 0],
    [0, qr.size - 7],
  ]) {
    for (let dy = 2; dy <= 4; dy++) {
      for (let dx = 2; dx <= 4; dx++) {
        assert.equal(qr.modules[oy + dy][ox + dx], true, `finder core at (${ox + dx},${oy + dy})`)
      }
    }
  }
  const svg = qrSvg('https://sole.studio/#shoe/velocity-x', 'AR QR')
  assert.match(svg, /^<svg[^>]*viewBox="0 0 \d+ \d+"/)
  assert.match(svg, /<path d="/)
  assert.throws(() => encodeQR(''))
})

test('i18n dictionary maintains 100% key parity between EN and VI and localized product copy', () => {
  const enKeys = Object.keys(translations.en).sort()
  const viKeys = Object.keys(translations.vi).sort()
  assert.deepEqual(enKeys, viKeys)
  assert.ok(enKeys.length >= 40)
  assert.equal(formatText('vi', 'resultsCount', { shown: 2, total: 5 }), 'Hiển thị 2 / 5 mẫu')
  for (const p of products) {
    const vi = productCopy(p, 'vi')
    assert.ok(vi.category.length > 0 && vi.description.length > 0)
    assert.equal(vi.hotspots.length, p.hotspots.length)
  }
})
