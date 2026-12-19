import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateQuiz, buildRadarSvg } from '../src/core/quiz.ts'
import { normalizeQuery, searchPalette } from '../src/core/search.ts'
import { BuildsStore, buildsKey } from '../src/commerce/BuildsStore.ts'
import { DropsStore, dropsKey } from '../src/commerce/DropsStore.ts'
import { studioBuilds } from '../src/data/builds.ts'
import { dropTargetMs, formatCountdown } from '../src/data/drops.ts'

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  }
}

test('Fit Finder quiz scores each silhouette accurately and computes EU size', () => {
  const run = evaluateQuiz({
    activity: 'running',
    surface: 'road',
    feel: 'responsive',
    footCm: 26.5,
    fit: 'standard',
  })
  assert.equal(run[0].product.id, 'velocity-x')
  assert.equal(run[0].recommendedEu, 42)
  assert.ok(run[0].matchPct >= 90 && run[0].matchPct <= 99)

  const hoops = evaluateQuiz({
    activity: 'basketball',
    surface: 'court',
    feel: 'locked',
    footCm: 26.5,
    fit: 'wide',
  })
  assert.equal(hoops[0].product.id, 'court-01')
  assert.equal(hoops[0].recommendedEu, 43)

  const recovery = evaluateQuiz({
    activity: 'recovery',
    surface: 'indoor',
    feel: 'ultralight',
    footCm: 25.0,
    fit: 'standard',
  })
  assert.equal(recovery[0].product.id, 'drift')

  const trail = evaluateQuiz({
    activity: 'outdoor',
    surface: 'trail',
    feel: 'locked',
    footCm: 27.5,
    fit: 'standard',
  })
  assert.equal(trail[0].product.id, 'terrain')
})

test('buildRadarSvg outputs clean 5-axis vector SVG with finite coordinates', () => {
  const svg = buildRadarSvg(
    { weight: 92, cushion: 88, grip: 86, breathability: 94, stability: 78 },
    { weight: 'Light', cushion: 'Cushion', grip: 'Grip', breathability: 'Airflow', stability: 'Stable' },
  )
  assert.match(svg, /^<svg class="radar-svg"/)
  assert.equal((svg.match(/<circle /g) ?? []).length, 5)
  assert.equal((svg.match(/<text /g) ?? []).length, 5)
  assert.doesNotMatch(svg, /NaN/)
})

test('BuildsStore saves, renames, removes, caps at 24 and handles corrupt storage', () => {
  const mem = memoryStorage()
  const store = new BuildsStore(mem)
  const sample = studioBuilds[0].palette

  const saved = store.save('Midnight Runner', 'velocity-x', sample)
  assert.ok(saved)
  assert.equal(store.count, 1)
  assert.equal(store.rename(saved.id, 'Midnight V2'), true)
  assert.equal(store.find(saved.id)?.name, 'Midnight V2')

  const restored = new BuildsStore(mem)
  assert.equal(restored.count, 1)
  assert.equal(restored.items[0].name, 'Midnight V2')

  for (let i = 0; i < 30; i++) store.save(`Build ${i}`, 'court-01', sample)
  assert.equal(store.count, 24)
  assert.equal(store.remove(store.items[0].id), true)
  assert.equal(store.count, 23)

  const bad = new BuildsStore(memoryStorage({ [buildsKey]: '{corrupt' }))
  assert.equal(bad.count, 0)
  assert.equal(bad.saved, false)
})

test('DropsStore subscribes, validates emails, persists and countdown stays finite', () => {
  const mem = memoryStorage()
  const store = new DropsStore(mem)
  assert.equal(store.subscribe('drop-06', 'not-an-email'), false)
  assert.equal(store.subscribe('drop-06', 'Runner@SOLE.Studio'), true)
  assert.equal(store.isSubscribed('drop-06'), true)
  assert.equal(store.lastEmail, 'runner@sole.studio')

  const restored = new DropsStore(mem)
  assert.equal(restored.isSubscribed('drop-06'), true)
  assert.equal(restored.unsubscribe('drop-06'), true)
  assert.equal(restored.isSubscribed('drop-06'), false)

  const broken = new DropsStore(memoryStorage({ [dropsKey]: 'oops' }))
  assert.equal(broken.count, 0)

  const now = Date.UTC(2026, 11, 19, 10, 0, 0)
  const target = dropTargetMs(4, now)
  assert.ok(target > now)
  const cd = formatCountdown(target - now)
  assert.match(cd.days, /^\d{2}$/)
  assert.match(cd.secs, /^\d{2}$/)
})

test('Command Palette indexes shoes, EU sizes, studio commands, saved builds & Vietnamese without accents', () => {
  assert.equal(normalizeQuery('Tiếng Việt — Chạy bộ!'), 'tieng viet chay bo')

  const euHits = searchPalette('EU 42', 'en', [])
  assert.equal(euHits.length, 5)
  assert.equal(euHits[0].action.kind, 'shoe')
  if (euHits[0].action.kind === 'shoe') assert.equal(euHits[0].action.size, 42)

  const xrayHits = searchPalette('xray', 'en', [])
  assert.ok(xrayHits.some((r) => r.action.kind === 'studio' && r.action.mode === 'xray'))

  const viLangHits = searchPalette('tieng viet', 'vi', [])
  assert.ok(viLangHits.some((r) => r.action.kind === 'command' && r.action.cmd === 'lang'))

  const viRunHits = searchPalette('chay bo', 'vi', [])
  assert.ok(viRunHits.some((r) => r.id === 'shoe-velocity-x'))

  const savedHits = searchPalette('My Neon', 'en', [
    {
      id: 'b1',
      name: 'My Neon Lab',
      productId: 'drift',
      palette: studioBuilds[3].palette,
      createdAt: Date.now(),
    },
  ])
  assert.equal(savedHits[0].id, 'saved-build-b1')
})
