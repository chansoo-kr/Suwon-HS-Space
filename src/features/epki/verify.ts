import { X509Certificate, verify as verifySignature } from "node:crypto"
import { readCertificateExtensions } from "./certificate"
import type { Bytes } from "./asn1"

export type TrustStore = {
  roots: Array<X509Certificate>
  intermediates: Array<X509Certificate>
}

export type VerificationFailure =
  | "invalid_certificate"
  | "untrusted_issuer"
  | "expired"
  | "not_personal"
  | "invalid_signature"

export type VerifiedCertificate = {
  fingerprint: string
  serial: string
  subjectCn: string
  subjectOu: string | null
  notAfter: string
  crlUrls: Array<string>
  issuer: X509Certificate
}

export type VerificationResult =
  | { ok: true; certificate: VerifiedCertificate }
  | { ok: false; reason: VerificationFailure }

export type VerificationInput = {
  certificate: Bytes
  signature: Bytes
  message: string
  trust: TrustStore
  now: Date
  requiredPolicy: string | null
}

function isWithinValidity(certificate: X509Certificate, now: Date) {
  return certificate.validFromDate <= now && now <= certificate.validToDate
}

function isSignedBy(certificate: X509Certificate, issuer: X509Certificate) {
  return certificate.checkIssued(issuer) && certificate.verify(issuer.publicKey)
}

function readSubject(subject: string) {
  const values = new Map<string, Array<string>>()
  for (const line of subject.split("\n")) {
    const separator = line.indexOf("=")
    if (separator < 0) continue
    const key = line.slice(0, separator).trim().toUpperCase()
    const list = values.get(key) ?? []
    list.push(line.slice(separator + 1).trim())
    values.set(key, list)
  }
  return {
    cn: values.get("CN")?.at(-1) ?? "",
    ou: values.get("OU")?.join(" / ") ?? null,
  }
}

function fail(reason: VerificationFailure): VerificationResult {
  return { ok: false, reason }
}

export function verifyCertificateSignature(
  input: VerificationInput
): VerificationResult {
  let certificate: X509Certificate
  let extensions: ReturnType<typeof readCertificateExtensions>
  try {
    certificate = new X509Certificate(input.certificate)
    extensions = readCertificateExtensions(new Uint8Array(certificate.raw))
  } catch {
    return fail("invalid_certificate")
  }

  const issuer = input.trust.intermediates.find((candidate) =>
    isSignedBy(certificate, candidate)
  )
  if (!issuer || !issuer.ca) return fail("untrusted_issuer")
  const root = input.trust.roots.find((candidate) =>
    isSignedBy(issuer, candidate)
  )
  if (!root) return fail("untrusted_issuer")

  if (
    ![certificate, issuer, root].every((item) =>
      isWithinValidity(item, input.now)
    )
  ) {
    return fail("expired")
  }

  if (
    certificate.ca ||
    extensions.digitalSignature === false ||
    (input.requiredPolicy !== null &&
      !extensions.policies.includes(input.requiredPolicy))
  ) {
    return fail("not_personal")
  }

  let signatureValid = false
  try {
    signatureValid = verifySignature(
      "sha256",
      new TextEncoder().encode(input.message),
      certificate.publicKey,
      input.signature
    )
  } catch {
    signatureValid = false
  }
  if (!signatureValid) return fail("invalid_signature")

  const subject = readSubject(certificate.subject)
  return {
    ok: true,
    certificate: {
      fingerprint: certificate.fingerprint256.replaceAll(":", "").toLowerCase(),
      serial: certificate.serialNumber.toUpperCase(),
      subjectCn: subject.cn,
      subjectOu: subject.ou,
      notAfter: certificate.validToDate.toISOString(),
      crlUrls: extensions.crlUrls,
      issuer,
    },
  }
}
