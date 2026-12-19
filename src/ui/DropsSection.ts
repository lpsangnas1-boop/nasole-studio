import { products, thumbnail, type Slot } from '../data/products'
import { dropTargetMs, formatCountdown, lookbookEntries, studioDrops } from '../data/drops'
import { customDots } from '../core/bespoke'
import { drops } from '../commerce/stores'
import { getLang, t } from '../core/i18n'
import { announce, el, esc, icon } from './dom'
import { ceramic, click } from './Sound'

export function initDropsSection(
  onOpenLook: (index: number, opts: { variant?: number; custom?: Record<Slot, string> }) => void,
) {
  const section = el('drops')
  const stage = el('drops-stage')
  const lookbook = el('lookbook-grid')
  const featured = studioDrops[0]
  const featuredTarget = dropTargetMs(featured.offsetDays)
  let inView = false
  let timer: number | undefined
  let feedback = ''

  function updateClock() {
    const cd = formatCountdown(featuredTarget - Date.now())
    const set = (id: string, val: string) => {
      const node = document.getElementById(id)
      if (node && node.textContent !== val) node.textContent = val
    }
    set('cd-days', cd.days)
    set('cd-hours', cd.hours)
    set('cd-mins', cd.mins)
    set('cd-secs', cd.secs)
  }

  function syncTimer() {
    if (inView && !document.hidden) {
      updateClock()
      if (!timer) timer = window.setInterval(updateClock, 1000)
    } else if (timer) {
      window.clearInterval(timer)
      timer = undefined
    }
  }

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    syncTimer()
  }).observe(section)
  document.addEventListener('visibilitychange', syncTimer)

  function render() {
    const lang = getLang()
    const featProd = products.find((p) => p.id === featured.productId) ?? products[0]
    const subscribed = drops.isSubscribed(featured.id)
    const cd = formatCountdown(featuredTarget - Date.now())
    const upcoming = studioDrops.slice(1)

    stage.innerHTML = `
      <article class="drop-featured">
        <div class="drop-featured-copy">
          <div class="drop-tags">
            <span class="drop-pill">${featured.code}</span>
            <span class="micro">${lang === 'vi' ? featured.editionVi : featured.editionEn}</span>
          </div>
          <h3>${esc(lang === 'vi' ? featured.titleVi : featured.titleEn)}</h3>
          <p>${esc(lang === 'vi' ? featured.subtitleVi : featured.subtitleEn)}</p>
          <div class="drop-countdown" aria-label="Release countdown">
            <div><strong id="cd-days">${cd.days}</strong><span>${t('dropsDays')}</span></div>
            <div><strong id="cd-hours">${cd.hours}</strong><span>${t('dropsHours')}</span></div>
            <div><strong id="cd-mins">${cd.mins}</strong><span>${t('dropsMins')}</span></div>
            <div><strong id="cd-secs">${cd.secs}</strong><span>${t('dropsSecs')}</span></div>
          </div>
          <form id="drops-notify-form" class="drop-form" novalidate>
            <input id="drops-email" type="email" value="${esc(drops.lastEmail)}" placeholder="${t('dropsNotifyPlaceholder')}" aria-label="${t('dropsNotifyPlaceholder')}">
            <button type="submit" class="primary" id="drops-notify-btn">${subscribed ? t('dropsSubscribedBtn') : t('dropsNotifyBtn')}</button>
          </form>
          <div id="drops-status" class="micro" role="status" aria-live="polite">${esc(feedback)}</div>
        </div>
        <div class="drop-featured-visual">
          <img src="${thumbnail(featProd, 2)}" alt="${esc(featured.titleEn)}" loading="lazy">
          <div class="drop-visual-bar">
            <div class="build-dots" aria-hidden="true">${customDots(featured.palette)
              .map((hex) => `<i style="background:${hex}"></i>`)
              .join('')}</div>
            <button type="button" id="drop-preview-btn" class="outline-btn">${t('dropsPreview3d')} ${icon('diag')}</button>
          </div>
        </div>
      </article>
      <div class="drop-queue">
        <span class="micro">${t('dropsUpcoming')}</span>
        ${upcoming
          .map((item) => {
            const prod = products.find((p) => p.id === item.productId) ?? products[0]
            const isSub = drops.isSubscribed(item.id)
            return `<article class="drop-mini">
              <div class="drop-mini-top">
                <span class="drop-pill">${item.code}</span>
                <span class="micro">T−${item.offsetDays}D</span>
              </div>
              <h4>${esc(lang === 'vi' ? item.titleVi : item.titleEn)}</h4>
              <p>${esc(lang === 'vi' ? item.editionVi : item.editionEn)}</p>
              <div class="drop-mini-actions">
                <button type="button" class="outline-btn" data-drop-preview="${item.id}">${t('dropsPreview3d')}</button>
                <button type="button" class="outline-btn" data-drop-sub="${item.id}" aria-pressed="${isSub}">${isSub ? t('dropsSubscribedBtn') : t('dropsNotifyBtn')}</button>
              </div>
              <img src="${thumbnail(prod, 1)}" alt="" loading="lazy" aria-hidden="true">
            </article>`
          })
          .join('')}
      </div>`

    lookbook.innerHTML = lookbookEntries
      .map((entry) => {
        const prod = products.find((p) => p.id === entry.productId) ?? products[0]
        return `<article class="look-card">
          <button type="button" class="look-trigger" data-look="${entry.id}">
            <div class="look-top">
              <span class="micro">${entry.index} / ${esc(lang === 'vi' ? entry.tagVi : entry.tagEn)}</span>
              <span class="circle">${icon('diag')}</span>
            </div>
            <div class="look-img"><img src="${thumbnail(prod, entry.variant)}" alt="${esc(entry.titleEn)}" loading="lazy"></div>
            <h4>${esc(lang === 'vi' ? entry.titleVi : entry.titleEn)}</h4>
            <p>${esc(lang === 'vi' ? entry.noteVi : entry.noteEn)}</p>
            <span class="look-cta micro">${t('dropsOpenLook')} →</span>
          </button>
        </article>`
      })
      .join('')

    const form = document.getElementById('drops-notify-form') as HTMLFormElement | null
    const emailInput = document.getElementById('drops-email') as HTMLInputElement | null
    if (form && emailInput) {
      form.onsubmit = (e) => {
        e.preventDefault()
        const raw = emailInput.value.trim()
        if (!drops.subscribe(featured.id, raw)) {
          feedback = t('dropsInvalidEmail')
          click(320)
          render()
          return
        }
        feedback = t('dropsSubscribedNote', { email: raw.toLowerCase() })
        ceramic()
        announce(feedback)
        render()
      }
    }

    const prevBtn = document.getElementById('drop-preview-btn')
    if (prevBtn) {
      prevBtn.onclick = () => {
        const idx = products.findIndex((p) => p.id === featured.productId)
        if (idx >= 0) {
          ceramic()
          onOpenLook(idx, { custom: featured.palette })
        }
      }
    }

    stage.querySelectorAll<HTMLButtonElement>('[data-drop-preview]').forEach((btn) => {
      btn.onclick = () => {
        const item = studioDrops.find((d) => d.id === btn.dataset.dropPreview)
        if (!item) return
        const idx = products.findIndex((p) => p.id === item.productId)
        if (idx >= 0) {
          ceramic()
          onOpenLook(idx, { custom: item.palette })
        }
      }
    })

    stage.querySelectorAll<HTMLButtonElement>('[data-drop-sub]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.dropSub ?? ''
        if (drops.isSubscribed(id)) {
          drops.unsubscribe(id)
          click(360)
        } else {
          const email = emailInput?.value.trim() || drops.lastEmail || 'guest@nasole.studio'
          drops.subscribe(id, email)
          ceramic()
        }
        render()
      }
    })

    lookbook.querySelectorAll<HTMLButtonElement>('[data-look]').forEach((btn) => {
      btn.onclick = () => {
        const entry = lookbookEntries.find((l) => l.id === btn.dataset.look)
        if (!entry) return
        const idx = products.findIndex((p) => p.id === entry.productId)
        if (idx >= 0) {
          click(480)
          onOpenLook(idx, { variant: entry.variant, custom: entry.palette })
        }
      }
    })
  }

  render()
  return { refresh: render }
}
