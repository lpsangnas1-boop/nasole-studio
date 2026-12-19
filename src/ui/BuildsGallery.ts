import { products, thumbnail, type Slot } from '../data/products'
import { studioBuilds } from '../data/builds'
import { customDots, encodeCustomColors } from '../core/bespoke'
import { builds } from '../commerce/stores'
import { getLang, t } from '../core/i18n'
import { announce, el, esc } from './dom'
import { ceramic, click } from './Sound'

type BuildFilter = 'all' | 'studio' | 'mine'

export function initBuildsGallery(
  onLoadBuild: (index: number, palette: Record<Slot, string>) => void,
  onStoreChanged?: () => void,
) {
  const filterBar = el('builds-filters')
  const grid = el('builds-grid')
  let activeFilter: BuildFilter = 'all'

  function shareBuild(slug: string, palette: Record<Slot, string>, btn: HTMLButtonElement) {
    const hash = `#shoe/${slug}?b=${encodeCustomColors(palette)}`
    const url = new URL(hash, location.href).href
    if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(url).catch(() => {})
    const original = btn.textContent
    btn.textContent = t('linkCopied')
    ceramic()
    announce('Build link copied.')
    setTimeout(() => {
      if (btn.isConnected) btn.textContent = original
    }, 1500)
  }

  function render() {
    const lang = getLang()
    filterBar.innerHTML = (
      [
        ['all', t('buildsFilterAll')],
        ['studio', t('buildsFilterStudio')],
        ['mine', t('buildsFilterMine', { count: builds.count })],
      ] as const
    )
      .map(
        ([id, label]) =>
          `<button type="button" data-bfilter="${id}" aria-pressed="${activeFilter === id}">${label}</button>`,
      )
      .join('')

    const cards: string[] = []

    if (activeFilter !== 'studio') {
      for (const b of builds.items) {
        const idx = products.findIndex((p) => p.id === b.productId)
        if (idx < 0) continue
        const p = products[idx]
        cards.push(`<article class="build-card build-mine">
          <div class="build-head">
            <span class="micro">MY BUILD · ${p.name}</span>
            <button type="button" class="build-del" data-del-build="${esc(b.id)}" aria-label="Remove ${esc(b.name)}">×</button>
          </div>
          <div class="build-thumb"><img src="${thumbnail(p, 0)}" alt="${esc(b.name)}" loading="lazy"></div>
          <div class="build-dots" aria-hidden="true">${customDots(b.palette)
            .map((hex) => `<i style="background:${hex}"></i>`)
            .join('')}</div>
          <h3>${esc(b.name)}</h3>
          <p>${p.name} · ${t('customLab')}</p>
          <div class="build-actions">
            <button type="button" class="primary build-load" data-mine-load="${esc(b.id)}">${t('load3d')}</button>
            <button type="button" class="outline-btn build-copy" data-mine-copy="${esc(b.id)}">${t('copyLink')}</button>
          </div>
        </article>`)
      }
    }

    if (activeFilter !== 'mine') {
      for (const sb of studioBuilds) {
        const idx = products.findIndex((p) => p.id === sb.productId)
        if (idx < 0) continue
        const p = products[idx]
        const title = lang === 'vi' ? sb.titleVi : sb.titleEn
        const note = lang === 'vi' ? sb.noteVi : sb.noteEn
        cards.push(`<article class="build-card">
          <div class="build-head">
            <span class="micro">${sb.tag}</span>
            <span class="micro build-model">${p.name}</span>
          </div>
          <div class="build-thumb"><img src="${thumbnail(p, 0)}" alt="${esc(title)}" loading="lazy"></div>
          <div class="build-dots" aria-hidden="true">${customDots(sb.palette)
            .map((hex) => `<i style="background:${hex}"></i>`)
            .join('')}</div>
          <h3>${esc(title)}</h3>
          <p>${esc(note)}</p>
          <div class="build-actions">
            <button type="button" class="primary build-load" data-studio-load="${sb.id}">${t('load3d')}</button>
            <button type="button" class="outline-btn build-copy" data-studio-copy="${sb.id}">${t('copyLink')}</button>
          </div>
        </article>`)
      }
    }

    if (!cards.length) {
      grid.innerHTML = `<div class="builds-empty"><p>${t('buildsEmptyMine')}</p></div>`
    } else {
      grid.innerHTML = cards.join('')
    }

    filterBar.querySelectorAll<HTMLButtonElement>('[data-bfilter]').forEach((btn) => {
      btn.onclick = () => {
        activeFilter = btn.dataset.bfilter as BuildFilter
        click(440)
        render()
      }
    })

    grid.querySelectorAll<HTMLButtonElement>('[data-studio-load]').forEach((btn) => {
      btn.onclick = () => {
        const sb = studioBuilds.find((item) => item.id === btn.dataset.studioLoad)
        if (!sb) return
        const idx = products.findIndex((p) => p.id === sb.productId)
        if (idx >= 0) {
          ceramic()
          onLoadBuild(idx, sb.palette)
        }
      }
    })
    grid.querySelectorAll<HTMLButtonElement>('[data-studio-copy]').forEach((btn) => {
      btn.onclick = () => {
        const sb = studioBuilds.find((item) => item.id === btn.dataset.studioCopy)
        if (!sb) return
        const p = products.find((item) => item.id === sb.productId)
        if (p) shareBuild(p.slug, sb.palette, btn)
      }
    })
    grid.querySelectorAll<HTMLButtonElement>('[data-mine-load]').forEach((btn) => {
      btn.onclick = () => {
        const found = builds.find(btn.dataset.mineLoad ?? '')
        if (!found) return
        const idx = products.findIndex((p) => p.id === found.productId)
        if (idx >= 0) {
          ceramic()
          onLoadBuild(idx, found.palette)
        }
      }
    })
    grid.querySelectorAll<HTMLButtonElement>('[data-mine-copy]').forEach((btn) => {
      btn.onclick = () => {
        const found = builds.find(btn.dataset.mineCopy ?? '')
        if (!found) return
        const p = products.find((item) => item.id === found.productId)
        if (p) shareBuild(p.slug, found.palette, btn)
      }
    })
    grid.querySelectorAll<HTMLButtonElement>('[data-del-build]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.delBuild ?? ''
        if (builds.remove(id)) {
          click(360)
          render()
          onStoreChanged?.()
        }
      }
    })
  }

  render()
  return { refresh: render }
}
