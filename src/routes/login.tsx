import { createFileRoute, redirect } from "@tanstack/react-router"
import { useState } from "react"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { startOAuthSignIn } from "@/features/auth/functions"
import { safeNextPath } from "@/features/auth/paths"
import * as m from "@/paraglide/messages"

const PROVIDERS = [
  { id: "google", label: m.login_google },
  { id: "discord", label: m.login_discord },
] as const

export const Route = createFileRoute("/login")({
  validateSearch: z.object({
    next: z.string().optional().catch(undefined),
    error: z.string().optional().catch(undefined),
  }),
  beforeLoad: ({ context, search }) => {
    if (context.viewer.user) {
      throw redirect({ href: safeNextPath(search.next) })
    }
  },
  head: () => ({ meta: [{ title: `${m.login_title()} · ${m.app_name()}` }] }),
  component: LoginPage,
})

function LoginPage() {
  const { viewer } = Route.useRouteContext()
  const search = Route.useSearch()
  const providers = PROVIDERS.filter((provider) =>
    viewer.providers.includes(provider.id)
  )
  const [pending, setPending] = useState<string | null>(null)
  const [failed, setFailed] = useState(search.error !== undefined)

  const signIn = async (provider: (typeof PROVIDERS)[number]["id"]) => {
    setPending(provider)
    setFailed(false)
    try {
      const { url } = await startOAuthSignIn({
        data: { provider, next: search.next },
      })
      window.location.assign(url)
    } catch {
      setFailed(true)
      setPending(null)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 pt-8 md:pt-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-8 font-medium">{m.login_title()}</h1>
        <p className="text-sm text-dim">{m.login_description()}</p>
      </div>
      {providers.length > 0 ? (
        <div className="flex flex-col gap-2">
          {providers.map((provider, index) => (
            <Button
              key={provider.id}
              variant={index === 0 ? "default" : "outline"}
              className="h-11"
              disabled={pending !== null}
              onClick={() => signIn(provider.id)}
            >
              {provider.label()}
            </Button>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border bg-card px-4 py-3 text-sm text-dim">
          {m.login_unavailable()}
        </p>
      )}
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          {m.login_error()}
        </p>
      ) : null}
    </div>
  )
}
