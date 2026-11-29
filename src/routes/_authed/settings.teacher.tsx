import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { PageHeader, Panel } from "@/components/layout/page"
import { teacherVerificationQuery } from "@/features/epki/queries"
import { TeacherVerifyForm } from "@/features/epki/verify-form"
import { mediumDate } from "@/lib/format"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

export const Route = createFileRoute("/_authed/settings/teacher")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(teacherVerificationQuery),
  head: () => ({
    meta: [{ title: `${m.teacher_title()} · ${m.app_name()}` }],
  }),
  component: TeacherVerificationPage,
})

function TeacherVerificationPage() {
  const { data: verification } = useSuspenseQuery(teacherVerificationQuery)
  const locale = getLocale()

  return (
    <div className="max-w-xl">
      <PageHeader title={m.teacher_title()} />
      {verification?.revoked ? (
        <Panel>
          <p className="px-5 py-6 text-sm text-destructive">
            {m.teacher_error_access_revoked()}
          </p>
        </Panel>
      ) : verification ? (
        <Panel>
          <div className="flex flex-col gap-2 p-5">
            <p className="text-base font-medium">{m.teacher_success()}</p>
            <p className="text-sm text-dim">
              {m.teacher_verified_as({ name: verification.subjectCn })}
            </p>
            <p className="font-mono text-xs text-muted-foreground tabular-nums">
              {m.teacher_verified_on({
                date: mediumDate(verification.verifiedAt, locale),
              })}
              {" · "}
              {m.teacher_cert_expires({
                date: mediumDate(verification.certNotAfter, locale),
              })}
            </p>
          </div>
        </Panel>
      ) : (
        <>
          <p className="mb-4 text-sm text-dim">{m.teacher_intro()}</p>
          <Panel>
            <TeacherVerifyForm />
          </Panel>
          <p className="mt-4 text-sm text-muted-foreground">
            {m.teacher_privacy()}
          </p>
        </>
      )}
    </div>
  )
}
