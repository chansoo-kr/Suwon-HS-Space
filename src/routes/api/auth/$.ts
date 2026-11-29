import { createFileRoute } from "@tanstack/react-router"
import { getServerContext } from "@/lib/auth.server"

async function handle({ request }: { request: Request }) {
  const context = await getServerContext()
  if (!context) return new Response(null, { status: 404 })
  return context.auth.handler(request)
}

export const Route = createFileRoute("/api/auth/$")({
  server: { handlers: { GET: handle, POST: handle } },
})
