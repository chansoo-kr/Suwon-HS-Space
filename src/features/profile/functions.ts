import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { isValidClassSelection } from "./class-selection"
import { authMiddleware } from "@/features/auth/middleware"
import { readSession } from "@/features/auth/session.server"
import { writeClassCookie } from "@/features/auth/viewer.server"
import { getServerContext } from "@/lib/auth.server"
import { user } from "@/lib/db/schema"

const classSelectionSchema = z
  .object({ grade: z.number().int(), classNm: z.string() })
  .refine((value) => isValidClassSelection(value.grade, value.classNm))

export const saveClassSelection = createServerFn({ method: "POST" })
  .validator(classSelectionSchema)
  .handler(async ({ data }) => {
    writeClassCookie(data)

    const context = await getServerContext()
    const sessionUser = context ? await readSession(context) : null
    if (context && sessionUser) {
      await context.db
        .update(user)
        .set({ grade: data.grade, classNo: data.classNm })
        .where(eq(user.id, sessionUser.id))
    }
    return { ok: true }
  })

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z
      .object({
        displayName: z.string().trim().min(1).max(60).optional(),
        locale: z.enum(["ko", "en"]).optional(),
      })
      .refine((value) => value.displayName ?? value.locale)
  )
  .handler(async ({ data, context }) => {
    await context.db
      .update(user)
      .set({
        ...(data.displayName ? { name: data.displayName } : {}),
        ...(data.locale ? { locale: data.locale } : {}),
      })
      .where(eq(user.id, context.userId))
    return { ok: true }
  })
