import { and, desc, eq, isNull } from "drizzle-orm"
import type { Db } from "@/lib/db/types"
import { teacherVerification, user } from "@/lib/db/schema"

export function listTeacherVerifications(db: Db) {
  return db
    .select({
      userId: teacherVerification.userId,
      displayName: user.name,
      subjectCn: teacherVerification.subjectCn,
      subjectOu: teacherVerification.subjectOu,
      certNotAfter: teacherVerification.certNotAfter,
      verifiedAt: teacherVerification.verifiedAt,
      revokedAt: teacherVerification.revokedAt,
    })
    .from(teacherVerification)
    .innerJoin(user, eq(user.id, teacherVerification.userId))
    .orderBy(desc(teacherVerification.verifiedAt))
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
