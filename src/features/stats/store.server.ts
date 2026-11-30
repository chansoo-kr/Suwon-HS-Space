import { and, eq, exists, gt, gte, isNull, lt, or, sql } from "drizzle-orm"
import { activeWindowStart } from "./active-window"
import type { Db } from "@/lib/db/types"
import { todayKst } from "@/lib/date"
import { session, user, visit } from "@/lib/db/schema"

export const DAILY_VISIT_LIMIT = 20_000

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

async function insertBrowserVisit(
  db: Db,
  visitorId: string,
  signedIn: boolean,
  today: string
) {
  if (signedIn) {
    return db
      .insert(visit)
      .values({ day: today, visitorId, signedIn: true })
      .onConflictDoUpdate({
        target: [visit.day, visit.visitorId],
        set: { signedIn: true },
        setWhere: eq(visit.signedIn, false),
      })
      .returning({ day: visit.day })
  }
  const visitsToday = await db.$count(visit, eq(visit.day, today))
  if (visitsToday >= DAILY_VISIT_LIMIT) return []
  return db
    .insert(visit)
    .values({ day: today, visitorId })
    .onConflictDoNothing()
    .returning({ day: visit.day })
}

export async function recordBrowserVisit(
  db: Db,
  visitorId: string,
  signedIn: boolean,
  today: string
) {
  const changed = await insertBrowserVisit(db, visitorId, signedIn, today)
  if (changed.length === 0) return false
  await db.delete(visit).where(lt(visit.day, today))
  return true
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
  const today = todayKst(now)
  const [registered, active, members, guests] = await Promise.all([
    db.$count(user),
    db.$count(
      user,
      or(gte(user.lastSeenOn, todayKst(windowStart)), exists(liveSession))
    ),
    db.$count(user, eq(user.lastSeenOn, today)),
    db.$count(visit, and(eq(visit.day, today), eq(visit.signedIn, false))),
  ])
  return { registered, active, today: members + guests }
}
