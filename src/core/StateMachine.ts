const allowed = {
  LOADING: ['INTRO', 'SHOWROOM', 'ERROR_FALLBACK'],
  INTRO: ['SHOWROOM', 'ERROR_FALLBACK'],
  SHOWROOM: ['INTRO', 'TRANSITION_TO_FOCUS', 'ERROR_FALLBACK'],
  TRANSITION_TO_FOCUS: ['PRODUCT_FOCUS', 'ERROR_FALLBACK'],
  PRODUCT_FOCUS: ['HOTSPOT_DETAIL', 'EXPLODED_VIEW', 'TRANSITION_TO_SHOWROOM', 'ERROR_FALLBACK'],
  HOTSPOT_DETAIL: ['PRODUCT_FOCUS', 'ERROR_FALLBACK'],
  EXPLODED_VIEW: ['PRODUCT_FOCUS', 'ERROR_FALLBACK'],
  TRANSITION_TO_SHOWROOM: ['SHOWROOM', 'ERROR_FALLBACK'],
  ERROR_FALLBACK: ['TRANSITION_TO_FOCUS'],
}
export type State = keyof typeof allowed
export class StateMachine {
  private current: State = 'LOADING'
  get value() {
    return this.current
  }
  get browsing() {
    return this.current === 'SHOWROOM' || this.current === 'ERROR_FALLBACK'
  }
  get inspecting() {
    return ['PRODUCT_FOCUS', 'HOTSPOT_DETAIL', 'EXPLODED_VIEW'].includes(this.current)
  }
  go(next: State) {
    if (!allowed[this.current].includes(next)) return false
    this.current = next
    return true
  }
}
