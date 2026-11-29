import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import * as schema from "./schema"
import type { Db } from "./types"
import type { UserRole } from "./schema"

export async function createTestDb(): Promise<Db> {
  const db = drizzle(new PGlite(), { schema })
  await migrate(db, { migrationsFolder: "drizzle" })
  return db
}

export async function insertTestUser(
  db: Db,
  id: string,
  role: UserRole = "student"
) {
  await db.insert(schema.user).values({
    id,
    name: `사용자 ${id}`,
    email: `${id}@example.com`,
    emailVerified: true,
    role,
  })
}
