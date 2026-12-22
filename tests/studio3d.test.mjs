import test from 'node:test'
import assert from 'node:assert/strict'
import {
  loadQuality,
  nextQualityTier,
  qualityKey,
  resolveQuality,
  saveQuality,
} from '../src/core/quality.ts'
import { FrameMeter } from '../src/core/frameMeter.ts'
import { NEUTRAL_STRIDE, blendStride, layerTravel, sampleStride } from '../src/core/motion3d.ts'
import { searchPalette } from '../src/core/search.ts'

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  }
}

test('resolveQuality balances DPR, shadows, anisotropy and PMREM across hardware tiers', () => {
  const ultra = resolveQuality('ultra', {
    devicePixelRatio: 3,
    hardwareConcurrency: 8,
    software: false,
    maxAnisotropy: 16,
  })
  assert.equal(ultra.maxDpr, 2)
  assert.equal(ultra.shadows, true)
  assert.equal(ultra.anisotropy, 8)
  assert.equal(ultra.pmremSize, 256)
  assert.equal(ultra.adaptive, false)
  assert.equal(ultra.effects, true)

  const autoMid = resolveQuality('auto', {
    devicePixelRatio: 2,
    hardwareConcurrency: 4,
    software: false,
    maxAnisotropy: 8,
  })
  assert.equal(autoMid.maxDpr, 1.5)
  assert.equal(autoMid.shadows, true)
  assert.equal(autoMid.adaptive, true)
  assert.equal(autoMid.effects, false)

  const eco = resolveQuality('eco', {
    devicePixelRatio: 2,
    hardwareConcurrency: 12,
    software: false,
    maxAnisotropy: 16,
  })
  assert.equal(eco.maxDpr, 1)
  assert.equal(eco.shadows, false)
  assert.equal(eco.anisotropy, 2)
  assert.equal(eco.effects, false)

  const soft = resolveQuality('ultra', {
    devicePixelRatio: 2,
    hardwareConcurrency: 8,
    software: true,
    maxAnisotropy: 8,
  })
  assert.equal(soft.shadows, false)
  assert.equal(soft.effects, false)
  assert.equal(soft.anisotropy, 1)
  assert.equal(soft.maxDpr, 1)

  assert.equal(nextQualityTier('auto'), 'ultra')
  assert.equal(nextQualityTier('ultra'), 'eco')
  assert.equal(nextQualityTier('eco'), 'auto')

  const mem = memoryStorage()
  assert.equal(loadQuality(mem), 'auto')
  assert.equal(saveQuality('ultra', mem), true)
  assert.equal(loadQuality(mem), 'ultra')
  assert.equal(loadQuality(memoryStorage({ [qualityKey]: 'invalid' })), 'auto')
})

test('FrameMeter ignores idle gaps and outlying stalls but still reports slow drawing', () => {
  const run = (meter, frames, dt, every = 1) => {
    const rates = []
    for (let i = 0; i < frames; i++) {
      const rate = meter.tick(dt)
      if (rate !== undefined) rates.push(rate)
      if (i % every === 0) meter.drawn()
    }
    return rates
  }
  // One redraw a second on an idle 60 Hz page is not a slow page.
  assert.ok(run(new FrameMeter(), 4000, 1 / 60, 60).every((r) => r === 60))
  assert.ok(run(new FrameMeter(), 400, 1 / 60, 2).every((r) => r === 60))
  assert.deepEqual(run(new FrameMeter(), 22, 0.05), [20])
  const stalled = new FrameMeter()
  stalled.drawn()
  stalled.tick(3)
  stalled.drawn()
  assert.ok(run(stalled, 80, 1 / 60)[0] > 50)
  const idle = new FrameMeter()
  assert.deepEqual(run(idle, 0, 0), [])
  assert.equal(idle.tick(Number.NaN), undefined)
})

test('sampleStride produces finite periodic compression, push-off recoil and energy bounds', () => {
  assert.equal(NEUTRAL_STRIDE.pitch, 0)
  assert.equal(NEUTRAL_STRIDE.squashY, 1)
  assert.equal(NEUTRAL_STRIDE.energyPct, 0)

  const load = sampleStride(0.34)
  const push = sampleStride(0.64)
  assert.ok(load.midsoleCompress < -0.02, 'Midstance compresses EVA foam')
  assert.ok(load.squashY < 1, 'Midstance squashes vertically')
  assert.ok(push.pitch > 0.08, 'Toe-off rocks shoe forward')
  assert.ok(push.shankRecoil > 0.7, 'Carbon shank peaks at push-off')

  for (const phase of [-0.5, 0, 0.15, 0.34, 0.64, 0.9, 1.0, 2.34, Number.NaN]) {
    const s = sampleStride(phase)
    for (const v of Object.values(s)) assert.equal(Number.isFinite(v), true)
    assert.ok(s.energyPct >= 0 && s.energyPct <= 100)
  }

  // Periodicity check: phase 0 and phase 1 match identically.
  const a = sampleStride(0)
  const b = sampleStride(1)
  assert.ok(Math.abs(a.pitch - b.pitch) < 1e-6)
  assert.ok(Math.abs(a.lift - b.lift) < 1e-6)
  const last = sampleStride(1 - 1e-6)
  for (const key of Object.keys(a)) assert.ok(Math.abs(a[key] - last[key]) < 0.01, key + ' wraps')
})

test('a stride loads heel, midfoot and forefoot in turn before the heel lifts', () => {
  const peak = (key) => {
    let best = 0
    for (let i = 0; i < 200; i++) if (sampleStride(i / 200)[key] > sampleStride(best)[key]) best = i / 200
    return best
  }
  const order = ['rock', 'heel', 'mid', 'fore', 'bend', 'flight'].map(peak)
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
  assert.ok(sampleStride(peak('flight')).fore < 0.05, 'nothing is loaded in the air')
  assert.deepEqual(blendStride(sampleStride(0.5), 0), NEUTRAL_STRIDE)
  assert.deepEqual(blendStride(sampleStride(0.5), 1), sampleStride(0.5))
})

test('layers travel in turn, overshoot slightly when opening and never cross', () => {
  const offsets = [0.99, 0.64, 0.32, 0.02, -0.39, -0.86]
  for (const opening of [true, false]) {
    for (let step = 0; step <= 100; step++) {
      const at = offsets.map((offset, i) => {
        const travel = layerTravel(step / 100, i, 6, opening)
        assert.ok(travel >= 0 && travel <= 1.08)
        return offset * (opening ? travel : 1 - travel)
      })
      for (let i = 1; i < 6; i++) assert.ok(at[i] <= at[i - 1] + 1e-9, 'layer ' + i + ' at ' + step)
    }
    for (let i = 0; i < 6; i++) {
      assert.equal(layerTravel(0, i, 6, opening), 0)
      assert.equal(layerTravel(1, i, 6, opening), 1)
    }
  }
  assert.ok(layerTravel(0.2, 0, 6, true) > layerTravel(0.2, 2, 6, true), 'outer layers leave first')
  assert.ok(layerTravel(0.5, 0, 6, false) < layerTravel(0.5, 2, 6, false), 'and return last')
})

test('Command Palette finds 3D Studio Pro commands in English and accent-free Vietnamese', () => {
  const clay = searchPalette('clay', 'en', [])
  assert.ok(clay.some((r) => r.action.kind === 'studio' && r.action.mode === 'clay'))

  const spin = searchPalette('xoay tron', 'vi', [])
  assert.ok(spin.some((r) => r.action.kind === 'command' && r.action.cmd === 'spin'))

  const flex = searchPalette('nhun de', 'vi', [])
  assert.ok(flex.some((r) => r.action.kind === 'command' && r.action.cmd === 'flex'))

  const stats = searchPalette('fps', 'en', [])
  assert.ok(stats.some((r) => r.action.kind === 'command' && r.action.cmd === 'stats'))

  const quality = searchPalette('chat luong', 'vi', [])
  assert.ok(quality.some((r) => r.action.kind === 'command' && r.action.cmd === 'quality'))
})
