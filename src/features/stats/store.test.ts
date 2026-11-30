import { beforeEach, describe, expect, it } from "vitest"
import { countUsers } from "./store.server"
import type { Db } from "@/lib/db/types"
import { session } from "@/lib/db/schema"
import { createTestDb, insertTestUser } from "@/lib/db/testing"

const NOW = new Date("2027-01-15T03:00:00Z")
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

let db: Db

beforeEach(async () => {
  db = await createTestDb()
})

describe("user counts", () => {
  it("is zero on an empty site", async () => {
    expect(await countUsers(db, NOW)).toEqual({ registered: 0, active: 0 })
  })

  it("counts every account as registered, whatever its role", async () => {
    await insertTestUser(db, "a")
    await insertTestUser(db, "b", "teacher")
    await insertTestUser(db, "c", "admin")
    expect(await countUsers(db, NOW)).toEqual({ registered: 3, active: 0 })
  })

  it("counts a user with several devices once", async () => {
    await insertTestUser(db, "a")
    await insertSession(db, "phone", "a", at(-HOUR_MS), at(6 * DAY_MS))
    await insertSession(db, "laptop", "a", at(-2 * DAY_MS), at(5 * DAY_MS))
    expect(await countUsers(db, NOW)).toEqual({ registered: 1, active: 1 })
  })

  it("leaves out sessions last used before the window or already expired", async () => {
    await insertTestUser(db, "recent")
    await insertTestUser(db, "stale")
    await insertTestUser(db, "expired")
    await insertSession(db, "s1", "recent", at(-6 * DAY_MS), at(DAY_MS))
    await insertSession(db, "s2", "stale", at(-8 * DAY_MS), at(DAY_MS))
    await insertSession(db, "s3", "expired", at(-DAY_MS), at(-HOUR_MS))
    expect(await countUsers(db, NOW)).toEqual({ registered: 3, active: 1 })
  })
})
