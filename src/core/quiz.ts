import { products, type Product } from '../data/products.ts'
import { recommendSize, type FitPreference } from '../commerce/Sizing.ts'

export type QuizActivity = 'running' | 'basketball' | 'street' | 'recovery' | 'outdoor'
export type QuizSurface = 'road' | 'court' | 'city' | 'indoor' | 'trail'
export type QuizFeel = 'ultralight' | 'responsive' | 'plush' | 'locked'

export interface QuizAnswers {
  activity: QuizActivity
  surface: QuizSurface
  feel: QuizFeel
  footCm: number
  fit: FitPreference
}

export interface PerformanceMetrics {
  weight: number
  cushion: number
  grip: number
  breathability: number
  stability: number
}

export interface QuizRecommendation {
  index: number
  product: Product
  matchPct: number
  recommendedEu: number
  metrics: PerformanceMetrics
  reasonEn: string
  reasonVi: string
}

export const performanceProfiles: Record<string, PerformanceMetrics> = {
  'velocity-x': { weight: 92, cushion: 92, grip: 86, breathability: 95, stability: 78 },
  'court-01': { weight: 62, cushion: 84, grip: 94, breathability: 68, stability: 95 },
  'street-90': { weight: 74, cushion: 76, grip: 78, breathability: 78, stability: 82 },
  drift: { weight: 98, cushion: 90, grip: 64, breathability: 98, stability: 60 },
  terrain: { weight: 46, cushion: 80, grip: 98, breathability: 58, stability: 96 },
}

const activityAffinity: Record<QuizActivity, Record<string, number>> = {
  running: { 'velocity-x': 1.0, 'street-90': 0.45, 'court-01': 0.35, terrain: 0.32, drift: 0.15 },
  basketball: { 'court-01': 1.0, 'velocity-x': 0.42, 'street-90': 0.48, terrain: 0.3, drift: 0.1 },
  street: { 'street-90': 1.0, 'velocity-x': 0.58, 'court-01': 0.52, drift: 0.45, terrain: 0.38 },
  recovery: { drift: 1.0, 'street-90': 0.52, 'velocity-x': 0.44, 'court-01': 0.2, terrain: 0.15 },
  outdoor: { terrain: 1.0, 'velocity-x': 0.42, 'court-01': 0.34, 'street-90': 0.32, drift: 0.1 },
}

const surfaceAffinity: Record<QuizSurface, Record<string, number>> = {
  road: { 'velocity-x': 1.0, 'street-90': 0.72, 'court-01': 0.5, terrain: 0.42, drift: 0.25 },
  court: { 'court-01': 1.0, 'velocity-x': 0.54, 'street-90': 0.58, terrain: 0.28, drift: 0.2 },
  city: { 'street-90': 1.0, 'velocity-x': 0.78, 'court-01': 0.62, drift: 0.55, terrain: 0.52 },
  indoor: { drift: 1.0, 'street-90': 0.68, 'court-01': 0.64, 'velocity-x': 0.55, terrain: 0.22 },
  trail: { terrain: 1.0, 'velocity-x': 0.48, 'court-01': 0.32, 'street-90': 0.3, drift: 0.12 },
}

const feelWeights: Record<QuizFeel, PerformanceMetrics> = {
  ultralight: { weight: 0.46, cushion: 0.16, grip: 0.1, breathability: 0.22, stability: 0.06 },
  responsive: { weight: 0.24, cushion: 0.34, grip: 0.2, breathability: 0.14, stability: 0.08 },
  plush: { weight: 0.18, cushion: 0.46, grip: 0.08, breathability: 0.18, stability: 0.1 },
  locked: { weight: 0.06, cushion: 0.14, grip: 0.34, breathability: 0.06, stability: 0.4 },
}

const reasons: Record<string, { en: string; vi: string }> = {
  'velocity-x': {
    en: 'Open-knit breathability with sculpted EVA bounce and a carbon shank built for tempo speed.',
    vi: 'Thân lưới siêu thoáng kết hợp đệm EVA đàn hồi và tấm sợi carbon tối ưu cho tốc độ.',
  },
  'court-01': {
    en: 'High-collar ankle lockdown and flat multi-directional traction tailored for sharp court cuts.',
    vi: 'Cổ giày cao khóa chắc cổ chân cùng đế bám đa hướng cho những pha chuyển hướng gắt.',
  },
  'street-90': {
    en: 'Balanced low-profile cupsole and layered suede made for all-day city comfort and clean styling.',
    vi: 'Đế cupsole cân bằng và mảng da lộn nhiều lớp mang êm suốt ngày dài dạo phố.',
  },
  drift: {
    en: 'Featherweight 176 g molded recovery slide with zero-lace entry and arch-cradling EVA foam.',
    vi: 'Dép phục hồi siêu nhẹ chỉ 176 g, không dây buộc và lòng đế EVA nâng đỡ vòm chân.',
  },
  terrain: {
    en: 'Deep rubber lugs, wrapped toe armor and double-padded collar built for rugged outdoor terrain.',
    vi: 'Vấu đế cao su sâu, mũi bọc gia cố và cổ đệm đôi sẵn sàng cho mọi cung đường địa hình.',
  },
}

export function evaluateQuiz(answers: QuizAnswers): QuizRecommendation[] {
  const weights = feelWeights[answers.feel]
  const scored = products.map((product, index) => {
    const metrics = performanceProfiles[product.id] ?? {
      weight: 70,
      cushion: 70,
      grip: 70,
      breathability: 70,
      stability: 70,
    }
    const act = activityAffinity[answers.activity][product.id] ?? 0.3
    const surf = surfaceAffinity[answers.surface][product.id] ?? 0.3
    const feelScore =
      (metrics.weight * weights.weight +
        metrics.cushion * weights.cushion +
        metrics.grip * weights.grip +
        metrics.breathability * weights.breathability +
        metrics.stability * weights.stability) /
      100
    const raw = act * 0.54 + surf * 0.24 + feelScore * 0.22
    const matchPct = Math.max(68, Math.min(99, Math.round(58 + raw * 41)))
    const { eu: recommendedEu } = recommendSize(answers.footCm, answers.fit, product.availableSizes)
    const r = reasons[product.id] ?? reasons['velocity-x']
    return {
      index,
      product,
      matchPct,
      recommendedEu,
      metrics,
      reasonEn: r.en,
      reasonVi: r.vi,
    }
  })

  return scored.sort((a, b) => b.matchPct - a.matchPct || a.product.weight - b.product.weight)
}

export interface RadarLabels {
  weight: string
  cushion: string
  grip: string
  breathability: string
  stability: string
}

export function buildRadarSvg(metrics: PerformanceMetrics, labels: RadarLabels): string {
  const cx = 180
  const cy = 128
  const radius = 78
  const axes: readonly { key: keyof PerformanceMetrics; label: string; value: number }[] = [
    { key: 'weight', label: labels.weight, value: metrics.weight },
    { key: 'cushion', label: labels.cushion, value: metrics.cushion },
    { key: 'grip', label: labels.grip, value: metrics.grip },
    { key: 'breathability', label: labels.breathability, value: metrics.breathability },
    { key: 'stability', label: labels.stability, value: metrics.stability },
  ]

  const point = (idx: number, scale: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length
    return [
      Number((cx + Math.cos(angle) * radius * scale).toFixed(1)),
      Number((cy + Math.sin(angle) * radius * scale).toFixed(1)),
    ] as const
  }

  const rings = [0.25, 0.5, 0.75, 1]
    .map((s) => {
      const pts = axes.map((_, i) => point(i, s).join(',')).join(' ')
      return `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>`
    })
    .join('')

  const spokes = axes
    .map((_, i) => {
      const [x, y] = point(i, 1)
      return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>`
    })
    .join('')

  const dataCoords = axes.map((a, i) => point(i, Math.max(0.15, Math.min(1, a.value / 100))))
  const dataPoly = `<polygon points="${dataCoords.map(([x, y]) => `${x},${y}`).join(' ')}" fill="rgba(208,255,0,0.22)" stroke="#d0ff00" stroke-width="2" stroke-linejoin="round"/>`
  const dots = dataCoords
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#d0ff00" stroke="#0a0a0a" stroke-width="1.2"/>`)
    .join('')

  const labelNodes = axes
    .map((a, i) => {
      const [lx, ly] = point(i, 1.2)
      const anchor = Math.abs(lx - cx) < 10 ? 'middle' : lx > cx ? 'start' : 'end'
      const dy = ly < cy - 50 ? -4 : ly > cy + 50 ? 12 : 4
      return `<text x="${lx}" y="${(ly + dy).toFixed(1)}" text-anchor="${anchor}" fill="#d6d6d2" stroke="none" font-size="10" font-family="SFMono-Regular,Consolas,monospace" letter-spacing="0.06em">${a.label.toUpperCase()} ${a.value}</text>`
    })
    .join('')

  return `<svg class="radar-svg" viewBox="0 0 360 256" role="img" aria-label="Performance radar chart" xmlns="http://www.w3.org/2000/svg">${rings}${spokes}${dataPoly}${dots}${labelNodes}</svg>`
}
