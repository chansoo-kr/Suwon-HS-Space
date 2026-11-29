import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { listTeacherVerifications, revokeTeacherAccess } from "./store.server"
import { adminMiddleware } from "@/features/auth/middleware"

export const listTeachers = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async ({ context }) => {
    const rows = await listTeacherVerifications(context.db)
    return rows.map((row) => ({
      userId: row.userId,
      displayName: row.displayName,
      subjectCn: row.subjectCn,
      subjectOu: row.subjectOu,
      certNotAfter: row.certNotAfter.toISOString(),
      verifiedAt: row.verifiedAt.toISOString(),
      revoked: row.revokedAt !== null,
    }))
  })

export const revokeTeacher = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(z.object({ userId: z.string().min(1).max(64) }))
  .handler(async ({ data, context }) => {
    await revokeTeacherAccess(
      context.db,
      context.userId,
      data.userId,
      new Date()
    )
    return { ok: true }
  })
