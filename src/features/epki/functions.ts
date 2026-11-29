import { randomBytes } from "node:crypto"
import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { fromBase64 } from "./asn1"
import { buildChallengeMessage } from "./challenge"
import { checkRevocation } from "./crl"
import {
  consumeChallenge,
  countRecentChallenges,
  createChallenge,
  findTeacherVerification,
  recordTeacherVerification,
} from "./store.server"
import { EPKI_PERSONAL_POLICY, getEpkiTrustStore } from "./trust-anchors"
import { verifyCertificateSignature } from "./verify"
import { authMiddleware } from "@/features/auth/middleware"

const CHALLENGE_TTL_MS = 5 * 60_000
const RATE_WINDOW_MS = 10 * 60_000
const RATE_LIMIT = 5
const MAX_CERTIFICATE_BASE64 = 8192
const MAX_SIGNATURE_BASE64 = 1024

export type EpkiFailure =
  | "rate_limited"
  | "challenge_expired"
  | "invalid_certificate"
  | "untrusted_issuer"
  | "expired"
  | "not_personal"
  | "invalid_signature"
  | "revoked"
  | "revocation_unavailable"
  | "certificate_in_use"
  | "access_revoked"
  | "unavailable"

type EpkiResult<T> = ({ ok: true } & T) | { ok: false; reason: EpkiFailure }

const base64 = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/)

export const getTeacherVerification = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const row = await findTeacherVerification(context.db, context.userId)
    if (!row) return null
    return {
      subjectCn: row.subjectCn,
      certNotAfter: row.certNotAfter.toISOString(),
      verifiedAt: row.verifiedAt.toISOString(),
      revoked: row.revokedAt !== null,
    }
  })

export const createEpkiChallenge = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(
    async ({
      context,
    }): Promise<EpkiResult<{ challengeId: string; message: string }>> => {
      const now = Date.now()
      const recent = await countRecentChallenges(
        context.db,
        context.userId,
        new Date(now - RATE_WINDOW_MS)
      )
      if (recent >= RATE_LIMIT) return { ok: false, reason: "rate_limited" }

      const nonce = randomBytes(32).toString("base64url")
      const challengeId = await createChallenge(
        context.db,
        context.userId,
        nonce,
        new Date(now + CHALLENGE_TTL_MS)
      )
      return {
        ok: true,
        challengeId,
        message: buildChallengeMessage(context.userId, nonce),
      }
    }
  )

export const verifyEpkiCertificate = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      challengeId: z.uuid(),
      certificate: base64(MAX_CERTIFICATE_BASE64),
      signature: base64(MAX_SIGNATURE_BASE64),
    })
  )
  .handler(async ({ data, context }): Promise<EpkiResult<object>> => {
    const now = new Date()
    const nonce = await consumeChallenge(
      context.db,
      data.challengeId,
      context.userId,
      now
    )
    if (!nonce) return { ok: false, reason: "challenge_expired" }

    const verified = verifyCertificateSignature({
      certificate: fromBase64(data.certificate),
      signature: fromBase64(data.signature),
      message: buildChallengeMessage(context.userId, nonce),
      trust: getEpkiTrustStore(),
      now,
      requiredPolicy: EPKI_PERSONAL_POLICY,
    })
    if (!verified.ok) return verified

    const { certificate } = verified
    try {
      const status = await checkRevocation(
        certificate.crlUrls,
        certificate.issuer,
        certificate.serial,
        now
      )
      if (status === "revoked") return { ok: false, reason: "revoked" }
    } catch {
      return { ok: false, reason: "revocation_unavailable" }
    }

    const outcome = await recordTeacherVerification(
      context.db,
      context.userId,
      {
        fingerprint: certificate.fingerprint,
        serial: certificate.serial,
        subjectCn: certificate.subjectCn,
        subjectOu: certificate.subjectOu,
        notAfter: new Date(certificate.notAfter),
      },
      now
    )
    if (outcome === "revoked") return { ok: false, reason: "access_revoked" }
    if (outcome === "certificate_in_use") {
      return { ok: false, reason: "certificate_in_use" }
    }
    return { ok: true }
  })
