import { builds } from '../commerce/stores'
import { searchPalette, type SearchAction, type SearchGroup, type SearchResult } from '../core/search'
import { getLang, t, type I18nKey } from '../core/i18n'
import { el, esc } from './dom'
import { ceramic, click } from './Sound'

const groupLabels: Record<SearchGroup, I18nKey> = {
  products: 'searchGroupProducts',
  builds: 'searchGroupBuilds',
  commands: 'searchGroupCommands',
  sections: 'searchGroupSections',
}

export function initCommandPalette(onExecute: (action: SearchAction) => void) {
  const dialog = el<HTMLDialogElement>('search-dialog')
  const input = el<HTMLInputElement>('search-input')
  const list = el('search-results')
  const closeBtn = el('search-close')

  let results: SearchResult[] = []
  let selected = 0

  function renderList() {
    const lang = getLang()
    input.placeholder = t('searchPlaceholder')
    results = searchPalette(input.value, lang, builds.items)
    if (selected >= results.length) selected = Math.max(0, results.length - 1)

    if (!results.length) {
      list.innerHTML = `<div class="search-empty">${t('searchEmpty')}</div>`
      return
    }

    const groups: SearchGroup[] = ['products', 'builds', 'commands', 'sections']
    let cursor = 0
    const ordered: SearchResult[] = []
    const chunks: string[] = []

    for (const g of groups) {
      const items = results.filter((r) => r.group === g)
      if (!items.length) continue
      chunks.push(`<div class="search-group"><div class="search-group-label micro">${t(groupLabels[g])}</div>`)
      for (const item of items) {
        const idx = cursor++
        ordered.push(item)
        chunks.push(`<button type="button" class="search-item" role="option" data-sidx="${idx}" aria-selected="${idx === selected}">
          <span class="search-item-main"><strong>${esc(item.title)}</strong><span>${esc(item.subtitle)}</span></span>
          <span class="search-badge micro">${esc(item.badge)}</span>
        </button>`)
      }
      chunks.push('</div>')
    }

    results = ordered
    list.innerHTML = chunks.join('')

    list.querySelectorAll<HTMLButtonElement>('[data-sidx]').forEach((btn) => {
      btn.onmouseenter = () => {
        selected = Number(btn.dataset.sidx)
        syncSelection()
      }
      btn.onclick = () => runAt(Number(btn.dataset.sidx))
    })
  }

  function syncSelection() {
    list.querySelectorAll<HTMLButtonElement>('[data-sidx]').forEach((btn) => {
      const active = Number(btn.dataset.sidx) === selected
      btn.setAttribute('aria-selected', String(active))
      if (active) btn.scrollIntoView({ block: 'nearest' })
    })
  }

  function runAt(idx: number) {
    const item = results[idx]
    if (!item) return
    ceramic()
    dialog.close()
    if (document.activeElement instanceof HTMLElement && document.activeElement.id === 'search-open') {
      document.activeElement.blur()
    }
    onExecute(item.action)
  }

  function open(initial = '') {
    input.value = initial
    selected = 0
    renderList()
    if (!dialog.open) dialog.showModal()
    input.focus()
    input.select()
  }

  function close() {
    if (dialog.open) dialog.close()
  }

  input.oninput = () => {
    selected = 0
    renderList()
  }

  input.onkeydown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (results.length) {
        selected = (selected + 1) % results.length
        syncSelection()
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (results.length) {
        selected = (selected - 1 + results.length) % results.length
        syncSelection()
      }
    } else if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      runAt(selected)
    }
  }

  closeBtn.onclick = () => {
    click(380)
    close()
  }

  dialog.onclick = (e) => {
    if (e.target === dialog) close()
  }

  return {
    open,
    close,
    refresh: () => {
      if (dialog.open) renderList()
    },
    get openState() {
      return dialog.open
    },
  }
}
