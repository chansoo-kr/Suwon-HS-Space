import { and, count, countDistinct, gt, gte } from "drizzle-orm"
import { activeWindowStart } from "./active-window"
import type { Db } from "@/lib/db/types"
import { session, user } from "@/lib/db/schema"

export async function countUsers(db: Db, now: Date) {
  const [[registered], [active]] = await Promise.all([
    db.select({ value: count() }).from(user),
    db
      .select({ value: countDistinct(session.userId) })
      .from(session)
      .where(
        and(
          gt(session.expiresAt, now),
          gte(session.updatedAt, activeWindowStart(now))
        )
      ),
  ])
  return { registered: registered.value, active: active.value }
}
