import { createFileRoute } from "@tanstack/react-router"
import { getCookie, setCookie } from "@tanstack/react-start/server"
import { safeNextPath } from "@/features/auth/paths"
import { readSession } from "@/features/auth/session.server"
import { getServerContext } from "@/lib/auth.server"
import { getEnv } from "@/lib/env"

const LOCALE_COOKIE = "shs_locale"
const LOCALE_MAX_AGE_SECONDS = 34_560_000

function redirectTo(path: string) {
  return new Response(null, {
    status: 302,
    headers: { Location: new URL(path, getEnv().SITE_URL).toString() },
  })
}

export const Route = createFileRoute("/auth/complete")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const context = await getServerContext()
        const user = context ? await readSession(context) : null
        if (!user) return redirectTo("/login?error=oauth")

        if (user.locale && user.locale !== getCookie(LOCALE_COOKIE)) {
          setCookie(LOCALE_COOKIE, user.locale, {
            path: "/",
            sameSite: "lax",
            maxAge: LOCALE_MAX_AGE_SECONDS,
          })
        }

        const next = new URL(request.url).searchParams.get("next")
        return redirectTo(safeNextPath(next))
      },
    },
  },
})
