import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { PageHeader, Panel } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { revokeTeacher } from "@/features/teachers/functions"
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

function AdminTeachersPage() {
  const queryClient = useQueryClient()
  const { data: teachers } = useSuspenseQuery(teachersQuery)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const locale = getLocale()

  const revoke = async (userId: string) => {
    setPendingId(userId)
    try {
      await revokeTeacher({ data: { userId } })
      await queryClient.invalidateQueries({ queryKey: teachersQuery.queryKey })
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
      <Panel className="overflow-x-auto">
        {teachers.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">
            {m.admin_teachers_empty()}
          </p>
        ) : (
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b">
                <th scope="col" className={HEAD_CELL}>
                  {m.admin_col_name()}
                </th>
                <th scope="col" className={HEAD_CELL}>
                  {m.admin_col_certificate()}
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
                  <td className={CELL}>{teacher.subjectCn}</td>
                  <td className={`${CELL} text-dim`}>
                    {teacher.subjectOu ?? "–"}
                  </td>
                  <td
                    className={`${CELL} font-mono text-muted-foreground tabular-nums`}
                  >
                    {mediumDate(teacher.verifiedAt, locale)}
                  </td>
                  <td className={CELL}>
                    {teacher.revoked
                      ? m.admin_status_revoked()
                      : m.admin_status_active()}
                  </td>
                  <td className={`${CELL} text-right`}>
                    {teacher.revoked ? null : (
                      <Button
                        variant="destructive"
                        disabled={pendingId === teacher.userId}
                        onClick={() => revoke(teacher.userId)}
                      >
                        {m.admin_revoke()}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  )
}
