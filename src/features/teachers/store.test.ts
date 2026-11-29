import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vitest"
import {
  grantTeacherAccess,
  listTeachers,
  revokeTeacherAccess,
  searchUsers,
} from "./store.server"
import type { Db } from "@/lib/db/types"
import { recordTeacherVerification } from "@/features/epki/store.server"
import { user } from "@/lib/db/schema"
import { createTestDb, insertTestUser } from "@/lib/db/testing"

const NOW = new Date("2027-01-15T03:00:00Z")
const CERTIFICATE = {
  fingerprint: "fp-1",
  serial: "S1",
  subjectCn: "123홍길동001",
  subjectOu: "경기도교육청",
  notAfter: new Date("2028-01-15T00:00:00Z"),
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

describe("manual teacher access", () => {
  it("grants a student the teacher role and lists them as granted by admin", async () => {
    expect(await grantTeacherAccess(db, "a")).toBe(true)
    expect(await roleOf(db, "a")).toBe("teacher")
    expect(await listTeachers(db)).toMatchObject([
      { userId: "a", role: "teacher", verifiedAt: null },
    ])
  })

  it("does nothing for admins, existing teachers and unknown users", async () => {
    expect(await grantTeacherAccess(db, "admin")).toBe(false)
    expect(await roleOf(db, "admin")).toBe("admin")
    await grantTeacherAccess(db, "a")
    expect(await grantTeacherAccess(db, "a")).toBe(false)
    expect(await grantTeacherAccess(db, "missing")).toBe(false)
  })

  it("can be taken away again", async () => {
    await grantTeacherAccess(db, "a")
    await revokeTeacherAccess(db, "admin", "a", NOW)
    expect(await roleOf(db, "a")).toBe("student")
    expect(await listTeachers(db)).toEqual([])
  })

  it("restores a teacher whose EPKI access was removed", async () => {
    await recordTeacherVerification(db, "a", CERTIFICATE, NOW)
    await revokeTeacherAccess(db, "admin", "a", NOW)
    expect(await grantTeacherAccess(db, "a")).toBe(true)
    expect(await listTeachers(db)).toMatchObject([
      { userId: "a", role: "teacher", verifiedAt: NOW, revokedAt: null },
    ])
  })
})

describe("user search", () => {
  it("matches part of a name or email, ignoring case", async () => {
    const byEmail = await searchUsers(db, "A@EXAMPLE")
    expect(byEmail.map((found) => found.userId)).toEqual(["a"])
    const byName = await searchUsers(db, "사용자")
    expect(byName).toHaveLength(3)
  })

  it("treats wildcard characters as plain text", async () => {
    expect(await searchUsers(db, "%")).toEqual([])
    expect(await searchUsers(db, "_@example")).toEqual([])
  })
})
