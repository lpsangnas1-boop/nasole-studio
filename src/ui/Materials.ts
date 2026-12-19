import { products } from '../data/products'
import { reduced } from '../core/motion'
import { getLang, t } from '../core/i18n'
import { el, icon } from './dom'
import { click } from './Sound'

interface SampleSpec {
  name: string
  copy: string
  copyVi: string
  productIndex: number
}

const samples: readonly SampleSpec[] = [
  {
    name: 'Knit',
    copy: 'Interlocking yarn loops create the open mesh on the Velocity X forefoot.',
    copyVi: 'Các vòng sợi đan lồng nhau tạo nên bề mặt lưới mở thoáng khí trên mũi Velocity X.',
    productIndex: 0,
  },
  {
    name: 'EVA foam',
    copy: 'Tiny closed cells give the sculpted midsole a fine, matte grain.',
    copyVi: 'Các tế bào bọt kín siêu nhỏ tạo độ nhám mịn và độ đàn hồi ổn định cho đế giữa.',
    productIndex: 3,
  },
  {
    name: 'Carbon',
    copy: 'Alternating bundles form the twill pattern on the shank inside the sole.',
    copyVi: 'Các bó sợi đan chéo tạo vân twill đặc trưng cho tấm carbon nằm giữa lòng đế.',
    productIndex: 0,
  },
  {
    name: 'Rubber',
    copy: 'Deep diagonal channels separate the rubber lugs under Terrain.',
    copyVi: 'Các rãnh chéo sâu tách biệt khối gai cao su bám địa hình dưới đế Terrain.',
    productIndex: 4,
  },
]

function renderBase(i: number, w: number, h: number) {
  const off = document.createElement('canvas')
  off.width = w
  off.height = h
  const c = off.getContext('2d')
  if (!c) return off
  c.fillStyle = ['#13171a', '#deded2', '#111214', '#131313'][i]
  c.fillRect(0, 0, w, h)
  c.save()
  c.translate(w / 2, h / 2)
  c.rotate(-0.38)
  if (i === 0) {
    for (let y = -430; y < 450; y += 30)
      for (let x = -560; x < 560; x += 38) {
        const g = c.createLinearGradient(x - 15, y, x + 14, y + 4)
        for (const [t, col] of [
          [0, '#666868'],
          [0.25, '#faf9ec'],
          [0.6, '#8c8c86'],
          [0.94, '#deded2'],
        ] as const)
          g.addColorStop(t, col)
        c.strokeStyle = g
        c.lineWidth = 11
        c.beginPath()
        c.moveTo(x - 16, y - 14)
        c.bezierCurveTo(x - 10, y + 32, x + 11, y + 32, x + 16, y - 14)
        c.stroke()
      }
  } else if (i === 2 || i === 3) {
    const d = i === 2 ? 33 : 88
    for (let x = -8 * d - 500; x < 650; x += d)
      for (let y = -600; y < 660; y += d) {
        c.save()
        c.translate(x, y)
        if (i === 2 && (x - y) % (4 * d) < 2 * d) c.rotate(Math.PI / 2)
        const g = c.createLinearGradient(-d * 0.46, 0, d * 0.46, 0)
        g.addColorStop(0, '#18191b')
        g.addColorStop(i === 2 ? 0.5 : 0.13, i === 2 ? '#62676b' : '#535456')
        g.addColorStop(1, '#212325')
        c.fillStyle = g
        c.fillRect(-d * 0.46, -d * 0.49, d * 0.92, d * 0.98)
        c.fillStyle = '#09090944'
        for (let t = -d * 0.46; t < d * 0.46; t += 3) c.fillRect(t, -d * 0.5, 1, d)
        c.restore()
      }
  }
  c.restore()
  let seed = 25
  for (let n = 0; n < 42000; n++) {
    seed = (seed * 16807) % 2147483647
    const x = seed % w
    seed = (seed * 16807) % 2147483647
    const y = seed % h
    c.fillStyle = n % 2 ? '#00000020' : '#ffffff37'
    if (i === 1) {
      c.beginPath()
      c.arc(x, y, (seed % 25) * 0.11, 0, Math.PI * 2)
      c.fill()
    } else c.fillRect(x, y, 1, 1)
  }
  const gloss = c.createLinearGradient(0, 0, w, h)
  gloss.addColorStop(0, '#00000066')
  gloss.addColorStop(0.4, '#ffffff11')
  gloss.addColorStop(1, '#000000b0')
  c.fillStyle = gloss
  c.fillRect(0, 0, w, h)
  return off
}

export function materialStudio(openProduct?: (index: number) => void) {
  const canvas = el<HTMLCanvasElement>('sample'),
    c = canvas.getContext('2d')
  const controls = el('textures')
  const link = document.getElementById('sample-link') as HTMLButtonElement | null
  const cache: (HTMLCanvasElement | undefined)[] = samples.map(() => undefined)
  let drawn = false
  let active = 0
  let pointer: { x: number; y: number } | undefined

  function draw() {
    if (!c) return
    const w = canvas.width,
      h = canvas.height
    const base = (cache[active] ??= renderBase(active, w, h))
    c.clearRect(0, 0, w, h)
    c.drawImage(base, 0, 0)
    if (!pointer || reduced.matches) return
    const { x, y } = pointer
    const sheen = c.createRadialGradient(x, y, 8, x, y, Math.max(w, h) * 0.45)
    sheen.addColorStop(0, active === 1 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.16)')
    sheen.addColorStop(0.55, 'rgba(255,255,255,0.03)')
    sheen.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = sheen
    c.fillRect(0, 0, w, h)

    const zoom = 2.4
    const r = Math.min(w, h) * 0.22
    const cx = Math.min(w - r - 10, Math.max(r + 10, x))
    const cy = Math.min(h - r - 10, Math.max(r + 10, y))
    c.save()
    c.beginPath()
    c.arc(cx, cy, r, 0, Math.PI * 2)
    c.clip()
    const sw = (r * 2) / zoom
    const sh = (r * 2) / zoom
    c.drawImage(base, x - sw / 2, y - sh / 2, sw, sh, cx - r, cy - r, r * 2, r * 2)
    const lens = c.createRadialGradient(cx - r * 0.25, cy - r * 0.25, 4, cx, cy, r)
    lens.addColorStop(0, 'rgba(255,255,255,0.14)')
    lens.addColorStop(0.75, 'rgba(255,255,255,0)')
    lens.addColorStop(1, 'rgba(0,0,0,0.45)')
    c.fillStyle = lens
    c.fillRect(cx - r, cy - r, r * 2, r * 2)
    c.restore()

    c.save()
    c.strokeStyle = 'rgba(237,237,232,0.85)'
    c.lineWidth = 2
    c.beginPath()
    c.arc(cx, cy, r, 0, Math.PI * 2)
    c.stroke()
    c.strokeStyle = '#d0ff00'
    c.lineWidth = 2
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      c.beginPath()
      c.moveTo(cx + dx * (r - 8), cy + dy * (r - 8))
      c.lineTo(cx + dx * (r + 5), cy + dy * (r + 5))
      c.stroke()
    }
    c.beginPath()
    c.moveTo(cx - 7, cy)
    c.lineTo(cx + 7, cy)
    c.moveTo(cx, cy - 7)
    c.lineTo(cx, cy + 7)
    c.stroke()
    const tagY = cy + r + 20 < h - 8 ? cy + r + 20 : cy - r - 10
    c.font = '600 13px monospace'
    c.textAlign = 'center'
    c.fillStyle = '#0a0a0ad8'
    c.fillRect(cx - 56, tagY - 13, 112, 18)
    c.fillStyle = '#d0ff00'
    c.fillText('2.4× MICRO', cx, tagY)
    c.restore()
  }

  function show(i: number) {
    active = i
    drawn = true
    const spec = samples[i]
    el('sample-info').textContent = getLang() === 'vi' ? spec.copyVi : spec.copy
    canvas.ariaLabel = spec.name + ' surface detail. Move pointer to magnify.'
    Array.from(controls.children).forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)))
    if (link) {
      const target = products[spec.productIndex]
      link.innerHTML = `${t('inspectWord')} ${target.name} ${icon('diag')}`
      link.onclick = () => {
        click(510)
        openProduct?.(spec.productIndex)
      }
    }
    draw()
  }

  canvas.addEventListener('pointermove', (e) => {
    if (reduced.matches) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    pointer = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    }
    draw()
  })
  canvas.addEventListener('pointerleave', () => {
    if (!pointer) return
    pointer = undefined
    draw()
  })

  samples.forEach(({ name }, i) => {
    const b = document.createElement('button')
    b.textContent = name
    b.onclick = () => {
      show(i)
      click()
    }
    controls.append(b)
  })
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer.disconnect()
      if (!drawn) show(0)
    },
    { rootMargin: '500px' },
  )
  observer.observe(canvas)
  return {
    refresh() {
      if (drawn) show(active)
    },
  }
}
