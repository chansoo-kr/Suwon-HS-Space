import { z } from "zod"
import { HOUR_MS, cached } from "./cache"
import { fetchNeis } from "./client"
import { fromNeisDate, toNeisDate } from "@/lib/date"

const timetableRowSchema = z.object({
  ALL_TI_YMD: z.string().regex(/^\d{8}$/),
  PERIO: z.string(),
  ITRT_CNTNT: z.string().nullish(),
})

export type TimetablePeriod = { period: number; subjects: Array<string> }

export type TimetableDay = { date: string; periods: Array<TimetablePeriod> }

export function parseTimetable(rows: Array<unknown>): Array<TimetableDay> {
  const days = new Map<string, Map<number, Array<string>>>()
  for (const row of rows.map((item) => timetableRowSchema.parse(item))) {
    const period = Number(row.PERIO)
    const subject = row.ITRT_CNTNT?.trim()
    if (!Number.isInteger(period) || !subject) continue
    const date = fromNeisDate(row.ALL_TI_YMD)
    const periods = days.get(date) ?? new Map<number, Array<string>>()
    const subjects = periods.get(period) ?? []
    if (!subjects.includes(subject)) subjects.push(subject)
    periods.set(period, subjects)
    days.set(date, periods)
  }

  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, periods]) => ({
      date,
      periods: [...periods.entries()]
        .sort(([a], [b]) => a - b)
        .map(([period, subjects]) => ({ period, subjects })),
    }))
}

export function loadTimetable(
  grade: number,
  classNm: string,
  from: string,
  to: string
) {
  return cached(
    `timetable:${grade}:${classNm}:${from}:${to}`,
    HOUR_MS,
    async () =>
      parseTimetable(
        await fetchNeis("hisTimetable", {
          GRADE: String(grade),
          CLASS_NM: classNm,
          TI_FROM_YMD: toNeisDate(from),
          TI_TO_YMD: toNeisDate(to),
        })
      )
  )
}
