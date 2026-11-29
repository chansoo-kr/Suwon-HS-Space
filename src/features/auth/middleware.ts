import { createMiddleware } from "@tanstack/react-start"
import { requireSession } from "./session.server"

export const authMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const { db, user } = await requireSession()
    return next({ context: { db, userId: user.id, role: user.role } })
  }
)

export const staffMiddleware = createMiddleware({ type: "function" })
  .middleware([authMiddleware])
  .server(async ({ next, context }) => {
    if (context.role !== "teacher" && context.role !== "admin") {
      throw new Error("forbidden")
    }
    return next()
  })

export const adminMiddleware = createMiddleware({ type: "function" })
  .middleware([authMiddleware])
  .server(async ({ next, context }) => {
    if (context.role !== "admin") throw new Error("forbidden")
    return next()
  })
