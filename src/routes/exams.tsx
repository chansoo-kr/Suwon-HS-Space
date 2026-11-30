import { useSuspenseQuery } from "@tanstack/react-query"
import { Link, createFileRoute } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { EmptyText, NowTag, PageHeader, Panel } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { classListQuery } from "@/features/neis/queries"
import { ExamScopes, ExamTable } from "@/features/posts/exam-table"
import {
  examRange,
  examStatus,
  pickCurrentExam,
} from "@/features/posts/exam-utils"
import { examTermLabel } from "@/features/posts/labels"
import { canWritePosts } from "@/features/posts/permissions"
import { WriteButton } from "@/features/posts/post-list"
import { examsQuery } from "@/features/posts/queries"
import { SectionTabs } from "@/features/posts/section-tabs"
import { ClassPicker } from "@/features/profile/class-picker"
import { todayKst } from "@/lib/date"
import { shortRange } from "@/lib/format"
import * as m from "@/paraglide/messages"

export const Route = createFileRoute("/exams")({
  loader: async ({ context }) => {
    const grade = context.viewer.classSelection?.grade
    await Promise.all([
      context.queryClient.ensureQueryData(classListQuery),
      grade ? context.queryClient.ensureQueryData(examsQuery(grade)) : null,
    ])
    return { today: todayKst() }
  },
  head: () => ({
    meta: [
      { title: `${m.exams_title()} · ${m.app_name()}` },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ExamsPage,
})

function ExamStatusTag({ status }: { status: ReturnType<typeof examStatus> }) {
  if (status.state === "in_progress") {
    return <NowTag>{m.exam_in_progress()}</NowTag>
  }
  if (status.state === "upcoming") {
    return (
      <span className="font-mono text-sm text-brand tabular-nums">
        {m.exam_dday({ days: status.days })}
      </span>
    )
  }
  return null
}

function ExamSchedule({ grade, today }: { grade: number; today: string }) {
  const { data: exams } = useSuspenseQuery(examsQuery(grade))
  const current = pickCurrentExam(exams, today)
  const others = exams.filter(
    (exam) => exam.id !== current?.id && exam.entries.length > 0
  )

  if (exams.length === 0) {
    return (
      <Panel>
        <EmptyText>{m.posts_empty_exams()}</EmptyText>
      </Panel>
    )
  }
  return (
    <div className="flex flex-col gap-8">
      {current ? (
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="flex flex-col gap-1">
              <h2 className="flex items-baseline gap-3 text-lg font-medium">
                {current.title}
                <ExamStatusTag status={examStatus(current, today)} />
              </h2>
              <span className="font-mono text-sm text-muted-foreground tabular-nums">
                {shortRange(examRange(current).from, examRange(current).to)}
              </span>
            </div>
            <Button variant="outline" size="lg" asChild>
              <Link to="/posts/$postId" params={{ postId: current.id }}>
                {m.exam_view_details()}
                <ChevronRight
                  data-icon="inline-end"
                  className="size-[18px] text-muted-foreground"
                  strokeWidth={1.5}
                />
              </Link>
            </Button>
          </div>
          <ExamTable entries={current.entries} today={today} />
          <ExamScopes entries={current.entries} />
        </section>
      ) : null}
      {others.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm text-dim">{m.exam_past()}</h2>
          <Panel>
            <ul className="flex flex-col divide-y">
              {others.map((exam) => (
                <li key={exam.id}>
                  <Link
                    to="/posts/$postId"
                    params={{ postId: exam.id }}
                    className="flex min-h-12 items-center gap-4 px-5 py-2 text-sm transition-colors hover:bg-secondary"
                  >
                    <span className="w-28 shrink-0 font-mono text-muted-foreground tabular-nums">
                      {shortRange(examRange(exam).from, examRange(exam).to)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {exam.title}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {exam.examYear} · {examTermLabel(exam.examTerm)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </section>
      ) : null}
    </div>
  )
}

function ExamsPage() {
  const { today } = Route.useLoaderData()
  const { viewer } = Route.useRouteContext()
  const selection = viewer.classSelection
  return (
    <>
      <PageHeader
        title={m.exams_title()}
        subtitle={
          selection
            ? m.class_picker_grade_option({ grade: selection.grade })
            : undefined
        }
      >
        <ClassPicker value={selection} />
        {canWritePosts(viewer.user?.role) ? <WriteButton kind="exam" /> : null}
      </PageHeader>
      <SectionTabs />
      {selection ? (
        <ExamSchedule grade={selection.grade} today={today} />
      ) : (
        <Panel>
          <EmptyText>{m.exam_pick_grade()}</EmptyText>
        </Panel>
      )}
    </>
  )
}
