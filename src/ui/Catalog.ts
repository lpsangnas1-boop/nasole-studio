import { products, num, money, thumbnail, type Product, type Profile, type View } from '../data/products'
import { available } from '../commerce/CartStore'
import { wishlist } from '../commerce/stores'
import { productCopy, t } from '../core/i18n'
import { el, icon, announce } from './dom'
import { click } from './Sound'
import { gsap } from 'gsap'
import { duration, motion } from '../core/motion'

export const colors = products.map(() => 0)
const poster = el('poster').querySelector('img')!
const grid = el('grid'),
  index = el('index')

type FilterProfile = 'all' | Profile
type SortMode = 'featured' | 'price-asc' | 'price-desc' | 'weight-asc'

let activeProfile: FilterProfile = 'all'
let activeSize = 0
let activeSort: SortMode = 'featured'
let onWishChanged: (() => void) | undefined

const filterProfiles: readonly FilterProfile[] = ['all', 'runner', 'court', 'street', 'slide', 'boot']
const allSizes = [37, 38, 39, 40, 41, 42, 43, 44, 45, 46]

export function active(i: number, direction = 0) {
  const p = products[i]
  const copy = productCopy(p)
  el('name').textContent = p.name
  el('category').textContent = copy.category
  el('price').textContent = money(p.price)
  el('number').textContent = num(i + 1)
  el('featured').ariaLabel = el('poster').ariaLabel = t('inspectWord') + ' ' + p.name
  el('position').textContent = num(i + 1) + ' / ' + num(products.length)
  el('inspect').querySelector('span')!.textContent =
    t('inspectWord') + ' ' + p.name.replace(/^(?:NASOLE|SOLE) /, '')
  poster.src = thumbnail(p, colors[i])
  poster.alt = p.name
  el('home').style.setProperty('--tint', p.colorways[colors[i]].swatch)
  for (const [k, b] of Array.from(index.children).entries())
    b.setAttribute('aria-current', String(k === i))
  if (direction)
    gsap.fromTo(
      '.active-name,#price,#number,#position',
      { opacity: 0.15, x: 17 * direction },
      { opacity: 1, x: 0, duration: duration(0.34), ease: motion.quick, overwrite: true },
    )
}

export function swatches(p: Product, i: number) {
  return p.colorways
    .map(
      (c, j) =>
        `<button style="--swatch:${c.swatch}" data-color="${j}" aria-label="${c.name}" title="${c.name}" aria-pressed="${i === j}"></button>`,
    )
    .join('')
}

export function syncWishButtons() {
  for (const [i, card] of Array.from(grid.children).entries()) {
    const btn = card.querySelector<HTMLButtonElement>('.wish-btn')
    if (!btn) continue
    const saved = wishlist.has(products[i].id, colors[i])
    btn.setAttribute('aria-pressed', String(saved))
    btn.ariaLabel = (saved ? 'Remove from saved: ' : 'Save ') + products[i].name
  }
}

export function updateCard(i: number, j: number) {
  const card = grid.children[i] as HTMLElement
  card.style.setProperty('--tint', products[i].colorways[j].swatch)
  card.querySelector('img')!.src = thumbnail(products[i], j)
  card
    .querySelectorAll('[data-color]')
    .forEach((s, k) => s.setAttribute('aria-pressed', String(k === j)))
  syncWishButtons()
}

function profileLabel(prof: FilterProfile) {
  if (prof === 'all') return t('allCategory')
  const match = products.find((p) => p.profile === prof)
  return match ? productCopy(match).category : prof
}

function applyCollectionFilters() {
  const orderIndices = products.map((_, i) => i)
  if (activeSort === 'price-asc') orderIndices.sort((a, b) => products[a].price - products[b].price)
  else if (activeSort === 'price-desc')
    orderIndices.sort((a, b) => products[b].price - products[a].price)
  else if (activeSort === 'weight-asc')
    orderIndices.sort((a, b) => products[a].weight - products[b].weight)

  const rank = new Map<number, number>()
  orderIndices.forEach((idx, pos) => rank.set(idx, pos))

  let shown = 0
  for (const [i, card] of Array.from(grid.children).entries()) {
    const p = products[i]
    const tile = card as HTMLElement
    const matchProfile = activeProfile === 'all' || p.profile === activeProfile
    const matchSize =
      activeSize === 0 || p.colorways.some((_, v) => available(p, v, activeSize))
    const visible = matchProfile && matchSize
    tile.hidden = !visible
    tile.style.order = String(rank.get(i) ?? i)
    if (visible) shown++
  }

  const isFiltered = activeProfile !== 'all' || activeSize !== 0 || activeSort !== 'featured'
  grid.classList.toggle('filtered', isFiltered)
  const countEl = document.getElementById('filter-count')
  if (countEl) countEl.textContent = t('resultsCount', { shown, total: products.length })
  const empty = document.getElementById('grid-empty')
  if (empty) empty.hidden = shown > 0
}

function renderFilterBar() {
  const bar = document.getElementById('collection-bar')
  if (!bar) return
  bar.innerHTML = `
    <div id="filter-cats" role="group" aria-label="Filter by category">
      ${filterProfiles
        .map(
          (prof) =>
            `<button data-prof="${prof}" aria-pressed="${prof === activeProfile}">${profileLabel(prof)}</button>`,
        )
        .join('')}
    </div>
    <div class="filter-selects">
      <select id="filter-size" aria-label="Filter by available EU size">
        <option value="0" ${activeSize === 0 ? 'selected' : ''}>${t('anySize')}</option>
        ${allSizes
          .map((s) => `<option value="${s}" ${activeSize === s ? 'selected' : ''}>EU ${s}</option>`)
          .join('')}
      </select>
      <select id="filter-sort" aria-label="Sort collection">
        <option value="featured" ${activeSort === 'featured' ? 'selected' : ''}>${t('sortFeatured')}</option>
        <option value="price-asc" ${activeSort === 'price-asc' ? 'selected' : ''}>${t('sortPriceAsc')}</option>
        <option value="price-desc" ${activeSort === 'price-desc' ? 'selected' : ''}>${t('sortPriceDesc')}</option>
        <option value="weight-asc" ${activeSort === 'weight-asc' ? 'selected' : ''}>${t('sortWeightAsc')}</option>
      </select>
      <span id="filter-count" class="micro" aria-live="polite"></span>
    </div>`

  bar.querySelector('#filter-cats')!.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('[data-prof]')
    if (!btn) return
    activeProfile = btn.dataset.prof as FilterProfile
    bar
      .querySelectorAll<HTMLButtonElement>('[data-prof]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.prof === activeProfile)))
    click(440)
    applyCollectionFilters()
  })
  bar.querySelector<HTMLSelectElement>('#filter-size')!.onchange = (e) => {
    activeSize = Number((e.target as HTMLSelectElement).value)
    click(440)
    applyCollectionFilters()
  }
  bar.querySelector<HTMLSelectElement>('#filter-sort')!.onchange = (e) => {
    activeSort = (e.target as HTMLSelectElement).value as SortMode
    click(440)
    applyCollectionFilters()
  }
  applyCollectionFilters()
}

export function refreshCatalogLocale() {
  for (const [i, card] of Array.from(grid.children).entries()) {
    const p = products[i]
    const copy = productCopy(p)
    const cap = card.querySelector('.caption')
    if (cap) cap.textContent = copy.category
    const quick = card.querySelector<HTMLButtonElement>('.quick')
    if (quick) quick.ariaLabel = t('inspectWord') + ' ' + p.name
  }
  renderFilterBar()
  syncWishButtons()
}

export const views = ['Lateral', 'Medial', 'Front', 'Heel', 'Top', 'Outsole'] as const

export function catalog(
  select: (i: number) => void,
  open: (i: number) => void,
  change: (i: number, j: number) => void,
  preset: (view: View) => void,
  wishChanged?: () => void,
) {
  onWishChanged = wishChanged
  el('total').textContent = num(products.length)
  for (const [i, p] of products.entries()) {
    const b = document.createElement('button')
    b.ariaLabel = 'Show ' + p.name
    b.title = p.name
    b.onclick = () => select(i)
    index.append(b)
  }
  grid.innerHTML = products
    .map((p, i) => {
      const copy = productCopy(p)
      return `<article style="--tint:${p.colorways[0].swatch}">
   <div class="card-stage">
     <button class="quick" data-open="${i}" aria-label="Inspect ${p.name}">
      <span class="micro">${num(i + 1)} / ${num(products.length)}</span><span class="circle">${icon('diag')}</span>
      <img loading="lazy" width="840" height="520" src="${thumbnail(p, 0)}" alt="">
      <span class="caption">${copy.category}</span>
     </button>
     <button class="wish-btn" data-wish="${i}" aria-pressed="${wishlist.has(p.id, 0)}" aria-label="Save ${p.name}" title="Save to wishlist">
       <svg aria-hidden="true"><use href="#heart" /></svg>
     </button>
   </div>
   <div class="row name-row"><h3>${p.name}</h3>${money(p.price)}</div>
   <div class="row options"><span class="type">${p.weight} g · ${p.colorways.length} colors · EU ${p.availableSizes[0]}–${p.availableSizes.at(-1)}</span><div class="swatches" aria-label="Colorways for ${p.name}">${swatches(p, 0)}</div></div>
   </article>`
    })
    .join('')

  for (const [i, card] of Array.from(grid.children).entries()) {
    const tile = card as HTMLElement
    tile.onclick = (e) => {
      const wish = (e.target as Element).closest<HTMLButtonElement>('[data-wish]')
      if (wish) {
        const saved = wishlist.toggle(products[i], colors[i])
        syncWishButtons()
        onWishChanged?.()
        click(saved ? 560 : 380)
        announce(products[i].name + (saved ? ' saved to wishlist.' : ' removed from wishlist.'))
        return
      }
      const b = (e.target as Element).closest<HTMLElement>('[data-color]')
      if (b) change(i, Number(b.dataset.color))
      else {
        tile.querySelector<HTMLButtonElement>('.quick')!.focus({ preventScroll: true })
        open(i)
      }
    }
    tile.querySelectorAll<HTMLButtonElement>('[data-color]').forEach((b, j) => {
      b.onpointerenter = (e) => {
        if (e.pointerType === 'mouse') tile.style.setProperty('--tint', products[i].colorways[j].swatch)
      }
      b.onpointerleave = () => tile.style.setProperty('--tint', products[i].colorways[colors[i]].swatch)
    })
  }

  const resetBtn = document.getElementById('reset-filters')
  if (resetBtn) {
    resetBtn.onclick = () => {
      activeProfile = 'all'
      activeSize = 0
      activeSort = 'featured'
      click(420)
      renderFilterBar()
    }
  }

  for (const [i, v] of views.entries()) {
    const b = document.createElement('button')
    b.innerHTML = '<span>' + (i + 1) + '</span>' + v
    b.title = v + ' (' + (i + 1) + ')'
    b.setAttribute('aria-keyshortcuts', String(i + 1))
    b.ariaLabel = v
    b.onclick = () => {
      preset(v)
      Array.from(el('presets').children).forEach((el) =>
        el.setAttribute('aria-pressed', String(el === b)),
      )
    }
    el('presets').append(b)
  }

  renderFilterBar()
  active(0)
}
