import { queryOptions } from "@tanstack/react-query"
import {
  getClassList,
  getMonthSchedule,
  getWeekMeals,
  getWeekTimetable,
} from "./functions"
import type { ClassSelection } from "@/features/profile/class-selection"

const TEN_MINUTES = 10 * 60_000
const ONE_HOUR = 60 * 60_000

export function weekMealsQuery(week: string) {
  return queryOptions({
    queryKey: ["meals", week],
    queryFn: () => getWeekMeals({ data: { week } }),
    staleTime: TEN_MINUTES,
  })
}

export function weekTimetableQuery(week: string, selection: ClassSelection) {
  return queryOptions({
    queryKey: ["timetable", week, selection.grade, selection.classNm],
    queryFn: () => getWeekTimetable({ data: { week, ...selection } }),
    staleTime: TEN_MINUTES,
  })
}

export function monthScheduleQuery(month: string) {
  return queryOptions({
    queryKey: ["schedule", month],
    queryFn: () => getMonthSchedule({ data: { month } }),
    staleTime: ONE_HOUR,
  })
}

export const classListQuery = queryOptions({
  queryKey: ["classes"],
  queryFn: () => getClassList(),
  staleTime: ONE_HOUR,
})
