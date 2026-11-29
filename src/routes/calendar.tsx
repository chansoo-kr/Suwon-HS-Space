import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { Fragment } from "react"
import { z } from "zod"
import { NowTag, PageHeader, Panel, RangeNav } from "@/components/layout/page"
import { monthScheduleQuery } from "@/features/neis/queries"
import {
  addMonths,
  formatYearMonth,
  isYearMonth,
  monthOf,
  todayKst,
} from "@/lib/date"
import { shortDate, shortRange } from "@/lib/format"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

export const Route = createFileRoute("/calendar")({
  validateSearch: z.object({
    month: z.string().refine(isYearMonth).optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => ({ month: search.month }),
  loader: async ({ context, deps }) => {
    const today = todayKst()
    const currentMonth = monthOf(today)
    const month = deps.month ?? currentMonth
    await context.queryClient.ensureQueryData(monthScheduleQuery(month))
    return { today, month, currentMonth }
  },
  head: () => ({
    meta: [{ title: `${m.calendar_title()} · ${m.app_name()}` }],
  }),
  component: CalendarPage,
})

function TodayLine({ today }: { today: string }) {
  return (
    <li className="flex h-8 items-center gap-4 px-5">
      <span className="w-28 shrink-0">
        <NowTag>{m.label_today()}</NowTag>
      </span>
      <span aria-hidden className="h-0.5 flex-1 rounded-full bg-brand" />
      <span className="font-mono text-xs text-brand tabular-nums">
        {shortDate(today)}
      </span>
    </li>
  )
}

function CalendarPage() {
  const { today, month, currentMonth } = Route.useLoaderData()
  const navigate = Route.useNavigate()
  const { data: events } = useSuspenseQuery(monthScheduleQuery(month))
  const goTo = (target: string) =>
    navigate({ search: target === currentMonth ? {} : { month: target } })
  const todayIndex =
    month === currentMonth
      ? events.filter((event) => event.to < today).length
      : -1

  return (
    <div className="max-w-3xl">
      <PageHeader title={m.calendar_title()}>
        <RangeNav
          label={formatYearMonth(month, getLocale())}
          previousLabel={m.month_prev()}
          nextLabel={m.month_next()}
          currentLabel={m.month_this()}
          isCurrent={month === currentMonth}
          onPrevious={() => goTo(addMonths(month, -1))}
          onNext={() => goTo(addMonths(month, 1))}
          onCurrent={() => goTo(currentMonth)}
        />
      </PageHeader>
      <Panel>
        {events.length === 0 && todayIndex < 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">
            {m.calendar_empty()}
          </p>
        ) : (
          <ul className="flex flex-col py-2">
            {events.map((event, index) => (
              <Fragment key={`${event.from}-${event.name}`}>
                {index === todayIndex ? <TodayLine today={today} /> : null}
                <li className="flex min-h-11 items-center gap-4 px-5">
                  <span className="w-28 shrink-0 font-mono text-sm text-muted-foreground tabular-nums">
                    {shortRange(event.from, event.to)}
                  </span>
                  <span className="text-sm">{event.name}</span>
                  {event.dayOff ? (
                    <span className="text-xs text-muted-foreground">
                      {m.calendar_day_off()}
                    </span>
                  ) : null}
                </li>
              </Fragment>
            ))}
            {todayIndex === events.length ? <TodayLine today={today} /> : null}
          </ul>
        )}
      </Panel>
    </div>
  )
}
