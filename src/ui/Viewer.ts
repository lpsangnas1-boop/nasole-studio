import type { Experience } from '../core/Experience'
import type { StateMachine } from '../core/StateMachine'
import type { StudioMode } from '../world/StudioMode'
import { nextQualityTier } from '../core/quality'
import { t } from '../core/i18n'
import { products, type Hotspot, type Layer, type Slot, type View } from '../data/products'
import { details, layerInfo } from './Inspector'
import { el, icon, announce, scrollPanelTo } from './dom'
import { ceramic, click, sweep } from './Sound'
import { colors, views } from './Catalog'

// One controller for both projected controls and their equivalents in the panel.
export class Viewer {
  private app?: Experience
  private state: StateMachine
  private index = 0
  private selected?: Layer
  private mode: StudioMode = 'dark'
  private statsOpen = false
  private statsTimer?: number
  private customBuilds: (Record<Slot, string> | undefined)[] = products.map(() => undefined)
  private openCompare?: () => void
  private openAR?: () => void
  private onBuildSaved?: () => void
  private onCustomChange?: (i: number, palette: Record<Slot, string> | undefined) => void
  private onPresetChange?: (i: number, j: number) => void
  private features = el<HTMLButtonElement>('features')
  private explode = el<HTMLButtonElement>('explode')
  private get technology() {
    return this.features.ariaPressed === 'true'
  }
  private get expanded() {
    return this.state.value === 'EXPLODED_VIEW'
  }
  constructor(state: StateMachine) {
    this.state = state
    this.features.onclick = () => this.tech(!this.technology)
    this.explode.onclick = () => this.separate(!this.expanded)
    el('reset').onclick = () => this.preset()
    const canvas = el('showroom')
    let origin: PointerEvent | undefined
    canvas.addEventListener('pointerdown', (e) => {
      origin = e.isPrimary && e.button === 0 && this.expanded ? e : undefined
      if (this.state.inspecting) this.resetPresets()
    })
    canvas.addEventListener('pointercancel', () => {
      origin = undefined
    })
    canvas.addEventListener('pointerup', (e) => {
      if (
        origin?.pointerId === e.pointerId &&
        this.expanded &&
        Math.hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) < 6
      ) {
        const layer = this.app?.pickLayer(e)
        if (layer) this.layer(layer)
      }
      origin = undefined
    })
  }
  private resetPresets() {
    for (const b of el('presets').children) b.removeAttribute('aria-pressed')
  }
  private top() {
    el('panel-scroll').scrollTop = 0
  }
  private clearDetail() {
    if (this.state.value === 'HOTSPOT_DETAIL') this.state.go('PRODUCT_FOCUS')
    el('info').replaceChildren()
    for (const b of el('parts').children) b.ariaPressed = 'false'
    this.app?.pins.mark()
    this.app?.redraw()
  }
  private tech(on: boolean, reset = true) {
    if (!this.state.inspecting) return
    if (this.expanded) this.separate(false)
    // Pins mark the shape at rest.
    if (on) {
      this.app?.setFlex(false)
      this.syncFlexButton(false)
    }
    this.clearDetail()
    el('technology').hidden = !on
    this.features.ariaPressed = String(on)
    if (on && this.app) this.app.pins.show(this.app.current, this.detail)
    else this.app?.pins.clear()
    if (reset) this.preset()
    this.top()
    this.app?.redraw()
  }
  private detail = (spot: Hotspot) => {
    if (!this.state.inspecting || !this.technology) return
    if (this.state.value === 'HOTSPOT_DETAIL') this.clearDetail()
    if (!this.state.go('HOTSPOT_DETAIL')) return
    this.app?.pins.mark(spot.title, spot.part)
    el('info').innerHTML =
      '<div class="row"><b>' +
      spot.title +
      '</b><button aria-label="Close detail">' +
      icon('close') +
      '</button></div><p>' +
      spot.description +
      '</p>'
    el('info').querySelector('button')!.onclick = () => {
      this.tech(true)
      el('parts')
        .querySelector<HTMLButtonElement>('[data-spot="' + spot.id + '"]')
        ?.focus()
    }
    for (const b of el('parts').children)
      b.ariaPressed = String((b as HTMLElement).dataset.spot === spot.id)
    this.app?.detail(spot)
    this.resetPresets()
    this.top()
    scrollPanelTo(el('info'), 'nearest')
    click()
  }
  private layer = (name: Layer) => {
    if (!this.expanded) return
    this.selected = this.selected === name ? undefined : name
    this.app?.pins.mark(this.selected, this.selected)
    this.app?.redraw()
    for (const b of el('layers').children)
      b.ariaPressed = String((b as HTMLElement).dataset.layer === this.selected)
    el('material-note').textContent = this.selected
      ? this.selected + ' · ' + layerInfo(name, products[this.index])
      : 'Select a layer to inspect its material.'
    scrollPanelTo(el('material-note'), 'nearest')
    click(390)
  }
  private progress = (v: number) => {
    const pct = Math.round(v * 100)
    el<HTMLInputElement>('slider').value = String(pct)
    el('percent').textContent = pct + '%'
  }
  private spread = (v: number) => {
    if (!this.expanded) return
    this.app?.spread(v)
    this.progress(v)
    sweep(v)
    if (v === 0) {
      this.separate(false)
      this.explode.focus({ preventScroll: true })
    }
  }
  private separate(on: boolean) {
    if (!this.app || !this.state.inspecting || this.explode.disabled) return
    if (this.technology) this.tech(false, false)
    if (!this.state.go(on ? 'EXPLODED_VIEW' : 'PRODUCT_FOCUS')) return
    this.explode.ariaPressed = String(on)
    el('separation').hidden = !on
    this.selected = undefined
    for (const b of el('layers').children) b.ariaPressed = 'false'
    el('material-note').textContent = 'Select a layer to inspect its material.'
    if (on) this.syncFlexButton(false)
    this.app.explode(on, this.progress, this.layer)
    this.top()
    this.resetPresets()
    sweep(on ? 1 : 0)
    announce(on ? 'Exploded view. Select a layer or adjust separation.' : 'Shoe reassembled.')
  }
  openExploded() {
    if (!this.expanded) this.separate(true)
  }
  getCustom(i: number) {
    return this.customBuilds[i]
  }
  setCustom(i: number, palette: Record<Slot, string> | undefined) {
    this.customBuilds[i] = palette
  }
  setStudio = (mode: StudioMode) => {
    this.mode = mode
    document.body.classList.toggle('daylight', mode === 'daylight')
    document.body.classList.toggle('xray', mode === 'xray')
    document.body.classList.toggle('clay', mode === 'clay')
    this.app?.setStudioMode(mode)
    document
      .querySelectorAll<HTMLButtonElement>('#studio-bar [data-studio]')
      .forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.studio === mode)))
    announce(
      mode === 'daylight'
        ? 'Daylight cyclorama studio.'
        : mode === 'clay'
          ? 'Clay sculpt studio finish.'
          : mode === 'xray'
            ? 'X-Ray blueprint cutaway. Internal shank and core visible.'
            : 'Dark studio lighting.',
    )
  }
  private syncSpinButton = (on: boolean) => {
    const btn = document.getElementById('spin-toggle')
    if (btn) btn.setAttribute('aria-pressed', String(on))
  }
  private syncFlexButton = (on: boolean, energyPct = 0) => {
    const btn = document.getElementById('flex-toggle')
    if (!btn) return
    btn.setAttribute('aria-pressed', String(on))
    btn.textContent = on && energyPct > 0 ? `${t('flexBtn')} · ${energyPct}%` : t('flexBtn')
  }
  toggleSpin = () => {
    if (!this.app) return false
    const next = !this.app.spinning
    this.app.setSpin(next, this.syncSpinButton)
    this.syncSpinButton(this.app.spinning)
    return this.app.spinning
  }
  toggleFlex = () => {
    if (!this.app) return false
    if (this.expanded) this.separate(false)
    if (this.technology) this.tech(false, false)
    const next = !this.app.flexing
    this.app.setFlex(next, (pct) => this.syncFlexButton(this.app?.flexing ?? false, pct))
    this.syncFlexButton(this.app.flexing, 0)
    return this.app.flexing
  }
  recordClip = (btn: HTMLButtonElement) => {
    if (!this.app) return
    const p = products[this.index]
    const custom = this.customBuilds[this.index]
    const label = custom ? 'Custom Lab' : p.colorways[colors[this.index]].name
    const started = this.app.recordClip(
      p,
      label,
      (pct) => {
        if (btn.isConnected) btn.textContent = t('recordingBtn', { pct })
      },
      (ok, reason) => {
        if (btn.isConnected) {
          btn.setAttribute('aria-pressed', 'false')
          btn.textContent = ok ? t('savedCheck') : reason === 'unsupported' ? 'PNG only' : t('recordBtn')
          setTimeout(() => {
            if (btn.isConnected) btn.textContent = t('recordBtn')
          }, 1600)
        }
        if (ok) {
          ceramic()
          announce('360 degree video clip downloaded.')
        }
      },
    )
    btn.setAttribute('aria-pressed', String(started))
    if (!started) btn.textContent = t('recordBtn')
    else click(520)
  }
  cycleQuality = () => {
    if (!this.app) return 'auto' as const
    const next = nextQualityTier(this.app.getQuality())
    this.app.setQuality(next)
    const btn = document.getElementById('quality-cycle')
    if (btn)
      btn.textContent =
        next === 'ultra' ? t('qualityUltra') : next === 'eco' ? t('qualityEco') : t('qualityAuto')
    this.updatePerfHud()
    return next
  }
  private updatePerfHud = () => {
    const hud = document.getElementById('perf-hud')
    if (!hud) return
    if (!this.statsOpen || !this.app || !this.state.inspecting) {
      hud.hidden = true
      return
    }
    hud.hidden = false
    const m = this.app.getMetrics()
    const tris = (m.triangles / 1000).toFixed(1) + 'K'
    hud.textContent = `${m.fps || '—'} FPS · ${m.calls} CALLS · ${tris} TRIS · ${m.dpr}× DPR · ${m.tier.toUpperCase()}${m.shadows ? ' · SHADOW' : ''}`
  }
  toggleStats = () => {
    this.statsOpen = !this.statsOpen
    const btn = document.getElementById('stats-toggle')
    if (btn) btn.setAttribute('aria-pressed', String(this.statsOpen))
    if (this.statsOpen) {
      this.updatePerfHud()
      if (!this.statsTimer) this.statsTimer = window.setInterval(this.updatePerfHud, 420)
    } else {
      if (this.statsTimer) {
        window.clearInterval(this.statsTimer)
        this.statsTimer = undefined
      }
      this.updatePerfHud()
    }
    return this.statsOpen
  }
  private snapshot = () => {
    if (!this.app) return
    const p = products[this.index]
    const custom = this.customBuilds[this.index]
    const label = custom ? 'Custom Lab' : p.colorways[colors[this.index]].name
    const dataUrl = this.app.captureSnapshot(p, label)
    if (!dataUrl) return
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = `nasole-${p.slug}-${custom ? 'custom' : this.mode}.png`
    a.click()
    ceramic()
    announce('Studio snapshot downloaded.')
  }
  show(
    index: number,
    app: Experience | undefined,
    change: (i: number, j: number) => void,
    tech = false,
    comparing = false,
    extras?: {
      compareDialog: () => void
      arDialog: () => void
      customChange: (i: number, palette: Record<Slot, string> | undefined) => void
      buildSaved?: () => void
    },
  ) {
    const layers = app?.layerNames(index) ?? []
    const useLayers = comparing && this.expanded && layers.length > 0
    const useTech = tech || (comparing && this.technology)
    if (this.state.value === 'HOTSPOT_DETAIL' || (this.expanded && !useLayers))
      this.state.go('PRODUCT_FOCUS')
    if (comparing) app?.compare(index, useLayers)
    else this.resetPresets()
    this.index = index
    this.app = app
    this.selected = undefined
    this.onPresetChange = change
    if (extras) {
      this.openCompare = extras.compareDialog
      this.openAR = extras.arDialog
      this.onCustomChange = extras.customChange
      this.onBuildSaved = extras.buildSaved
    }
    const existingCustom = this.customBuilds[index]
    if (existingCustom && app) app.customColor(index, existingCustom, false)
    if (!app && this.mode !== 'dark') this.setStudio('dark')
    details(
      index,
      layers,
      {
        change: (idx, j) => {
          if (this.mode === 'clay') this.setStudio('dark')
          change(idx, j)
        },
        custom: (i, palette) => {
          if (this.mode === 'clay' && palette) this.setStudio('dark')
          this.customBuilds[i] = palette
          this.onCustomChange?.(i, palette)
        },
        buildSaved: () => this.onBuildSaved?.(),
        studioMode: this.setStudio,
        toggleSpin: this.toggleSpin,
        toggleFlex: this.toggleFlex,
        recordClip: this.recordClip,
        cycleQuality: this.cycleQuality,
        toggleStats: this.toggleStats,
        snapshot: this.snapshot,
        compare: () => this.openCompare?.(),
        ar: () => this.openAR?.(),
        detail: this.detail,
        spread: this.spread,
        layer: this.layer,
      },
      {
        mode: this.mode,
        custom: existingCustom,
        hasWebGL: !!app,
        spin: app?.spinning ?? false,
        flex: app?.flexing ?? false,
        quality: app?.getQuality() ?? 'auto',
        stats: this.statsOpen,
      },
    )
    this.explode.disabled = !layers.length
    this.explode.title = layers.length ? '' : 'This model has no separable layers'
    this.explode.ariaPressed = String(useLayers)
    this.features.ariaPressed = 'false'
    if (useTech) this.tech(true, false)
    if (useLayers && app) {
      el('separation').hidden = false
      this.progress(app.amount.spread)
      app.pins.labels(app.current, this.layer)
    }
    this.top()
    announce(products[index].name + (useLayers ? ', exploded view' : ''))
  }
  refreshLocale() {
    if (!this.state.inspecting || !this.onPresetChange) return
    const layers = this.app?.layerNames(this.index) ?? []
    const wasTech = this.technology
    const wasExp = this.expanded
    const spread = this.app?.amount.spread ?? 0
    details(
      this.index,
      layers,
      {
        change: (idx, j) => {
          if (this.mode === 'clay') this.setStudio('dark')
          this.onPresetChange?.(idx, j)
        },
        custom: (i, palette) => {
          if (this.mode === 'clay' && palette) this.setStudio('dark')
          this.customBuilds[i] = palette
          this.onCustomChange?.(i, palette)
        },
        buildSaved: () => this.onBuildSaved?.(),
        studioMode: this.setStudio,
        toggleSpin: this.toggleSpin,
        toggleFlex: this.toggleFlex,
        recordClip: this.recordClip,
        cycleQuality: this.cycleQuality,
        toggleStats: this.toggleStats,
        snapshot: this.snapshot,
        compare: () => this.openCompare?.(),
        ar: () => this.openAR?.(),
        detail: this.detail,
        spread: this.spread,
        layer: this.layer,
      },
      {
        mode: this.mode,
        custom: this.customBuilds[this.index],
        hasWebGL: !!this.app,
        spin: this.app?.spinning ?? false,
        flex: this.app?.flexing ?? false,
        quality: this.app?.getQuality() ?? 'auto',
        stats: this.statsOpen,
      },
    )
    if (wasTech) el('technology').hidden = false
    if (wasExp) {
      el('separation').hidden = false
      this.progress(spread)
    }
  }
  leave() {
    this.app?.setSpin(false)
    this.app?.setFlex(false)
    if (this.statsTimer) {
      window.clearInterval(this.statsTimer)
      this.statsTimer = undefined
    }
    const hud = document.getElementById('perf-hud')
    if (hud) hud.hidden = true
    if (this.mode !== 'dark') this.setStudio('dark')
    if (this.technology) this.tech(false, false)
    if (this.expanded) this.state.go('PRODUCT_FOCUS')
    this.explode.ariaPressed = 'false'
    this.app?.spread(0)
    this.app?.pins.clear()
    this.resetPresets()
  }
  escape() {
    if (this.state.value === 'HOTSPOT_DETAIL') {
      this.tech(true)
      this.features.focus()
    } else if (this.technology) {
      this.tech(false)
      this.features.focus()
    } else if (this.expanded) {
      this.separate(false)
      this.explode.focus()
    } else return false
    return true
  }
  preset = (view?: View) => {
    if (this.state.value === 'HOTSPOT_DETAIL') this.clearDetail()
    this.resetPresets()
    this.app?.view(view ?? (this.expanded ? 'EXPLODED_VIEW' : 'PRODUCT_FOCUS'))
  }
  key(key: string) {
    if (!this.app) return false
    if (key === '0') this.preset()
    else if (/^[1-6]$/.test(key)) {
      const i = Number(key) - 1
      ;(el('presets').children[i] as HTMLButtonElement).click()
      announce(views[i] + ' view')
    } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      this.resetPresets()
      this.app.rig.rotate(
        key === 'ArrowLeft' ? -12 : key === 'ArrowRight' ? 12 : 0,
        key === 'ArrowUp' ? -10 : key === 'ArrowDown' ? 10 : 0,
      )
      announce(this.app.rig.angles().text)
    } else if (key === 'x' || key === 'X') {
      this.setStudio(this.mode === 'xray' ? 'dark' : 'xray')
    } else if (key === 'l' || key === 'L') {
      this.setStudio(this.mode === 'daylight' ? 'dark' : 'daylight')
    } else if (key === 'c' || key === 'C') {
      this.setStudio(this.mode === 'clay' ? 'dark' : 'clay')
    } else if (key === 't' || key === 'T') {
      this.toggleSpin()
    } else if (key === 'f' || key === 'F') {
      this.toggleFlex()
    } else return false
    return true
  }
}
