import { examDates, examPeriods } from "./exam-utils"
import type { ExamEntryView } from "./exam-utils"
import { NowTag, Panel } from "@/components/layout/page"
import { shortDate, weekdayShort } from "@/lib/format"
import { cn } from "@/lib/utils"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

export function ExamTable({
  entries,
  today,
}: {
  entries: Array<ExamEntryView>
  today: string
}) {
  const locale = getLocale()
  const dates = examDates(entries)
  const periods = examPeriods(entries)
  const subjectsAt = (date: string, period: number) =>
    entries
      .filter((entry) => entry.date === date && entry.period === period)
      .map((entry) => entry.subject)

  return (
    <Panel className="overflow-x-auto">
      <table
        className="w-full table-fixed border-collapse text-sm"
        style={{ minWidth: `${56 + dates.length * 112}px` }}
      >
        <thead>
          <tr>
            <th scope="col" className="h-12 w-14 border-b px-4">
              <span className="sr-only">{m.timetable_period_header()}</span>
            </th>
            {dates.map((date) => (
              <th
                key={date}
                scope="col"
                aria-current={date === today ? "date" : undefined}
                className={cn(
                  "h-12 border-b border-l px-4 text-left font-medium",
                  date === today &&
                    "bg-secondary shadow-[inset_0_2px_0_var(--brand)]"
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-baseline gap-2">
                    {weekdayShort(date, locale)}
                    <span className="font-mono font-normal text-muted-foreground tabular-nums">
                      {shortDate(date)}
                    </span>
                  </span>
                  {date === today ? (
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
          {periods.map((period) => (
            <tr key={period} className="border-b last:border-b-0">
              <th
                scope="row"
                aria-label={m.timetable_period({ period })}
                className="h-12 px-4 text-left font-mono font-normal text-muted-foreground tabular-nums"
              >
                {period}
              </th>
              {dates.map((date) => (
                <td
                  key={date}
                  className={cn(
                    "h-12 border-l px-4 py-2",
                    date === today && "bg-secondary"
                  )}
                >
                  {subjectsAt(date, period).join(" · ")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}

export function ExamScopes({ entries }: { entries: Array<ExamEntryView> }) {
  const withScope = entries.filter((entry) => entry.scope)
  if (withScope.length === 0) return null
  return (
    <section className="mt-6 flex flex-col gap-3">
      <h2 className="text-sm text-dim">{m.exam_scope_title()}</h2>
      <Panel>
        <ul className="flex flex-col divide-y">
          {withScope.map((entry, index) => (
            <li
              key={`${entry.date}-${entry.period}-${index}`}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-5 py-3"
            >
              <span className="w-28 shrink-0 text-sm font-medium">
                {entry.subject}
              </span>
              <span className="min-w-0 flex-1 text-sm whitespace-pre-wrap text-dim">
                {entry.scope}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </section>
  )
}
