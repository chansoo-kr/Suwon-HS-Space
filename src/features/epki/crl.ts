import { verify as verifySignature } from "node:crypto"
import { Client } from "ldapts"
import {
  TAG,
  decodeOid,
  expectTag,
  readChildren,
  readNode,
  toHex,
} from "./asn1"
import type { X509Certificate } from "node:crypto"
import type { Asn1Node, Bytes } from "./asn1"

const SIGNATURE_HASHES: Record<string, string> = {
  "1.2.840.113549.1.1.5": "sha1",
  "1.2.840.113549.1.1.11": "sha256",
  "1.2.840.113549.1.1.12": "sha384",
  "1.2.840.113549.1.1.13": "sha512",
}

const ALLOWED_HOST_SUFFIX = ".go.kr"
const LDAP_TIMEOUT_MS = 8000
const MAX_CACHE_MS = 3_600_000

export type RevocationStatus = "good" | "revoked"

export class CrlError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CrlError"
  }
}

export type ParsedCrl = {
  signedData: Bytes
  signatureAlgorithm: string
  signature: Bytes
  thisUpdate: Date
  nextUpdate: Date | null
  revokedSerials: Set<string>
}

function isTime(node: Asn1Node | undefined): node is Asn1Node {
  return node?.tag === TAG.utcTime || node?.tag === TAG.generalizedTime
}

function decodeTime(node: Asn1Node) {
  const text = new TextDecoder().decode(node.value)
  const match =
    node.tag === TAG.utcTime
      ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)
      : /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(text)
  if (!match) throw new CrlError("unsupported time format")
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number)
  const fullYear =
    node.tag === TAG.utcTime ? (year >= 50 ? 1900 + year : 2000 + year) : year
  return new Date(Date.UTC(fullYear, month - 1, day, hour, minute, second))
}

export function normalizeSerial(hex: string) {
  const trimmed = hex.replace(/^0+/, "").toUpperCase()
  return trimmed.length > 0 ? trimmed : "0"
}

export function parseCrl(der: Bytes): ParsedCrl {
  const [tbs, algorithm, signature] = readChildren(
    expectTag(readNode(der), TAG.sequence)
  )
  const fields = readChildren(expectTag(tbs, TAG.sequence))
  let index = fields[0]?.tag === TAG.integer ? 1 : 0
  index += 2

  const thisUpdateNode = fields[index]
  if (!isTime(thisUpdateNode)) throw new CrlError("missing thisUpdate")
  index += 1

  const nextUpdateNode = fields[index]
  let nextUpdate: Date | null = null
  if (isTime(nextUpdateNode)) {
    nextUpdate = decodeTime(nextUpdateNode)
    index += 1
  }

  const revokedSerials = new Set<string>()
  const revoked = fields.at(index)
  if (revoked?.tag === TAG.sequence) {
    for (const entry of readChildren(revoked)) {
      const [serial] = readChildren(expectTag(entry, TAG.sequence))
      revokedSerials.add(
        normalizeSerial(toHex(expectTag(serial, TAG.integer).value))
      )
    }
  }

  const [algorithmOid] = readChildren(expectTag(algorithm, TAG.sequence))
  return {
    signedData: expectTag(tbs, TAG.sequence).raw,
    signatureAlgorithm: decodeOid(expectTag(algorithmOid, TAG.oid).value),
    signature: expectTag(signature, TAG.bitString).value.subarray(1),
    thisUpdate: decodeTime(thisUpdateNode),
    nextUpdate,
    revokedSerials,
  }
}

export function checkCrl(
  der: Bytes,
  issuer: X509Certificate,
  serial: string,
  now: Date
): RevocationStatus {
  let crl: ParsedCrl
  try {
    crl = parseCrl(der)
  } catch {
    throw new CrlError("malformed crl")
  }
  const hash = SIGNATURE_HASHES[crl.signatureAlgorithm] as string | undefined
  if (!hash) throw new CrlError("unsupported signature algorithm")
  if (!verifySignature(hash, crl.signedData, issuer.publicKey, crl.signature)) {
    throw new CrlError("crl signature mismatch")
  }
  if (crl.thisUpdate > now) throw new CrlError("crl not yet valid")
  if (crl.nextUpdate && crl.nextUpdate < now) throw new CrlError("crl expired")
  return crl.revokedSerials.has(normalizeSerial(serial)) ? "revoked" : "good"
}

export function parseLdapUrl(value: string) {
  const url = new URL(value)
  if (url.protocol !== "ldap:") throw new CrlError("unsupported crl scheme")
  if (!url.hostname.endsWith(ALLOWED_HOST_SUFFIX)) {
    throw new CrlError("crl host not allowed")
  }
  const [attribute] = decodeURIComponent(url.search.replace(/^\?/, "")).split(
    "?"
  )
  const baseDn = decodeURIComponent(url.pathname.replace(/^\//, ""))
  if (!attribute || !baseDn) throw new CrlError("incomplete crl url")
  return {
    endpoint: `ldap://${url.hostname}:${url.port || "389"}`,
    baseDn,
    attribute,
  }
}

const crlCache = new Map<string, { der: Bytes; expiresAt: number }>()

export async function fetchCrl(url: string, now: Date): Promise<Bytes> {
  const hit = crlCache.get(url)
  if (hit && hit.expiresAt > now.getTime()) return hit.der

  const { endpoint, baseDn, attribute } = parseLdapUrl(url)
  const client = new Client({
    url: endpoint,
    timeout: LDAP_TIMEOUT_MS,
    connectTimeout: LDAP_TIMEOUT_MS,
  })
  try {
    const { searchEntries } = await client.search(baseDn, {
      scope: "base",
      filter: "(objectClass=*)",
      attributes: [attribute],
      explicitBufferAttributes: [attribute],
    })
    const value = searchEntries.at(0)?.[attribute]
    const first = Array.isArray(value) ? value.at(0) : value
    if (!(first instanceof Uint8Array) || first.length === 0) {
      throw new CrlError("crl not found")
    }
    const der = new Uint8Array(first)
    const nextUpdate = parseCrl(der).nextUpdate?.getTime() ?? 0
    crlCache.set(url, {
      der,
      expiresAt: Math.min(
        now.getTime() + MAX_CACHE_MS,
        Math.max(nextUpdate, now.getTime())
      ),
    })
    return der
  } catch (error) {
    if (error instanceof CrlError) throw error
    throw new CrlError("crl fetch failed")
  } finally {
    await client.unbind().catch(() => undefined)
  }
}

export async function checkRevocation(
  crlUrls: Array<string>,
  issuer: X509Certificate,
  serial: string,
  now: Date
): Promise<RevocationStatus> {
  let lastError: unknown = new CrlError("no crl distribution point")
  for (const url of crlUrls) {
    try {
      return checkCrl(await fetchCrl(url, now), issuer, serial, now)
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}
