import test from 'node:test'
import assert from 'node:assert/strict'
import { activeIndex, nearest, snap, Orbit } from '../src/controllers/Orbit.ts'
import { StateMachine } from '../src/core/StateMachine.ts'
test('angular snapping and shortest path wrap around the ring', () => {
  assert.equal(activeIndex(-0.6, 5), 4)
  assert.equal(activeIndex(9.51, 5), 0)
  assert.equal(nearest(4.6, 0, 5), 5)
  assert.equal(nearest(-0.7, 3, 5), -2)
  assert.equal(snap(1.36, 0), 1)
  assert.equal(snap(1.36, 2), 2)
  assert.equal(snap(1.36, 1000), 2)
})
test('damped settling selects the same slot across frame rates', () => {
  for (const fps of [20, 30, 60, 120]) {
    const o = new Orbit(5)
    o.move(0.26, 0.16)
    o.release(0.2, false)
    for (let i = 0; i < fps * 2; i++) o.update(1 / fps, false)
    assert.equal(o.position, -1)
    assert.equal(o.current, 4)
  }
})
test('state machine guards repeated transitions and recovers to gallery', () => {
  const m = new StateMachine()
  assert.equal(m.go('PRODUCT_FOCUS'), false)
  for (const s of [
    'INTRO',
    'SHOWROOM',
    'INTRO',
    'SHOWROOM',
    'TRANSITION_TO_FOCUS',
    'PRODUCT_FOCUS',
    'EXPLODED_VIEW',
    'PRODUCT_FOCUS',
    'HOTSPOT_DETAIL',
    'PRODUCT_FOCUS',
    'TRANSITION_TO_SHOWROOM',
    'SHOWROOM',
    'ERROR_FALLBACK',
    'TRANSITION_TO_FOCUS',
    'PRODUCT_FOCUS',
  ]) {
    assert.equal(m.go(s), true)
    assert.equal(m.go(s), false)
  }
})
test('idle advances only when permitted and input cancels automatic motion', () => {
  const o = new Orbit(5)
  o.update(30, false)
  assert.equal(o.target, 0)
  o.update(23, true)
  assert.equal(o.target, 1)
  assert.equal(o.automatic, true)
  o.select(3, true)
  assert.equal(o.automatic, false)
  assert.equal(o.current, 3)
  o.move(0.3, 0.1)
  const before = o.position
  o.update(30, true)
  assert.equal(o.position, before)
})
