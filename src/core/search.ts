import { money, products, type Slot } from '../data/products.ts'
import { studioBuilds } from '../data/builds.ts'
import type { SavedBuild } from '../commerce/BuildsStore.ts'
import { available } from '../commerce/CartStore.ts'
import { productCopy, type Lang } from './i18n.ts'

export type SearchGroup = 'products' | 'builds' | 'commands' | 'sections'

export type SearchAction =
  | { kind: 'shoe'; index: number; variant?: number; size?: number; custom?: Record<Slot, string> }
  | { kind: 'section'; id: string }
  | { kind: 'studio'; mode: 'dark' | 'daylight' | 'xray' | 'clay' }
  | {
      kind: 'command'
      cmd:
        | 'explode'
        | 'ar'
        | 'compare'
        | 'cart'
        | 'lang'
        | 'sound'
        | 'replay'
        | 'spin'
        | 'flex'
        | 'stats'
        | 'quality'
    }

export interface SearchResult {
  id: string
  group: SearchGroup
  title: string
  subtitle: string
  badge: string
  action: SearchAction
  score: number
}

export function normalizeQuery(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s.#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function matchScore(haystack: string, tokens: string[], raw: string): number {
  if (!tokens.length) return 10
  const norm = normalizeQuery(haystack)
  let total = 0
  if (norm.startsWith(raw)) total += 60
  else if (norm.includes(raw)) total += 35
  for (const tok of tokens) {
    if (!norm.includes(tok)) return 0
    total += norm.startsWith(tok) ? 18 : 10
  }
  return total
}

export function searchPalette(
  query: string,
  lang: Lang,
  savedBuilds: readonly SavedBuild[] = [],
): SearchResult[] {
  const raw = normalizeQuery(query)
  const tokens = raw ? raw.split(' ') : []
  const out: SearchResult[] = []

  // Detect explicit EU size search like "42" or "eu 42"
  const sizeMatch = raw.match(/^(?:eu\s*)?(3[7-9]|4[0-6])$/)
  const queriedEu = sizeMatch ? Number(sizeMatch[1]) : 0

  for (const [index, p] of products.entries()) {
    const copy = productCopy(p, lang)
    if (queriedEu) {
      const variantIdx = p.colorways.findIndex((_, v) => available(p, v, queriedEu))
      if (variantIdx >= 0) {
        out.push({
          id: `size-${p.id}-${queriedEu}`,
          group: 'products',
          title: `${p.name} · EU ${queriedEu}`,
          subtitle: `${p.colorways[variantIdx].name} · ${copy.category} · ${money(p.price)}`,
          badge: `EU ${queriedEu}`,
          action: { kind: 'shoe', index, variant: variantIdx, size: queriedEu },
          score: 95,
        })
      }
      continue
    }

    const baseHay = `${p.name} ${p.slug} ${p.category} ${p.description} ${copy.category} ${copy.description} ${p.weight}g ${p.profile}`
    const baseScore = matchScore(baseHay, tokens, raw)
    if (baseScore > 0) {
      out.push({
        id: `shoe-${p.id}`,
        group: 'products',
        title: p.name,
        subtitle: `${copy.category} · ${p.weight} g · ${money(p.price)}`,
        badge: lang === 'vi' ? '3D' : '3D',
        action: { kind: 'shoe', index },
        score: baseScore + 20,
      })
    }

    if (raw.length >= 2) {
      for (const [vIdx, cw] of p.colorways.entries()) {
        const cwScore = matchScore(`${p.name} ${cw.name} ${copy.category}`, tokens, raw)
        if (cwScore > baseScore) {
          out.push({
            id: `cw-${p.id}-${vIdx}`,
            group: 'products',
            title: `${p.name} — ${cw.name}`,
            subtitle: `${copy.category} · ${money(p.price)}`,
            badge: cw.name,
            action: { kind: 'shoe', index, variant: vIdx },
            score: cwScore + 15,
          })
        }
      }
    }
  }

  for (const b of savedBuilds) {
    const pIdx = products.findIndex((p) => p.id === b.productId)
    if (pIdx < 0) continue
    const p = products[pIdx]
    const sc = matchScore(`${b.name} ${p.name} custom build bespoke my build`, tokens, raw)
    if (sc > 0) {
      out.push({
        id: `saved-build-${b.id}`,
        group: 'builds',
        title: b.name,
        subtitle: `${p.name} · ${lang === 'vi' ? 'Bản phối của bạn' : 'Saved Bespoke Build'}`,
        badge: 'MY BUILD',
        action: { kind: 'shoe', index: pIdx, custom: b.palette },
        score: sc + 16,
      })
    }
  }

  for (const sb of studioBuilds) {
    const pIdx = products.findIndex((p) => p.id === sb.productId)
    if (pIdx < 0) continue
    const p = products[pIdx]
    const title = lang === 'vi' ? sb.titleVi : sb.titleEn
    const note = lang === 'vi' ? sb.noteVi : sb.noteEn
    const sc = matchScore(`${title} ${sb.tag} ${note} ${p.name} studio build bespoke`, tokens, raw)
    if (sc > 0 && (raw || studioBuilds.indexOf(sb) < 2)) {
      out.push({
        id: `studio-build-${sb.id}`,
        group: 'builds',
        title,
        subtitle: `${p.name} · ${sb.tag}`,
        badge: 'STUDIO',
        action: { kind: 'shoe', index: pIdx, custom: sb.palette },
        score: sc + 8,
      })
    }
  }

  const commands: readonly {
    id: string
    titleEn: string
    titleVi: string
    subEn: string
    subVi: string
    badge: string
    keywords: string
    action: SearchAction
  }[] = [
    {
      id: 'cmd-xray',
      titleEn: 'X-Ray Blueprint Cutaway',
      titleVi: 'Chế độ X-Ray xuyên thấu lõi Carbon',
      subEn: 'Reveal internal Carbon Shank & Acid Lime Core',
      subVi: 'Hiển thị tấm Carbon Shank & lõi Acid Lime bên trong',
      badge: 'KEY X',
      keywords: 'xray x-ray blueprint carbon shank cutaway inside xuyen thau',
      action: { kind: 'studio', mode: 'xray' },
    },
    {
      id: 'cmd-daylight',
      titleEn: 'Daylight Cyclorama Studio',
      titleVi: 'Phòng sáng Daylight Studio',
      subEn: 'Switch 3D inspector to high-contrast bright lighting',
      subVi: 'Chuyển Inspector 3D sang nền studio sáng',
      badge: 'KEY L',
      keywords: 'daylight light bright white studio sang',
      action: { kind: 'studio', mode: 'daylight' },
    },
    {
      id: 'cmd-dark',
      titleEn: 'Dark Studio Lighting',
      titleVi: 'Phòng tối Dark Studio',
      subEn: 'Restore signature dark editorial lighting',
      subVi: 'Quay lại ánh sáng studio tối mặc định',
      badge: 'KEY L',
      keywords: 'dark studio night toi',
      action: { kind: 'studio', mode: 'dark' },
    },
    {
      id: 'cmd-clay',
      titleEn: 'Clay Sculpt Studio Mode',
      titleVi: 'Chế độ Đất sét soi phom 3D (Clay)',
      subEn: 'Matte neutral clay finish to inspect pure shoe last geometry',
      subVi: 'Phủ vật liệu đất sét mờ để soi thuần đường nét phom giày',
      badge: 'KEY C',
      keywords: 'clay sculpt matte model last dat set soi phom',
      action: { kind: 'studio', mode: 'clay' },
    },
    {
      id: 'cmd-spin',
      titleEn: 'Auto-Turntable Spin 360°',
      titleVi: 'Tự xoay trưng bày 360° (Turntable)',
      subEn: 'Continuous smooth 360° rotation inside Inspector',
      subVi: 'Xoay mượt tự động quanh trục dọc trong Inspector',
      badge: 'KEY T',
      keywords: 'spin turntable rotate 360 auto xoay tron',
      action: { kind: 'command', cmd: 'spin' },
    },
    {
      id: 'cmd-flex',
      titleEn: 'Stride & Flex Simulation',
      titleVi: 'Mô phỏng bước chạy & nhún đế 3D (Flex)',
      subEn: 'Visualize EVA midsole compression and carbon recoil live',
      subVi: 'Mô phỏng nhịp đáp gót, nén đệm EVA và bật lực carbon',
      badge: 'KEY F',
      keywords: 'flex stride bounce cushion simulation nhun de chay',
      action: { kind: 'command', cmd: 'flex' },
    },
    {
      id: 'cmd-stats',
      titleEn: 'Toggle 3D Performance HUD',
      titleVi: 'Bật / Tắt thông số hiệu năng 3D (FPS)',
      subEn: 'Inspect live FPS, draw calls, triangles, DPR & shadow state',
      subVi: 'Xem trực tiếp FPS, draw calls, số tam giác và DPR',
      badge: 'HUD',
      keywords: 'stats fps performance telemetry dpr triangles thong so',
      action: { kind: 'command', cmd: 'stats' },
    },
    {
      id: 'cmd-quality',
      titleEn: 'Cycle 3D Quality Tier (Auto / Ultra / Eco)',
      titleVi: 'Đổi mức đồ họa 3D (Tự động / Siêu nét / Tiết kiệm)',
      subEn: 'Balance Retina 2.0× DPR + soft shadows vs battery life',
      subVi: 'Cân bằng giữa độ nét 2.0× DPR + bóng mềm hoặc tiết kiệm pin',
      badge: '3D',
      keywords: 'quality ultra eco auto dpr shadow chat luong do hoa',
      action: { kind: 'command', cmd: 'quality' },
    },
    {
      id: 'cmd-ar',
      titleEn: 'View in AR & Download GLB',
      titleVi: 'Xem thử AR & Tải tệp 3D (.glb)',
      subEn: 'Open QR code preview and mobile AR launcher',
      subVi: 'Mở mã QR xem trên điện thoại và tải file .glb',
      badge: 'AR',
      keywords: 'ar augmented reality qr glb mobile 3d thuc te tang cuong',
      action: { kind: 'command', cmd: 'ar' },
    },
    {
      id: 'cmd-explode',
      titleEn: 'Exploded 6-Layer View',
      titleVi: 'Tách rời 6 lớp cấu tạo 3D',
      subEn: 'Separate upper, insole, shank, core, midsole & outsole',
      subVi: 'Tách rời thân, lót, tấm carbon, lõi đệm và đế ngoài',
      badge: 'LAYERS',
      keywords: 'explode exploded layers carbon foam eva rubber tach lop cau tao',
      action: { kind: 'command', cmd: 'explode' },
    },
    {
      id: 'cmd-compare',
      titleEn: 'Compare Two Models Side-by-Side',
      titleVi: 'So sánh song song 2 mẫu giày',
      subEn: 'Compare weight, layers, sizing & colorways',
      subVi: 'So sánh trọng lượng, số lớp, cỡ giày & phối màu',
      badge: 'COMPARE',
      keywords: 'compare vs versus weight so sanh',
      action: { kind: 'command', cmd: 'compare' },
    },
    {
      id: 'cmd-lang',
      titleEn: 'Switch Language (EN ↔ Tiếng Việt)',
      titleVi: 'Đổi ngôn ngữ (Tiếng Việt ↔ EN)',
      subEn: 'Toggle live bilingual interface without reload',
      subVi: 'Chuyển đổi song ngữ tức thì không tải lại trang',
      badge: 'EN/VI',
      keywords: 'language lang vietnamese tieng viet english ngon ngu vi en',
      action: { kind: 'command', cmd: 'lang' },
    },
    {
      id: 'cmd-cart',
      titleEn: 'Open Cart, Saved, Builds & Orders',
      titleVi: 'Mở Giỏ hàng, Đã lưu, Bản phối & Đơn hàng',
      subEn: 'Apply promo NASOLE10 / STUDIO20 or view receipts',
      subVi: 'Dùng mã NASOLE10 / STUDIO20 hoặc xem lại phiếu đơn',
      badge: 'DRAWER',
      keywords: 'cart bag checkout promo nasole10 sole10 studio20 orders saved gio hang thanh toan',
      action: { kind: 'command', cmd: 'cart' },
    },
    {
      id: 'cmd-sound',
      titleEn: 'Toggle Tactile Studio Sound',
      titleVi: 'Bật / Tắt âm thanh tương tác',
      subEn: 'Mechanical detents and chord feedback',
      subVi: 'Âm thanh cơ khí khi xoay và chọn cỡ giày',
      badge: 'AUDIO',
      keywords: 'sound audio mute am thanh',
      action: { kind: 'command', cmd: 'sound' },
    },
    {
      id: 'cmd-replay',
      titleEn: 'Replay 3D Assembly Intro',
      titleVi: 'Phát lại Intro lắp ráp 3D',
      subEn: 'Watch the 6-layer opening sequence again',
      subVi: 'Xem lại màn lắp ráp 6 lớp mở màn showroom',
      badge: 'INTRO',
      keywords: 'replay intro animation assembly mo man',
      action: { kind: 'command', cmd: 'replay' },
    },
  ]

  for (const c of commands) {
    const title = lang === 'vi' ? c.titleVi : c.titleEn
    const sub = lang === 'vi' ? c.subVi : c.subEn
    const sc = matchScore(`${c.titleEn} ${c.titleVi} ${c.keywords}`, tokens, raw)
    if (sc > 0 && (raw || ['cmd-xray', 'cmd-ar', 'cmd-lang', 'cmd-compare'].includes(c.id))) {
      out.push({
        id: c.id,
        group: 'commands',
        title,
        subtitle: sub,
        badge: c.badge,
        action: c.action,
        score: sc + 12,
      })
    }
  }

  const sections: readonly {
    id: string
    sectionId: string
    titleEn: string
    titleVi: string
    subEn: string
    subVi: string
    keywords: string
  }[] = [
    {
      id: 'sec-quiz',
      sectionId: 'fit-finder',
      titleEn: 'Fit Finder Quiz & Radar',
      titleVi: 'Trắc nghiệm Fit Finder & Biểu đồ Radar',
      subEn: '4-step matching advisor with 5-axis performance radar',
      subVi: 'Tư vấn chọn giày 4 bước kèm biểu đồ 5 chỉ số',
      keywords: 'fit finder quiz match radar size recommend tu van chon giay',
    },
    {
      id: 'sec-builds',
      sectionId: 'builds',
      titleEn: 'Studio Builds Gallery',
      titleVi: 'Thư viện Bản phối Bespoke Studio',
      subEn: 'One-click curated and personal custom colorways',
      subVi: 'Nạp nhanh bản phối màu độc quyền vào 3D Inspector',
      keywords: 'builds gallery bespoke custom colorway ban phoi thu vien',
    },
    {
      id: 'sec-drops',
      sectionId: 'drops',
      titleEn: 'Limited Drops & Lookbook',
      titleVi: 'Lịch Mở bán Drops & Lookbook',
      subEn: 'Live launch countdown, Notify me & styling lookbook',
      subVi: 'Đếm ngược bản giới hạn, đăng ký thông báo & lookbook',
      keywords: 'drops countdown neon proto lookbook notify mo ban gioi han',
    },
    {
      id: 'sec-care',
      sectionId: 'care',
      titleEn: 'Journal, Material Care & FAQ',
      titleVi: 'Bảo quản Vật liệu, Chính sách & FAQ',
      subEn: 'Knit, EVA, Carbon & Rubber cleaning guides + FAQ',
      subVi: 'Hướng dẫn vệ sinh 4 vật liệu, đổi size & hỏi đáp',
      keywords: 'journal care wash clean knit eva carbon rubber faq warranty policy bao quan ve sinh hoi dap',
    },
    {
      id: 'sec-collection',
      sectionId: 'collection',
      titleEn: 'Full Collection & Filters',
      titleVi: 'Toàn bộ Bộ sưu tập & Bộ lọc',
      subEn: 'Filter by category, EU size in stock & sort',
      subVi: 'Lọc theo dòng giày, cỡ EU còn hàng và sắp xếp',
      keywords: 'collection catalog filter bo suu tap',
    },
    {
      id: 'sec-about',
      sectionId: 'about',
      titleEn: 'Studio Materials & 2.4× Loupe',
      titleVi: 'Vật liệu Studio & Kính lúp 2.4×',
      subEn: 'Inspect procedural knit, EVA, carbon twill & rubber',
      subVi: 'Soi cận cảnh 4 chất liệu giày bằng kính lúp 2.4×',
      keywords: 'about materials loupe knit eva carbon rubber vat lieu kinh lup',
    },
  ]

  for (const s of sections) {
    const title = lang === 'vi' ? s.titleVi : s.titleEn
    const sub = lang === 'vi' ? s.subVi : s.subEn
    const sc = matchScore(`${s.titleEn} ${s.titleVi} ${s.keywords}`, tokens, raw)
    if (sc > 0 && (raw || ['sec-quiz', 'sec-builds', 'sec-drops', 'sec-care'].includes(s.id))) {
      out.push({
        id: s.id,
        group: 'sections',
        title,
        subtitle: sub,
        badge: 'TAB',
        action: { kind: 'section', id: s.sectionId },
        score: sc + 6,
      })
    }
  }

  return out.sort((a, b) => b.score - a.score).slice(0, 12)
}
