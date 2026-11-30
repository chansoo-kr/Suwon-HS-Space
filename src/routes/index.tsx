import { useSuspenseQuery } from "@tanstack/react-query"
import { Link, createFileRoute } from "@tanstack/react-router"
import type { ReactNode } from "react"
import type { ClassSelection } from "@/features/profile/class-selection"
import {
  EmptyText,
  NowTag,
  PageHeader,
  Panel,
  PanelTitle,
} from "@/components/layout/page"
import { MealBlock, nextMealType } from "@/features/neis/meal-view"
import {
  classListQuery,
  monthScheduleQuery,
  weekMealsQuery,
  weekTimetableQuery,
} from "@/features/neis/queries"
import {
  assessmentsQuery,
  examsQuery,
  noticesQuery,
} from "@/features/posts/queries"
import {
  TODAY_ASSESSMENT_DAYS,
  TODAY_NOTICE_LIMIT,
  TodayAssessments,
  TodayExam,
  TodayNotices,
} from "@/features/posts/today-panels"
import { ClassPicker } from "@/features/profile/class-picker"
import { userStatsQuery } from "@/features/stats/queries"
import { UserStats } from "@/features/stats/user-stats"
import {
  addDays,
  addMonths,
  minutesOfDayKst,
  monthOf,
  startOfWeek,
  todayKst,
} from "@/lib/date"
import { longDate, shortRange } from "@/lib/format"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

const UPCOMING_LIMIT = 6

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    const today = todayKst()
    const week = startOfWeek(today)
    const month = monthOf(today)
    const selection = context.viewer.classSelection
    await Promise.all([
      context.queryClient.ensureQueryData(weekMealsQuery(week)),
      context.queryClient.ensureQueryData(monthScheduleQuery(month)),
      context.queryClient.ensureQueryData(
        monthScheduleQuery(addMonths(month, 1))
      ),
      context.queryClient.ensureQueryData(classListQuery),
      context.queryClient.prefetchQuery(userStatsQuery),
      selection
        ? context.queryClient.ensureQueryData(
            weekTimetableQuery(week, selection)
          )
        : null,
      ...(selection
        ? [
            context.queryClient.prefetchQuery(examsQuery(selection.grade)),
            context.queryClient.prefetchQuery(
              noticesQuery(selection, TODAY_NOTICE_LIMIT)
            ),
            context.queryClient.prefetchQuery(
              assessmentsQuery(
                selection,
                today,
                addDays(today, TODAY_ASSESSMENT_DAYS)
              )
            ),
          ]
        : []),
    ])
    return { today, minutes: minutesOfDayKst() }
  },
  component: TodayPage,
})

function PanelLink({
  to,
  children,
}: {
  to: "/meals" | "/timetable" | "/calendar"
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className="text-sm text-dim transition-colors hover:text-foreground"
    >
      {children}
    </Link>
  )
}

function TodayMeals({ today, minutes }: { today: string; minutes: number }) {
  const { data } = useSuspenseQuery(weekMealsQuery(startOfWeek(today)))
  const meals = data.filter((meal) => meal.date === today)
  const next = nextMealType(meals, minutes)
  return (
    <Panel>
      <PanelTitle
        action={<PanelLink to="/meals">{m.today_all_meals()}</PanelLink>}
      >
        {m.today_meal()}
      </PanelTitle>
      {meals.length === 0 ? (
        <EmptyText>{m.today_no_meal()}</EmptyText>
      ) : (
        <div className="flex flex-col divide-y">
          {meals.map((meal) => (
            <div key={meal.type} className="p-5">
              <MealBlock meal={meal} size="lg" isNext={meal.type === next} />
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}

function TodayClasses({
  today,
  selection,
}: {
  today: string
  selection: ClassSelection
}) {
  const { data } = useSuspenseQuery(
    weekTimetableQuery(startOfWeek(today), selection)
  )
  const periods = data.find((day) => day.date === today)?.periods ?? []
  if (periods.length === 0) return <EmptyText>{m.today_no_classes()}</EmptyText>
  return (
    <ol className="flex flex-col py-2">
      {periods.map((entry) => (
        <li
          key={entry.period}
          className="flex min-h-10 items-center gap-4 px-5"
        >
          <span className="w-4 font-mono text-sm text-muted-foreground tabular-nums">
            {entry.period}
          </span>
          <span className="text-sm">{entry.subjects.join(" · ")}</span>
        </li>
      ))}
    </ol>
  )
}

function Upcoming({ today }: { today: string }) {
  const month = monthOf(today)
  const current = useSuspenseQuery(monthScheduleQuery(month))
  const following = useSuspenseQuery(monthScheduleQuery(addMonths(month, 1)))
  const events = [...current.data, ...following.data]
    .filter((event) => event.to >= today)
    .slice(0, UPCOMING_LIMIT)
  return (
    <Panel>
      <PanelTitle
        action={<PanelLink to="/calendar">{m.today_full_calendar()}</PanelLink>}
      >
        {m.today_upcoming()}
      </PanelTitle>
      {events.length === 0 ? (
        <EmptyText>{m.today_no_events()}</EmptyText>
      ) : (
        <ul className="flex flex-col py-2">
          {events.map((event) => (
            <li
              key={`${event.from}-${event.name}`}
              className="flex min-h-10 items-center gap-4 px-5"
            >
              <span className="w-24 shrink-0 font-mono text-sm text-muted-foreground tabular-nums">
                {shortRange(event.from, event.to)}
              </span>
              <span className="text-sm">{event.name}</span>
              {event.from <= today ? <NowTag>{m.label_today()}</NowTag> : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function TodayPage() {
  const { today, minutes } = Route.useLoaderData()
  const { viewer } = Route.useRouteContext()
  const selection = viewer.classSelection
  return (
    <>
      <PageHeader title={longDate(today, getLocale())}>
        <ClassPicker value={selection} />
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          <div className="order-1 min-w-0">
            <TodayMeals today={today} minutes={minutes} />
          </div>
          {selection ? (
            <div className="order-5 min-w-0">
              <TodayNotices selection={selection} />
            </div>
          ) : null}
          <div className="order-6 min-w-0">
            <Upcoming today={today} />
          </div>
        </div>
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
          {selection ? (
            <div className="order-2 min-w-0 empty:hidden">
              <TodayExam grade={selection.grade} today={today} />
            </div>
          ) : null}
          <Panel className="order-3">
            <PanelTitle
              action={
                <PanelLink to="/timetable">
                  {m.today_full_timetable()}
                </PanelLink>
              }
            >
              {m.today_timetable()}
            </PanelTitle>
            {selection ? (
              <TodayClasses today={today} selection={selection} />
            ) : (
              <EmptyText>{m.class_picker_prompt()}</EmptyText>
            )}
          </Panel>
          {selection ? (
            <div className="order-4 min-w-0">
              <TodayAssessments selection={selection} today={today} />
            </div>
          ) : null}
          <div className="order-7 min-w-0 empty:hidden">
            <UserStats />
          </div>
        </div>
      </div>
    </>
  )
}
