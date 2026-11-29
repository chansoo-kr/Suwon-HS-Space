import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import { loadClasses } from "./classes"
import { loadMeals } from "./meals"
import { loadSchedule } from "./schedule"
import { loadTimetable } from "./timetable"
import {
  academicYear,
  addDays,
  isIsoDate,
  isYearMonth,
  monthRange,
  startOfWeek,
  todayKst,
} from "@/lib/date"
import { isValidClassSelection } from "@/features/profile/class-selection"

const weekSchema = z.object({ week: z.string().refine(isIsoDate) })

export const getWeekMeals = createServerFn({ method: "GET" })
  .validator(weekSchema)
  .handler(({ data }) => {
    const monday = startOfWeek(data.week)
    return loadMeals(monday, addDays(monday, 4))
  })

export const getWeekTimetable = createServerFn({ method: "GET" })
  .validator(
    weekSchema
      .extend({ grade: z.number().int(), classNm: z.string() })
      .refine((value) => isValidClassSelection(value.grade, value.classNm))
  )
  .handler(({ data }) => {
    const monday = startOfWeek(data.week)
    return loadTimetable(data.grade, data.classNm, monday, addDays(monday, 4))
  })

export const getMonthSchedule = createServerFn({ method: "GET" })
  .validator(z.object({ month: z.string().refine(isYearMonth) }))
  .handler(({ data }) => {
    const { from, to } = monthRange(data.month)
    return loadSchedule(from, to)
  })

export const getClassList = createServerFn({ method: "GET" }).handler(() =>
  loadClasses(academicYear(todayKst()))
)
