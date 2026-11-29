import type { UserRole } from "@/lib/db/schema"

export function canWritePosts(role: UserRole | undefined) {
  return role === "teacher" || role === "admin"
}

export function canEditPost(
  actor: { id: string; role: UserRole } | null | undefined,
  authorId: string | null
) {
  if (!actor) return false
  if (actor.role === "admin") return true
  return actor.role === "teacher" && authorId === actor.id
}
