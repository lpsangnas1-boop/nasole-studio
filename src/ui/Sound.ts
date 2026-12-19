import { el } from './dom'
import { t } from '../core/i18n'
let audio: AudioContext | undefined
let enabled = false,
  lastSweep = 0
const sound = el('sound')
if (!window.AudioContext) sound.hidden = true

export function refreshSoundLocale() {
  sound.querySelector('span')!.textContent = enabled ? t('soundOn') : t('soundOff')
}

function tone(
  hz: number,
  end: number,
  length: number,
  gain: number,
  delay = 0,
  shape: OscillatorType = 'sine',
  cutoff = 0,
) {
  if (!enabled || !audio) return
  const c = audio,
    start = c.currentTime + delay,
    o = c.createOscillator(),
    v = c.createGain()
  o.type = shape
  o.frequency.setValueAtTime(hz, start)
  o.frequency.exponentialRampToValueAtTime(end, start + length)
  v.gain.setValueAtTime(0.0001, start)
  v.gain.exponentialRampToValueAtTime(gain, start + 0.005)
  v.gain.exponentialRampToValueAtTime(0.0001, start + length)
  if (cutoff) {
    const filter = c.createBiquadFilter()
    filter.frequency.setValueAtTime(cutoff, start)
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.35, start + length)
    o.connect(filter).connect(v)
  } else o.connect(v)
  v.connect(c.destination)
  o.start(start)
  o.stop(start + length + 0.01)
}
export function click(hz = 470) {
  tone(hz, hz * 0.38, 0.115, 0.04, 0, 'triangle')
}
export function detent() {
  tone(1450, 680, 0.036, 0.025, 0, 'triangle')
  tone(232, 108, 0.084, 0.047, 0.013)
}
export function ceramic() {
  tone(420, 370, 0.24, 0.045)
  tone(1020, 920, 0.12, 0.014)
}
export function chord() {
  ;[392, 493.88, 587.33].forEach((hz, i) => tone(hz, hz, 0.36, 0.026, i * 0.052))
}
export function sweep(v: number) {
  if (!audio || audio.currentTime - lastSweep < 0.05) return
  lastSweep = audio.currentTime
  tone(130 + v * 260, 150 + v * 300, 0.115, 0.014, 0, 'sawtooth', 360 + v * 1350)
}
sound.onclick = () => {
  audio ??= new AudioContext()
  enabled = !enabled
  if (enabled) void audio.resume()
  else void audio.suspend()
  sound.ariaPressed = String(enabled)
  sound.ariaLabel = enabled ? 'Disable sound' : 'Enable sound'
  refreshSoundLocale()
  click()
}
