/**
 * The scroll story as a pure function of position. Position 0 is the showroom, and each
 * whole number from 1 is the point where that chapter is centered on the screen.
 */
export const chapters = ['form', 'layers', 'xray', 'stride', 'finale'] as const
export type Chapter = (typeof chapters)[number]

export interface StoryState {
  /** Blend from the showroom (0) to the shoe alone on the inspection stage (1). */
  enter: number
  /** Camera angles around the shoe, in degrees. Negative yaw looks from the toe. */
  yaw: number
  pitch: number
  zoom: number
  /** Side of a wide screen that holds the shoe: right (0) or left (1). */
  side: number
  spread: number
  xray: boolean
  /** Strength and phase of the stride. */
  stride: number
  phase: number
}

export const RESTING_STORY: Readonly<StoryState> = Object.freeze({
  enter: 0,
  yaw: -18,
  pitch: 12.6,
  zoom: 1,
  side: 0,
  spread: 0,
  xray: false,
  stride: 0,
  phase: 0,
})

type Track = readonly (readonly [at: number, value: number])[]
const tracks = {
  enter: [[0.12, 0], [0.8, 1]],
  yaw: [[0, -18], [0.65, -62], [0.95, -52], [1.44, 42], [2, -14], [2.4, -10], [3, -30], [3.45, -16], [3.7, 0], [4.35, 0], [5, -32]],
  pitch: [[0, 12.6], [0.7, 7], [1.4, 15], [2, 7], [2.5, 6], [3, 11], [3.7, 3], [4.35, 3], [5, 13]],
  zoom: [[0.8, 1], [1.4, 1.06], [2.4, 1], [3, 1.02], [3.6, 1], [4.4, 1], [5, 1.06]],
  side: [[2.38, 0], [2.78, 1], [3.24, 1], [3.66, 0]],
  spread: [[1.42, 0], [1.86, 1], [2.2, 1], [2.58, 0]],
  stride: [[3.52, 0], [3.7, 1], [4.32, 1], [4.55, 0]],
} satisfies Partial<Record<keyof StoryState, Track>>

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

function sample(track: Track, at: number) {
  const next = track.findIndex(([key]) => key > at)
  if (next < 0) return track[track.length - 1][1]
  if (next === 0) return track[0][1]
  const [a, from] = track[next - 1]
  const [b, to] = track[next]
  const t = (at - a) / (b - a)
  return from + (to - from) * t * t * (3 - 2 * t)
}

export function sampleStory(position: number): StoryState {
  const at = Number.isFinite(position) ? clamp(position, 0, chapters.length) : 0
  const enter = sample(tracks.enter, at)
  if (!enter) return RESTING_STORY
  return {
    enter,
    yaw: sample(tracks.yaw, at),
    pitch: sample(tracks.pitch, at),
    zoom: sample(tracks.zoom, at),
    side: sample(tracks.side, at),
    spread: sample(tracks.spread, at),
    xray: at > 2.68 && at < 3.42,
    stride: sample(tracks.stride, at),
    // Heel strike to toe-off. This stays linear, so the step follows the scroll evenly.
    phase: 0.03 + 0.69 * clamp((at - 3.62) / 0.72, 0, 1),
  }
}

/** Convert a scroll offset to a story position. Stops are the offsets that center each chapter. */
export function storyPosition(scroll: number, stops: readonly number[]) {
  let previous = 0
  for (const [i, stop] of stops.entries()) {
    if (scroll < stop) return Math.max(0, i + (scroll - previous) / (stop - previous || 1))
    previous = stop
  }
  return stops.length
}

export const stridePhase = (phase: number) => (phase < 0.24 ? 0 : phase < 0.54 ? 1 : 2)
