import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { NowTag, PageHeader, RangeNav } from "@/components/layout/page"
import { AllergenLegend, MealBlock } from "@/features/neis/meal-view"
import { weekMealsQuery } from "@/features/neis/queries"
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

export const Route = createFileRoute("/meals")({
  validateSearch: z.object({
    week: z.string().refine(isIsoDate).optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => ({ week: search.week }),
  loader: async ({ context, deps }) => {
    const today = todayKst()
    const currentWeek = displayWeekStart(today)
    const week = deps.week ? startOfWeek(deps.week) : currentWeek
    await context.queryClient.ensureQueryData(weekMealsQuery(week))
    return { today, week, currentWeek }
  },
  head: () => ({ meta: [{ title: `${m.meals_title()} · ${m.app_name()}` }] }),
  component: MealsPage,
})

function MealsPage() {
  const { today, week, currentWeek } = Route.useLoaderData()
  const navigate = Route.useNavigate()
  const { data: meals } = useSuspenseQuery(weekMealsQuery(week))
  const locale = getLocale()
  const days = schoolWeek(week)
  const goTo = (target: string) =>
    navigate({ search: target === currentWeek ? {} : { week: target } })

  return (
    <>
      <PageHeader title={m.meals_title()}>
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
      <div className="grid gap-4 lg:grid-cols-5">
        {days.map((day) => {
          const dayMeals = meals.filter((meal) => meal.date === day)
          const isToday = day === today
          return (
            <section
              key={day}
              className={cn(
                "flex flex-col rounded-xl border bg-card",
                isToday && "shadow-[inset_0_2px_0_var(--brand)]"
              )}
            >
              <header className="flex h-12 items-center justify-between border-b px-4">
                <h2 className="flex items-baseline gap-2 text-sm font-medium">
                  {weekdayShort(day, locale)}
                  <span className="font-mono font-normal text-muted-foreground tabular-nums">
                    {shortDate(day)}
                  </span>
                </h2>
                {isToday ? <NowTag>{m.label_today()}</NowTag> : null}
              </header>
              {dayMeals.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">
                  {m.meals_none()}
                </p>
              ) : (
                <div className="flex flex-col divide-y">
                  {dayMeals.map((meal) => (
                    <div key={meal.type} className="p-4">
                      <MealBlock meal={meal} size="sm" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
      <AllergenLegend />
    </>
  )
}
