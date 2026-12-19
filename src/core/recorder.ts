import { CLIP_DURATION_SEC } from './motion3d'

export interface ClipRecorderOptions {
  width: number
  height: number
  filename: string
  durationSec?: number
  fps?: number
  renderStep: (progress: number, ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => void
  onProgress?: (pct: number) => void
  onDone?: (ok: boolean, reason?: string) => void
}

export interface ClipHandle {
  cancel: () => void
}

export function canRecordClip() {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function'
  )
}

function pickMime() {
  const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime
  }
  return ''
}

export function recordTurntableClip(options: ClipRecorderOptions): ClipHandle {
  if (!canRecordClip()) {
    options.onDone?.(false, 'unsupported')
    return { cancel: () => {} }
  }

  const fps = options.fps ?? 30
  const durationSec = options.durationSec ?? CLIP_DURATION_SEC
  const totalFrames = Math.max(24, Math.round(fps * durationSec))

  const out = document.createElement('canvas')
  out.width = Math.max(320, Math.min(1280, Math.round(options.width / 2) * 2))
  out.height = Math.max(240, Math.min(960, Math.round(options.height / 2) * 2))
  const ctx = out.getContext('2d')
  if (!ctx) {
    options.onDone?.(false, 'context')
    return { cancel: () => {} }
  }

  const stream = out.captureStream(fps)
  const mimeType = pickMime()
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 3_500_000 } : undefined)
  const chunks: Blob[] = []
  let cancelled = false
  let timer = 0
  let frame = 0

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  recorder.onstop = () => {
    stream.getTracks().forEach((tr) => tr.stop())
    if (cancelled) {
      options.onDone?.(false, 'cancelled')
      return
    }
    const blob = new Blob(chunks, { type: mimeType || 'video/webm' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = options.filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    options.onProgress?.(100)
    options.onDone?.(true)
  }

  recorder.onerror = () => {
    window.clearInterval(timer)
    options.onDone?.(false, 'error')
  }

  options.renderStep(0, ctx, out)
  recorder.start(250)

  const stepMs = Math.round(1000 / fps)
  timer = window.setInterval(() => {
    if (cancelled) {
      window.clearInterval(timer)
      if (recorder.state !== 'inactive') recorder.stop()
      return
    }
    frame++
    const progress = Math.min(1, frame / totalFrames)
    options.renderStep(progress, ctx, out)
    options.onProgress?.(Math.min(99, Math.round(progress * 100)))
    if (frame >= totalFrames) {
      window.clearInterval(timer)
      if (recorder.state !== 'inactive') recorder.stop()
    }
  }, stepMs)

  return {
    cancel: () => {
      cancelled = true
      window.clearInterval(timer)
      if (recorder.state !== 'inactive') recorder.stop()
    },
  }
}
