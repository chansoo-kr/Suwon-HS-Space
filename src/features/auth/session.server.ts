import { getRequestHeaders } from "@tanstack/react-start/server"
import type { ServerContext } from "@/lib/auth.server"
import type { UserRole } from "@/lib/db/schema"
import { getServerContext } from "@/lib/auth.server"
import { USER_ROLES } from "@/lib/db/schema"

export function parseRole(value: unknown): UserRole {
  return USER_ROLES.find((role) => role === value) ?? "student"
}

export async function readSession(context: ServerContext) {
  const session = await context.auth.api.getSession({
    headers: getRequestHeaders(),
  })
  if (!session) return null
  return { ...session.user, role: parseRole(session.user.role) }
}

export type SessionUser = NonNullable<Awaited<ReturnType<typeof readSession>>>

export async function requireSession() {
  const context = await getServerContext()
  if (!context) throw new Error("auth_unavailable")
  const user = await readSession(context)
  if (!user) throw new Error("unauthorized")
  return { db: context.db, auth: context.auth, user }
}
