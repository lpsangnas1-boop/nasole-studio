import test from 'node:test'
import assert from 'node:assert/strict'
import {
  loadQuality,
  nextQualityTier,
  qualityKey,
  resolveQuality,
  saveQuality,
} from '../src/core/quality.ts'
import { NEUTRAL_STRIDE, sampleStride } from '../src/core/motion3d.ts'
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

  const autoMid = resolveQuality('auto', {
    devicePixelRatio: 2,
    hardwareConcurrency: 4,
    software: false,
    maxAnisotropy: 8,
  })
  assert.equal(autoMid.maxDpr, 1.5)
  assert.equal(autoMid.shadows, true)
  assert.equal(autoMid.adaptive, true)

  const eco = resolveQuality('eco', {
    devicePixelRatio: 2,
    hardwareConcurrency: 12,
    software: false,
    maxAnisotropy: 16,
  })
  assert.equal(eco.maxDpr, 1)
  assert.equal(eco.shadows, false)
  assert.equal(eco.anisotropy, 2)

  const soft = resolveQuality('ultra', {
    devicePixelRatio: 2,
    hardwareConcurrency: 8,
    software: true,
    maxAnisotropy: 8,
  })
  assert.equal(soft.shadows, false)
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
