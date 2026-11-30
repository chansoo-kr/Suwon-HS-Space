import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vitest"
import { countUsers, recordBrowserVisit, recordVisit } from "./store.server"
import type { Db } from "@/lib/db/types"
import { session, user, visit } from "@/lib/db/schema"
import { createTestDb, insertTestUser } from "@/lib/db/testing"

const NOW = new Date("2027-01-15T03:00:00Z")
const TODAY = "2027-01-15"
const YESTERDAY = "2027-01-14"
const PHONE = "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e"
const LAPTOP = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d"
const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

function at(offsetMs: number) {
  return new Date(NOW.getTime() + offsetMs)
}

async function insertSession(
  db: Db,
  id: string,
  userId: string,
  lastUsed: Date,
  expiresAt: Date
) {
  await db.insert(session).values({
    id,
    token: `token-${id}`,
    userId,
    createdAt: lastUsed,
    updatedAt: lastUsed,
    expiresAt,
  })
}

async function lastSeenOf(db: Db, id: string) {
  const [row] = await db
    .select({ lastSeenOn: user.lastSeenOn })
    .from(user)
    .where(eq(user.id, id))
  return row.lastSeenOn
}

let db: Db

beforeEach(async () => {
  db = await createTestDb()
})

describe("user counts", () => {
  it("is zero on an empty site", async () => {
    expect(await countUsers(db, NOW)).toEqual({
      registered: 0,
      active: 0,
      today: 0,
    })
  })

  it("counts every account as registered, whatever its role", async () => {
    await insertTestUser(db, "a")
    await insertTestUser(db, "b", "teacher")
    await insertTestUser(db, "c", "admin")
    expect(await countUsers(db, NOW)).toEqual({
      registered: 3,
      active: 0,
      today: 0,
    })
  })

  it("counts a user with several devices once", async () => {
    await insertTestUser(db, "a")
    await insertSession(db, "phone", "a", at(-HOUR_MS), at(6 * DAY_MS))
    await insertSession(db, "laptop", "a", at(-2 * DAY_MS), at(5 * DAY_MS))
    expect(await countUsers(db, NOW)).toMatchObject({ active: 1 })
  })

  it("leaves out sessions last used before the window or already expired", async () => {
    await insertTestUser(db, "recent")
    await insertTestUser(db, "stale")
    await insertTestUser(db, "expired")
    await insertSession(db, "s1", "recent", at(-6 * DAY_MS), at(DAY_MS))
    await insertSession(db, "s2", "stale", at(-8 * DAY_MS), at(DAY_MS))
    await insertSession(db, "s3", "expired", at(-DAY_MS), at(-HOUR_MS))
    expect(await countUsers(db, NOW)).toMatchObject({ active: 1 })
  })

  it("counts today's visitors by the school's calendar day", async () => {
    await insertTestUser(db, "today")
    await insertTestUser(db, "yesterday")
    await insertTestUser(db, "never")
    await recordVisit(db, "today", TODAY)
    await recordVisit(db, "yesterday", "2027-01-14")
    expect(await countUsers(db, NOW)).toEqual({
      registered: 3,
      active: 2,
      today: 1,
    })
    expect(
      await countUsers(db, new Date("2027-01-15T15:30:00Z"))
    ).toMatchObject({ today: 0 })
  })

  it("keeps a visitor active after they sign out, until the window passes", async () => {
    await insertTestUser(db, "a")
    await recordVisit(db, "a", TODAY)
    expect(await countUsers(db, at(6 * DAY_MS))).toMatchObject({ active: 1 })
    expect(await countUsers(db, at(8 * DAY_MS))).toMatchObject({ active: 0 })
  })
})

describe("visit recording", () => {
  beforeEach(async () => {
    await insertTestUser(db, "a")
    await insertTestUser(db, "b")
  })

  it("marks only the visiting user", async () => {
    await recordVisit(db, "a", TODAY)
    expect(await lastSeenOf(db, "a")).toBe(TODAY)
    expect(await lastSeenOf(db, "b")).toBeNull()
  })

  it("moves forward to a later day and never back", async () => {
    await recordVisit(db, "a", TODAY)
    await recordVisit(db, "a", "2027-01-14")
    expect(await lastSeenOf(db, "a")).toBe(TODAY)
    await recordVisit(db, "a", "2027-01-16")
    expect(await lastSeenOf(db, "a")).toBe("2027-01-16")
  })
})

describe("visitors who are not signed in", () => {
  it("counts each browser once a day", async () => {
    expect(await recordBrowserVisit(db, PHONE, false, TODAY)).toBe(true)
    expect(await recordBrowserVisit(db, PHONE, false, TODAY)).toBe(false)
    expect(await recordBrowserVisit(db, LAPTOP, false, TODAY)).toBe(true)
    expect(await countUsers(db, NOW)).toEqual({
      registered: 0,
      active: 0,
      today: 2,
    })
  })

  it("adds them to the signed-in visitors of the day", async () => {
    await insertTestUser(db, "a")
    await recordVisit(db, "a", TODAY)
    await recordBrowserVisit(db, PHONE, false, TODAY)
    expect(await countUsers(db, NOW)).toMatchObject({ active: 1, today: 2 })
  })

  it("counts a person once when they sign in or out on the same browser", async () => {
    await insertTestUser(db, "a")
    await recordBrowserVisit(db, PHONE, false, TODAY)
    await recordVisit(db, "a", TODAY)
    expect(await recordBrowserVisit(db, PHONE, true, TODAY)).toBe(true)
    expect(await countUsers(db, NOW)).toMatchObject({ today: 1 })

    expect(await recordBrowserVisit(db, PHONE, false, TODAY)).toBe(false)
    expect(await countUsers(db, NOW)).toMatchObject({ today: 1 })
  })

  it("starts over the next day and clears earlier days", async () => {
    await recordBrowserVisit(db, PHONE, false, YESTERDAY)
    expect(await countUsers(db, NOW)).toMatchObject({ today: 0 })
    await recordBrowserVisit(db, LAPTOP, false, TODAY)
    expect(await db.select({ day: visit.day }).from(visit)).toEqual([
      { day: TODAY },
    ])
  })
})
