import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import type { ClassSelection } from "@/features/profile/class-selection"
import { NowTag, PageHeader, Panel, RangeNav } from "@/components/layout/page"
import { classListQuery, weekTimetableQuery } from "@/features/neis/queries"
import { ClassPicker } from "@/features/profile/class-picker"
import {
  addDays,
  displayWeekStart,
  isIsoDate,
  schoolWeek,
  startOfWeek,
  todayKst,
} from "@/lib/date"
import { shortDate, shortRange, weekdayShort } from "@/lib/format"
import { cn } from "@/lib/utils"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

export const Route = createFileRoute("/timetable")({
  validateSearch: z.object({
    week: z.string().refine(isIsoDate).optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: async ({ context, deps }) => {
    const today = todayKst()
    const currentWeek = displayWeekStart(today)
    const week = deps.week ? startOfWeek(deps.week) : currentWeek
    const selection = context.viewer.classSelection
    await Promise.all([
      context.queryClient.ensureQueryData(classListQuery),
      selection
        ? context.queryClient.ensureQueryData(
            weekTimetableQuery(week, selection)
          )
        : null,
    ])
    return { today, week, currentWeek }
  },
  head: () => ({
    meta: [{ title: `${m.timetable_title()} · ${m.app_name()}` }],
  }),
  component: TimetablePage,
})

function WeekTable({
  week,
  today,
  selection,
}: {
  week: string
  today: string
  selection: ClassSelection
}) {
  const { data } = useSuspenseQuery(weekTimetableQuery(week, selection))
  const locale = getLocale()
  const days = schoolWeek(week)
  const lastPeriod = Math.max(
    0,
    ...data.flatMap((day) => day.periods.map((entry) => entry.period))
  )
  if (lastPeriod === 0) {
    return (
      <Panel>
        <p className="px-5 py-6 text-sm text-muted-foreground">
          {m.timetable_empty()}
        </p>
      </Panel>
    )
  }

  const subjectsAt = (date: string, period: number) =>
    data
      .find((day) => day.date === date)
      ?.periods.find((entry) => entry.period === period)?.subjects ?? []

  return (
    <Panel className="overflow-x-auto">
      <table className="w-full min-w-[600px] table-fixed border-collapse text-sm">
        <thead>
          <tr>
            <th
              scope="col"
              className="h-12 w-14 border-b px-4 text-left font-normal text-muted-foreground"
            >
              <span className="sr-only">{m.timetable_period_header()}</span>
            </th>
            {days.map((day) => (
              <th
                key={day}
                scope="col"
                aria-current={day === today ? "date" : undefined}
                className={cn(
                  "h-12 border-b border-l px-4 text-left font-medium",
                  day === today &&
                    "bg-secondary shadow-[inset_0_2px_0_var(--brand)]"
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-baseline gap-2">
                    {weekdayShort(day, locale)}
                    <span className="font-mono font-normal text-muted-foreground tabular-nums">
                      {shortDate(day)}
                    </span>
                  </span>
                  {day === today ? (
                    <span className="hidden lg:inline-flex">
                      <NowTag>{m.label_today()}</NowTag>
                    </span>
                  ) : null}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: lastPeriod }, (_, index) => index + 1).map(
            (period) => (
              <tr key={period} className="border-b last:border-b-0">
                <th
                  scope="row"
                  aria-label={m.timetable_period({ period })}
                  className="h-12 px-4 text-left font-mono font-normal text-muted-foreground tabular-nums"
                >
                  {period}
                </th>
                {days.map((day) => (
                  <td
                    key={day}
                    className={cn(
                      "h-12 border-l px-4",
                      day === today && "bg-secondary"
                    )}
                  >
                    {subjectsAt(day, period).join(" · ")}
                  </td>
                ))}
              </tr>
            )
          )}
        </tbody>
      </table>
    </Panel>
  )
}

function TimetablePage() {
  const { today, week, currentWeek } = Route.useLoaderData()
  const { viewer } = Route.useRouteContext()
  const navigate = Route.useNavigate()
  const selection = viewer.classSelection
  const days = schoolWeek(week)
  const goTo = (target: string) =>
    navigate({ search: target === currentWeek ? {} : { week: target } })

  return (
    <>
      <PageHeader
        title={m.timetable_title()}
        subtitle={selection ? m.grade_class(selection) : undefined}
      >
        <ClassPicker value={selection} />
        <RangeNav
          label={shortRange(days[0], days[4])}
          previousLabel={m.week_prev()}
          nextLabel={m.week_next()}
          currentLabel={m.week_this()}
          isCurrent={week === currentWeek}
          onPrevious={() => goTo(addDays(week, -7))}
          onNext={() => goTo(addDays(week, 7))}
          onCurrent={() => goTo(currentWeek)}
        />
      </PageHeader>
      {selection ? (
        <>
          <WeekTable week={week} today={today} selection={selection} />
          <p className="mt-4 text-sm text-muted-foreground">
            {m.timetable_note()}
          </p>
        </>
      ) : (
        <Panel>
          <p className="px-5 py-6 text-sm text-muted-foreground">
            {m.class_picker_prompt()}
          </p>
        </Panel>
      )}
    </>
  )
}
