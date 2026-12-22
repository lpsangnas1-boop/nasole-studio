// USDZ is a plain ZIP: nothing compressed, the USD layer first, and every file on a 64-byte boundary.
import { crc32 } from 'node:zlib'

export function packUsdz(entries) {
  const chunks = []
  const directory = []
  let offset = 0
  for (const [name, data] of entries) {
    const file = Buffer.from(name)
    const start = offset + 30 + file.length
    // An extra field needs four bytes for its own header.
    const pad = 4 + ((64 - ((start + 4) % 64)) % 64)
    const extra = Buffer.alloc(pad)
    extra.writeUInt16LE(0x1986, 0)
    extra.writeUInt16LE(pad - 4, 2)
    const fields = Buffer.alloc(26)
    fields.writeUInt16LE(20, 0) // version
    fields.writeUInt16LE(0x21, 8) // 1980-01-01, so equal input gives equal files
    fields.writeUInt32LE(crc32(data), 10)
    fields.writeUInt32LE(data.length, 14)
    fields.writeUInt32LE(data.length, 18)
    fields.writeUInt16LE(file.length, 22)
    fields.writeUInt16LE(pad, 24)
    chunks.push(Buffer.from('PK\x03\x04', 'latin1'), fields, file, extra, data)
    const central = Buffer.alloc(46)
    central.write('PK\x01\x02', 'latin1')
    central.writeUInt16LE(20, 4)
    fields.copy(central, 6, 0, 24)
    central.writeUInt32LE(offset, 42)
    directory.push(central, file)
    offset = start + pad + data.length
  }
  const size = directory.reduce((sum, d) => sum + d.length, 0)
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(size, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...chunks, ...directory, end])
}

/** List the files of a USDZ, checking the rules that Quick Look depends on. */
export function readUsdz(buffer) {
  const files = new Map()
  let at = 0
  while (buffer.readUInt32LE(at) === 0x04034b50) {
    if (buffer.readUInt16LE(at + 8)) throw Error('Compressed file in USDZ')
    const [crc, size] = [buffer.readUInt32LE(at + 14), buffer.readUInt32LE(at + 18)]
    const nameEnd = at + 30 + buffer.readUInt16LE(at + 26)
    const name = buffer.toString('utf8', at + 30, nameEnd)
    const start = nameEnd + buffer.readUInt16LE(at + 28)
    if (start % 64) throw Error(name + ' is not aligned to 64 bytes')
    const data = buffer.subarray(start, start + size)
    if (crc32(data) !== crc) throw Error(name + ' has a wrong checksum')
    files.set(name, data)
    at = start + size
  }
  if (!/\.usd[ac]?$/.test([...files.keys()][0] ?? '')) throw Error('USDZ must start with its USD layer')
  return files
}
