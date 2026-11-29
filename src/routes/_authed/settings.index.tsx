import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { Link, createFileRoute, useRouter } from "@tanstack/react-router"
import { useState } from "react"
import type { FormEvent, ReactNode } from "react"
import { PageHeader, Panel, PanelTitle } from "@/components/layout/page"
import { switchLocale, themeLabel } from "@/components/layout/preferences"
import { THEMES, useTheme } from "@/components/layout/theme"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { signOut } from "@/features/auth/functions"
import { viewerQueryOptions } from "@/features/auth/queries"
import { teacherVerificationQuery } from "@/features/epki/queries"
import { classListQuery } from "@/features/neis/queries"
import { ClassPicker } from "@/features/profile/class-picker"
import { saveProfile } from "@/features/profile/functions"
import { cn } from "@/lib/utils"
import * as m from "@/paraglide/messages"

export const Route = createFileRoute("/_authed/settings/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(classListQuery),
      context.queryClient.ensureQueryData(teacherVerificationQuery),
    ]),
  head: () => ({
    meta: [{ title: `${m.settings_title()} · ${m.app_name()}` }],
  }),
  component: SettingsPage,
})

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-2">
      <span className="text-sm text-dim">{label}</span>
      {children}
    </div>
  )
}

function roleLabel(role: "student" | "teacher" | "admin") {
  return {
    student: m.role_student,
    teacher: m.role_teacher,
    admin: m.role_admin,
  }[role]()
}

function NameForm({ initialName }: { initialName: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [name, setName] = useState(initialName)
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle")
  const trimmed = name.trim()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (trimmed.length === 0 || trimmed === initialName) return
    setState("saving")
    try {
      await saveProfile({ data: { displayName: trimmed } })
      await queryClient.invalidateQueries({
        queryKey: viewerQueryOptions.queryKey,
      })
      await router.invalidate()
      setState("saved")
    } catch {
      setState("idle")
    }
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <Input
        aria-label={m.settings_display_name()}
        className="h-9 w-48 bg-card"
        maxLength={60}
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          setState("idle")
        }}
      />
      <Button
        type="submit"
        variant="outline"
        size="lg"
        disabled={
          state === "saving" || trimmed.length === 0 || trimmed === initialName
        }
      >
        {state === "saved" ? m.settings_saved() : m.settings_save()}
      </Button>
    </form>
  )
}

function ThemeChoice() {
  const { theme, setTheme } = useTheme()
  return (
    <div className="flex gap-1 rounded-lg border p-0.5">
      {THEMES.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={theme === option}
          onClick={() => setTheme(option)}
          className={cn(
            "h-8 rounded-md px-3 text-sm text-dim transition-colors hover:text-foreground",
            theme === option && "bg-secondary font-medium text-foreground"
          )}
        >
          {themeLabel(option)}
        </button>
      ))}
    </div>
  )
}

function SettingsPage() {
  const { user, viewer } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const { data: teacher } = useSuspenseQuery(teacherVerificationQuery)
  const verified = teacher !== null && !teacher.revoked

  const logOut = async () => {
    await signOut()
    queryClient.clear()
    window.location.assign("/")
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title={m.settings_title()} />
      <div className="flex flex-col gap-6">
        <Panel>
          <PanelTitle>{m.settings_account()}</PanelTitle>
          <div className="flex flex-col divide-y">
            <Row label={m.settings_display_name()}>
              <NameForm initialName={user.name} />
            </Row>
            <Row label={m.settings_email()}>
              <span className="text-sm">{user.email ?? "–"}</span>
            </Row>
            <Row label={m.settings_role()}>
              <span className="text-sm">{roleLabel(user.role)}</span>
            </Row>
            <Row label={m.settings_class()}>
              <ClassPicker value={viewer.classSelection} />
            </Row>
          </div>
        </Panel>
        <Panel>
          <PanelTitle>{m.settings_display()}</PanelTitle>
          <div className="flex flex-col divide-y">
            <Row label={m.language_label()}>
              <Button
                variant="outline"
                size="lg"
                onClick={() => switchLocale(true)}
              >
                {m.language_switch()}
              </Button>
            </Row>
            <Row label={m.theme_label()}>
              <ThemeChoice />
            </Row>
          </div>
        </Panel>
        <Panel>
          <PanelTitle>{m.settings_teacher()}</PanelTitle>
          <div className="flex flex-wrap items-center justify-between gap-4 p-5">
            <p className="max-w-md text-sm text-dim">
              {m.settings_teacher_description()}
            </p>
            <Button
              variant={verified ? "outline" : "default"}
              size="lg"
              asChild
            >
              <Link to="/settings/teacher">
                {verified
                  ? m.settings_teacher_done()
                  : m.settings_teacher_start()}
              </Link>
            </Button>
          </div>
        </Panel>
        <Button
          variant="ghost"
          size="lg"
          className="self-start"
          onClick={logOut}
        >
          {m.nav_logout()}
        </Button>
      </div>
    </div>
  )
}
