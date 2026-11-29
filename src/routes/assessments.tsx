import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { Fragment } from "react"
import { z } from "zod"
import type { ClassSelection } from "@/features/profile/class-selection"
import {
  EmptyText,
  PageHeader,
  Panel,
  RangeNav,
} from "@/components/layout/page"
import { TodayLine } from "@/components/layout/today-line"
import { classListQuery } from "@/features/neis/queries"
import { canWritePosts } from "@/features/posts/permissions"
import { PostRow, WriteButton } from "@/features/posts/post-list"
import { assessmentsQuery } from "@/features/posts/queries"
import { SectionTabs } from "@/features/posts/section-tabs"
import { ClassPicker } from "@/features/profile/class-picker"
import {
  addDays,
  addMonths,
  formatYearMonth,
  isYearMonth,
  monthOf,
  monthRange,
  todayKst,
} from "@/lib/date"
import { shortDate, weekdayShort } from "@/lib/format"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

const UPCOMING_DAYS = 90

export const Route = createFileRoute("/assessments")({
  validateSearch: z.object({
    month: z.string().refine(isYearMonth).optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => ({ month: search.month }),
  loader: async ({ context, deps }) => {
    const today = todayKst()
    const month = deps.month ?? null
    const range = month
      ? monthRange(month)
      : { from: today, to: addDays(today, UPCOMING_DAYS) }
    const selection = context.viewer.classSelection
    await Promise.all([
      context.queryClient.ensureQueryData(classListQuery),
      selection
        ? context.queryClient.ensureQueryData(
            assessmentsQuery(selection, range.from, range.to)
          )
        : null,
    ])
    return { today, month, range, currentMonth: monthOf(today) }
  },
  head: () => ({
    meta: [
      { title: `${m.assessments_title()} · ${m.app_name()}` },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AssessmentsPage,
})

function AssessmentList({
  selection,
  range,
  today,
  showToday,
  emptyText,
}: {
  selection: ClassSelection
  range: { from: string; to: string }
  today: string
  showToday: boolean
  emptyText: string
}) {
  const { data: assessments } = useSuspenseQuery(
    assessmentsQuery(selection, range.from, range.to)
  )
  const locale = getLocale()
  const todayIndex = showToday
    ? assessments.filter((item) => (item.dueDate ?? "") < today).length
    : -1

  if (assessments.length === 0) return <EmptyText>{emptyText}</EmptyText>
  return (
    <ul className="flex flex-col py-2">
      {assessments.map((assessment, index) => {
        const dueDate = assessment.dueDate ?? ""
        const startsDay = assessments[index - 1]?.dueDate !== dueDate
        return (
          <Fragment key={assessment.id}>
            {index === todayIndex ? <TodayLine today={today} /> : null}
            <PostRow
              post={assessment}
              leading={
                <span className="flex w-20 shrink-0 items-baseline gap-2 font-mono text-sm text-muted-foreground tabular-nums">
                  {startsDay ? (
                    <>
                      {shortDate(dueDate)}
                      <span className="font-sans text-xs">
                        {weekdayShort(dueDate, locale)}
                      </span>
                    </>
                  ) : null}
                </span>
              }
            />
          </Fragment>
        )
      })}
      {todayIndex === assessments.length ? <TodayLine today={today} /> : null}
    </ul>
  )
}

function AssessmentsPage() {
  const { today, month, range, currentMonth } = Route.useLoaderData()
  const { viewer } = Route.useRouteContext()
  const navigate = Route.useNavigate()
  const selection = viewer.classSelection
  const goTo = (target: string | null) =>
    navigate({ search: target ? { month: target } : {} })

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={m.assessments_title()}
        subtitle={selection ? m.grade_class(selection) : undefined}
      >
        <ClassPicker value={selection} />
        {canWritePosts(viewer.user?.role) ? (
          <WriteButton kind="assessment" />
        ) : null}
      </PageHeader>
      <div className="flex flex-wrap items-start justify-between gap-x-6">
        <SectionTabs />
        <div className="mb-6">
          <RangeNav
            label={
              month
                ? formatYearMonth(month, getLocale())
                : m.assessments_upcoming()
            }
            previousLabel={m.month_prev()}
            nextLabel={m.month_next()}
            currentLabel={m.assessments_upcoming()}
            isCurrent={month === null}
            onPrevious={() => goTo(month ? addMonths(month, -1) : currentMonth)}
            onNext={() => goTo(addMonths(month ?? currentMonth, 1))}
            onCurrent={() => goTo(null)}
          />
        </div>
      </div>
      <Panel>
        {selection ? (
          <AssessmentList
            selection={selection}
            range={range}
            today={today}
            showToday={month === currentMonth}
            emptyText={
              month
                ? m.posts_empty_assessments()
                : m.posts_empty_upcoming_assessments()
            }
          />
        ) : (
          <EmptyText>{m.posts_pick_class()}</EmptyText>
        )}
      </Panel>
    </div>
  )
}
