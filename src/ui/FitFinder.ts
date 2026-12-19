import { money, thumbnail } from '../data/products'
import {
  buildRadarSvg,
  evaluateQuiz,
  type QuizActivity,
  type QuizAnswers,
  type QuizFeel,
  type QuizSurface,
} from '../core/quiz'
import type { FitPreference } from '../commerce/Sizing'
import { getLang, productCopy, t, type I18nKey } from '../core/i18n'
import { el, icon } from './dom'
import { ceramic, click } from './Sound'

export function initFitFinder(onLaunch: (index: number, euSize: number) => void) {
  const host = el('fit-shell')
  let step = 0
  const answers: QuizAnswers = {
    activity: 'running',
    surface: 'road',
    feel: 'responsive',
    footCm: 26.5,
    fit: 'standard',
  }

  const activities: readonly { id: QuizActivity; label: I18nKey; sub: I18nKey }[] = [
    { id: 'running', label: 'fitActRunning', sub: 'fitActRunningSub' },
    { id: 'basketball', label: 'fitActBasketball', sub: 'fitActBasketballSub' },
    { id: 'street', label: 'fitActStreet', sub: 'fitActStreetSub' },
    { id: 'recovery', label: 'fitActRecovery', sub: 'fitActRecoverySub' },
    { id: 'outdoor', label: 'fitActOutdoor', sub: 'fitActOutdoorSub' },
  ]
  const surfaces: readonly { id: QuizSurface; label: I18nKey }[] = [
    { id: 'road', label: 'fitSurfRoad' },
    { id: 'court', label: 'fitSurfCourt' },
    { id: 'city', label: 'fitSurfCity' },
    { id: 'indoor', label: 'fitSurfIndoor' },
    { id: 'trail', label: 'fitSurfTrail' },
  ]
  const feels: readonly { id: QuizFeel; label: I18nKey; sub: I18nKey }[] = [
    { id: 'ultralight', label: 'fitFeelUltralight', sub: 'fitFeelUltralightSub' },
    { id: 'responsive', label: 'fitFeelResponsive', sub: 'fitFeelResponsiveSub' },
    { id: 'plush', label: 'fitFeelPlush', sub: 'fitFeelPlushSub' },
    { id: 'locked', label: 'fitFeelLocked', sub: 'fitFeelLockedSub' },
  ]

  function stepMarkup() {
    if (step === 0) {
      return `<div class="fit-options">${activities
        .map(
          (a) =>
            `<button type="button" class="fit-opt" data-act="${a.id}" aria-pressed="${answers.activity === a.id}"><strong>${t(a.label)}</strong><span>${t(a.sub)}</span></button>`,
        )
        .join('')}</div>`
    }
    if (step === 1) {
      return `<div class="fit-options fit-options-compact">${surfaces
        .map(
          (s) =>
            `<button type="button" class="fit-opt" data-surf="${s.id}" aria-pressed="${answers.surface === s.id}"><strong>${t(s.label)}</strong></button>`,
        )
        .join('')}</div>`
    }
    if (step === 2) {
      return `<div class="fit-options">${feels
        .map(
          (f) =>
            `<button type="button" class="fit-opt" data-feel="${f.id}" aria-pressed="${answers.feel === f.id}"><strong>${t(f.label)}</strong><span>${t(f.sub)}</span></button>`,
        )
        .join('')}</div>`
    }
    return `<div class="fit-measure">
      <label for="fit-cm" class="row"><span>${t('footLength')}</span><output id="fit-cm-out">${answers.footCm.toFixed(1)} cm</output></label>
      <input type="range" id="fit-cm" min="23" max="30.5" step="0.5" value="${answers.footCm}" aria-label="${t('footLength')}">
      <div class="fit-width-row" role="group" aria-label="Foot width">
        <button type="button" data-qfit="narrow" aria-pressed="${answers.fit === 'narrow'}">${t('fitNarrow')}</button>
        <button type="button" data-qfit="standard" aria-pressed="${answers.fit === 'standard'}">${t('fitStandard')}</button>
        <button type="button" data-qfit="wide" aria-pressed="${answers.fit === 'wide'}">${t('fitWide')}</button>
      </div>
    </div>`
  }

  function render() {
    const lang = getLang()
    const ranked = evaluateQuiz(answers)
    const top = ranked[0]
    const second = ranked[1]
    const topCopy = productCopy(top.product, lang)
    const stepTitles: readonly I18nKey[] = ['fitStep1', 'fitStep2', 'fitStep3', 'fitStep4']

    const radar = buildRadarSvg(top.metrics, {
      weight: t('radarWeight'),
      cushion: t('radarCushion'),
      grip: t('radarGrip'),
      breathability: t('radarBreath'),
      stability: t('radarStability'),
    })

    host.innerHTML = `
      <div class="fit-wizard">
        <div class="fit-steps" role="tablist" aria-label="Fit Finder steps">
          ${stepTitles
            .map(
              (key, idx) =>
                `<button type="button" data-step="${idx}" aria-pressed="${step === idx}">${t(key)}</button>`,
            )
            .join('')}
        </div>
        <h3 class="fit-step-title">${t(stepTitles[step])}</h3>
        ${stepMarkup()}
        <div class="fit-nav">
          <button type="button" id="fit-prev" class="outline-btn" ${step === 0 ? 'disabled' : ''}>${t('fitPrev')}</button>
          <span class="micro">${String(step + 1).padStart(2, '0')} / 04</span>
          <button type="button" id="fit-next" class="outline-btn" ${step === 3 ? 'disabled' : ''}>${t('fitNext')}</button>
        </div>
      </div>
      <div class="fit-result">
        <div class="fit-result-head">
          <span class="micro">${t('fitTopMatch')}</span>
          <span class="fit-match-pill">${t('fitMatchBadge', { pct: top.matchPct })}</span>
        </div>
        <div class="fit-hero">
          <div class="fit-thumb">
            <img src="${thumbnail(top.product, 0)}" alt="${top.product.name}" loading="lazy">
          </div>
          <div class="fit-summary">
            <span class="micro">${topCopy.category} · ${top.product.weight} g</span>
            <h3>${top.product.name}</h3>
            <p>${lang === 'vi' ? top.reasonVi : top.reasonEn}</p>
            <div class="fit-specs">
              <span>${money(top.product.price)}</span>
              <span class="fit-eu-chip">${t('fitRecommendedSize', { eu: top.recommendedEu })}</span>
            </div>
          </div>
        </div>
        <div class="fit-radar-wrap">${radar}</div>
        <div class="fit-cta-row">
          <button type="button" id="fit-launch" class="primary">
            <span>${t('fitInspectCta', { name: top.product.name, eu: top.recommendedEu })}</span>${icon('diag')}
          </button>
          <button type="button" id="fit-runner-up" class="outline-btn" data-alt="${second.index}" data-eu="${second.recommendedEu}">
            ${t('fitRunnerUp')}: ${second.product.name} (${second.matchPct}%)
          </button>
        </div>
      </div>`

    host.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) => {
      b.onclick = () => {
        step = Number(b.dataset.step)
        click(430)
        render()
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => {
      b.onclick = () => {
        answers.activity = b.dataset.act as QuizActivity
        step = 1
        click(480)
        render()
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-surf]').forEach((b) => {
      b.onclick = () => {
        answers.surface = b.dataset.surf as QuizSurface
        step = 2
        click(480)
        render()
      }
    })
    host.querySelectorAll<HTMLButtonElement>('[data-feel]').forEach((b) => {
      b.onclick = () => {
        answers.feel = b.dataset.feel as QuizFeel
        step = 3
        click(480)
        render()
      }
    })
    const cmInput = document.getElementById('fit-cm') as HTMLInputElement | null
    if (cmInput) {
      cmInput.oninput = () => {
        answers.footCm = Number(cmInput.value)
        render()
      }
    }
    host.querySelectorAll<HTMLButtonElement>('[data-qfit]').forEach((b) => {
      b.onclick = () => {
        answers.fit = b.dataset.qfit as FitPreference
        click(440)
        render()
      }
    })
    const prevBtn = document.getElementById('fit-prev') as HTMLButtonElement | null
    if (prevBtn) {
      prevBtn.onclick = () => {
        if (step > 0) {
          step--
          click(400)
          render()
        }
      }
    }
    const nextBtn = document.getElementById('fit-next') as HTMLButtonElement | null
    if (nextBtn) {
      nextBtn.onclick = () => {
        if (step < 3) {
          step++
          click(460)
          render()
        }
      }
    }
    const launchBtn = document.getElementById('fit-launch') as HTMLButtonElement | null
    if (launchBtn) {
      launchBtn.onclick = () => {
        ceramic()
        onLaunch(top.index, top.recommendedEu)
      }
    }
    const altBtn = document.getElementById('fit-runner-up') as HTMLButtonElement | null
    if (altBtn) {
      altBtn.onclick = () => {
        click(470)
        onLaunch(Number(altBtn.dataset.alt), Number(altBtn.dataset.eu))
      }
    }
  }

  render()
  return { refresh: render }
}
