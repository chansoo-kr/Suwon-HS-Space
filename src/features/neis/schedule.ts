import { z } from "zod"
import { HOUR_MS, cached } from "./cache"
import { fetchNeis } from "./client"
import { addDays, fromNeisDate, toNeisDate } from "@/lib/date"

const scheduleRowSchema = z.object({
  AA_YMD: z.string().regex(/^\d{8}$/),
  EVENT_NM: z.string(),
  SBTR_DD_SC_NM: z.string().nullish(),
})

export type SchoolEvent = {
  name: string
  from: string
  to: string
  dayOff: boolean
}

const WEEKLY_CLOSURE = "토요휴업일"
const DAY_OFF_KINDS = new Set(["휴업일", "공휴일"])

export function parseSchedule(rows: Array<unknown>): Array<SchoolEvent> {
  const days = rows
    .map((row) => scheduleRowSchema.parse(row))
    .map((row) => ({
      date: fromNeisDate(row.AA_YMD),
      name: row.EVENT_NM.trim(),
      dayOff: DAY_OFF_KINDS.has(row.SBTR_DD_SC_NM?.trim() ?? ""),
    }))
    .filter((day) => day.name.length > 0 && day.name !== WEEKLY_CLOSURE)
    .sort((a, b) => a.date.localeCompare(b.date))

  const events: Array<SchoolEvent> = []
  const latest = new Map<string, SchoolEvent>()
  for (const day of days) {
    const current = latest.get(day.name)
    if (current && addDays(current.to, 1) >= day.date) {
      if (day.date > current.to) current.to = day.date
      current.dayOff = current.dayOff || day.dayOff
      continue
    }
    const event = {
      name: day.name,
      from: day.date,
      to: day.date,
      dayOff: day.dayOff,
    }
    latest.set(day.name, event)
    events.push(event)
  }
  return events
}

export function loadSchedule(from: string, to: string) {
  return cached(`schedule:${from}:${to}`, 12 * HOUR_MS, async () =>
    parseSchedule(
      await fetchNeis("SchoolSchedule", {
        AA_FROM_YMD: toNeisDate(from),
        AA_TO_YMD: toNeisDate(to),
      })
    )
  )
}
