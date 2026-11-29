import { resolve } from "node:path"
import { drizzle } from "drizzle-orm/node-postgres"
import { migrate } from "drizzle-orm/node-postgres/migrator"
import { Pool } from "pg"
import * as schema from "./schema"
import type { Db } from "./types"
import { getEnv } from "@/lib/env"

const MIGRATIONS_FOLDER = "drizzle"

let ready: Promise<Db> | null = null

async function connect(url: string): Promise<Db> {
  const pool = new Pool({ connectionString: url, max: 10 })
  const db = drizzle(pool, { schema })
  await migrate(db, {
    migrationsFolder: resolve(process.cwd(), MIGRATIONS_FOLDER),
  })
  return db
}

export function getDb(): Promise<Db> | null {
  const url = getEnv().DATABASE_URL
  if (!url) return null
  ready ??= connect(url).catch((error: unknown) => {
    ready = null
    throw error
  })
  return ready
}
