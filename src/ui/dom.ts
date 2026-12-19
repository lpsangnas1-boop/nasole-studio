export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const icon = (name: string) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>'
export function esc(text: string) {
  return text.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  )
}
export function announce(message: string) {
  const target = el<HTMLDialogElement>('drawer').open ? el('cart-status') : el('status')
  target.textContent = message
}
export function scrollPanelTo(
  target: HTMLElement,
  align: 'start' | 'nearest' | 'center' = 'nearest',
) {
  const panel = document.getElementById('panel-scroll')
  if (!panel) return
  const pr = panel.getBoundingClientRect()
  const tr = target.getBoundingClientRect()
  if (align === 'start') {
    panel.scrollTop += tr.top - pr.top - 12
  } else if (align === 'center') {
    panel.scrollTop += tr.top - pr.top - (pr.height - tr.height) / 2
  } else if (tr.bottom > pr.bottom) {
    panel.scrollTop += tr.bottom - pr.bottom + 12
  } else if (tr.top < pr.top) {
    panel.scrollTop += tr.top - pr.top - 12
  }
}
