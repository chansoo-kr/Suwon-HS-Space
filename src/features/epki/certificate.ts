import { TAG, decodeOid, expectTag, readChildren, readNode } from "./asn1"
import type { Asn1Node, Bytes } from "./asn1"

const EXTENSIONS_TAG = 0xa3
const VERSION_TAG = 0xa0
const URI_TAG = 0x86

const OID = {
  keyUsage: "2.5.29.15",
  crlDistributionPoints: "2.5.29.31",
  certificatePolicies: "2.5.29.32",
} as const

export type CertificateExtensions = {
  policies: Array<string>
  crlUrls: Array<string>
  digitalSignature: boolean | null
}

function collectUris(node: Asn1Node, out: Array<string>) {
  if (node.tag === URI_TAG) {
    out.push(new TextDecoder().decode(node.value))
    return
  }
  if ((node.tag & 0x20) === 0) return
  for (const child of readChildren(node)) collectUris(child, out)
}

export function readCertificateExtensions(der: Bytes): CertificateExtensions {
  const [tbs] = readChildren(expectTag(readNode(der), TAG.sequence))
  const fields = readChildren(expectTag(tbs, TAG.sequence))
  const extensionsField = fields.find(
    (field, index) => field.tag === EXTENSIONS_TAG && index > 0
  )
  const result: CertificateExtensions = {
    policies: [],
    crlUrls: [],
    digitalSignature: null,
  }
  if (!extensionsField || fields[0].tag !== VERSION_TAG) return result

  const list = expectTag(readChildren(extensionsField)[0], TAG.sequence)
  for (const extension of readChildren(list)) {
    const parts = readChildren(expectTag(extension, TAG.sequence))
    const oid = decodeOid(expectTag(parts[0], TAG.oid).value)
    const payload = readNode(expectTag(parts.at(-1), TAG.octetString).value)

    if (oid === OID.certificatePolicies) {
      for (const policy of readChildren(expectTag(payload, TAG.sequence))) {
        const [policyOid] = readChildren(expectTag(policy, TAG.sequence))
        result.policies.push(decodeOid(expectTag(policyOid, TAG.oid).value))
      }
    } else if (oid === OID.crlDistributionPoints) {
      collectUris(payload, result.crlUrls)
    } else if (oid === OID.keyUsage) {
      const bits = expectTag(payload, TAG.bitString).value
      result.digitalSignature = bits.length > 1 && (bits[1] & 0x80) !== 0
    }
  }
  return result
}
