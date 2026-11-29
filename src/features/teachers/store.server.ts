import { and, asc, eq, ilike, isNotNull, isNull, or } from "drizzle-orm"
import type { Db } from "@/lib/db/types"
import { teacherVerification, user } from "@/lib/db/schema"

const SEARCH_LIMIT = 10

export function listTeachers(db: Db) {
  return db
    .select({
      userId: user.id,
      displayName: user.name,
      email: user.email,
      role: user.role,
      subjectCn: teacherVerification.subjectCn,
      subjectOu: teacherVerification.subjectOu,
      verifiedAt: teacherVerification.verifiedAt,
      revokedAt: teacherVerification.revokedAt,
    })
    .from(user)
    .leftJoin(teacherVerification, eq(teacherVerification.userId, user.id))
    .where(or(eq(user.role, "teacher"), isNotNull(teacherVerification.userId)))
    .orderBy(asc(user.name), asc(user.id))
}

export function searchUsers(db: Db, query: string) {
  const pattern = `%${query.replace(/[\\%_]/g, (character) => `\\${character}`)}%`
  return db
    .select({
      userId: user.id,
      displayName: user.name,
      email: user.email,
      role: user.role,
    })
    .from(user)
    .where(or(ilike(user.name, pattern), ilike(user.email, pattern)))
    .orderBy(asc(user.name), asc(user.id))
    .limit(SEARCH_LIMIT)
}

export function grantTeacherAccess(db: Db, userId: string) {
  return db.transaction(async (tx) => {
    const granted = await tx
      .update(user)
      .set({ role: "teacher" })
      .where(and(eq(user.id, userId), eq(user.role, "student")))
      .returning({ id: user.id })
    if (granted.length === 0) return false
    await tx
      .update(teacherVerification)
      .set({ revokedAt: null, revokedBy: null })
      .where(eq(teacherVerification.userId, userId))
    return true
  })
}

export async function revokeTeacherAccess(
  db: Db,
  adminId: string,
  userId: string,
  now: Date
) {
  await db.transaction(async (tx) => {
    await tx
      .update(teacherVerification)
      .set({ revokedAt: now, revokedBy: adminId })
      .where(
        and(
          eq(teacherVerification.userId, userId),
          isNull(teacherVerification.revokedAt)
        )
      )
    await tx
      .update(user)
      .set({ role: "student" })
      .where(and(eq(user.id, userId), eq(user.role, "teacher")))
  })
}
