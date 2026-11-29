import { describe, expect, it } from "vitest"
import { fromHex, toHex } from "../asn1"
import {
  seedCbcDecrypt,
  seedCbcEncrypt,
  seedDecryptBlock,
  seedEncryptBlock,
} from "./seed"

const RFC_4269_VECTORS = [
  {
    key: "00000000000000000000000000000000",
    plaintext: "000102030405060708090a0b0c0d0e0f",
    ciphertext: "5ebac6e0054e166819aff1cc6d346cdb",
  },
  {
    key: "000102030405060708090a0b0c0d0e0f",
    plaintext: "00000000000000000000000000000000",
    ciphertext: "c11f22f20140505084483597e4370f43",
  },
  {
    key: "4706480851e61be85d74bfb3fd956185",
    plaintext: "83a2f8a288641fb9a4e9a5cc2f131c7d",
    ciphertext: "ee54d13ebcae706d226bc3142cd40d4a",
  },
]

describe("SEED block cipher", () => {
  it.each(RFC_4269_VECTORS)(
    "matches RFC 4269 vector with key $key",
    ({ key, plaintext, ciphertext }) => {
      const encrypted = seedEncryptBlock(fromHex(key), fromHex(plaintext))
      expect(toHex(encrypted)).toBe(ciphertext)
      expect(toHex(seedDecryptBlock(fromHex(key), encrypted))).toBe(plaintext)
    }
  )
})

describe("SEED CBC", () => {
  const key = fromHex("4706480851e61be85d74bfb3fd956185")
  const iv = fromHex("000102030405060708090a0b0c0d0e0f")

  it.each([0, 1, 15, 16, 17, 100])("round-trips %i bytes", (length) => {
    const plaintext = Uint8Array.from({ length }, (_, index) => index * 7)
    const decrypted = seedCbcDecrypt(
      key,
      iv,
      seedCbcEncrypt(key, iv, plaintext)
    )
    expect(decrypted && toHex(decrypted)).toBe(toHex(plaintext))
  })

  it("rejects ciphertext that is not block aligned", () => {
    expect(seedCbcDecrypt(key, iv, new Uint8Array(17))).toBeNull()
    expect(seedCbcDecrypt(key, iv, new Uint8Array(0))).toBeNull()
  })

  it("rejects invalid padding", () => {
    const encrypted = seedCbcEncrypt(key, iv, new Uint8Array(20))
    const otherKey = fromHex("00000000000000000000000000000001")
    expect(seedCbcDecrypt(otherKey, iv, encrypted)).toBeNull()
  })
})
