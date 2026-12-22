import test from 'node:test'
import assert from 'node:assert/strict'
import { INTRO_DURATION, SETTLED_INTRO, sampleIntro } from '../src/core/intro.ts'

test('intro starts elevated and separated in low-key studio lighting', () => {
  const start = sampleIntro(0)
  assert.ok(INTRO_DURATION >= 2.4 && INTRO_DURATION <= 3.2)
  assert.equal(start.progress, 0)
  assert.ok(start.spread >= 0.85, 'lead shoe should open visibly separated')
  assert.equal(start.hover, 1)
  assert.equal(start.camera, 0)
  assert.equal(start.stage, 0)
  assert.ok(start.orbitYaw < -0.35)
  assert.ok(start.lights > 0 && start.lights < 0.3)
  assert.equal(start.pulse, 0)
  assert.equal(start.wave, 0)
})

test('intro settles cleanly to exact showroom constants and clamps out-of-range inputs', () => {
  assert.deepEqual(sampleIntro(1), SETTLED_INTRO)
  assert.deepEqual(sampleIntro(1.5), SETTLED_INTRO)
  assert.deepEqual(sampleIntro(-0.5), sampleIntro(0))
  assert.deepEqual(SETTLED_INTRO, {
    progress: 1,
    spread: 0,
    hover: 0,
    camera: 1,
    orbitYaw: 0,
    spin: 0,
    stage: 1,
    lights: 1,
    pulse: 0,
    wave: 1,
  })
})

test('intro keeps every value finite, prevents outsole clipping, and pulses at lock-in', () => {
  let maxPulse = 0
  let pulseAt = 0
  let wave = 0
  for (let i = 0; i <= 100; i++) {
    const p = i / 100
    const s = sampleIntro(p)
    for (const [key, value] of Object.entries(s)) {
      assert.ok(Number.isFinite(value), `${key} must be finite at p=${p}`)
    }
    assert.ok(s.spread >= 0 && s.spread <= 1, `spread bounds at p=${p}`)
    assert.ok(s.hover >= 0 && s.hover <= 1, `hover bounds at p=${p}`)
    assert.ok(s.camera >= 0 && s.camera <= 1, `camera bounds at p=${p}`)
    assert.ok(s.stage >= 0 && s.stage <= 1, `stage bounds at p=${p}`)
    assert.ok(s.lights >= 0 && s.lights <= 1, `lights bounds at p=${p}`)
    assert.ok(s.pulse >= 0 && s.pulse <= 1, `pulse bounds at p=${p}`)
    assert.ok(s.wave >= wave && s.wave <= 1, `wave only spreads outward at p=${p}`)
    if (s.wave > 0.01) assert.ok(s.spread < 0.05, 'the wave starts once the layers have closed')
    wave = s.wave
    if (s.spread > 0.1) {
      assert.ok(
        s.hover >= s.spread * 0.7,
        `hover (${s.hover}) must clear outsole spread (${s.spread}) at p=${p}`,
      )
    }
    if (s.pulse > maxPulse) {
      maxPulse = s.pulse
      pulseAt = p
    }
  }
  assert.ok(maxPulse > 0.85, `lock-in pulse peak (${maxPulse}) should be prominent`)
  assert.ok(pulseAt >= 0.58 && pulseAt <= 0.7, `pulse peak (${pulseAt}) should align with lock-in`)
  assert.equal(sampleIntro(0.66).spread, 0, 'all 6 layers should be closed immediately after lock-in')
})
