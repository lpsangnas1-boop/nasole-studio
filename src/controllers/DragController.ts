import { Orbit } from './Orbit'
export function dragController(
  canvas: HTMLElement,
  orbit: Orbit,
  enabled: () => boolean,
  reduced: () => boolean,
  tap: (e: PointerEvent) => void,
  changed: () => void,
) {
  let id = -1,
    x = 0,
    startX = 0,
    startY = 0,
    t = 0
  const abort = new AbortController()
  const options = { signal: abort.signal }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0 || !enabled()) return
      id = e.pointerId
      startX = x = e.clientX
      startY = e.clientY
      t = e.timeStamp
      orbit.velocity = 0
      orbit.reset()
      canvas.setPointerCapture(id)
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (id !== e.pointerId || !enabled()) return
      if (!orbit.dragging && Math.abs(e.clientX - startX) < 6) return
      orbit.move(
        (e.clientX - x) / Math.min(1250, canvas.clientWidth),
        Math.max(0.008, (e.timeStamp - t) / 1000),
      )
      x = e.clientX
      t = e.timeStamp
      changed()
    },
    options,
  )
  const end = (e: PointerEvent) => {
    if (id !== e.pointerId) return
    id = -1
    if (orbit.dragging) {
      orbit.release((e.timeStamp - t) / 1000, reduced())
      changed()
    } else if (
      e.type === 'pointerup' &&
      enabled() &&
      Math.hypot(e.clientX - startX, e.clientY - startY) < 7
    )
      tap(e)
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(type, end, options)
  return () => abort.abort()
}
