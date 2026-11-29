import { fromHex } from "../asn1"
import type { Bytes } from "../asn1"

const BLOCK_SIZE = 16
const ROUNDS = 16

const S0 = fromHex(
  "a985d6d3541dac255d43181e51fcca632844209de0e2c817a58f037bbb13d2ee708c3fa832ddf674ec950b575c5bbd01241c739810ccf2d92ce772839bd186c96050a3eb0db69e4fb75ac678a612afd561c3b441527d8d081f9900190453f7e1fd762f27b08b0eaba26e934d697c090abfeff3c58714fe64de2e4b1a06216b6602f5928a0cb37ed07a4796e52680addfa13037ae36152238f4a7454c81e9849735cbce3c7111c78975fbdaf8945982c4ff493967c0cfd7b80f8e4223916cdba434f148c26f3d2d40be3ebcc1aaba4e553bdc687f9cd84a5677a0ed46b52b65fae3b9b19f5ef9e6b231ea6d5fe4f0cd88163a58d462290733e81b0579906a2a9a"
)

const S1 = fromHex(
  "38e82da6cfdeb3b8af6055c7446f6b5bc36233b529a0e2a7d39111061cbc364bef886ca817c416f4c245e1d63f3d8e98284ef63ea5f90ddfd82b667a272ff17242d441c07367ac8bf7ad801fca2caa34d20beee95d9418f857ae08c513cd86b9ff7dc131f58a6ab1d120d7022204687107db9d9961bee659dd5190dc9aa3abd0810f471ae3ec8dbf967b5ca2a163234dc89e9c3a0c2eba6e9f5af292f34978cc15fb70757f351003646dc674d5b4ea097619fe4012e0bd05fa01f02a5ea956438514899bb0e5487997fc1e82218c1b5f7754b21d254f0046ed5852eb7edac9fd3095653cb6e4bb7c0e5039263284699337e724a4cb530a87d94c838fce3b4ab7"
)

const KC = [
  0x9e3779b9, 0x3c6ef373, 0x78dde6e6, 0xf1bbcdcc, 0xe3779b99, 0xc6ef3733,
  0x8dde6e67, 0x1bbcdccf, 0x3779b99e, 0x6ef3733c, 0xdde6e678, 0xbbcdccf1,
  0x779b99e3, 0xef3733c6, 0xde6e678d, 0xbcdccf1b,
]

function g(x: number) {
  const y0 = S0[x & 0xff]
  const y1 = S1[(x >>> 8) & 0xff]
  const y2 = S0[(x >>> 16) & 0xff]
  const y3 = S1[(x >>> 24) & 0xff]
  const z0 = (y0 & 0xfc) ^ (y1 & 0xf3) ^ (y2 & 0xcf) ^ (y3 & 0x3f)
  const z1 = (y0 & 0xf3) ^ (y1 & 0xcf) ^ (y2 & 0x3f) ^ (y3 & 0xfc)
  const z2 = (y0 & 0xcf) ^ (y1 & 0x3f) ^ (y2 & 0xfc) ^ (y3 & 0xf3)
  const z3 = (y0 & 0x3f) ^ (y1 & 0xfc) ^ (y2 & 0xf3) ^ (y3 & 0xcf)
  return ((z3 << 24) | (z2 << 16) | (z1 << 8) | z0) >>> 0
}

function readWord(data: Uint8Array, offset: number) {
  return (
    ((data[offset] << 24) |
      (data[offset + 1] << 16) |
      (data[offset + 2] << 8) |
      data[offset + 3]) >>>
    0
  )
}

function writeWord(out: Uint8Array, offset: number, word: number) {
  out[offset] = word >>> 24
  out[offset + 1] = (word >>> 16) & 0xff
  out[offset + 2] = (word >>> 8) & 0xff
  out[offset + 3] = word & 0xff
}

function expandKey(key: Uint8Array) {
  if (key.length !== BLOCK_SIZE) throw new Error("SEED key must be 16 bytes")
  let k0 = readWord(key, 0)
  let k1 = readWord(key, 4)
  let k2 = readWord(key, 8)
  let k3 = readWord(key, 12)
  const subkeys = new Uint32Array(ROUNDS * 2)

  for (let round = 0; round < ROUNDS; round += 1) {
    subkeys[round * 2] = g((k0 + k2 - KC[round]) >>> 0)
    subkeys[round * 2 + 1] = g((k1 - k3 + KC[round]) >>> 0)
    if (round % 2 === 0) {
      const carry = k0
      k0 = ((k0 >>> 8) | (k1 << 24)) >>> 0
      k1 = ((k1 >>> 8) | (carry << 24)) >>> 0
    } else {
      const carry = k2
      k2 = ((k2 << 8) | (k3 >>> 24)) >>> 0
      k3 = ((k3 << 8) | (carry >>> 24)) >>> 0
    }
  }
  return subkeys
}

function cryptBlock(
  subkeys: Uint32Array,
  input: Uint8Array,
  inputOffset: number,
  output: Uint8Array,
  outputOffset: number,
  decrypt: boolean
) {
  let l0 = readWord(input, inputOffset)
  let l1 = readWord(input, inputOffset + 4)
  let r0 = readWord(input, inputOffset + 8)
  let r1 = readWord(input, inputOffset + 12)

  for (let step = 0; step < ROUNDS; step += 1) {
    const round = decrypt ? ROUNDS - 1 - step : step
    let c = (r0 ^ subkeys[round * 2]) >>> 0
    let d = (r1 ^ subkeys[round * 2 + 1]) >>> 0
    d = g((d ^ c) >>> 0)
    c = g((c + d) >>> 0)
    d = g((d + c) >>> 0)
    c = (c + d) >>> 0

    const n0 = (l0 ^ c) >>> 0
    const n1 = (l1 ^ d) >>> 0
    if (step < ROUNDS - 1) {
      l0 = r0
      l1 = r1
      r0 = n0
      r1 = n1
    } else {
      l0 = n0
      l1 = n1
    }
  }

  writeWord(output, outputOffset, l0)
  writeWord(output, outputOffset + 4, l1)
  writeWord(output, outputOffset + 8, r0)
  writeWord(output, outputOffset + 12, r1)
}

export function seedEncryptBlock(key: Uint8Array, block: Uint8Array): Bytes {
  const out = new Uint8Array(BLOCK_SIZE)
  cryptBlock(expandKey(key), block, 0, out, 0, false)
  return out
}

export function seedDecryptBlock(key: Uint8Array, block: Uint8Array): Bytes {
  const out = new Uint8Array(BLOCK_SIZE)
  cryptBlock(expandKey(key), block, 0, out, 0, true)
  return out
}

export function seedCbcEncrypt(
  key: Uint8Array,
  iv: Uint8Array,
  plaintext: Uint8Array
): Bytes {
  const subkeys = expandKey(key)
  const padding = BLOCK_SIZE - (plaintext.length % BLOCK_SIZE)
  const padded = new Uint8Array(plaintext.length + padding)
  padded.set(plaintext)
  padded.fill(padding, plaintext.length)

  const out = new Uint8Array(padded.length)
  let previous: Uint8Array = iv
  const block = new Uint8Array(BLOCK_SIZE)
  for (let offset = 0; offset < padded.length; offset += BLOCK_SIZE) {
    for (let index = 0; index < BLOCK_SIZE; index += 1) {
      block[index] = padded[offset + index] ^ previous[index]
    }
    cryptBlock(subkeys, block, 0, out, offset, false)
    previous = out.subarray(offset, offset + BLOCK_SIZE)
  }
  return out
}

export function seedCbcDecrypt(
  key: Uint8Array,
  iv: Uint8Array,
  ciphertext: Uint8Array
): Bytes | null {
  if (iv.length !== BLOCK_SIZE) return null
  if (ciphertext.length === 0 || ciphertext.length % BLOCK_SIZE !== 0) {
    return null
  }
  const subkeys = expandKey(key)
  const out = new Uint8Array(ciphertext.length)
  for (let offset = 0; offset < ciphertext.length; offset += BLOCK_SIZE) {
    cryptBlock(subkeys, ciphertext, offset, out, offset, true)
    const previous =
      offset === 0 ? iv : ciphertext.subarray(offset - BLOCK_SIZE, offset)
    for (let index = 0; index < BLOCK_SIZE; index += 1) {
      out[offset + index] ^= previous[index]
    }
  }

  const padding = out[out.length - 1]
  if (padding < 1 || padding > BLOCK_SIZE) return null
  for (let index = out.length - padding; index < out.length; index += 1) {
    if (out[index] !== padding) return null
  }
  return out.subarray(0, out.length - padding)
}
