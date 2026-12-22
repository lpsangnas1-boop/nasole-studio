import test from 'node:test'
import assert from 'node:assert/strict'
import { RESTING_STORY, chapters, sampleStory, storyPosition, stridePhase } from '../src/core/story.ts'

test('scroll offsets map to chapters and back without gaps', () => {
  const stops = [1000, 2200, 3400, 4600, 5800]
  assert.equal(storyPosition(0, stops), 0)
  stops.forEach((stop, i) => assert.equal(storyPosition(stop, stops), i + 1))
  assert.equal(storyPosition(2800, stops), 2.5)
  assert.equal(storyPosition(99999, stops), 5)
  assert.equal(storyPosition(-40, stops), 0)
  // Before the page is measured there is nothing to tell.
  assert.equal(storyPosition(300, []), 0)
})

test('the story leaves the showroom untouched at the top', () => {
  assert.equal(sampleStory(0), RESTING_STORY)
  assert.equal(sampleStory(NaN), RESTING_STORY)
})

test('each chapter shows its own state and ends with a whole shoe', () => {
  const [form, layers, xray, stride, finale] = chapters.map((_, i) => sampleStory(i + 1))
  for (const s of [form, layers, xray, stride, finale]) assert.equal(s.enter, 1)
  assert.equal(form.spread, 0)
  assert.equal(layers.spread, 1)
  assert.equal(xray.xray, true)
  assert.equal(xray.spread, 0)
  assert.equal(stride.stride, 1)
  assert.equal(stridePhase(stride.phase), 1)
  assert.deepEqual([finale.spread, finale.xray, finale.stride], [0, false, 0])
})

test('motion follows the scroll without jumps, and effects never overlap', () => {
  const largest = { yaw: 3, pitch: 1, zoom: 0.02, side: 0.05, spread: 0.05, stride: 0.1, enter: 0.03 }
  // The camera blends in from the showroom, so its angles count only once that has begun.
  assert.ok(sampleStory(0.13).enter < 0.01)
  let last = sampleStory(0.13)
  for (let at = 0.14; at <= 5; at += 0.01) {
    const next = sampleStory(at)
    for (const [key, limit] of Object.entries(largest))
      assert.ok(Math.abs(next[key] - last[key]) <= limit, `${key} jumps at ${at.toFixed(2)}`)
    assert.ok(next.phase >= last.phase)
    assert.ok((next.spread > 0) + next.xray + (next.stride > 0) <= 1, 'overlap at ' + at.toFixed(2))
    last = next
  }
})
