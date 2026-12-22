import { money, thumbnail, num, products, type Slot } from '../data/products'
import { customDots, encodeCustomColors } from '../core/bespoke'
import { calculateTotals, validatePromo, type ShippingMethod } from '../commerce/Checkout'
import { find, type Line } from '../commerce/CartStore'
import { builds, cart, orders, wishlist } from '../commerce/stores'
import type { OrderRecord, Recipient } from '../commerce/OrderStore'
import { t } from '../core/i18n'
import { syncWishButtons } from './Catalog'
import { el, esc, icon, announce } from './dom'
import { ceramic, chord, click } from './Sound'
import { gsap } from 'gsap'
import { duration, motion } from '../core/motion'

export { builds, cart, wishlist, orders }
export const drawer = el<HTMLDialogElement>('drawer')

export type DrawerTab = 'cart' | 'saved' | 'builds' | 'orders'

let activeTab: DrawerTab = 'cart'
let removed: { index: number; line: Line } | undefined
let receipt = false,
  closing = false
let shipping: ShippingMethod = 'standard'
let promoCode = ''
let promoMessage = ''
let checkoutOpen = false
let recipient: Recipient = {
  name: 'NASOLE Guest',
  email: 'guest@nasole.studio',
  city: 'Ho Chi Minh City',
}
let onOpenSaved: ((index: number, variant: number, custom?: Record<Slot, string>) => void) | undefined
let onBuildsChanged: (() => void) | undefined

export function setBuildsChangedHandler(fn: () => void) {
  onBuildsChanged = fn
}

const items = el('items'),
  subtotal = el('subtotal'),
  undo = el('undo'),
  cta = el('continue')

function close(after?: () => void) {
  if (closing || !drawer.open) return
  closing = true
  gsap.to(drawer, {
    xPercent: 100,
    duration: duration(0.23),
    overwrite: true,
    onComplete: () => {
      drawer.close()
      closing = false
      removed = undefined
      after?.()
    },
  })
}

export function syncDrawerCounts() {
  el('count').textContent = el('compact-count').textContent =
    cart.count > 99 ? '99+' : String(cart.count)
  for (const id of ['cart', 'compact-cart'])
    el(id).ariaLabel = 'Shopping cart, ' + cart.count + (cart.count === 1 ? ' item' : ' items')
  const tabs = document.getElementById('drawer-tabs')
  if (!tabs) return
  tabs.innerHTML = (
    [
      ['cart', `${t('tabCart')} (${cart.count})`],
      ['saved', `${t('tabSaved')} (${wishlist.count})`],
      ['builds', `${t('tabBuilds')} (${builds.count})`],
      ['orders', `${t('tabOrders')} (${orders.count})`],
    ] as const
  )
    .map(
      ([id, label]) =>
        `<button data-tab="${id}" aria-pressed="${!receipt && activeTab === id}">${label}</button>`,
    )
    .join('')
}

function renderReceiptView(order: OrderRecord) {
  receipt = true
  removed = undefined
  undo.hidden = true
  drawer.classList.add('receipt')
  syncDrawerCounts()
  el('cart-note').textContent = 'STUDIO DISPATCH / ' + order.code
  el('drawer-title').innerHTML = `${t('demoReceipt')}<em>.</em>`
  items.innerHTML = `<div class="ticket"><div class="row"><b>NASOLE.</b><span>${order.code}</span></div>
 <div class="stamp">Concept demonstration — no payment processed</div>
 ${order.lines
   .map((l) => {
     const p = find(l.id)
     const label = l.custom ? t('customLab') : p.colorways[l.variant].name
     return `<section><div class="row"><b>${l.quantity} × ${p.name}</b>${money(l.quantity * p.price)}</div><p>${label} · EU ${l.size}</p></section>`
   })
   .join('')}
 <div class="ticket-meta">
   <div class="row"><span>${t('subtotalLabel')}</span><span>${money(order.subtotal)}</span></div>
   ${order.discount > 0 ? `<div class="row"><span>${t('discountLabel')} (${order.promoCode})</span><span>−${money(order.discount)}</span></div>` : ''}
   <div class="row"><span>${t('shippingLabel')} (${order.shipping === 'express' ? 'Express' : 'Standard'})</span><span>${order.shippingCost ? money(order.shippingCost) : 'Free'}</span></div>
   <div class="row"><span>${t('recipientName')}</span><span>${esc(order.recipient.name)} · ${esc(order.recipient.city)}</span></div>
 </div>
 <div class="row total"><b>Demo total</b><b>${money(order.total)}</b></div>
 <p>No order was placed. No items will ship.</p>
 <div class="ticket-actions"><button id="print-receipt" class="outline-btn">${t('printReceipt')}</button></div>
 <i class="slashes"></i></div>`
  subtotal.hidden = true
  cta.hidden = false
  cta.innerHTML = t('returnToShowroom') + icon('arrow')
  items.scrollTop = 0
  const printBtn = document.getElementById('print-receipt')
  if (printBtn) printBtn.onclick = () => window.print()
}

function renderCartTab() {
  el('drawer-title').innerHTML = `${t('yourCart')}<em>.</em>`
  el('cart-note').textContent =
    'NASOLE STUDIO / ' + num(cart.count) + (cart.count === 1 ? ' PAIR' : ' PAIRS')
  undo.hidden = !removed
  if (removed) el('removed').textContent = find(removed.line.id).name + ' removed'
  subtotal.hidden = !cart.count
  cta.hidden = false

  const totals = calculateTotals(cart.subtotal, shipping, promoCode)
  const linesMarkup = cart.lines
    .map(({ id, quantity, size, variant, custom }, i) => {
      const p = find(id)
      const finish = custom
        ? `<span class="custom-badge">${t('customLab')}</span><span class="custom-dots" aria-hidden="true">${customDots(custom)
            .map((hex) => `<i style="background:${hex}"></i>`)
            .join('')}</span>`
        : p.colorways[variant].name
      return `<article class="line">
   <img src="${thumbnail(p, variant)}" alt="">
   <div class="line-main"><div class="row"><strong>${p.name}</strong><span>${money(quantity * p.price)}</span></div>
   <p class="line-finish">${finish} &nbsp; / &nbsp; EU ${size}</p>
   <div class="row line-actions"><div class="quantity" role="group" aria-label="${p.name}, EU ${size}">
   <button data-line="${i}" data-qty="${quantity - 1}" aria-label="Decrease quantity" ${quantity === 1 ? 'disabled' : ''}>−</button><span>${quantity}</span>
   <button data-line="${i}" data-qty="${quantity + 1}" aria-label="Increase quantity" ${quantity === 99 ? 'disabled' : ''}>+</button></div>
   <button class="remove" data-line="${i}" data-qty="0">Remove</button></div></div></article>`
    })
    .join('')

  const checkoutMarkup = cart.count
    ? `<details id="checkout-options" ${checkoutOpen ? 'open' : ''}>
        <summary>${t('checkoutOptions')}</summary>
        <div class="checkout-body">
          <div class="promo-row">
            <input id="promo-input" type="text" value="${promoCode}" placeholder="${t('promoPlaceholder')}" aria-label="Promo code" autocomplete="off">
            <button id="promo-apply" type="button">${t('applyPromo')}</button>
          </div>
          ${promoMessage ? `<span id="promo-msg" class="micro">${promoMessage}</span>` : ''}
          <div class="ship-group" role="group" aria-label="${t('shippingLabel')}">
            <button type="button" data-ship="standard" aria-pressed="${shipping === 'standard'}">${t('shipStandard')}</button>
            <button type="button" data-ship="express" aria-pressed="${shipping === 'express'}">${t('shipExpress')}</button>
          </div>
          <div class="recipient-grid">
            <label><span>${t('recipientName')}</span><input id="rec-name" type="text" value="${esc(recipient.name)}"></label>
            <label><span>${t('recipientEmail')}</span><input id="rec-email" type="email" value="${esc(recipient.email)}"></label>
            <label><span>${t('recipientCity')}</span><input id="rec-city" type="text" value="${esc(recipient.city)}"></label>
          </div>
        </div>
      </details>`
    : ''

  items.innerHTML = cart.count
    ? linesMarkup + checkoutMarkup
    : `<div class="empty"><img src="/assets/thumbnails/velocity-x.webp" alt="NASOLE Velocity X">
 <h3>${t('emptyCartTitle')}</h3><p>${t('emptyCartBody')}</p></div>`

  const extras =
    totals.discount > 0 || totals.shippingCost > 0
      ? `${totals.discount > 0 ? `<div class="sub-extra"><span>${t('discountLabel')} (${totals.promo?.code})</span><span>−${money(totals.discount)}</span></div>` : ''}
         ${totals.shippingCost > 0 ? `<div class="sub-extra"><span>${t('shippingLabel')}</span><span>${money(totals.shippingCost)}</span></div>` : ''}
         <div class="sub-total"><span>${t('totalLabel')}</span><strong>${money(totals.total)}</strong></div>`
      : ''

  subtotal.innerHTML = `<div>${t('subtotalLabel')} <strong>${money(totals.subtotal)}</strong></div>${extras}<p>${cart.saved ? 'Concept demonstration · No payment or shipment.' : 'Cart storage is unavailable. Changes may be temporary.'}</p>`
  cta.innerHTML = (cart.count ? t('completeDemoOrder') : 'Inspect Velocity X') + icon('arrow')

  const detailsEl = document.getElementById('checkout-options') as HTMLDetailsElement | null
  if (detailsEl) {
    detailsEl.ontoggle = () => {
      checkoutOpen = detailsEl.open
    }
    const applyBtn = document.getElementById('promo-apply')
    const promoInput = document.getElementById('promo-input') as HTMLInputElement | null
    if (applyBtn && promoInput) {
      applyBtn.onclick = () => {
        const raw = promoInput.value.trim()
        const valid = validatePromo(raw)
        if (!raw) {
          promoCode = ''
          promoMessage = ''
        } else if (valid) {
          promoCode = valid.code
          promoMessage = `${valid.code} · ${valid.label}`
          ceramic()
        } else {
          promoCode = ''
          promoMessage = 'Try NASOLE10 or STUDIO20'
          click(320)
        }
        render()
      }
    }
    detailsEl.querySelectorAll<HTMLButtonElement>('[data-ship]').forEach((b) => {
      b.onclick = () => {
        shipping = b.dataset.ship as ShippingMethod
        click(440)
        render()
      }
    })
    const bindRec = (id: string, key: keyof Recipient) => {
      const inp = document.getElementById(id) as HTMLInputElement | null
      if (inp) inp.oninput = () => (recipient[key] = inp.value)
    }
    bindRec('rec-name', 'name')
    bindRec('rec-email', 'email')
    bindRec('rec-city', 'city')
  }
}

function renderSavedTab() {
  el('drawer-title').innerHTML = `${t('savedTitle')}<em>.</em>`
  el('cart-note').textContent = 'WISHLIST / ' + num(wishlist.count)
  undo.hidden = true
  subtotal.hidden = true
  cta.hidden = true

  items.innerHTML = wishlist.count
    ? wishlist.items
        .map((w, i) => {
          const p = find(w.id)
          const finish = w.custom
            ? `<span class="custom-badge">${t('customLab')}</span><span class="custom-dots" aria-hidden="true">${customDots(w.custom)
                .map((hex) => `<i style="background:${hex}"></i>`)
                .join('')}</span>`
            : p.colorways[w.variant].name
          return `<article class="line">
            <img src="${thumbnail(p, w.variant)}" alt="">
            <div class="line-main">
              <div class="row"><strong>${p.name}</strong><span>${money(p.price)}</span></div>
              <p class="line-finish">${finish}</p>
              <div class="row line-actions">
                <button class="wish-open" data-wish-open="${i}">${t('inspectWord')}</button>
                <button class="remove" data-wish-del="${i}">Remove</button>
              </div>
            </div>
          </article>`
        })
        .join('')
    : `<div class="empty"><h3>${t('emptySavedTitle')}</h3><p>${t('emptySavedBody')}</p></div>`
}

function renderBuildsTab() {
  el('drawer-title').innerHTML = `${t('buildsDrawerTitle')}<em>.</em>`
  el('cart-note').textContent = 'BESPOKE ARCHIVE / ' + num(builds.count)
  undo.hidden = true
  subtotal.hidden = true
  cta.hidden = true

  items.innerHTML = builds.count
    ? builds.items
        .map((b) => {
          const p = find(b.productId)
          const date = new Date(b.createdAt).toLocaleDateString()
          return `<article class="line">
            <img src="${thumbnail(p, 0)}" alt="">
            <div class="line-main">
              <div class="row"><strong>${esc(b.name)}</strong><span class="micro">${date}</span></div>
              <p class="line-finish">${p.name} <span class="custom-dots" aria-hidden="true">${customDots(b.palette)
                .map((hex) => `<i style="background:${hex}"></i>`)
                .join('')}</span></p>
              <div class="row line-actions">
                <button class="wish-open" data-build-open="${esc(b.id)}">${t('load3d')}</button>
                <button class="build-copy-drawer" data-build-copy="${esc(b.id)}">${t('copyLink')}</button>
                <button class="remove" data-build-del="${esc(b.id)}">Remove</button>
              </div>
            </div>
          </article>`
        })
        .join('')
    : `<div class="empty"><h3>${t('emptyBuildsTitle')}</h3><p>${t('emptyBuildsBody')}</p></div>`
}

function renderOrdersTab() {
  el('drawer-title').innerHTML = `${t('ordersTitle')}<em>.</em>`
  el('cart-note').textContent = 'DISPATCH LOG / ' + num(orders.count)
  undo.hidden = true
  subtotal.hidden = true
  cta.hidden = true

  items.innerHTML = orders.count
    ? orders.orders
        .map((o) => {
          const pairs = o.lines.reduce((n, l) => n + l.quantity, 0)
          const date = new Date(o.createdAt).toLocaleDateString()
          return `<article class="order-card">
            <div class="row"><strong>${o.code}</strong><span class="order-total">${money(o.total)}</span></div>
            <p>${date} · ${pairs} ${pairs === 1 ? 'pair' : 'pairs'}${o.promoCode ? ` · ${o.promoCode}` : ''} · ${o.shipping === 'express' ? 'Express' : 'Standard'}</p>
            <div class="row line-actions">
              <button class="order-view" data-order="${o.code}">${t('viewReceipt')}</button>
            </div>
          </article>`
        })
        .join('') +
      `<div class="order-footer"><button id="clear-orders" class="remove">${t('clearHistory')}</button></div>`
    : `<div class="empty"><h3>${t('emptyOrdersTitle')}</h3><p>${t('emptyOrdersBody')}</p></div>`

  const clearBtn = document.getElementById('clear-orders')
  if (clearBtn) {
    clearBtn.onclick = () => {
      orders.clear()
      click(360)
      render()
    }
  }
}

export function render() {
  receipt = false
  drawer.classList.remove('receipt')
  syncDrawerCounts()
  if (activeTab === 'cart') renderCartTab()
  else if (activeTab === 'saved') renderSavedTab()
  else if (activeTab === 'builds') renderBuildsTab()
  else renderOrdersTab()
}

function dispatch() {
  const code = '#NASOLE-' + String(crypto.getRandomValues(new Uint16Array(1))[0] % 10000).padStart(4, '0')
  const totals = calculateTotals(cart.subtotal, shipping, promoCode)
  const record = orders.record({
    code,
    createdAt: new Date().toISOString(),
    lines: cart.lines.map((l) => ({ ...l, ...(l.custom ? { custom: { ...l.custom } } : {}) })),
    subtotal: totals.subtotal,
    discount: totals.discount,
    ...(totals.promo ? { promoCode: totals.promo.code } : {}),
    shipping,
    shippingCost: totals.shippingCost,
    total: totals.total,
    recipient: {
      name: recipient.name.trim() || 'NASOLE Guest',
      email: recipient.email.trim() || 'guest@nasole.studio',
      city: recipient.city.trim() || 'Studio Pickup',
    },
  })
  cart.clear()
  promoCode = ''
  promoMessage = ''
  shipping = 'standard'
  renderReceiptView(record)
  gsap.fromTo('.ticket', { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: duration(0.36) })
  chord()
  el('drawer-title').focus()
  announce('Demo receipt ' + code + '. No payment processed. No order placed.')
}

export function showCart(tab: DrawerTab = 'cart') {
  activeTab = tab
  if (drawer.open) {
    render()
    return
  }
  render()
  drawer.showModal()
  items.scrollTop = 0
  gsap.fromTo(
    drawer,
    { xPercent: 100 },
    { xPercent: 0, duration: duration(0.36), ease: motion.quick, overwrite: true },
  )
}

export function cartNavigation(
  inspectFirst: () => void,
  returnHome: () => void,
  openSaved?: (index: number, variant: number, custom?: Record<Slot, string>) => void,
) {
  onOpenSaved = openSaved
  cta.onclick = () => {
    if (receipt) close(returnHome)
    else if (!cart.count) close(inspectFirst)
    else dispatch()
  }
}

document.getElementById('drawer-tabs')?.addEventListener('click', (e) => {
  const btn = (e.target as Element).closest<HTMLButtonElement>('[data-tab]')
  if (!btn) return
  activeTab = btn.dataset.tab as DrawerTab
  click(440)
  render()
})

items.onclick = (e) => {
  const wishOpen = (e.target as Element).closest<HTMLButtonElement>('[data-wish-open]')
  if (wishOpen) {
    const w = wishlist.items[Number(wishOpen.dataset.wishOpen)]
    if (w) {
      const idx = products.findIndex((p) => p.id === w.id)
      if (idx >= 0) close(() => onOpenSaved?.(idx, w.variant, w.custom))
    }
    return
  }
  const wishDel = (e.target as Element).closest<HTMLButtonElement>('[data-wish-del]')
  if (wishDel) {
    wishlist.remove(Number(wishDel.dataset.wishDel))
    syncWishButtons()
    click(380)
    render()
    return
  }
  const buildOpen = (e.target as Element).closest<HTMLButtonElement>('[data-build-open]')
  if (buildOpen) {
    const found = builds.find(buildOpen.dataset.buildOpen ?? '')
    if (found) {
      const idx = products.findIndex((p) => p.id === found.productId)
      if (idx >= 0) close(() => onOpenSaved?.(idx, 0, found.palette))
    }
    return
  }
  const buildCopy = (e.target as Element).closest<HTMLButtonElement>('[data-build-copy]')
  if (buildCopy) {
    const found = builds.find(buildCopy.dataset.buildCopy ?? '')
    if (found) {
      const p = find(found.productId)
      const url = new URL(`#shoe/${p.slug}?b=${encodeCustomColors(found.palette)}`, location.href).href
      if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(url).catch(() => {})
      buildCopy.textContent = t('linkCopied')
      ceramic()
      setTimeout(() => {
        if (buildCopy.isConnected) buildCopy.textContent = t('copyLink')
      }, 1400)
    }
    return
  }
  const buildDel = (e.target as Element).closest<HTMLButtonElement>('[data-build-del]')
  if (buildDel) {
    if (builds.remove(buildDel.dataset.buildDel ?? '')) {
      click(380)
      render()
      onBuildsChanged?.()
    }
    return
  }
  const orderView = (e.target as Element).closest<HTMLButtonElement>('[data-order]')
  if (orderView) {
    const found = orders.find(orderView.dataset.order ?? '')
    if (found) {
      click(470)
      renderReceiptView(found)
    }
    return
  }

  const button = (e.target as Element).closest<HTMLButtonElement>('button[data-qty]')
  if (!button || button.disabled) return
  const i = Number(button.dataset.line),
    quantity = Number(button.dataset.qty)
  const line = cart.lines[i]
  if (!line) return
  if (!quantity) removed = { index: i, line: { ...line } }
  cart.update(i, quantity)
  render()
  click()
  const selector = 'button[data-line="' + i + '"]'
  const next = drawer.querySelector<HTMLButtonElement>(
    selector + '[aria-label="' + button.ariaLabel + '"]:enabled',
  )
  ;(quantity
    ? (next ?? drawer.querySelector<HTMLButtonElement>(selector + ':enabled') ?? cta)
    : el('restore')
  ).focus()
  announce(
    (quantity ? 'Quantity ' + quantity : 'Pair removed. Undo available.') +
      ' Subtotal ' +
      money(cart.subtotal),
  )
}

el('restore').onclick = () => {
  if (!removed) return
  const i = removed.index
  if (!cart.restore(i, removed.line)) return
  removed = undefined
  render()
  click()
  ;(items.querySelector<HTMLButtonElement>('.remove[data-line="' + i + '"]') ?? cta).focus()
  announce('Pair restored. Subtotal ' + money(cart.subtotal))
}

el('cart').onclick = el('compact-cart').onclick = () => showCart('cart')
el('dismiss').onclick = () => close()
drawer.addEventListener('cancel', (e) => {
  e.preventDefault()
  close()
})
drawer.onclick = (e) => {
  if (e.target === drawer && e.detail > 0 && e.clientX < drawer.getBoundingClientRect().left) close()
}
syncDrawerCounts()
