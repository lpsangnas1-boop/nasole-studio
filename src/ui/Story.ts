import { chapters, sampleStory, storyPosition, stridePhase, RESTING_STORY } from '../core/story'
import type { Experience } from '../core/Experience'
import { reduced } from '../core/motion'
import { layerCopy, productCopy, t } from '../core/i18n'
import type { Layer, Product } from '../data/products'
import { el, esc } from './dom'
import { click } from './Sound'

const layerOrder: Layer[] = ['Upper', 'Insole', 'Shank', 'Core', 'Midsole', 'Outsole']

/** Links the scroll position to the scene and to the chapter text. */
export function initStory(open: () => void, openLayer: (layer: Layer) => void) {
  const story = el('story')
  const nav = el('story-nav')
  const articles = [...story.querySelectorAll<HTMLElement>('.chapter')]
  const steps = el('story-steps')
  const phases = el('story-phases')
  let stops: number[] = []
  let end = 0
  let stale = true
  let at = 0
  let arrived = false
  let shown = -1
  let step = -1
  let telling = false

  steps.innerHTML = chapters.map((_, i) => `<button data-step="${i}"></button>`).join('')
  steps.onclick = (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-step]')
    if (!button) return
    click(480)
    measure()
    window.scrollTo({
      top: stops[Number(button.dataset.step)],
      behavior: reduced.matches ? 'instant' : 'smooth',
    })
  }
  el('story-inspect').onclick = open

  function measure() {
    stale = false
    const height = innerHeight
    stops = articles.map((node) => {
      const box = node.getBoundingClientRect()
      return Math.round(box.top + scrollY + (box.height - height) / 2)
    })
    end = story.getBoundingClientRect().bottom + scrollY
  }
  new ResizeObserver(() => (stale = true)).observe(story)
  window.addEventListener('resize', () => (stale = true))

  function present(target: number) {
    const near = Math.round(target)
    const chapter = near > 0 && Math.abs(target - near) < 0.3 ? near - 1 : -1
    if (chapter !== shown) {
      shown = chapter
      articles.forEach((node, i) => node.classList.toggle('on', i === chapter))
    }
    const current = Math.max(0, near - 1)
    if (steps.dataset.current !== String(current)) {
      steps.dataset.current = String(current)
      for (const [i, button] of [...steps.children].entries())
        button.setAttribute('aria-current', i === current ? 'step' : 'false')
    }
    const next = target > 0.3
    if (next !== telling) {
      telling = next
      document.body.classList.toggle('telling', telling)
      nav.inert = !telling
      el('hero').inert = el('rail').inert = telling
    }
  }

  return {
    get telling() {
      return telling
    },
    /** Follow the scroll position. Returns to it smoothly after a wheel step. */
    update(app: Experience, dt: number, visible: boolean) {
      if (stale) measure()
      const target = storyPosition(scrollY, stops)
      present(target)
      if (reduced.matches) at = Math.round(target)
      else if (!arrived || !visible || Math.abs(target - at) > 1.6) at = target
      else at += (target - at) * (1 - Math.exp(-dt * 9))
      if (Math.abs(target - at) < 0.0006) at = target
      arrived = true
      const state = sampleStory(at)
      app.setStory(state, openLayer)
      const phase = state.stride > 0.5 ? stridePhase(state.phase) : -1
      if (phase !== step) {
        step = phase
        for (const [i, node] of [...phases.children].entries())
          node.classList.toggle('on', i === phase)
      }
    },
    /** Move without animation, for a scroll position that is about to be restored. */
    place(scroll: number) {
      const target = storyPosition(scroll, stops)
      at = reduced.matches ? Math.round(target) : target
      return scroll >= end ? RESTING_STORY : sampleStory(at)
    },
    /** Whether a jump would rush through several chapters. */
    crosses(from: number, to: number) {
      if (stale) measure()
      return Math.abs(storyPosition(from, stops) - storyPosition(to, stops)) > 1.5
    },
    show(p: Product) {
      const name = p.name.replace(/^NASOLE /, '')
      const names = layerOrder.filter((layer) => p.explosion?.[layer] !== undefined)
      el('story-form').textContent = productCopy(p).description
      el('story-layers').textContent = t('storyLayersCopy', { count: names.length })
      el('story-layer-list').innerHTML = names.map((layer) => `<li>${esc(layer)}</li>`).join('')
      el('story-xray').textContent = p.explosion?.Shank
        ? layerCopy('Shank', p) + ' ' + layerCopy('Core', p)
        : layerCopy('Midsole', p)
      el('story-inspect').querySelector('span')!.textContent = t('inspectWord') + ' ' + name
      nav.ariaLabel = t('storyNav')
      const titles = [
        t('storyFormTag'),
        t('storyLayersTag'),
        t('storyXrayTag'),
        t('storyStrideTag'),
        t('storyFinaleTag'),
      ]
      for (const [i, button] of [...steps.children].entries())
        button.ariaLabel = (button as HTMLElement).title = titles[i]
      stale = true
    },
  }
}
