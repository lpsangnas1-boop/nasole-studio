import { products, money, num, thumbnail } from '../data/products'
import { productCopy, t } from '../core/i18n'
import { colors, swatches } from './Catalog'
import { el, icon, announce } from './dom'
import { click } from './Sound'

const maxWeight = Math.max(...products.map((p) => p.weight))

export function initCompare(openProduct: (index: number) => void) {
  const dialog = el<HTMLDialogElement>('compare-dialog')
  const body = el('compare-body')
  const closeBtn = el('compare-close')
  let pair: [number, number] = [0, 1]
  let localColors = [...colors]

  function close() {
    if (dialog.open) dialog.close()
  }

  function render() {
    const [aIdx, bIdx] = pair
    const a = products[aIdx]
    const b = products[bIdx]
    const diff = Math.abs(a.weight - b.weight)
    body.innerHTML = [aIdx, bIdx]
      .map((idx, col) => {
        const p = products[idx]
        const copy = productCopy(p)
        const other = products[pair[col === 0 ? 1 : 0]]
        const cIdx = localColors[idx] ?? 0
        const layersCount = p.profile === 'slide' ? 4 : 6
        const architecture =
          p.profile === 'slide'
            ? '4 layers · Molded monoblock'
            : '6 layers · Carbon shank + dual core'
        const weightPct = Math.round((p.weight / maxWeight) * 100)
        const lighter = diff > 0 && p.weight < other.weight
        return `<article class="cmp-col" style="--tint:${p.colorways[cIdx].swatch}">
          <div class="cmp-pick">
            <label class="micro" for="cmp-sel-${col}">Model ${col === 0 ? 'A' : 'B'}</label>
            <select id="cmp-sel-${col}" data-col="${col}" aria-label="Select comparison model ${col === 0 ? 'A' : 'B'}">
              ${products
                .map(
                  (item, k) =>
                    `<option value="${k}" ${k === idx ? 'selected' : ''}>${num(k + 1)} · ${item.name}</option>`,
                )
                .join('')}
            </select>
          </div>
          <div class="cmp-visual">
            <img src="${thumbnail(p, cIdx)}" alt="${p.name}" width="840" height="520">
          </div>
          <div class="row cmp-title">
            <h3>${p.name}</h3>
            <strong>${money(p.price)}</strong>
          </div>
          <p class="cmp-cat">${copy.category} · ${p.colorways[cIdx].name}</p>
          <div class="swatches cmp-swatches" data-col="${col}" aria-label="Preview colorways for ${p.name}">
            ${swatches(p, cIdx)}
          </div>
          <dl class="cmp-specs">
            <div>
              <dt>Weight</dt>
              <dd>
                <span class="cmp-val">${p.weight} g${lighter ? ` <em>−${diff} g lighter</em>` : ''}</span>
                <span class="cmp-bar" aria-hidden="true"><i style="width:${weightPct}%"></i></span>
              </dd>
            </div>
            <div>
              <dt>Architecture</dt>
              <dd>${architecture}</dd>
            </div>
            <div>
              <dt>Layers</dt>
              <dd>${num(layersCount)} separable groups</dd>
            </div>
            <div>
              <dt>Size run</dt>
              <dd>EU ${p.availableSizes[0]}–${p.availableSizes.at(-1)} · ${p.colorways.length} colorways</dd>
            </div>
            <div>
              <dt>Engineering</dt>
              <dd class="cmp-tags">${p.hotspots.map((h) => `<span>${h.title}</span>`).join('')}</dd>
            </div>
          </dl>
          <button class="primary cmp-inspect" data-inspect="${idx}">
            <span>${t('inspectWord')} ${p.name.replace(/^(?:NASOLE|SOLE) /, '')}</span>${icon('diag')}
          </button>
        </article>`
      })
      .join('')
  }

  body.onchange = (e) => {
    const sel = (e.target as Element).closest<HTMLSelectElement>('select[data-col]')
    if (!sel) return
    const col = Number(sel.dataset.col)
    pair[col] = Number(sel.value)
    click(450)
    render()
  }

  body.onclick = (e) => {
    const sw = (e.target as Element).closest<HTMLButtonElement>('.cmp-swatches button[data-color]')
    if (sw) {
      const col = Number(sw.closest<HTMLElement>('[data-col]')!.dataset.col)
      localColors[pair[col]] = Number(sw.dataset.color)
      click(490)
      render()
      return
    }
    const inspect = (e.target as Element).closest<HTMLButtonElement>('button[data-inspect]')
    if (inspect) {
      const target = Number(inspect.dataset.inspect)
      close()
      openProduct(target)
    }
  }

  closeBtn.onclick = close
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    close()
  })
  dialog.onclick = (e) => {
    if (e.target === dialog) close()
  }

  return {
    open(leftIndex = 0) {
      const a = Math.max(0, Math.min(products.length - 1, leftIndex))
      const b = (a + 1) % products.length
      pair = [a, b]
      localColors = [...colors]
      render()
      if (!dialog.open) dialog.showModal()
      closeBtn.focus()
      announce(`Comparing ${products[a].name} and ${products[b].name}.`)
    },
    close,
    refresh() {
      if (dialog.open) render()
    },
    get openState() {
      return dialog.open
    },
  }
}
