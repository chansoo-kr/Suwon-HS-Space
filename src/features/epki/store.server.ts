import { and, count, eq, gt, isNull, ne } from "drizzle-orm"
import type { Db } from "@/lib/db/types"
import { epkiChallenge, teacherVerification, user } from "@/lib/db/schema"

const UNIQUE_VIOLATION = "23505"

export type RecordOutcome = "ok" | "revoked" | "certificate_in_use"

export type CertificateRecord = {
  fingerprint: string
  serial: string
  subjectCn: string
  subjectOu: string | null
  notAfter: Date
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false
  if ("code" in error && error.code === UNIQUE_VIOLATION) return true
  return "cause" in error && isUniqueViolation(error.cause)
}

export async function countRecentChallenges(
  db: Db,
  userId: string,
  since: Date
) {
  const [row] = await db
    .select({ value: count() })
    .from(epkiChallenge)
    .where(
      and(eq(epkiChallenge.userId, userId), gt(epkiChallenge.createdAt, since))
    )
  return row.value
}

export async function createChallenge(
  db: Db,
  userId: string,
  nonce: string,
  expiresAt: Date
) {
  const [row] = await db
    .insert(epkiChallenge)
    .values({ userId, nonce, expiresAt })
    .returning({ id: epkiChallenge.id })
  return row.id
}

export async function consumeChallenge(
  db: Db,
  challengeId: string,
  userId: string,
  now: Date
) {
  const rows = await db
    .update(epkiChallenge)
    .set({ usedAt: now })
    .where(
      and(
        eq(epkiChallenge.id, challengeId),
        eq(epkiChallenge.userId, userId),
        isNull(epkiChallenge.usedAt),
        gt(epkiChallenge.expiresAt, now)
      )
    )
    .returning({ nonce: epkiChallenge.nonce })
  return rows.at(0)?.nonce ?? null
}

export async function recordTeacherVerification(
  db: Db,
  userId: string,
  certificate: CertificateRecord,
  now: Date
): Promise<RecordOutcome> {
  const values = {
    certFingerprint: certificate.fingerprint,
    certSerial: certificate.serial,
    subjectCn: certificate.subjectCn,
    subjectOu: certificate.subjectOu,
    certNotAfter: certificate.notAfter,
    verifiedAt: now,
  }

  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select({ revokedAt: teacherVerification.revokedAt })
        .from(teacherVerification)
        .where(eq(teacherVerification.userId, userId))
        .for("update")
      if (existingRows.at(0)?.revokedAt) return "revoked"

      const others = await tx
        .select({ userId: teacherVerification.userId })
        .from(teacherVerification)
        .where(
          and(
            eq(teacherVerification.certFingerprint, certificate.fingerprint),
            ne(teacherVerification.userId, userId)
          )
        )
        .limit(1)
      if (others.length > 0) return "certificate_in_use"

      await tx
        .insert(teacherVerification)
        .values({ userId, ...values })
        .onConflictDoUpdate({ target: teacherVerification.userId, set: values })
      await tx
        .update(user)
        .set({ role: "teacher" })
        .where(and(eq(user.id, userId), eq(user.role, "student")))
      return "ok"
    })
  } catch (error) {
    if (isUniqueViolation(error)) return "certificate_in_use"
    throw error
  }
}

export async function findTeacherVerification(db: Db, userId: string) {
  const rows = await db
    .select({
      subjectCn: teacherVerification.subjectCn,
      certNotAfter: teacherVerification.certNotAfter,
      verifiedAt: teacherVerification.verifiedAt,
      revokedAt: teacherVerification.revokedAt,
    })
    .from(teacherVerification)
    .where(eq(teacherVerification.userId, userId))
  return rows.at(0) ?? null
}
