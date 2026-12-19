import { materialCareGuides, studioFaqs, studioPolicies } from '../data/journal'
import { normalizeQuery } from '../core/search'
import { getLang, t } from '../core/i18n'
import { el, esc } from './dom'
import { click } from './Sound'

export function initJournalCare(onSelectMaterialSample: (sampleIndex: number) => void) {
  const careGrid = el('care-grid')
  const policyStrip = el('policy-strip')
  const faqSearch = el<HTMLInputElement>('faq-search')
  const faqList = el('faq-list')
  let faqQuery = ''

  function renderFaqs() {
    const lang = getLang()
    const norm = normalizeQuery(faqQuery)
    const filtered = studioFaqs.filter((item) => {
      if (!norm) return true
      const hay = normalizeQuery(`${item.qEn} ${item.qVi} ${item.aEn} ${item.aVi} ${item.tags}`)
      return norm.split(' ').every((tok) => hay.includes(tok))
    })

    if (!filtered.length) {
      faqList.innerHTML = `<p class="faq-empty">${t('careFaqEmpty')}</p>`
      return
    }
    faqList.innerHTML = filtered
      .map(
        (item, idx) => `<details class="faq-item" ${idx === 0 && !norm ? 'open' : ''}>
          <summary>${esc(lang === 'vi' ? item.qVi : item.qEn)}</summary>
          <p>${esc(lang === 'vi' ? item.aVi : item.aEn)}</p>
        </details>`,
      )
      .join('')
  }

  function render() {
    const lang = getLang()
    faqSearch.placeholder = t('careFaqSearch')

    careGrid.innerHTML = materialCareGuides
      .map((guide) => {
        const name = lang === 'vi' ? guide.nameVi : guide.nameEn
        return `<article class="care-card">
          <span class="micro">${guide.code}</span>
          <h3>${esc(name)}</h3>
          <p class="care-method">${esc(lang === 'vi' ? guide.methodVi : guide.methodEn)}</p>
          <div class="care-rule">
            <strong class="care-do">${t('careDoLabel')}</strong>
            <p>${esc(lang === 'vi' ? guide.doVi : guide.doEn)}</p>
          </div>
          <div class="care-rule">
            <strong class="care-dont">${t('careDontLabel')}</strong>
            <p>${esc(lang === 'vi' ? guide.dontVi : guide.dontEn)}</p>
          </div>
          <button type="button" class="care-link" data-care-sample="${guide.sampleIndex}">
            ${t('careInspectMaterial', { name })}
          </button>
        </article>`
      })
      .join('')

    policyStrip.innerHTML = studioPolicies
      .map(
        (pol) => `<article class="policy-card">
          <span class="micro">${pol.code}</span>
          <h4>${esc(lang === 'vi' ? pol.titleVi : pol.titleEn)}</h4>
          <p>${esc(lang === 'vi' ? pol.bodyVi : pol.bodyEn)}</p>
        </article>`,
      )
      .join('')

    careGrid.querySelectorAll<HTMLButtonElement>('[data-care-sample]').forEach((btn) => {
      btn.onclick = () => {
        click(450)
        onSelectMaterialSample(Number(btn.dataset.careSample))
      }
    })

    renderFaqs()
  }

  faqSearch.oninput = () => {
    faqQuery = faqSearch.value
    renderFaqs()
  }

  render()
  return { refresh: render }
}
