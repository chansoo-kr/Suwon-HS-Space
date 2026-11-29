import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import type { FormEvent } from "react"
import type { UserRole } from "@/lib/db/schema"
import {
  EmptyText,
  PageHeader,
  Panel,
  PanelTitle,
} from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  findUsers,
  grantTeacher,
  revokeTeacher,
} from "@/features/teachers/functions"
import { teachersQuery } from "@/features/teachers/queries"
import { mediumDate } from "@/lib/format"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

export const Route = createFileRoute("/_authed/_admin/admin/teachers")({
  loader: ({ context }) => context.queryClient.ensureQueryData(teachersQuery),
  head: () => ({
    meta: [{ title: `${m.admin_teachers_title()} · ${m.app_name()}` }],
  }),
  component: AdminTeachersPage,
})

const HEAD_CELL = "h-11 px-5 text-left font-normal text-muted-foreground"
const CELL = "h-12 px-5"

type FoundUser = Awaited<ReturnType<typeof findUsers>>[number]

function roleLabel(role: UserRole) {
  return {
    student: m.role_student,
    teacher: m.role_teacher,
    admin: m.role_admin,
  }[role]()
}

function GrantPanel({ onGranted }: { onGranted: () => Promise<void> }) {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<Array<FoundUser> | null>(null)
  const [pending, setPending] = useState(false)

  const search = async (event?: FormEvent) => {
    event?.preventDefault()
    if (query.trim().length < 2) return
    setPending(true)
    try {
      setResults(await findUsers({ data: { query } }))
    } finally {
      setPending(false)
    }
  }

  const grant = async (userId: string) => {
    setPending(true)
    try {
      await grantTeacher({ data: { userId } })
      await onGranted()
      setResults(await findUsers({ data: { query } }))
    } finally {
      setPending(false)
    }
  }

  return (
    <Panel>
      <PanelTitle>{m.admin_grant_title()}</PanelTitle>
      <div className="flex flex-col gap-4 p-5">
        <p className="text-sm text-dim">{m.admin_grant_description()}</p>
        <form onSubmit={search} className="flex max-w-md items-center gap-2">
          <Input
            aria-label={m.admin_grant_placeholder()}
            placeholder={m.admin_grant_placeholder()}
            className="h-9"
            maxLength={100}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button
            type="submit"
            variant="outline"
            size="lg"
            disabled={pending || query.trim().length < 2}
          >
            {m.admin_grant_search()}
          </Button>
        </form>
        {results === null ? null : results.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {m.admin_grant_none()}
          </p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border">
            {results.map((found) => (
              <li
                key={found.userId}
                className="flex min-h-12 items-center gap-4 px-4 py-2 text-sm"
              >
                <span className="min-w-0 flex-1 truncate">
                  {found.displayName}
                  <span className="ml-2 text-muted-foreground">
                    {found.email ?? "–"}
                  </span>
                </span>
                {found.role === "student" ? (
                  <Button
                    size="lg"
                    disabled={pending}
                    onClick={() => grant(found.userId)}
                  >
                    {m.admin_grant()}
                  </Button>
                ) : (
                  <span className="text-dim">{roleLabel(found.role)}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}

function AdminTeachersPage() {
  const queryClient = useQueryClient()
  const { data: teachers } = useSuspenseQuery(teachersQuery)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const locale = getLocale()

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: teachersQuery.queryKey })

  const revoke = async (userId: string) => {
    setPendingId(userId)
    try {
      await revokeTeacher({ data: { userId } })
      await refresh()
    } finally {
      setPendingId(null)
    }
  }

  return (
    <>
      <PageHeader
        title={m.admin_teachers_title()}
        subtitle={m.admin_teachers_description()}
      />
      <div className="flex flex-col gap-6">
        <GrantPanel onGranted={refresh} />
        <Panel className="overflow-x-auto">
          {teachers.length === 0 ? (
            <EmptyText>{m.admin_teachers_empty()}</EmptyText>
          ) : (
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="border-b">
                  <th scope="col" className={HEAD_CELL}>
                    {m.admin_col_name()}
                  </th>
                  <th scope="col" className={HEAD_CELL}>
                    {m.admin_col_email()}
                  </th>
                  <th scope="col" className={HEAD_CELL}>
                    {m.admin_col_source()}
                  </th>
                  <th scope="col" className={HEAD_CELL}>
                    {m.admin_col_organization()}
                  </th>
                  <th scope="col" className={HEAD_CELL}>
                    {m.admin_col_verified()}
                  </th>
                  <th scope="col" className={HEAD_CELL}>
                    {m.admin_col_status()}
                  </th>
                  <th scope="col" className={HEAD_CELL}>
                    <span className="sr-only">{m.admin_revoke()}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {teachers.map((teacher) => (
                  <tr key={teacher.userId} className="border-b last:border-b-0">
                    <td className={CELL}>{teacher.displayName}</td>
                    <td className={`${CELL} text-dim`}>
                      {teacher.email ?? "–"}
                    </td>
                    <td className={CELL}>
                      {teacher.source === "epki"
                        ? `${m.admin_source_epki()} · ${teacher.subjectCn ?? ""}`
                        : m.admin_source_manual()}
                    </td>
                    <td className={`${CELL} text-dim`}>
                      {teacher.subjectOu ?? "–"}
                    </td>
                    <td
                      className={`${CELL} font-mono text-muted-foreground tabular-nums`}
                    >
                      {teacher.verifiedAt
                        ? mediumDate(teacher.verifiedAt, locale)
                        : "–"}
                    </td>
                    <td className={CELL}>
                      {teacher.role === "student"
                        ? m.admin_status_revoked()
                        : m.admin_status_active()}
                    </td>
                    <td className={`${CELL} text-right`}>
                      {teacher.role === "teacher" ? (
                        <Button
                          variant="destructive"
                          disabled={pendingId === teacher.userId}
                          onClick={() => revoke(teacher.userId)}
                        >
                          {m.admin_revoke()}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>
    </>
  )
}
