import test from 'node:test'
import assert from 'node:assert/strict'
import { CartStore, cartKey, available } from '../src/commerce/CartStore.ts'
import { validateCatalog, products, thumbnail } from '../src/data/products.ts'
import { existsSync } from 'node:fs'

const shoe = products[0]
const storage = () => {
  const db = new Map()
  return { getItem: (k) => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) }
}
test('catalog rejects duplicate IDs, unmapped colors and invalid prices', () => {
  assert.doesNotThrow(() => validateCatalog(products))
  assert.throws(() => validateCatalog([shoe, shoe]))
  for (const price of [-1, Infinity, NaN]) assert.throws(() => validateCatalog([{ ...shoe, price }]))
  const copy = structuredClone(shoe)
  delete copy.colorways[0].colors.panel
  assert.throws(() => validateCatalog([copy]))
})
test('each selectable colorway has a gallery asset and matching stock', () => {
  for (const product of products)
    for (const [i, variant] of product.colorways.entries()) {
      assert.ok(existsSync('public' + thumbnail(product, i)))
      assert.ok(variant.sizes.every((s) => available(product, i, s)))
      assert.equal(available(product, i, 55), false)
    }
  assert.equal(available(shoe, 0, 39), true)
  assert.equal(available(shoe, 1, 39), false)
  assert.equal(available(shoe, -1, 39), false)
})
test('cart preserves separate variants and sizes and merges identical pairs', () => {
  const db = storage(),
    cart = new CartStore(db)
  for (const [v, s] of [
    [0, 40],
    [0, 40],
    [0, 41],
    [1, 40],
  ])
    assert.ok(cart.add(shoe, v, s))
  assert.equal(cart.lines.length, 3)
  assert.equal(cart.count, 4)
  assert.equal(cart.subtotal, shoe.price * 4)
  assert.equal(cart.lines[0].quantity, 2)
  const restored = new CartStore(db)
  assert.deepEqual(restored.lines, cart.lines)
  restored.update(0, 3)
  restored.update(2, 0)
  assert.equal(restored.count, 4)
  assert.equal(new CartStore(db).lines.length, 2)
})
test('missing or unavailable sizes, invalid stock and corrupt storage are handled', () => {
  const db = storage()
  db.setItem(cartKey, '???')
  const cart = new CartStore(db)
  assert.equal(cart.count, 0)
  assert.equal(cart.add(shoe, 0, undefined), false)
  assert.equal(cart.add(shoe, 1, 39), false)
  assert.equal(cart.add({ ...shoe, available: false }, 0, 40), false)
  assert.equal(cart.add(shoe, 0, 40), true)
  cart.update(0, -1)
  cart.update(0, 1.2)
  cart.update(0, 100)
  assert.equal(cart.count, 1)
  db.setItem(cartKey, '[{"id":"missing","quantity":3},null]')
  assert.equal(new CartStore(db).count, 0)
})
import { alternative, sizeText } from '../src/commerce/Sizing.ts'
test('display units map to EU stock and unavailable sizes point to stocked variants', () => {
  assert.equal(sizeText(40, 'EU'), '40')
  assert.equal(sizeText(40, 'US'), '7')
  assert.equal(sizeText(40, 'UK'), '6')
  assert.equal(alternative(shoe, 0, 45), 1)
  assert.equal(alternative(shoe, 0, 80), -1)
})
test('restore a removed line at its position, preserve limits, then empty the demo cart', () => {
  const db = storage(),
    cart = new CartStore(db)
  cart.add(shoe, 0, 40)
  cart.add(shoe, 1, 42)
  const line = { ...cart.lines[0] }
  cart.update(0, 0)
  assert.equal(cart.restore(0, line), true)
  assert.deepEqual(cart.lines[0], line)
  assert.equal(cart.restore(0, { ...line, quantity: 99 }), false)
  assert.equal(cart.restore(0, { ...line, size: 45 }), false)
  assert.equal(new CartStore(db).count, 2)
  cart.clear()
  assert.equal(new CartStore(db).count, 0)
})
test('cart separates custom builds, merges identical custom palettes, persists and restores', () => {
  const db = storage(),
    cart = new CartStore(db)
  const customA = { ...shoe.colorways[0].colors, fabric: '#2b59c3', accent: '#cafa0c' }
  const customB = { ...shoe.colorways[0].colors, fabric: '#cd3123', accent: '#eeeee8' }
  assert.equal(cart.add(shoe, 0, 40), true)
  assert.equal(cart.add(shoe, 0, 40, customA), true)
  assert.equal(cart.add(shoe, 0, 40, customA), true)
  assert.equal(cart.add(shoe, 0, 40, customB), true)
  assert.equal(cart.lines.length, 3)
  assert.equal(cart.count, 4)
  assert.equal(cart.lines[1].quantity, 2)
  assert.deepEqual(cart.lines[1].custom, customA)
  const restored = new CartStore(db)
  assert.deepEqual(restored.lines, cart.lines)
  const removed = { ...restored.lines[1], custom: { ...restored.lines[1].custom } }
  restored.update(1, 0)
  assert.equal(restored.restore(1, removed), true)
  assert.deepEqual(restored.lines[1].custom, customA)
  assert.equal(cart.add(shoe, 0, 40, { fabric: 'bad' }), false)
})
