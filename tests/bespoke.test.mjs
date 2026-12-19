import test from 'node:test'
import assert from 'node:assert/strict'
import { products, slots } from '../src/data/products.ts'
import {
  applyZoneColor,
  customSignature,
  decodeCustomColors,
  encodeCustomColors,
  isCustomValid,
  studioPigments,
  zonesFor,
} from '../src/core/bespoke.ts'

test('zonesFor exposes 6 zones for closed shoes and hides Laces on slide', () => {
  const runnerZones = zonesFor('runner').map((z) => z.id)
  const slideZones = zonesFor('slide').map((z) => z.id)
  assert.deepEqual(runnerZones, ['Upper', 'Overlay', 'Laces', 'Midsole', 'Outsole', 'Accent'])
  assert.deepEqual(slideZones, ['Upper', 'Overlay', 'Midsole', 'Outsole', 'Accent'])
  assert.ok(studioPigments.length >= 10)
  for (const pigment of studioPigments) {
    assert.match(pigment.hex, /^#[0-9a-f]{6}$/i)
  }
})

test('applyZoneColor updates mapped slots immutably and rejects invalid hex', () => {
  const base = products[0].colorways[0].colors
  const next = applyZoneColor(base, 'Accent', '#CD3123')
  assert.notEqual(next, base)
  assert.equal(base.accent, products[0].colorways[0].colors.accent)
  assert.equal(next.accent, '#cd3123')
  assert.equal(next.mark, '#cd3123')
  assert.equal(next.fabric, base.fabric)

  const upper = applyZoneColor(base, 'Upper', '#2b59c3')
  assert.equal(upper.fabric, '#2b59c3')
  assert.match(upper.lining, /^#[0-9a-f]{6}$/)
  assert.equal(applyZoneColor(base, 'Accent', 'not-a-hex'), base)
})

test('custom color codec round-trips cleanly and rejects malformed strings', () => {
  const palette = applyZoneColor(
    applyZoneColor(products[0].colorways[0].colors, 'Upper', '#2b59c3'),
    'Accent',
    '#cafa0c',
  )
  const encoded = encodeCustomColors(palette)
  assert.equal(encoded.length, slots.length * 6)
  assert.match(encoded, /^[0-9a-f]{54}$/)

  const decoded = decodeCustomColors(encoded)
  assert.deepEqual(decoded, palette)
  assert.equal(customSignature(decoded), encoded)
  assert.equal(isCustomValid(decoded), true)

  for (const bad of ['', null, undefined, '1234', 'z'.repeat(54), '#'.repeat(54)]) {
    assert.equal(decodeCustomColors(bad), undefined)
  }
  assert.equal(isCustomValid({ fabric: '#ffffff' }), false)
  assert.equal(isCustomValid({ ...palette, accent: 'red' }), false)
})
