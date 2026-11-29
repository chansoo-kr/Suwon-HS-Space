import {
  Asn1Error,
  TAG,
  concatBytes,
  decodeInteger,
  decodeOid,
  encodeNode,
  expectTag,
  readChildren,
  readNode,
} from "../asn1"
import { seedCbcDecrypt } from "./seed"
import type { Asn1Node, Bytes } from "../asn1"

const OID = {
  pbes2: "1.2.840.113549.1.5.13",
  pbkdf2: "1.2.840.113549.1.5.12",
  hmacSha1: "1.2.840.113549.2.7",
  hmacSha256: "1.2.840.113549.2.9",
  seedCbc: "1.2.410.200004.1.4",
  seedCbcWithSha1: "1.2.410.200004.1.15",
} as const

const SEED_KEY_LENGTH = 16
const FIXED_IV = new TextEncoder().encode("0123456789012345")
const MAX_ITERATIONS = 1_000_000

export type KeyFileFailure = "unsupported_format" | "wrong_password"

export class KeyFileError extends Error {
  constructor(readonly reason: KeyFileFailure) {
    super(reason)
    this.name = "KeyFileError"
  }
}

type Envelope = {
  algorithm: string
  parameters: Asn1Node
  ciphertext: Bytes
}

function parseEnvelope(data: Bytes): Envelope {
  const [algorithmId, encrypted] = readChildren(
    expectTag(readNode(data), TAG.sequence)
  )
  const [algorithm, parameters] = readChildren(
    expectTag(algorithmId, TAG.sequence)
  )
  return {
    algorithm: decodeOid(expectTag(algorithm, TAG.oid).value),
    parameters: expectTag(parameters, TAG.sequence),
    ciphertext: expectTag(encrypted, TAG.octetString).value,
  }
}

function readIterations(node: Asn1Node | undefined) {
  const iterations = decodeInteger(expectTag(node, TAG.integer).value)
  if (iterations < 1 || iterations > MAX_ITERATIONS) {
    throw new KeyFileError("unsupported_format")
  }
  return iterations
}

async function sha1(data: Bytes): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.digest("SHA-1", data))
}

async function pbkdf1Sha1(password: Bytes, salt: Bytes, iterations: number) {
  let derived = await sha1(concatBytes(password, salt))
  for (let round = 1; round < iterations; round += 1) {
    derived = await sha1(derived)
  }
  return derived
}

async function pbkdf2(
  password: Bytes,
  salt: Bytes,
  iterations: number,
  hash: "SHA-1" | "SHA-256"
): Promise<Bytes> {
  const material = await crypto.subtle.importKey(
    "raw",
    password,
    "PBKDF2",
    false,
    ["deriveBits"]
  )
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt, iterations, hash },
      material,
      SEED_KEY_LENGTH * 8
    )
  )
}

async function deriveKisa(envelope: Envelope, password: Bytes) {
  const [salt, iterations] = readChildren(envelope.parameters)
  const derived = await pbkdf1Sha1(
    password,
    expectTag(salt, TAG.octetString).value,
    readIterations(iterations)
  )
  const key = derived.slice(0, SEED_KEY_LENGTH)
  if (envelope.algorithm === OID.seedCbc) return { key, iv: FIXED_IV }
  const iv = (await sha1(derived.slice(SEED_KEY_LENGTH))).slice(0, 16)
  return { key, iv }
}

async function derivePbes2(envelope: Envelope, password: Bytes) {
  const [kdf, scheme] = readChildren(envelope.parameters)
  const [kdfOid, kdfParams] = readChildren(expectTag(kdf, TAG.sequence))
  const [schemeOid, iv] = readChildren(expectTag(scheme, TAG.sequence))
  if (
    decodeOid(expectTag(kdfOid, TAG.oid).value) !== OID.pbkdf2 ||
    decodeOid(expectTag(schemeOid, TAG.oid).value) !== OID.seedCbc
  ) {
    throw new KeyFileError("unsupported_format")
  }

  const [salt, iterations, ...rest] = readChildren(
    expectTag(kdfParams, TAG.sequence)
  )
  const prf = rest.find((node) => node.tag === TAG.sequence)
  const prfOid = prf
    ? decodeOid(expectTag(readChildren(prf)[0], TAG.oid).value)
    : OID.hmacSha1
  if (prfOid !== OID.hmacSha1 && prfOid !== OID.hmacSha256) {
    throw new KeyFileError("unsupported_format")
  }

  const key = await pbkdf2(
    password,
    expectTag(salt, TAG.octetString).value,
    readIterations(iterations),
    prfOid === OID.hmacSha1 ? "SHA-1" : "SHA-256"
  )
  return { key, iv: expectTag(iv, TAG.octetString).value }
}

function stripAttributes(privateKeyInfo: Bytes): Bytes {
  const [version, algorithm, privateKey] = readChildren(
    expectTag(readNode(privateKeyInfo), TAG.sequence)
  )
  return encodeNode(
    TAG.sequence,
    concatBytes(
      expectTag(version, TAG.integer).raw,
      expectTag(algorithm, TAG.sequence).raw,
      expectTag(privateKey, TAG.octetString).raw
    )
  )
}

export async function decryptPrivateKey(
  encrypted: Bytes,
  password: string
): Promise<Bytes> {
  const passwordBytes = new TextEncoder().encode(password)

  let envelope: Envelope
  let material: { key: Bytes; iv: Bytes }
  try {
    envelope = parseEnvelope(encrypted)
    if (envelope.algorithm === OID.pbes2) {
      material = await derivePbes2(envelope, passwordBytes)
    } else if (
      envelope.algorithm === OID.seedCbc ||
      envelope.algorithm === OID.seedCbcWithSha1
    ) {
      material = await deriveKisa(envelope, passwordBytes)
    } else {
      throw new KeyFileError("unsupported_format")
    }
  } catch (error) {
    if (error instanceof Asn1Error) throw new KeyFileError("unsupported_format")
    throw error
  }

  const plaintext = seedCbcDecrypt(
    material.key,
    material.iv,
    envelope.ciphertext
  )
  if (!plaintext) throw new KeyFileError("wrong_password")
  try {
    return stripAttributes(plaintext)
  } catch {
    throw new KeyFileError("wrong_password")
  }
}
