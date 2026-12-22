import { products, num, money, type Hotspot, type Layer, type Product, type Slot } from '../data/products'
import {
  applyZoneColor,
  cloneCustom,
  studioPigments,
  zonesFor,
  type ZoneId,
} from '../core/bespoke'
import { layerCopy, productCopy, t } from '../core/i18n'
import type { QualityTier } from '../core/quality'
import { shareUrl } from '../core/share'
import type { StudioMode } from '../world/StudioMode'
import { el, icon, announce, scrollPanelTo } from './dom'
import { builds, cart, showCart, syncDrawerCounts, wishlist } from './CartDrawer'
import { available } from '../commerce/CartStore'
import {
  units,
  alternative,
  recommendSize,
  sizeText,
  type FitPreference,
  type Unit,
} from '../commerce/Sizing'
import { colors, swatches, syncWishButtons } from './Catalog'
import { ceramic, chord, click } from './Sound'

let unit: Unit = 'EU'
let footCm = 26.5
let footFit: FitPreference = 'standard'
const sizes = new Map<string, number>()

export function presetSize(productId: string, eu: number) {
  sizes.set(productId, eu)
}

export function layerInfo(part: Layer, p: Product) {
  return layerCopy(part, p)
}

export interface Actions {
  change: (i: number, j: number) => void
  custom: (i: number, palette: Record<Slot, string> | undefined) => void
  buildSaved?: () => void
  studioMode: (mode: StudioMode) => void
  toggleSpin?: () => boolean
  toggleFlex?: () => boolean
  recordClip?: (btn: HTMLButtonElement) => void
  cycleQuality?: () => QualityTier
  toggleStats?: () => boolean
  snapshot: () => void
  compare: () => void
  ar: () => void
  detail: (spot: Hotspot) => void
  spread: (v: number) => void
  layer: (name: Layer) => void
}

export function details(
  i: number,
  parts: Layer[],
  actions: Actions,
  options: {
    mode: StudioMode
    custom?: Record<Slot, string>
    hasWebGL: boolean
    spin?: boolean
    flex?: boolean
    quality?: QualityTier
    stats?: boolean
  },
) {
  const p = products[i],
    panel = el('details')
  const copy = productCopy(p)
  let size = sizes.get(p.id) ?? 0
  if (!available(p, colors[i], size)) size = 0

  const zones = zonesFor(p.profile)
  let activeZone: ZoneId = zones[0].id
  let customPalette: Record<Slot, string> | undefined = options.custom
    ? cloneCustom(options.custom)
    : undefined
  let bespokeOpen = !!customPalette
  let finderOpen = false

  const isSaved = () => wishlist.has(p.id, colors[i], customPalette)

  const qualityLabel = (tier: QualityTier) =>
    tier === 'ultra' ? t('qualityUltra') : tier === 'eco' ? t('qualityEco') : t('qualityAuto')
  const curQuality: QualityTier = options.quality ?? 'auto'

  const studioBar = options.hasWebGL
    ? `<div id="studio-bar">
        <div class="studio-modes" role="group" aria-label="Studio lighting and view mode">
          <button data-studio="dark" aria-pressed="${options.mode === 'dark'}" title="Dark studio (L)">${t('darkMode')}</button>
          <button data-studio="daylight" aria-pressed="${options.mode === 'daylight'}" title="Daylight cyclorama (L)">${t('lightMode')}</button>
          <button data-studio="xray" aria-pressed="${options.mode === 'xray'}" title="X-Ray cutaway (X)">${t('xrayMode')}</button>
          <button data-studio="clay" aria-pressed="${options.mode === 'clay'}" title="Clay sculpt (C)">${t('clayMode')}</button>
        </div>
        <div class="studio-utils">
          <button id="snapshot" title="Download studio PNG snapshot">${t('snapshot')}</button>
          <button id="open-dual-compare" title="Compare two models side by side">${t('compare2')}</button>
          <button id="open-ar" title="View in AR or download GLB">${t('arBtn')}</button>
          <button id="share-shoe" title="Share a link to this shoe">${t('shareBtn')}</button>
          <button id="save-wish" aria-pressed="${isSaved()}" title="Save to wishlist">
            <svg aria-hidden="true"><use href="#heart" /></svg><span>${isSaved() ? t('savedWish') : t('saveWish')}</span>
          </button>
        </div>
      </div>
      <div id="pro-bar" role="group" aria-label="3D motion and quality tools">
        <button id="spin-toggle" aria-pressed="${!!options.spin}" title="Auto-spin turntable (T)">${t('spinBtn')}</button>
        <button id="flex-toggle" aria-pressed="${!!options.flex}" title="Stride flex simulation (F)">${t('flexBtn')}</button>
        <button id="record-clip" title="Record 360° turntable video clip">${t('recordBtn')}</button>
        <button id="quality-cycle" title="Cycle 3D rendering quality">${qualityLabel(curQuality)}</button>
        <button id="stats-toggle" aria-pressed="${!!options.stats}" title="Toggle 3D performance HUD">${t('statsBtn')}</button>
      </div>`
    : `<div id="studio-bar">
        <div class="studio-utils">
          <button id="open-dual-compare" title="Compare two models side by side">${t('compare2')}</button>
          <button id="open-ar" title="View in AR or download GLB">${t('arBtn')}</button>
          <button id="share-shoe" title="Share a link to this shoe">${t('shareBtn')}</button>
          <button id="save-wish" aria-pressed="${isSaved()}" title="Save to wishlist">
            <svg aria-hidden="true"><use href="#heart" /></svg><span>${isSaved() ? t('savedWish') : t('saveWish')}</span>
          </button>
        </div>
      </div>`

  const bespokeMarkup = options.hasWebGL
    ? `<div class="custom-trigger">
        <button id="custom-toggle" aria-pressed="${bespokeOpen}" aria-controls="bespoke">
          <span>${t('bespokeTitle')}</span><span class="custom-sub">${t('bespokeSub')}</span>
        </button>
      </div>
      <section id="bespoke" ${bespokeOpen ? '' : 'hidden'}>
        <div id="zones" role="group" aria-label="Customizable shoe zones">
          ${zones
            .map(
              (z) =>
                `<button data-zone="${z.id}" aria-pressed="${z.id === activeZone}">${z.label}</button>`,
            )
            .join('')}
        </div>
        <div id="pigments" role="group" aria-label="Studio pigment palette">
          ${studioPigments
            .map(
              (pig) =>
                `<button style="--swatch:${pig.hex}" data-hex="${pig.hex}" aria-label="${pig.name}" title="${pig.name}"></button>`,
            )
            .join('')}
          <label class="custom-hex" title="Pick custom hex color">
            <input type="color" id="custom-picker" aria-label="Custom hex color" value="${(customPalette ?? p.colorways[colors[i]].colors).fabric}">
            <span>Hex</span>
          </label>
        </div>
        <div class="bespoke-save-row">
          <input type="text" id="custom-build-name" maxlength="42" placeholder="${t('buildNamePlaceholder')}" aria-label="${t('buildNamePlaceholder')}">
          <button type="button" id="custom-save">${t('saveBuildBtn')}</button>
        </div>
        <div class="bespoke-actions">
          <button id="custom-reset">${t('resetBtn')}</button>
          <button id="custom-share">${t('shareLink')}</button>
        </div>
        <span id="bespoke-status" class="micro" aria-live="polite"></span>
      </section>`
    : ''

  panel.innerHTML = `
 <div id="panel-scroll" tabindex="-1">
   <div class="micro product-code"><i class="slashes"></i> ${num(i + 1)} &nbsp; / &nbsp; ${copy.category}</div>
   <h2>${p.name}<em>.</em></h2><p id="summary">${copy.description}</p>
   ${studioBar}
   <section id="technology" hidden><div id="parts"></div><div id="info" aria-live="polite"></div></section>
   <section id="separation" hidden>
     <label for="slider" class="row"><b>${t('layerSeparation')}</b><output id="percent">0%</output></label>
     <input type="range" id="slider" min="0" max="100" value="0" aria-label="Exploded view separation">
     <div id="layers">${parts.map((part, n) => `<button data-layer="${part}" aria-pressed="false"><span>${num(n + 1)}</span> ${part}</button>`).join('')}</div>
     <p id="material-note" aria-live="polite">${t('selectLayerPrompt')}</p>
   </section>
   <div class="choices">
     <div class="row"><b>${t('colorway')}</b><span id="color"></span></div>
     <div id="swatches" class="swatches">${swatches(p, colors[i])}</div>
     ${bespokeMarkup}
     <div id="size-heading" class="row"><b>${t('selectSize')}</b><div id="units" role="group" aria-label="Size system">${units.map((u) => `<button data-unit="${u}">${u}</button>`).join('')}</div></div>
     <div id="sizes" role="group" aria-label="Shoe sizes"></div>
     <div id="validation" role="status"></div>
     <div class="finder-wrap">
       <button id="finder-toggle" aria-pressed="false" aria-controls="size-finder">${t('sizeFinder')}</button>
       <section id="size-finder" hidden>
         <label for="foot-cm" class="row"><span>${t('footLength')}</span><output id="foot-cm-out">${footCm.toFixed(1)} cm</output></label>
         <input type="range" id="foot-cm" min="23" max="30.5" step="0.5" value="${footCm}" aria-label="Foot length in centimeters">
         <div id="foot-fits" role="group" aria-label="Foot width">
           <button data-fit="narrow" aria-pressed="${footFit === 'narrow'}">${t('fitNarrow')}</button>
           <button data-fit="standard" aria-pressed="${footFit === 'standard'}">${t('fitStandard')}</button>
           <button data-fit="wide" aria-pressed="${footFit === 'wide'}">${t('fitWide')}</button>
         </div>
         <button id="finder-apply" class="outline-btn"></button>
       </section>
     </div>
     <p class="fit">${t('fitNote')}</p>
   </div>
   <small>${t('demoSpec')}</small>
 </div>
 <div class="purchase">
  <div class="cost">${money(p.price)}</div>
  <button id="size-jump" aria-label="Go to size selection"></button>
  <button class="primary" id="add" ${p.available ? '' : 'disabled'}>${p.available ? t('addToCart') : t('soldOut')} ${icon('bag')}</button>
 </div>`

  for (const [n, spot] of p.hotspots.entries()) {
    const localized = copy.hotspots[n]
    const localizedSpot: Hotspot = localized
      ? { ...spot, title: localized.title, description: localized.description }
      : spot
    const b = document.createElement('button')
    b.innerHTML = '<span>' + num(n + 1) + '</span>' + localizedSpot.title
    b.dataset.spot = spot.id
    b.onclick = () => actions.detail(localizedSpot)
    el('parts').append(b)
  }
  el('layers').onclick = (e) => {
    const name = (e.target as Element).closest<HTMLElement>('[data-layer]')?.dataset.layer
    if (name) actions.layer(name as Layer)
  }
  el<HTMLInputElement>('slider').oninput = (e) =>
    actions.spread(+(e.target as HTMLInputElement).value / 100)

  el('open-dual-compare').onclick = () => {
    click(450)
    actions.compare()
  }
  el('share-shoe').onclick = async () => {
    const btn = el('share-shoe')
    const url = shareUrl(p.slug, customPalette)
    click(620)
    try {
      // Phones have a useful share sheet. Elsewhere a copied link is quicker.
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: p.name, text: copy.description, url })
        return
      }
      await navigator.clipboard.writeText(url)
      btn.textContent = t('linkCopied')
      announce('Link copied.')
      setTimeout(() => {
        if (btn.isConnected) btn.textContent = t('shareBtn')
      }, 1500)
    } catch (e) {
      // Closing the share sheet is not a failure.
      if ((e as Error).name !== 'AbortError') window.prompt(t('shareBtn'), url)
    }
  }
  el('open-ar').onclick = () => {
    click(470)
    actions.ar()
  }

  function syncWish() {
    const btn = document.getElementById('save-wish') as HTMLButtonElement | null
    if (!btn) return
    const saved = isSaved()
    btn.setAttribute('aria-pressed', String(saved))
    const label = btn.querySelector('span')
    if (label) label.textContent = saved ? t('savedWish') : t('saveWish')
  }

  el('save-wish').onclick = () => {
    const saved = wishlist.toggle(p, colors[i], customPalette)
    syncWish()
    syncWishButtons()
    syncDrawerCounts()
    click(saved ? 560 : 380)
    announce(p.name + (saved ? ' saved to wishlist.' : ' removed from wishlist.'))
  }

  if (options.hasWebGL) {
    panel.querySelectorAll<HTMLButtonElement>('[data-studio]').forEach((b) => {
      b.onclick = () => {
        const next = b.dataset.studio as StudioMode
        actions.studioMode(next)
        panel
          .querySelectorAll<HTMLButtonElement>('[data-studio]')
          .forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.studio === next)))
        click(next === 'xray' ? 580 : 460)
      }
    })
    const snapBtn = el('snapshot')
    snapBtn.onclick = () => {
      actions.snapshot()
      const status = document.getElementById('bespoke-status')
      if (status && !el('bespoke').hidden) status.textContent = 'Snapshot PNG downloaded'
      snapBtn.textContent = t('savedCheck')
      setTimeout(() => {
        if (snapBtn.isConnected) snapBtn.textContent = t('snapshot')
      }, 1500)
    }
    const spinBtn = el('spin-toggle')
    spinBtn.onclick = () => {
      const on = actions.toggleSpin?.() ?? false
      spinBtn.setAttribute('aria-pressed', String(on))
      click(on ? 520 : 380)
    }
    const flexBtn = el('flex-toggle')
    flexBtn.onclick = () => {
      const on = actions.toggleFlex?.() ?? false
      flexBtn.setAttribute('aria-pressed', String(on))
      click(on ? 540 : 380)
    }
    const recBtn = el<HTMLButtonElement>('record-clip')
    recBtn.onclick = () => {
      actions.recordClip?.(recBtn)
    }
    const qualBtn = el('quality-cycle')
    qualBtn.onclick = () => {
      const next = actions.cycleQuality?.() ?? 'auto'
      qualBtn.textContent = qualityLabel(next)
      click(460)
      announce(`3D quality set to ${next}.`)
    }
    const statsBtn = el('stats-toggle')
    statsBtn.onclick = () => {
      const on = actions.toggleStats?.() ?? false
      statsBtn.setAttribute('aria-pressed', String(on))
      click(440)
    }
  }

  function currentPalette() {
    return customPalette ?? p.colorways[colors[i]].colors
  }

  function syncBespoke() {
    if (!options.hasWebGL) return
    const section = el('bespoke')
    const toggleBtn = el('custom-toggle')
    section.hidden = !bespokeOpen
    toggleBtn.ariaPressed = String(bespokeOpen)
    const active = currentPalette()
    const zoneDef = zones.find((z) => z.id === activeZone) ?? zones[0]
    const zoneHex = active[zoneDef.lead].toLowerCase()
    el('zones')
      .querySelectorAll<HTMLButtonElement>('[data-zone]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zone === activeZone)))
    el('pigments')
      .querySelectorAll<HTMLButtonElement>('[data-hex]')
      .forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.hex?.toLowerCase() === zoneHex)),
      )
    el<HTMLInputElement>('custom-picker').value = zoneHex
  }

  function syncFinder() {
    const rec = recommendSize(footCm, footFit, p.availableSizes)
    el('foot-cm-out').textContent = `${footCm.toFixed(1)} cm`
    el('foot-fits')
      .querySelectorAll<HTMLButtonElement>('[data-fit]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fit === footFit)))
    const label = `${unit} ${sizeText(rec.eu, unit)}`
    const applyBtn = el('finder-apply')
    applyBtn.textContent = t('applySize', { label })
    applyBtn.dataset.eu = String(rec.eu)
  }

  function update() {
    const variant = colors[i]
    sizes.set(p.id, size)
    el('color').textContent = customPalette ? t('customLab') : p.colorways[variant].name
    el('validation').replaceChildren()
    Array.from(el('swatches').children).forEach((b, k) =>
      b.setAttribute('aria-pressed', String(!customPalette && k === variant)),
    )
    Array.from(el('units').children).forEach((b, k) =>
      b.setAttribute('aria-pressed', String(units[k] === unit)),
    )
    const display = size ? unit + ' ' + sizeText(size, unit) : 'Size'
    el('size-jump').innerHTML = display + ' <span aria-hidden="true">⌄</span>'
    el('size-jump').ariaLabel = size ? 'Change size, ' + display : 'Choose a size'
    for (const [j, s] of p.availableSizes.entries()) {
      const b = el('sizes').children[j] as HTMLButtonElement
      const sold = !available(p, variant, s)
      b.textContent = sizeText(s, unit)
      b.ariaLabel = unit + ' ' + b.textContent + (sold ? ', sold out, find in other colors' : '')
      b.classList.toggle('sold', sold)
      b.ariaPressed = String(s === size)
    }
    syncBespoke()
    syncFinder()
    syncWish()
  }

  el('finder-toggle').onclick = () => {
    finderOpen = !finderOpen
    el('size-finder').hidden = !finderOpen
    el('finder-toggle').ariaPressed = String(finderOpen)
    click(450)
    if (finderOpen) scrollPanelTo(el('size-finder'), 'nearest')
  }
  el<HTMLInputElement>('foot-cm').oninput = (e) => {
    footCm = Number((e.target as HTMLInputElement).value)
    syncFinder()
  }
  el('foot-fits').onclick = (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('[data-fit]')
    if (!btn) return
    footFit = btn.dataset.fit as FitPreference
    click(420)
    syncFinder()
  }
  el('finder-apply').onclick = () => {
    const eu = Number(el('finder-apply').dataset.eu)
    if (!available(p, colors[i], eu)) {
      size = 0
      update()
      unavailable(eu)
      return
    }
    size = eu
    update()
    ceramic()
    announce(`Recommended size ${unit} ${sizeText(eu, unit)} selected.`)
  }

  if (options.hasWebGL) {
    el('custom-toggle').onclick = () => {
      bespokeOpen = !bespokeOpen
      click(470)
      syncBespoke()
      if (bespokeOpen) scrollPanelTo(el('bespoke'), 'nearest')
    }
    el('zones').onclick = (e) => {
      const btn = (e.target as Element).closest<HTMLButtonElement>('[data-zone]')
      if (!btn) return
      activeZone = btn.dataset.zone as ZoneId
      click(420)
      syncBespoke()
    }
    const applyPigment = (hex: string) => {
      const next = applyZoneColor(currentPalette(), activeZone, hex)
      customPalette = next
      actions.custom(i, next)
      el('bespoke-status').textContent = `${activeZone} updated · Custom Lab`
      update()
      click(520)
    }
    el('pigments').onclick = (e) => {
      const btn = (e.target as Element).closest<HTMLButtonElement>('[data-hex]')
      if (btn?.dataset.hex) applyPigment(btn.dataset.hex)
    }
    el<HTMLInputElement>('custom-picker').oninput = (e) => {
      applyPigment((e.target as HTMLInputElement).value)
    }
    el('custom-save').onclick = () => {
      const nameInput = el<HTMLInputElement>('custom-build-name')
      const palette = cloneCustom(currentPalette())
      const saved = builds.save(nameInput.value, p.id, palette)
      if (!saved) return
      customPalette = palette
      actions.custom(i, customPalette)
      nameInput.value = ''
      update()
      syncDrawerCounts()
      actions.buildSaved?.()
      el('bespoke-status').textContent = t('buildSavedMsg', { name: saved.name })
      ceramic()
      announce(`Saved custom build ${saved.name}.`)
    }
    el('custom-reset').onclick = () => {
      customPalette = undefined
      actions.custom(i, undefined)
      el('bespoke-status').textContent = 'Reset to ' + p.colorways[colors[i]].name
      update()
      click(380)
    }
    el('custom-share').onclick = () => {
      const palette = currentPalette()
      const fullUrl = shareUrl(p.slug, palette)
      customPalette = cloneCustom(palette)
      actions.custom(i, customPalette)
      update()
      const status = el('bespoke-status')
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard
          .writeText(fullUrl)
          .then(() => {
            status.textContent = 'Custom link copied'
            announce('Custom build link copied to clipboard.')
          })
          .catch(() => {
            status.textContent = 'URL updated in address bar'
          })
      } else {
        status.textContent = 'URL updated in address bar'
      }
      ceramic()
    }
  }

  function unavailable(s: number) {
    const v = colors[i],
      next = alternative(p, v, s)
    const box = el('validation')
    box.textContent = unit + ' ' + sizeText(s, unit) + ' is sold out in ' + p.colorways[v].name + '.'
    if (next >= 0) {
      const b = document.createElement('button')
      b.textContent = 'Choose ' + p.colorways[next].name + ' →'
      b.onclick = () => {
        size = s
        customPalette = undefined
        actions.custom(i, undefined)
        actions.change(i, next)
        update()
        el('add').focus()
        announce('Selected ' + p.colorways[next].name + ', ' + unit + ' ' + sizeText(s, unit))
      }
      box.append(b)
    }
    scrollPanelTo(box, 'nearest')
  }

  for (const s of p.availableSizes) {
    const b = document.createElement('button')
    b.dataset.size = String(s)
    b.onclick = () => {
      if (!available(p, colors[i], s)) {
        size = 0
        update()
        unavailable(s)
        return
      }
      size = s
      update()
      ceramic()
      announce('Size ' + unit + ' ' + sizeText(s, unit) + ' selected')
    }
    el('sizes').append(b)
  }

  el('units').onclick = (e) => {
    const next = (e.target as HTMLElement).dataset.unit
    if (next) {
      unit = next as Unit
      update()
    }
  }

  el('swatches').onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button')
    if (!b) return
    const prev = size
    customPalette = undefined
    actions.custom(i, undefined)
    actions.change(i, Number(b.dataset.color))
    if (!available(p, colors[i], size)) size = 0
    update()
    if (prev && !size) unavailable(prev)
  }

  const scrollSizes = () => {
    scrollPanelTo(el('size-heading'), 'start')
    const chosen =
      el('sizes').querySelector<HTMLButtonElement>('[aria-pressed=true]') ??
      el('sizes').querySelector<HTMLButtonElement>('button:not(.sold)')
    chosen?.focus({ preventScroll: true })
  }
  el('size-jump').onclick = scrollSizes

  el('add').onclick = () => {
    if (!size) {
      if (!el('validation').children.length)
        el('validation').textContent = 'Select a ' + unit + ' size to add this pair.'
      scrollSizes()
      scrollPanelTo(el('validation'), 'nearest')
      return
    }
    if (!cart.add(p, colors[i], size, customPalette)) {
      el('validation').textContent = 'Maximum quantity for this size reached.'
      scrollSizes()
      return
    }
    chord()
    showCart('cart')
    announce(
      p.name + (customPalette ? ' Custom Lab' : '') + ' added, ' + cart.count + ' in cart.',
    )
  }

  update()
}
