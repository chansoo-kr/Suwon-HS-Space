import { createFileRoute } from "@tanstack/react-router"
import { sql } from "drizzle-orm"
import { getDb } from "@/lib/db/client.server"

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const db = await getDb()
          await db?.execute(sql`select 1`)
          return Response.json({ status: "ok", database: db !== null })
        } catch {
          return Response.json({ status: "error" }, { status: 503 })
        }
      },
    },
  },
})
