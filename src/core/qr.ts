// Zero-dependency ISO/IEC 18004 Byte-mode QR Code encoder (Versions 1–6, ECC-L).
// Supports up to 134 UTF-8 bytes — ideal for offline showroom & AR links.

interface VersionSpec {
  version: number
  dataCodewords: number
  ecPerBlock: number
  blocks: number
  align: readonly number[]
}

const VERSIONS: readonly VersionSpec[] = [
  { version: 1, dataCodewords: 19, ecPerBlock: 7, blocks: 1, align: [] },
  { version: 2, dataCodewords: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { version: 3, dataCodewords: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { version: 4, dataCodewords: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { version: 5, dataCodewords: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { version: 6, dataCodewords: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] },
]

// Galois Field GF(256) with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
}

const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]])

function rsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1)
    const factor = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], factor)
    }
    poly = next
  }
  return poly
}

function rsRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGenerator(ecLen)
  const rem = new Uint8Array(ecLen)
  for (const byte of data) {
    const factor = byte ^ rem[0]
    rem.copyWithin(0, 1)
    rem[ecLen - 1] = 0
    for (let i = 0; i < ecLen; i++) rem[i] ^= gfMul(gen[i + 1], factor)
  }
  return rem
}

function formatBits(mask: number): number {
  // ECC Level L = 01 (2 bits) + 3-bit mask
  const data = (0b01 << 3) | mask
  let rem = data << 10
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10)
  }
  return ((data << 10) | rem) ^ 0x5412
}

const maskFns: readonly ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
]

function buildCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const bits: number[] = []
  const push = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1)
  }
  push(0b0100, 4) // Byte mode indicator
  push(bytes.length, 8) // Character count (V1-V9 byte mode uses 8 bits)
  for (const b of bytes) push(b, 8)
  const totalBits = spec.dataCodewords * 8
  push(0, Math.min(4, totalBits - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)
  const data = new Uint8Array(spec.dataCodewords)
  for (let i = 0; i < bits.length / 8; i++) {
    let v = 0
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b]
    data[i] = v
  }
  const pads = [0xec, 0x11]
  for (let i = bits.length / 8, p = 0; i < spec.dataCodewords; i++, p++) data[i] = pads[p % 2]

  const blockLen = spec.dataCodewords / spec.blocks
  const dataBlocks: Uint8Array[] = []
  const ecBlocks: Uint8Array[] = []
  for (let b = 0; b < spec.blocks; b++) {
    const slice = data.subarray(b * blockLen, (b + 1) * blockLen)
    dataBlocks.push(slice)
    ecBlocks.push(rsRemainder(slice, spec.ecPerBlock))
  }
  const out = new Uint8Array(spec.dataCodewords + spec.blocks * spec.ecPerBlock)
  let k = 0
  for (let i = 0; i < blockLen; i++) for (const blk of dataBlocks) out[k++] = blk[i]
  for (let i = 0; i < spec.ecPerBlock; i++) for (const blk of ecBlocks) out[k++] = blk[i]
  return out
}

function penalty(grid: boolean[][]): number {
  const n = grid.length
  let score = 0
  for (let r = 0; r < n; r++) {
    let runH = 1,
      runV = 1
    for (let c = 1; c < n; c++) {
      if (grid[r][c] === grid[r][c - 1]) runH++
      else {
        if (runH >= 5) score += runH - 2
        runH = 1
      }
      if (grid[c][r] === grid[c - 1][r]) runV++
      else {
        if (runV >= 5) score += runV - 2
        runV = 1
      }
    }
    if (runH >= 5) score += runH - 2
    if (runV >= 5) score += runV - 2
  }
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r][c]
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3
    }
  }
  return score
}

export function encodeQR(text: string): { size: number; modules: boolean[][] } {
  if (!text) throw Error('QR input cannot be empty')
  const bytes = new TextEncoder().encode(text)
  const spec = VERSIONS.find((v) => bytes.length <= v.dataCodewords - 2)
  if (!spec) throw Error('QR payload exceeds version 6 capacity')

  const n = 21 + 4 * (spec.version - 1)
  const modules = Array.from({ length: n }, () => Array<boolean>(n).fill(false))
  const reserved = Array.from({ length: n }, () => Array<boolean>(n).fill(false))

  const set = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return
    modules[r][c] = dark
    reserved[r][c] = true
  }

  // Finder patterns + separators
  for (const [fr, fc] of [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ]) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const border = dr === 0 || dr === 6 || dc === 0 || dc === 6
        const core = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
        set(fr + dr, fc + dc, inside && (border || core))
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    if (!reserved[6][i]) set(6, i, i % 2 === 0)
    if (!reserved[i][6]) set(i, 6, i % 2 === 0)
  }

  // Alignment patterns
  for (const r of spec.align) {
    for (const c of spec.align) {
      if (reserved[r][c]) continue
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc))
          set(r + dr, c + dc, dist === 0 || dist === 2)
        }
      }
    }
  }

  // Reserve format info cells & dark module
  for (let i = 0; i <= 8; i++) {
    if (!reserved[8][i]) set(8, i, false)
    if (!reserved[i][8]) set(i, 8, false)
  }
  for (let i = n - 8; i < n; i++) {
    if (!reserved[8][i]) set(8, i, false)
    if (!reserved[i][8]) set(i, 8, false)
  }
  set(4 * spec.version + 9, 8, true)

  // Place codewords zig-zag right-to-left
  const stream = buildCodewords(bytes, spec)
  let bitIndex = 0
  let up = true
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--
    for (let step = 0; step < n; step++) {
      const row = up ? n - 1 - step : step
      for (const dc of [0, -1]) {
        const c = col + dc
        if (reserved[row][c]) continue
        const byteIdx = bitIndex >> 3
        const bit = byteIdx < stream.length ? ((stream[byteIdx] >> (7 - (bitIndex & 7))) & 1) === 1 : false
        modules[row][c] = bit
        bitIndex++
      }
    }
    up = !up
  }

  const writeFormat = (grid: boolean[][], mask: number) => {
    const bits = formatBits(mask)
    for (let i = 0; i < 15; i++) {
      const dark = ((bits >> i) & 1) === 1
      // First copy around top-left
      if (i < 6) grid[i][8] = dark
      else if (i < 8) grid[i + 1][8] = dark
      else grid[n - 15 + i][8] = dark
      // Second copy around top-right and bottom-left
      if (i < 8) grid[8][n - 1 - i] = dark
      else if (i < 9) grid[8][15 - i] = dark
      else grid[8][14 - i] = dark
    }
  }

  let bestMask = 0
  let bestScore = Infinity
  let bestGrid = modules
  for (let m = 0; m < 8; m++) {
    const candidate = modules.map((row, r) =>
      row.map((val, c) => (reserved[r][c] ? val : val !== maskFns[m](r, c))),
    )
    writeFormat(candidate, m)
    const score = penalty(candidate)
    if (score < bestScore) {
      bestScore = score
      bestMask = m
      bestGrid = candidate
    }
  }
  void bestMask
  return { size: n, modules: bestGrid }
}

export function qrSvg(text: string, label = 'QR code'): string {
  const { size, modules } = encodeQR(text)
  const quiet = 4
  const dim = size + quiet * 2
  const paths: string[] = []
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) paths.push(`M${c + quiet},${r + quiet}h1v1h-1z`)
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#f4f5f0"/><path d="${paths.join('')}" fill="#0a0a0a"/></svg>`
}
