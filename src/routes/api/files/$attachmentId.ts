import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import {
  attachmentHeaders,
  openStoredFile,
} from "@/features/posts/attachments.server"
import { findAttachment } from "@/features/posts/store.server"
import { getDb } from "@/lib/db/client.server"

function notFound() {
  return new Response(null, { status: 404 })
}

export const Route = createFileRoute("/api/files/$attachmentId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = z.uuid().safeParse(params.attachmentId)
        const db = await getDb()
        if (!id.success || !db) return notFound()

        const found = await findAttachment(db, id.data)
        const file = found ? await openStoredFile(found.storedName) : null
        if (!found || !file) return notFound()

        return new Response(file.stream, {
          headers: attachmentHeaders(found.fileName, file.size),
        })
      },
    },
  },
})
