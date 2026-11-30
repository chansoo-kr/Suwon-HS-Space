import { and, eq, exists, gt, gte, isNull, lt, or, sql } from "drizzle-orm"
import { activeWindowStart } from "./active-window"
import type { Db } from "@/lib/db/types"
import { todayKst } from "@/lib/date"
import { session, user } from "@/lib/db/schema"

export async function recordVisit(db: Db, userId: string, today: string) {
  await db
    .update(user)
    .set({ lastSeenOn: today })
    .where(
      and(
        eq(user.id, userId),
        or(isNull(user.lastSeenOn), lt(user.lastSeenOn, today))
      )
    )
}

export async function countUsers(db: Db, now: Date) {
  const windowStart = activeWindowStart(now)
  const liveSession = db
    .select({ found: sql`1` })
    .from(session)
    .where(
      and(
        eq(session.userId, user.id),
        gt(session.expiresAt, now),
        gte(session.updatedAt, windowStart)
      )
    )
  const [registered, active, today] = await Promise.all([
    db.$count(user),
    db.$count(
      user,
      or(gte(user.lastSeenOn, todayKst(windowStart)), exists(liveSession))
    ),
    db.$count(user, eq(user.lastSeenOn, todayKst(now))),
  ])
  return { registered, active, today }
}
