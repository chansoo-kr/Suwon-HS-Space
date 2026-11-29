import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vitest"
import {
  consumeChallenge,
  countRecentChallenges,
  createChallenge,
  findTeacherVerification,
  recordTeacherVerification,
} from "./store.server"
import type { CertificateRecord } from "./store.server"
import type { Db } from "@/lib/db/types"
import {
  listTeacherVerifications,
  revokeTeacherAccess,
} from "@/features/teachers/store.server"
import { user } from "@/lib/db/schema"
import { createTestDb, insertTestUser } from "@/lib/db/testing"

const NOW = new Date("2027-01-15T03:00:00Z")

function certificate(fingerprint: string): CertificateRecord {
  return {
    fingerprint,
    serial: fingerprint.toUpperCase(),
    subjectCn: "123홍길동001",
    subjectOu: "경기도교육청 / people",
    notAfter: new Date("2028-01-15T00:00:00Z"),
  }
}

async function roleOf(db: Db, id: string) {
  const [row] = await db
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, id))
  return row.role
}

let db: Db

beforeEach(async () => {
  db = await createTestDb()
  await insertTestUser(db, "a")
  await insertTestUser(db, "b")
  await insertTestUser(db, "admin", "admin")
})

describe("challenges", () => {
  it("can be used once, by its owner, before it expires", async () => {
    const expiresAt = new Date(NOW.getTime() + 300_000)
    const id = await createChallenge(db, "a", "nonce-1", expiresAt)

    expect(await consumeChallenge(db, id, "b", NOW)).toBeNull()
    expect(await consumeChallenge(db, id, "a", NOW)).toBe("nonce-1")
    expect(await consumeChallenge(db, id, "a", NOW)).toBeNull()
  })

  it("cannot be used after it expires", async () => {
    const id = await createChallenge(db, "a", "nonce-1", NOW)
    const later = new Date(NOW.getTime() + 1)
    expect(await consumeChallenge(db, id, "a", later)).toBeNull()
  })

  it("counts recent attempts per user", async () => {
    await createChallenge(db, "a", "n1", NOW)
    await createChallenge(db, "a", "n2", NOW)
    await createChallenge(db, "b", "n3", NOW)
    const anHourAgo = new Date(Date.now() - 3_600_000)
    const tomorrow = new Date(Date.now() + 86_400_000)
    expect(await countRecentChallenges(db, "a", anHourAgo)).toBe(2)
    expect(await countRecentChallenges(db, "a", tomorrow)).toBe(0)
  })
})

describe("teacher verification", () => {
  it("grants the teacher role and stores the certificate summary", async () => {
    expect(
      await recordTeacherVerification(db, "a", certificate("fp-1"), NOW)
    ).toBe("ok")
    expect(await roleOf(db, "a")).toBe("teacher")
    expect(await findTeacherVerification(db, "a")).toMatchObject({
      subjectCn: "123홍길동001",
      verifiedAt: NOW,
      revokedAt: null,
    })
  })

  it("refuses a certificate another account already used", async () => {
    await recordTeacherVerification(db, "a", certificate("fp-1"), NOW)
    expect(
      await recordTeacherVerification(db, "b", certificate("fp-1"), NOW)
    ).toBe("certificate_in_use")
    expect(await roleOf(db, "b")).toBe("student")
  })

  it("lets the same account verify again with a renewed certificate", async () => {
    await recordTeacherVerification(db, "a", certificate("fp-1"), NOW)
    expect(
      await recordTeacherVerification(db, "a", certificate("fp-2"), NOW)
    ).toBe("ok")
    expect(
      await recordTeacherVerification(db, "b", certificate("fp-1"), NOW)
    ).toBe("ok")
  })

  it("keeps an admin as admin", async () => {
    await recordTeacherVerification(db, "admin", certificate("fp-9"), NOW)
    expect(await roleOf(db, "admin")).toBe("admin")
  })

  it("is undone by an admin and cannot be repeated afterwards", async () => {
    await recordTeacherVerification(db, "a", certificate("fp-1"), NOW)
    await revokeTeacherAccess(db, "admin", "a", NOW)

    expect(await roleOf(db, "a")).toBe("student")
    expect(await listTeacherVerifications(db)).toMatchObject([
      { userId: "a", displayName: "사용자 a", revokedAt: NOW },
    ])
    expect(
      await recordTeacherVerification(db, "a", certificate("fp-3"), NOW)
    ).toBe("revoked")
    expect(
      await recordTeacherVerification(db, "b", certificate("fp-1"), NOW)
    ).toBe("certificate_in_use")
    expect(await roleOf(db, "a")).toBe("student")
  })

  it("does not touch an admin when access is revoked", async () => {
    await recordTeacherVerification(db, "admin", certificate("fp-9"), NOW)
    await revokeTeacherAccess(db, "admin", "admin", NOW)
    expect(await roleOf(db, "admin")).toBe("admin")
  })
})

describe("user constraints", () => {
  it("rejects roles, grades and locales outside the allowed values", async () => {
    const update = (values: Partial<typeof user.$inferInsert>) =>
      db.update(user).set(values).where(eq(user.id, "a"))
    await expect(update({ role: "principal" })).rejects.toThrow()
    await expect(update({ grade: 4 })).rejects.toThrow()
    await expect(update({ locale: "ja" })).rejects.toThrow()
    await expect(update({ classNo: "" })).rejects.toThrow()
    await update({ grade: 2, classNo: "3", locale: "en" })
  })
})
