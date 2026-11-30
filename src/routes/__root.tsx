import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router"
import appCss from "../styles.css?url"
import type { QueryClient } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { AppShell } from "@/components/layout/app-shell"
import { THEME_INIT_SCRIPT } from "@/components/layout/theme"
import { viewerQueryOptions } from "@/features/auth/queries"
import { useVisitBeacon } from "@/features/stats/visit-beacon"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    beforeLoad: async ({ context }) => ({
      viewer: await context.queryClient.fetchQuery(viewerQueryOptions),
    }),
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: m.app_name() },
        { name: "description", content: m.app_description() },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "icon", href: "/favicon.ico", sizes: "16x16 32x32 48x48" },
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      ],
    }),
    shellComponent: RootDocument,
    component: RootLayout,
  }
)

function RootLayout() {
  const { viewer } = Route.useRouteContext()
  useVisitBeacon()
  return (
    <AppShell viewer={viewer}>
      <Outlet />
    </AppShell>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang={getLocale()} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
