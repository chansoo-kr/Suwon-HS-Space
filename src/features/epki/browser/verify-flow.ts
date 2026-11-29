import { fromBase64, toBase64 } from "../asn1"
import { createEpkiChallenge, verifyEpkiCertificate } from "../functions"
import { KeyFileError, decryptPrivateKey } from "./key-file"
import { UnsupportedKeyError, signMessage } from "./sign"
import type { Bytes } from "../asn1"
import type { EpkiFailure } from "../functions"
import type { KeyFileFailure } from "./key-file"

export type VerifyFlowFailure = EpkiFailure | KeyFileFailure | "unsupported_key"

export type VerifyFlowResult =
  { ok: true } | { ok: false; reason: VerifyFlowFailure }

async function readBytes(file: File): Promise<Bytes> {
  return new Uint8Array(await file.arrayBuffer())
}

function certificateToDer(bytes: Bytes): Bytes {
  const text = new TextDecoder().decode(bytes.subarray(0, 64))
  if (!text.startsWith("-----BEGIN")) return bytes
  const body = new TextDecoder()
    .decode(bytes)
    .replace(/-----[A-Z ]+-----/g, "")
    .replace(/\s+/g, "")
  return fromBase64(body)
}

export async function runTeacherVerification(input: {
  certificateFile: File
  keyFile: File
  password: string
}): Promise<VerifyFlowResult> {
  let privateKey: Bytes
  let certificate: Bytes
  try {
    certificate = certificateToDer(await readBytes(input.certificateFile))
  } catch {
    return { ok: false, reason: "invalid_certificate" }
  }
  try {
    privateKey = await decryptPrivateKey(
      await readBytes(input.keyFile),
      input.password
    )
  } catch (error) {
    if (error instanceof KeyFileError)
      return { ok: false, reason: error.reason }
    return { ok: false, reason: "unsupported_format" }
  }

  try {
    const challenge = await createEpkiChallenge()
    if (!challenge.ok) return challenge

    const signature = await signMessage(privateKey, challenge.message)
    const result = await verifyEpkiCertificate({
      data: {
        challengeId: challenge.challengeId,
        certificate: toBase64(certificate),
        signature: toBase64(signature),
      },
    })
    return result.ok ? { ok: true } : result
  } catch (error) {
    if (error instanceof UnsupportedKeyError) {
      return { ok: false, reason: "unsupported_key" }
    }
    return { ok: false, reason: "unavailable" }
  } finally {
    privateKey.fill(0)
  }
}
