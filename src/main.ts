import '@fontsource/anton/latin-400.css'
import './styles/global.css'
import './styles/showroom.css'
import './styles/story.css'
import './styles/shop.css'
import './styles/responsive.css'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { StateMachine } from './core/StateMachine'
import { reduced } from './core/motion'
import { decodeCustomColors, encodeCustomColors } from './core/bespoke'
import {
  applyStaticTranslations,
  getLang,
  initLang,
  onLangChange,
  setLang,
} from './core/i18n'
import type { Experience } from './core/Experience'
import { products, type Slot } from './data/products'
import { Orbit, wrap } from './controllers/Orbit'
import { dragController } from './controllers/DragController'
import { catalog, active, colors, refreshCatalogLocale, updateCard } from './ui/Catalog'
import {
  drawer,
  cartNavigation,
  render as renderDrawer,
  setBuildsChangedHandler,
  showCart,
  syncDrawerCounts,
} from './ui/CartDrawer'
import { initCompare } from './ui/CompareDialog'
import { initAR } from './ui/ARDialog'
import { initFitFinder } from './ui/FitFinder'
import { initBuildsGallery } from './ui/BuildsGallery'
import { initDropsSection } from './ui/DropsSection'
import { initJournalCare } from './ui/JournalCare'
import { initCommandPalette } from './ui/CommandPalette'
import { presetSize } from './ui/Inspector'
import type { SearchAction } from './core/search'
import type { StudioMode } from './world/StudioMode'
import { el, icon } from './ui/dom'
import { chord, click, detent, refreshSoundLocale } from './ui/Sound'
import { initStory } from './ui/Story'
import { Viewer } from './ui/Viewer'
import { materialStudio } from './ui/Materials'

const state = new StateMachine(),
  orbit = new Orbit(products.length)
const canvas = el<HTMLCanvasElement>('showroom'),
  body = document.body,
  home = el('home')
const back = el('back'),
  skip = el('skip'),
  replay = el('replay'),
  langBtn = el('lang'),
  introHud = el('intro-hud'),
  introReadout = el('intro-readout'),
  inspector = el('inspector')
const toggle = el('toggle'),
  viewer = new Viewer(state)
let app: Experience | undefined,
  visible = true,
  last = 0,
  displayed = 0,
  prior: HTMLElement | null = null
let focused = -1,
  waiting = false,
  returnY = 0
let intro: gsap.core.Timeline | undefined
// Set while the scene is compiling. Calling it shows the scene at once.
let begin: (() => void) | undefined
const menu = (show: boolean) => {
  body.classList.toggle('menu-open', show)
  toggle.ariaExpanded = String(show)
  toggle.innerHTML = icon(show ? 'close' : 'menu')
}
toggle.onclick = () => menu(!body.classList.contains('menu-open'))
document.addEventListener('click', (e) => {
  if (!e.composedPath().includes(toggle)) menu(false)
})
function change(i: number, j: number) {
  if (!products[i]?.colorways[j]) return
  colors[i] = j
  viewer.setCustom(i, undefined)
  app?.color(i, j)
  updateCard(i, j)
  if (i === displayed) active(i)
  if (i === focused && routeIndex() === i) remember()
  click(490)
}
function applyCustom(i: number, palette: Record<Slot, string> | undefined) {
  viewer.setCustom(i, palette)
  if (palette) {
    app?.customColor(i, palette)
    el('home').style.setProperty('--tint', palette.accent)
  } else {
    app?.color(i, colors[i])
    if (i === displayed) active(i)
  }
  if (i === focused && routeIndex() === i) remember()
}
function syncReplay() {
  replay.hidden = !app || reduced.matches || state.value !== 'SHOWROOM'
}
function sync() {
  if (displayed !== orbit.current) {
    story.show(products[orbit.current])
    const direction = wrap(orbit.current - displayed, products.length) > products.length / 2 ? -1 : 1
    displayed = orbit.current
    active(displayed, direction)
    detent()
  }
  app?.layout()
}
function clearIntroDom() {
  document.documentElement.classList.remove('intro-pending')
  body.classList.remove('intro')
  skip.hidden = true
  introHud.hidden = true
  home.style.removeProperty('--intro-light')
  gsap.set('#hero, #hero > *, #hero h1 span, #rail, #intro-hud', { clearProps: 'all' })
  syncReplay()
}
function finish() {
  if (state.value === 'INTRO') {
    app?.finish()
    intro?.progress(1)
    intro = undefined
    clearIntroDom()
  }
}
function select(index: number) {
  finish()
  if (!state.browsing || orbit.dragging) return
  // The story shows one shoe alone, so there is no carousel to turn.
  orbit.select(wrap(index, products.length), reduced.matches || !app || story.telling)
  sync()
}
// Each visit to the inspector gets one history entry. Comparing shoes replaces it.
function remember(push = false) {
  const custom = viewer.getCustom(focused)
  const url =
    '#shoe/' + products[focused].slug + (custom ? '?b=' + encodeCustomColors(custom) : '')
  const data = {
    sole: true,
    fromShowroom: push || !!history.state?.fromShowroom,
    returnY,
    color: colors[focused],
    custom: custom ? encodeCustomColors(custom) : undefined,
  }
  if (push) history.pushState(data, '', url)
  else history.replaceState(data, '', url)
}
function parseRoute() {
  const [path, query = ''] = location.hash.split('?')
  const index = products.findIndex((p) => path === '#shoe/' + p.slug)
  const custom = decodeCustomColors(new URLSearchParams(query).get('b'))
  return { index, custom }
}
function routeIndex() {
  return parseRoute().index
}
function blockHome(blocked: boolean) {
  for (const id of [
    'hero',
    'rail',
    'story',
    'story-nav',
    'collection',
    'fit-finder',
    'builds',
    'drops',
    'about',
    'care',
    'poster',
  ])
    el(id).inert = blocked
  document.querySelector('footer')!.inert = blocked
}
let pendingAfterReady: (() => void) | undefined
let pendingAfterLeave: (() => void) | undefined
function open(i: number, tech = false, fromHistory = false) {
  begin?.()
  finish()
  if (state.value === 'LOADING') {
    waiting = true
    fallback()
  }
  if (!state.browsing || orbit.dragging || !state.go('TRANSITION_TO_FOCUS')) return
  pendingAfterLeave = undefined
  prior = document.activeElement as HTMLElement
  returnY = fromHistory ? (history.state?.returnY ?? 0) : scrollY
  focused = i
  if (!fromHistory) remember(true)
  menu(false)
  const moment = visible && i === orbit.current ? story.place(scrollY) : undefined
  window.scrollTo({ top: 0, behavior: 'instant' })
  body.classList.add('focus')
  blockHome(true)
  inspector.hidden = false
  inspector.inert = true
  const ready = () => {
    if (!state.go('PRODUCT_FOCUS')) return
    displayed = i
    active(i)
    inspector.inert = false
    body.classList.add('ready')
    viewer.show(i, app, change, tech, false, {
      compareDialog: () => comparator.open(focused),
      arDialog: () => arDialog.open(focused),
      customChange: applyCustom,
      buildSaved: () => buildsGallery.refresh(),
    })
    syncReplay()
    back.focus({ preventScroll: true })
    const after = pendingAfterReady
    pendingAfterReady = undefined
    after?.()
  }
  click(510)
  syncReplay()
  if (app) app.transition(i, true, ready, moment)
  else {
    orbit.select(i, true)
    ready()
  }
}
function compare(index: number, direction: number, fromHistory = false) {
  if (!state.inspecting) return
  const i = wrap(index, products.length)
  if (!app) orbit.select(i, true)
  viewer.show(i, app, change, false, true, {
    compareDialog: () => comparator.open(i),
    arDialog: () => arDialog.open(i),
    customChange: applyCustom,
    buildSaved: () => buildsGallery.refresh(),
  })
  displayed = focused = i
  active(i, direction)
  if (!fromHistory) remember()
  detent()
}
function openConfigured(
  index: number,
  opts?: {
    variant?: number
    custom?: Record<Slot, string>
    size?: number
    tech?: boolean
    studioMode?: StudioMode
    explode?: boolean
    spin?: boolean
    flex?: boolean
    stats?: boolean
  },
) {
  if (opts?.variant !== undefined && products[index]?.colorways[opts.variant]) {
    change(index, opts.variant)
  }
  if (opts?.custom) {
    viewer.setCustom(index, opts.custom)
    app?.customColor(index, opts.custom, false)
  }
  if (opts?.size) {
    presetSize(products[index].id, opts.size)
  }
  const applyPost = () => {
    if (opts?.studioMode && app) viewer.setStudio(opts.studioMode)
    if (opts?.explode) viewer.openExploded()
    if (opts?.spin) viewer.toggleSpin()
    if (opts?.flex) viewer.toggleFlex()
    if (opts?.stats) viewer.toggleStats()
  }
  if (state.inspecting) {
    compare(index, 0)
    applyPost()
  } else {
    pendingAfterReady = applyPost
    open(index, !!opts?.tech)
  }
}
function leave() {
  if (!state.inspecting) return
  viewer.leave()
  if (!state.go('TRANSITION_TO_SHOWROOM')) return
  inspector.inert = true
  body.classList.remove('ready')
  const done = () => {
    state.go(app ? 'SHOWROOM' : 'ERROR_FALLBACK')
    body.classList.remove('focus')
    inspector.hidden = true
    blockHome(false)
    orbit.reset()
    focused = -1
    syncReplay()
    prior?.focus({ preventScroll: true })
    const restore = () => window.scrollTo({ top: returnY, behavior: 'instant' })
    restore()
    requestAnimationFrame(() => app?.redraw())
    // Without a transition this runs inside popstate, before the browser restores its own
    // position for the entry, which can be the linked section. Correct that, then jump.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        restore()
        const after = pendingAfterLeave
        pendingAfterLeave = undefined
        after?.()
      }),
    )
  }
  if (app) app.transition(focused, false, done, story.place(returnY))
  else done()
}
let goHome = false
function close(home = false) {
  if (!state.inspecting) return
  goHome = home
  if (history.state?.fromShowroom) {
    history.back()
    return
  }
  history.replaceState(null, '', '#home')
  route()
}
// Run an action on the showroom, leaving the inspector first when it is open.
function fromHome(action: () => void) {
  if (!state.inspecting) {
    action()
    return
  }
  pendingAfterLeave = action
  close(true)
}
function route() {
  if (state.value === 'LOADING') return
  if (state.value === 'TRANSITION_TO_FOCUS' || state.value === 'TRANSITION_TO_SHOWROOM') app?.finish()
  const { index: i, custom: queryCustom } = parseRoute()
  if (i >= 0) {
    const j = history.state?.color
    if (Number.isInteger(j) && products[i].colorways[j] && colors[i] !== j) change(i, j)
    const savedCustom = queryCustom ?? decodeCustomColors(history.state?.custom)
    if (savedCustom) viewer.setCustom(i, savedCustom)
    if (state.inspecting) compare(i, 0, true)
    else open(i, false, true)
  } else if (state.inspecting) {
    if (goHome) {
      history.replaceState(null, '', '#home')
      returnY = 0
      prior = el('inspect')
      goHome = false
    }
    leave()
  }
}
window.addEventListener('popstate', route)
back.onclick = () => close()
el('compare-prev').onclick = () => compare(focused - 1, -1)
el('compare-next').onclick = () => compare(focused + 1, 1)
el('inspect').onclick = el('featured').onclick = el('poster').onclick = () => open(orbit.current)
cartNavigation(
  () => {
    if (state.inspecting) {
      compare(0, 0)
      back.focus()
    } else open(0)
  },
  () => {
    if (state.inspecting) close(true)
    else {
      location.hash = 'home'
      window.scrollTo({ top: 0, behavior: 'instant' })
      el('inspect').focus({ preventScroll: true })
    }
  },
  (i, variant, custom) => {
    change(i, variant)
    if (custom) viewer.setCustom(i, custom)
    if (state.inspecting) compare(i, 0)
    else open(i)
  },
)
el('prev').onclick = () => select(orbit.target - 1)
el('next').onclick = () => select(orbit.target + 1)
for (const a of document.querySelectorAll<HTMLElement>('[data-tech]'))
  a.onclick = (e) => {
    e.preventDefault()
    open(orbit.current, true)
  }
document.querySelectorAll<HTMLElement>('.logo').forEach(
  (a) =>
    (a.onclick = (e) => {
      if (state.inspecting) {
        e.preventDefault()
        close(true)
      }
    }),
)
skip.onclick = finish
const comparator = initCompare((i) => {
  if (state.inspecting) compare(i, 0)
  else open(i)
})
const arDialog = initAR()
/** The showroom stays on screen during the story, so its own position is not the top of the page. */
function scrollToSection(sectionId: string) {
  const node = document.getElementById(sectionId)
  if (!node) return
  const top = sectionId === 'home' ? 0 : node.getBoundingClientRect().top + scrollY
  const instant = reduced.matches || (!!app && story.crosses(scrollY, top))
  if (sectionId === 'home') window.scrollTo({ top, behavior: instant ? 'instant' : 'smooth' })
  else node.scrollIntoView({ behavior: instant ? 'instant' : 'smooth', block: 'start' })
}
function jumpSection(sectionId: string) {
  fromHome(() => scrollToSection(sectionId))
}
document.addEventListener('click', (e) => {
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
  if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  const id = link.hash.slice(1)
  const node = document.getElementById(id)
  if (!node) return
  e.preventDefault()
  if (location.hash !== link.hash) history.pushState(null, '', link.hash)
  scrollToSection(id)
  // Continue keyboard navigation from the section, as a normal link would.
  node.tabIndex = -1
  node.focus({ preventScroll: true })
})
function runSearchAction(action: SearchAction) {
  if (action.kind === 'shoe') {
    openConfigured(action.index, {
      variant: action.variant,
      custom: action.custom,
      size: action.size,
    })
  } else if (action.kind === 'section') {
    jumpSection(action.id)
  } else if (action.kind === 'studio') {
    const target = state.inspecting ? focused : orbit.current
    openConfigured(target, { studioMode: action.mode })
  } else if (action.kind === 'command') {
    if (action.cmd === 'explode') {
      const target = state.inspecting ? focused : orbit.current
      openConfigured(target, { explode: true })
    } else if (action.cmd === 'ar') {
      arDialog.open(state.inspecting ? focused : orbit.current)
    } else if (action.cmd === 'compare') {
      comparator.open(state.inspecting ? focused : orbit.current)
    } else if (action.cmd === 'cart') {
      showCart('cart')
    } else if (action.cmd === 'lang') {
      setLang(getLang() === 'en' ? 'vi' : 'en')
    } else if (action.cmd === 'sound') {
      el('sound').click()
    } else if (action.cmd === 'replay') {
      fromHome(() => replay.click())
    } else if (action.cmd === 'spin') {
      openConfigured(state.inspecting ? focused : orbit.current, { spin: true })
    } else if (action.cmd === 'flex') {
      openConfigured(state.inspecting ? focused : orbit.current, { flex: true })
    } else if (action.cmd === 'stats') {
      openConfigured(state.inspecting ? focused : orbit.current, { stats: true })
    } else if (action.cmd === 'quality') {
      viewer.cycleQuality()
    }
  }
}
const palette = initCommandPalette(runSearchAction)
el('search-open').onclick = () => {
  click(470)
  palette.open()
}
el('open-compare').onclick = () => {
  click(450)
  comparator.open(orbit.current)
}
document.addEventListener(
  'pointerdown',
  (e) => {
    orbit.reset()
    if ((e.target as Element | null)?.closest('#replay')) return
    finish()
  },
  { capture: true },
)
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (drawer.open || comparator.openState || arDialog.openState) return
    if (palette.openState) palette.close()
    else palette.open()
    return
  }
  if (drawer.open || comparator.openState || arDialog.openState || palette.openState) return
  if (
    e.key === '/' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !(e.target as HTMLElement).matches('select,input,textarea')
  ) {
    e.preventDefault()
    palette.open()
    return
  }
  finish()
  orbit.reset()
  if (e.key === 'Escape') {
    if (body.classList.contains('menu-open')) {
      menu(false)
      toggle.focus()
      return
    }
    if (state.inspecting) {
      if (!viewer.escape()) close()
    } else if (state.value === 'TRANSITION_TO_FOCUS') {
      app?.finish()
      close()
    }
  }
  if (
    !visible ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    (e.target as HTMLElement).matches('select,input,textarea')
  )
    return
  if (state.inspecting) {
    if (viewer.key(e.key)) e.preventDefault()
    return
  }
  if (!state.browsing) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    select(orbit.target + (e.key === 'ArrowLeft' ? -1 : 1))
  }
})
initLang()
catalog(select, (i) => open(i), change, viewer.preset, syncDrawerCounts)
const materials = materialStudio((i) => open(i))
const fitFinder = initFitFinder((index, eu) => openConfigured(index, { size: eu }))
const buildsGallery = initBuildsGallery(
  (index, custom) => openConfigured(index, { custom }),
  syncDrawerCounts,
)
const story = initStory(
  () => open(orbit.current),
  () => openConfigured(orbit.current, { explode: true }),
)
const dropsSection = initDropsSection((index, opts) => openConfigured(index, opts))
const journalCare = initJournalCare((sampleIdx) => {
  const btn = document.querySelector<HTMLButtonElement>(`#textures button:nth-child(${sampleIdx + 1})`)
  btn?.click()
  jumpSection('samples')
})
setBuildsChangedHandler(() => buildsGallery.refresh())
function syncLangUI() {
  const cur = getLang()
  langBtn.textContent = cur.toUpperCase()
  langBtn.ariaLabel = cur === 'en' ? 'Switch language to Vietnamese' : 'Chuyển ngôn ngữ sang tiếng Anh'
  applyStaticTranslations()
  refreshSoundLocale()
  refreshCatalogLocale()
  active(displayed)
  story.show(products[displayed])
  viewer.refreshLocale()
  materials.refresh()
  fitFinder.refresh()
  buildsGallery.refresh()
  dropsSection.refresh()
  journalCare.refresh()
  comparator.refresh()
  arDialog.refresh()
  palette.refresh()
  syncDrawerCounts()
  if (drawer.open) renderDrawer()
}
onLangChange(syncLangUI)
langBtn.onclick = () => {
  setLang(getLang() === 'en' ? 'vi' : 'en')
  click(460)
}
syncLangUI()
function dimHeader() {
  body.classList.toggle('scrolled', scrollY > 12)
  if (scrollY > 12 && state.value === 'INTRO') finish()
}
window.addEventListener('scroll', dimHeader, { passive: true })
dimHeader()
canvas.addEventListener('pointerdown', () => el('swipe').classList.add('used'), { once: true })
const stopDrag = dragController(
  canvas,
  orbit,
  () => state.value === 'SHOWROOM' && !drawer.open && !story.telling,
  () => reduced.matches,
  (e) => {
    const i = app?.hit(e) ?? -1
    if (i >= 0) open(i)
  },
  sync,
)
function fallback() {
  const was = focused
  const leaving = state.value === 'TRANSITION_TO_SHOWROOM'
  app?.dispose()
  app = begin = undefined
  stopDrag()
  orbit.dragging = false
  state.go('ERROR_FALLBACK')
  body.classList.add('fallback')
  body.classList.remove('webgl')
  intro?.kill()
  intro = undefined
  clearIntroDom()
  el('loading').textContent = 'Image gallery'
  // The story becomes a short static section, which moves everything below it.
  requestAnimationFrame(() => ScrollTrigger.refresh())
  if (was >= 0) {
    orbit.select(was, true)
    active(was)
    displayed = was
    state.go('TRANSITION_TO_FOCUS')
    state.go('PRODUCT_FOCUS')
    inspector.hidden = false
    inspector.inert = false
    body.classList.add('ready')
    viewer.show(was, undefined, change, false, false, {
      compareDialog: () => comparator.open(was),
      arDialog: () => arDialog.open(was),
      customChange: applyCustom,
      buildSaved: () => buildsGallery.refresh(),
    })
    if (leaving) leave()
  }
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  fallback()
})
function frame(now: number) {
  const dt = last ? (now - last) / 1000 : 0
  last = now
  if (app && state.value === 'SHOWROOM') story.update(app, dt, visible)
  if (app && visible && !document.hidden) {
    if (
      state.value === 'SHOWROOM' &&
      orbit.update(
        dt,
        !drawer.open && !reduced.matches && !body.classList.contains('menu-open') && scrollY < 20,
      )
    )
      sync()
    app.draw(dt)
  }
  if (app) requestAnimationFrame(frame)
}
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting
  if (visible) {
    app?.redraw()
  } else {
    orbit.reset()
    last = 0
  }
}).observe(home)
/** By then the browser has jumped to the linked section, or to the old position on a reload. */
const arrived = new Promise<void>((resolve) => {
  const settle = () =>
    setTimeout(() => {
      document.documentElement.classList.add('smooth')
      resolve()
    }, 50)
  if (document.readyState === 'complete') settle()
  else window.addEventListener('load', settle, { once: true })
})
/** Only a reload or history visit has a position to return to. */
async function scrollRestored() {
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  if (visit && visit.type !== 'navigate') await arrived
}
/** Closing a shoe or using the logo leaves #home in the address, which is still the showroom. */
function shouldIntroduce() {
  const home = !location.hash || location.hash === '#home'
  return !reduced.matches && home && scrollY < innerHeight / 2
}
function runIntro(withAudio = false) {
  if (!app) return
  skip.hidden = false
  replay.hidden = true
  introHud.hidden = false
  body.classList.add('intro')
  const lines = '#hero h1 span'
  const support = '#hero .kicker, #hero p, #hero .hero-links'
  gsap.set([lines, support, '#rail'], { opacity: 0 })
  gsap.set(lines, { clipPath: 'inset(0 0 100% 0)', y: 28 })
  gsap.set(support, { y: 16 })
  gsap.set('#rail', { y: 20 })
  let chimed = false
  app.intro(
    () => {
      state.go('SHOWROOM')
      intro?.progress(1)
      intro = undefined
      clearIntroDom()
    },
    (s) => {
      home.style.setProperty('--intro-light', s.lights.toFixed(3))
      if (s.spread > 0.03) {
        const pct = String(Math.round(s.spread * 100)).padStart(2, '0')
        introReadout.textContent = `06 LAYERS · ${pct}%`
      } else {
        introReadout.textContent = 'LOCKED · 01 / 05'
      }
      if (withAudio && !chimed && s.pulse > 0.82) {
        chimed = true
        detent()
        chord()
      }
    },
  )
  document.documentElement.classList.remove('intro-pending')
  intro = gsap
    .timeline({
      onComplete: () => {
        introHud.hidden = true
        gsap.set('#hero, #hero > *, #hero h1 span, #rail, #intro-hud', { clearProps: 'all' })
      },
    })
    .to(introHud, { opacity: 0, y: 10, duration: 0.28, ease: 'power2.in' }, 1.52)
    .to(
      lines,
      {
        clipPath: 'inset(0 0 0% 0)',
        y: 0,
        opacity: 1,
        duration: 0.72,
        stagger: 0.09,
        ease: 'power4.out',
      },
      1.64,
    )
    .to(
      support,
      {
        y: 0,
        opacity: 1,
        duration: 0.56,
        stagger: 0.075,
        ease: 'power3.out',
      },
      1.84,
    )
    .to(
      '#rail',
      {
        y: 0,
        opacity: 1,
        duration: 0.54,
        ease: 'power3.out',
      },
      1.98,
    )
}
replay.onclick = () => {
  if (!app || state.value !== 'SHOWROOM' || orbit.dragging || reduced.matches) return
  if (!state.go('INTRO')) return
  orbit.select(0, true)
  sync()
  window.scrollTo({ top: 0, behavior: 'instant' })
  app.setStory(story.place(0), () => {})
  click(520)
  runIntro(true)
}
async function init() {
  if (!shouldIntroduce()) document.documentElement.classList.remove('intro-pending')
  try {
    const { Experience } = await import('./core/Experience')
    if (waiting) return
    const scene = (app = new Experience(canvas, el('pins'), orbit))
    begin = () => {
      begin = undefined
      body.classList.add('webgl')
      void scene.upgrade(el('loading'), colors).catch(() => {
        el('loading').textContent = 'Built-in models'
      })
      if (shouldIntroduce()) {
        // A small offset from a reload or an early scroll must not cancel the intro.
        window.scrollTo({ top: 0, behavior: 'instant' })
        state.go('INTRO')
        runIntro(false)
      } else {
        document.documentElement.classList.remove('intro-pending')
        state.go('SHOWROOM')
        syncReplay()
      }
      scene.layout()
      requestAnimationFrame(frame)
    }
    await scene.prepare()
    await scrollRestored()
    begin?.()
  } catch (e) {
    console.warn('Using image gallery', e)
    fallback()
  }
}
gsap.registerPlugin(ScrollTrigger)
if (!reduced.matches)
  gsap.from('#about > *', {
    scrollTrigger: { trigger: '#about', start: 'top 88%', once: true },
    opacity: 0,
    y: 26,
    duration: 0.58,
    stagger: 0.08,
  })
reduced.addEventListener('change', () => {
  if (reduced.matches) {
    finish()
    orbit.reset()
  }
  syncReplay()
})
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) app?.dispose()
})
void init().then(() => {
  if (routeIndex() >= 0 && state.browsing) route()
})
