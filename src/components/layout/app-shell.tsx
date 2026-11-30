import { Link, useRouterState } from "@tanstack/react-router"
import { LogIn, Settings, ShieldCheck, UserRound } from "lucide-react"
import {
  LINK_NAV,
  MAIN_NAV,
  MOBILE_NAV,
  POST_NAV,
  isNavItemActive,
} from "./nav"
import { LocaleButton, ThemeButton } from "./preferences"
import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import type { Viewer } from "@/features/auth/viewer.server"
import { cn } from "@/lib/utils"
import * as m from "@/paraglide/messages"

const ROW =
  "flex h-9 items-center gap-2.5 rounded-lg px-2 text-sm text-dim transition-colors hover:bg-secondary hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:font-medium data-[status=active]:text-foreground"

function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <Icon
      className="size-[18px] shrink-0 text-muted-foreground"
      strokeWidth={1.5}
    />
  )
}

function Wordmark() {
  return (
    <Link to="/" className="text-base font-medium tracking-normal">
      {m.app_name()}
    </Link>
  )
}

function Sidebar({ viewer }: { viewer: Viewer }) {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r bg-sidebar p-4 md:flex">
      <div className="flex h-9 items-center px-2">
        <Wordmark />
      </div>
      <nav aria-label={m.nav_main()} className="mt-6 flex flex-col gap-0.5">
        {MAIN_NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            activeOptions={{ exact: item.exact }}
            className={ROW}
          >
            <RowIcon icon={item.icon} />
            {item.label()}
          </Link>
        ))}
        {[POST_NAV, LINK_NAV].map((group) => (
          <div
            key={group[0].to}
            className="mt-4 flex flex-col gap-0.5 border-t pt-4"
          >
            {group.map((item) => (
              <Link key={item.to} to={item.to} className={ROW}>
                <RowIcon icon={item.icon} />
                {item.label()}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-0.5">
        {viewer.user?.role === "admin" ? (
          <Link to="/admin/teachers" className={ROW}>
            <RowIcon icon={ShieldCheck} />
            {m.nav_admin_teachers()}
          </Link>
        ) : null}
        {viewer.user ? (
          <Link to="/settings" className={ROW}>
            <RowIcon icon={Settings} />
            <span className="truncate">
              {viewer.user.name || m.nav_settings()}
            </span>
          </Link>
        ) : (
          <Link to="/login" className={ROW}>
            <RowIcon icon={LogIn} />
            {m.nav_login()}
          </Link>
        )}
        <div className="mt-2 flex items-center justify-between border-t pt-2">
          <LocaleButton signedIn={viewer.user !== null} />
          <ThemeButton />
        </div>
      </div>
    </aside>
  )
}

function MobileHeader({ viewer }: { viewer: Viewer }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background px-4 md:hidden">
      <Wordmark />
      <div className="flex items-center">
        <LocaleButton signedIn={viewer.user !== null} />
        <ThemeButton />
        <Link
          to={viewer.user ? "/settings" : "/login"}
          aria-label={viewer.user ? m.nav_settings() : m.nav_login()}
          className="flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-secondary"
        >
          <RowIcon icon={viewer.user ? UserRound : LogIn} />
        </Link>
      </div>
    </header>
  )
}

function MobileTabs() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  return (
    <nav
      aria-label={m.nav_main()}
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {MOBILE_NAV.map((item) => {
        const active = isNavItemActive(item, pathname)
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-14 flex-col items-center justify-center gap-1 text-xs text-muted-foreground transition-colors",
              active && "font-medium text-foreground"
            )}
          >
            <item.icon className="size-5" strokeWidth={1.5} />
            {item.label()}
          </Link>
        )
      })}
    </nav>
  )
}

export function AppShell({
  viewer,
  children,
}: {
  viewer: Viewer
  children: ReactNode
}) {
  return (
    <div className="min-h-svh">
      <Sidebar viewer={viewer} />
      <MobileHeader viewer={viewer} />
      <main className="md:pl-60">
        <div className="mx-auto w-full max-w-[1120px] px-4 pt-6 pb-24 md:px-8 md:pt-10 md:pb-16">
          {children}
        </div>
      </main>
      <MobileTabs />
    </div>
  )
}
