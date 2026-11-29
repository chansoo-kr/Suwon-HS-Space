import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import {
  grantTeacherAccess,
  listTeachers,
  revokeTeacherAccess,
  searchUsers,
} from "./store.server"
import { adminMiddleware } from "@/features/auth/middleware"
import { isPlaceholderEmail } from "@/features/auth/placeholder-email"
import { parseRole } from "@/features/auth/session.server"

const userIdSchema = z.object({ userId: z.string().min(1).max(64) })

function visibleEmail(email: string) {
  return isPlaceholderEmail(email) ? null : email
}

export const getTeachers = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async ({ context }) => {
    const rows = await listTeachers(context.db)
    return rows.map((row) => ({
      userId: row.userId,
      displayName: row.displayName,
      email: visibleEmail(row.email),
      role: parseRole(row.role),
      source: row.verifiedAt ? ("epki" as const) : ("manual" as const),
      subjectCn: row.subjectCn,
      subjectOu: row.subjectOu,
      verifiedAt: row.verifiedAt?.toISOString() ?? null,
    }))
  })

export const findUsers = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .validator(z.object({ query: z.string().trim().min(2).max(100) }))
  .handler(async ({ data, context }) => {
    const rows = await searchUsers(context.db, data.query)
    return rows.map((row) => ({
      ...row,
      email: visibleEmail(row.email),
      role: parseRole(row.role),
    }))
  })

export const grantTeacher = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(userIdSchema)
  .handler(async ({ data, context }) => ({
    ok: await grantTeacherAccess(context.db, data.userId),
  }))

export const revokeTeacher = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(userIdSchema)
  .handler(async ({ data, context }) => {
    await revokeTeacherAccess(
      context.db,
      context.userId,
      data.userId,
      new Date()
    )
    return { ok: true }
  })
