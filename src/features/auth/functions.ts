import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { z } from "zod"
import { safeNextPath } from "./paths"
import { loadViewer } from "./viewer.server"
import { getServerContext } from "@/lib/auth.server"

export const getViewer = createServerFn({ method: "GET" }).handler(() =>
  loadViewer()
)

export const startOAuthSignIn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      provider: z.enum(["google", "discord"]),
      next: z.string().max(500).optional(),
    })
  )
  .handler(async ({ data }) => {
    const context = await getServerContext()
    if (!context?.providers.includes(data.provider)) {
      throw new Error("auth_unavailable")
    }

    const next = encodeURIComponent(safeNextPath(data.next))
    const result = await context.auth.api.signInSocial({
      headers: getRequestHeaders(),
      body: {
        provider: data.provider,
        callbackURL: `/auth/complete?next=${next}`,
        errorCallbackURL: "/login?error=oauth",
        disableRedirect: true,
      },
    })
    if (!result.url) throw new Error("oauth_start_failed")
    return { url: result.url }
  })

export const signOut = createServerFn({ method: "POST" }).handler(async () => {
  const context = await getServerContext()
  await context?.auth.api.signOut({ headers: getRequestHeaders() })
  return { ok: true }
})
