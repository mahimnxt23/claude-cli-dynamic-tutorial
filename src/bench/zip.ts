// A minimal ZIP writer (stored, not compressed). Enough for a handful of text files.

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n })
const crc = (b: Uint8Array) => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255]! ^ (c >>> 8); return ~c >>> 0 }

export function zip(files: { path: string; text: string }[]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder()
  const parts: Uint8Array[] = [], index: Uint8Array[] = []
  let at = 0
  for (const f of files) {
    const name = enc.encode(f.path), body = enc.encode(f.text)
    const head = new DataView(new ArrayBuffer(26))
    // Version 2.0, UTF-8 names, stored, fixed date 2026-01-01.
    ;[20, 0x800, 0, 0, 0x5c21].forEach((v, i) => head.setUint16(i * 2, v, true))
    ;[crc(body), body.length, body.length].forEach((v, i) => head.setUint32(10 + i * 4, v, true))
    head.setUint16(22, name.length, true)
    const shared = new Uint8Array(head.buffer)
    const local = new Uint8Array([0x50, 0x4b, 3, 4, ...shared, ...name])
    const tail = new DataView(new ArrayBuffer(14))
    tail.setUint32(10, at, true)
    index.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, ...shared, ...new Uint8Array(tail.buffer), ...name]))
    parts.push(local, body)
    at += local.length + body.length
  }
  const size = index.reduce((n, x) => n + x.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true); end.setUint16(10, files.length, true)
  end.setUint32(12, size, true); end.setUint32(16, at, true)
  const out = new Uint8Array(at + size + 22)
  let pos = 0
  for (const p of [...parts, ...index, new Uint8Array(end.buffer)]) { out.set(p, pos); pos += p.length }
  return out
}
