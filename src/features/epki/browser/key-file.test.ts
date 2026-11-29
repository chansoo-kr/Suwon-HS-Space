import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"
import { FIXTURE_PASSWORD, fixture } from "../__fixtures__/load"
import { TAG, concatBytes, encodeNode, fromHex, readNode, toHex } from "../asn1"
import { KeyFileError, decryptPrivateKey } from "./key-file"
import { seedCbcEncrypt } from "./seed"
import type { Bytes } from "../asn1"

const SEED_CBC_OID = fromHex("2a831a8c9a440104")
const SEED_CBC_WITH_SHA1_OID = fromHex("2a831a8c9a44010f")
const ATTRIBUTES_TAG = 0xa0
const RANDOM_NUMBER_ATTRIBUTE = encodeNode(
  ATTRIBUTES_TAG,
  encodeNode(
    TAG.sequence,
    concatBytes(
      encodeNode(TAG.oid, fromHex("2a831a8c9a440a010103")),
      encodeNode(TAG.set, encodeNode(TAG.bitString, fromHex("00aabbccddeeff")))
    )
  )
)

function sha1(data: Uint8Array): Bytes {
  return new Uint8Array(createHash("sha1").update(data).digest())
}

function kisaEnvelope(
  oid: Bytes,
  plaintext: Bytes,
  password: string,
  iterations: number
): Bytes {
  const salt = fromHex("0102030405060708")
  let derived = sha1(concatBytes(new TextEncoder().encode(password), salt))
  for (let round = 1; round < iterations; round += 1) derived = sha1(derived)
  const key = derived.slice(0, 16)
  const iv =
    toHex(oid) === toHex(SEED_CBC_OID)
      ? new TextEncoder().encode("0123456789012345")
      : sha1(derived.slice(16)).slice(0, 16)

  const parameters = encodeNode(
    TAG.sequence,
    concatBytes(
      encodeNode(TAG.octetString, salt),
      encodeNode(TAG.integer, fromHex(iterations.toString(16).padStart(4, "0")))
    )
  )
  return encodeNode(
    TAG.sequence,
    concatBytes(
      encodeNode(
        TAG.sequence,
        concatBytes(encodeNode(TAG.oid, oid), parameters)
      ),
      encodeNode(TAG.octetString, seedCbcEncrypt(key, iv, plaintext))
    )
  )
}

function withAttributes(privateKeyInfo: Bytes): Bytes {
  return encodeNode(
    TAG.sequence,
    concatBytes(readNode(privateKeyInfo).value, RANDOM_NUMBER_ATTRIBUTE)
  )
}

describe("decryptPrivateKey", () => {
  const plain = fixture("personal.key.pk8")

  it("decrypts an OpenSSL PBES2 SEED-CBC key", async () => {
    const decrypted = await decryptPrivateKey(
      fixture("personal.pbes2.key"),
      FIXTURE_PASSWORD
    )
    expect(toHex(decrypted)).toBe(toHex(plain))
  })

  it.each([
    ["seedCBCWithSHA1", SEED_CBC_WITH_SHA1_OID],
    ["seedCBC with fixed IV", SEED_CBC_OID],
  ])("decrypts the KISA %s scheme", async (_, oid) => {
    const envelope = kisaEnvelope(oid, plain, "pass-1234", 2048)
    const decrypted = await decryptPrivateKey(envelope, "pass-1234")
    expect(toHex(decrypted)).toBe(toHex(plain))
  })

  it("drops trailing PrivateKeyInfo attributes", async () => {
    const envelope = kisaEnvelope(
      SEED_CBC_WITH_SHA1_OID,
      withAttributes(plain),
      "pass-1234",
      2048
    )
    const decrypted = await decryptPrivateKey(envelope, "pass-1234")
    expect(toHex(decrypted)).toBe(toHex(plain))
  })

  it("reports a wrong password", async () => {
    await expect(
      decryptPrivateKey(fixture("personal.pbes2.key"), "wrong-password")
    ).rejects.toMatchObject({ reason: "wrong_password" })
  })

  it("reports an unsupported file", async () => {
    await expect(
      decryptPrivateKey(fixture("personal.cert.der"), FIXTURE_PASSWORD)
    ).rejects.toBeInstanceOf(KeyFileError)
    await expect(
      decryptPrivateKey(new Uint8Array([1, 2, 3]), FIXTURE_PASSWORD)
    ).rejects.toMatchObject({ reason: "unsupported_format" })
  })
})
