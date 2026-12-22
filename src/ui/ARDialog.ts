import { products, thumbnail } from '../data/products'
import { qrSvg } from '../core/qr'
import { t, productCopy } from '../core/i18n'
import { shareUrl } from '../core/share'
import { colors } from './Catalog'
import { el, icon, announce } from './dom'
import { ceramic, click } from './Sound'

/** Safari opens Quick Look from a rel="ar" link whose only child is an image. */
function openQuickLook(href: string) {
  const link = document.createElement('a')
  link.rel = 'ar'
  link.href = href
  link.append(document.createElement('img'))
  link.click()
}

export function initAR() {
  const dialog = el<HTMLDialogElement>('ar-dialog')
  const body = el('ar-body')
  const closeBtn = el('ar-close')
  let activeIndex = 0

  function close() {
    if (dialog.open) dialog.close()
  }

  function render() {
    const p = products[activeIndex]
    const copy = productCopy(p)
    const mobileUrl = new URL('#shoe/' + p.slug, location.href).href
    const glbPath = `/assets/ar/${p.slug}.glb`
    const glbUrl = new URL(glbPath, location.href).href
    const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    const sceneViewer =
      'intent://arvr.google.com/scene-viewer/1.0?file=' +
      encodeURIComponent(glbUrl) +
      '&mode=ar_preferred&resizable=false&title=' +
      encodeURIComponent(p.name) +
      '#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;end;'
    const isAndroid = /android/i.test(navigator.userAgent)
    const quickLook = document.createElement('a').relList.supports('ar')
    // The QR code moves a visitor to a phone. One who can start AR here does not need it.
    const ready = isAndroid || quickLook
    // Browsers other than Safari may not offer Quick Look on an iPhone.
    const needsSafari = !quickLook && /iphone|ipad|ipod/i.test(navigator.userAgent)
    // The models are exported in the first colorway.
    const otherColor = colors[activeIndex] !== 0

    let qrMarkup = ''
    try {
      qrMarkup = qrSvg(mobileUrl, `QR code for ${p.name}`)
    } catch {
      qrMarkup = `<p class="ar-fallback">${mobileUrl}</p>`
    }

    body.innerHTML = `
      <div class="ar-grid${ready ? ' ar-ready' : ''}">
        ${
          ready
            ? ''
            : `<div class="ar-qr-box">
          <div class="ar-qr">${qrMarkup}</div>
          <span class="micro ar-url">${p.slug}.glb · 3D AR</span>
        </div>`
        }
        <div class="ar-info">
          <div class="ar-product">
            <img src="${thumbnail(p, colors[activeIndex])}" alt="${p.name}" width="840" height="520">
            <div>
              <strong>${p.name}</strong>
              <span>${copy.category}</span>
            </div>
          </div>
          <p class="ar-copy">${t(ready ? 'arCopyPhone' : 'arCopy')}</p>
          <div class="ar-actions">
            ${
              isAndroid
                ? `<a class="primary" href="${sceneViewer}"><span>${t('arLaunchAndroid')}</span>${icon('diag')}</a>`
                : ''
            }
            ${
              quickLook
                ? `<button id="ar-quick-look" class="primary"><span>${t('arLaunchIos')}</span>${icon('diag')}</button>`
                : ''
            }
            <a class="${ready ? 'outline-btn' : 'primary'} ar-download" href="${glbPath}" download="${p.slug}.glb">
              <span>${t('arDownloadGlb')}</span>${icon('diag')}
            </a>
            <button id="ar-copy-url" class="outline-btn">${t('arCopyUrl')}</button>
          </div>
          <span id="ar-status" class="micro" aria-live="polite"></span>
          ${needsSafari ? `<p class="ar-note">${t('arSafariNote')}</p>` : ''}
          ${otherColor ? `<p class="ar-note">${t('arColorNote')} ${p.colorways[0].name}.</p>` : ''}
          ${isLocal ? `<p class="ar-note">${t('arLocalNote')}</p>` : ''}
        </div>
      </div>`

    if (quickLook)
      el('ar-quick-look').onclick = () => {
        click(560)
        // Keep the shoe life-size, since pinching would hide how large it is.
        openQuickLook(`/assets/ar/${p.slug}.usdz#allowsContentScaling=0`)
      }
    el('ar-copy-url').onclick = () => {
      const link = shareUrl(p.slug)
      const status = el('ar-status')
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard
          .writeText(link)
          .then(() => {
            status.textContent = link
            announce('Mobile link copied.')
          })
          .catch(() => {
            status.textContent = link
          })
      } else {
        status.textContent = link
      }
      ceramic()
    }
  }

  closeBtn.onclick = () => {
    click(420)
    close()
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    close()
  })
  dialog.onclick = (e) => {
    if (e.target === dialog) close()
  }

  return {
    open(index: number) {
      activeIndex = Math.max(0, Math.min(products.length - 1, index))
      render()
      if (!dialog.open) dialog.showModal()
      closeBtn.focus()
      announce(`${t('arHeading')}: ${products[activeIndex].name}`)
    },
    refresh() {
      if (dialog.open) render()
    },
    close,
    get openState() {
      return dialog.open
    },
  }
}
