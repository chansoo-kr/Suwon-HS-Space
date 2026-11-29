export type Bytes = Uint8Array<ArrayBuffer>

export type Asn1Node = {
  tag: number
  raw: Bytes
  value: Bytes
}

export const TAG = {
  boolean: 0x01,
  integer: 0x02,
  bitString: 0x03,
  octetString: 0x04,
  oid: 0x06,
  utcTime: 0x17,
  generalizedTime: 0x18,
  sequence: 0x30,
  set: 0x31,
} as const

export class Asn1Error extends Error {
  constructor(message: string) {
    super(message)
    this.name = "Asn1Error"
  }
}

export function readNode(data: Bytes, offset = 0): Asn1Node {
  if (offset + 2 > data.length) throw new Asn1Error("truncated header")
  const tag = data[offset]
  if ((tag & 0x1f) === 0x1f) throw new Asn1Error("multi-byte tag")

  let length = data[offset + 1]
  let headerLength = 2
  if (length & 0x80) {
    const count = length & 0x7f
    if (count === 0 || count > 4) throw new Asn1Error("unsupported length")
    if (offset + 2 + count > data.length)
      throw new Asn1Error("truncated length")
    length = 0
    for (let index = 0; index < count; index += 1) {
      length = length * 256 + data[offset + 2 + index]
    }
    headerLength += count
  }

  const end = offset + headerLength + length
  if (end > data.length) throw new Asn1Error("truncated value")
  return {
    tag,
    raw: data.subarray(offset, end),
    value: data.subarray(offset + headerLength, end),
  }
}

export function readChildren(node: Asn1Node): Array<Asn1Node> {
  const nodes: Array<Asn1Node> = []
  let offset = 0
  while (offset < node.value.length) {
    const child = readNode(node.value, offset)
    nodes.push(child)
    offset += child.raw.length
  }
  return nodes
}

export function expectTag(node: Asn1Node | undefined, tag: number): Asn1Node {
  if (!node || node.tag !== tag) {
    throw new Asn1Error(`expected tag 0x${tag.toString(16)}`)
  }
  return node
}

export function decodeOid(value: Bytes): string {
  if (value.length === 0) throw new Asn1Error("empty oid")
  const parts: Array<number> = []
  let current = 0
  for (const byte of value) {
    current = current * 128 + (byte & 0x7f)
    if ((byte & 0x80) === 0) {
      parts.push(current)
      current = 0
    }
  }
  const first = Math.min(Math.floor(parts[0] / 40), 2)
  return [first, parts[0] - first * 40, ...parts.slice(1)].join(".")
}

export function decodeInteger(value: Bytes): number {
  if (value.length === 0 || value.length > 6) {
    throw new Asn1Error("integer out of range")
  }
  let result = 0
  for (const byte of value) result = result * 256 + byte
  return result
}

export function encodeNode(tag: number, content: Bytes): Bytes {
  const lengthBytes: Array<number> = []
  if (content.length < 0x80) {
    lengthBytes.push(content.length)
  } else {
    let remaining = content.length
    const digits: Array<number> = []
    while (remaining > 0) {
      digits.unshift(remaining & 0xff)
      remaining = Math.floor(remaining / 256)
    }
    lengthBytes.push(0x80 | digits.length, ...digits)
  }
  const out = new Uint8Array(1 + lengthBytes.length + content.length)
  out[0] = tag
  out.set(lengthBytes, 1)
  out.set(content, 1 + lengthBytes.length)
  return out
}

export function concatBytes(...chunks: Array<Uint8Array>): Bytes {
  const out = new Uint8Array(
    chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  )
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  )
}

export function fromHex(hex: string): Bytes {
  const out = new Uint8Array(hex.length / 2)
  for (let index = 0; index < out.length; index += 1) {
    out[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16)
  }
  return out
}

export function toBase64(bytes: Uint8Array): string {
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function fromBase64(value: string): Bytes {
  const binary = atob(value)
  const out = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    out[index] = binary.charCodeAt(index)
  }
  return out
}
