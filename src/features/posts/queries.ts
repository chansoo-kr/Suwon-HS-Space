import { queryOptions } from "@tanstack/react-query"
import {
  getAssessments,
  getExams,
  getNotices,
  getPostDetail,
} from "./functions"
import type { ClassSelection } from "@/features/profile/class-selection"

const ONE_MINUTE = 60_000

export const POSTS_KEY = ["posts"] as const

export function noticesQuery(selection: ClassSelection, limit: number) {
  return queryOptions({
    queryKey: [
      ...POSTS_KEY,
      "notices",
      selection.grade,
      selection.classNm,
      limit,
    ],
    queryFn: () => getNotices({ data: { ...selection, limit } }),
    staleTime: ONE_MINUTE,
  })
}

export function assessmentsQuery(
  selection: ClassSelection,
  from: string,
  to: string
) {
  return queryOptions({
    queryKey: [
      ...POSTS_KEY,
      "assessments",
      selection.grade,
      selection.classNm,
      from,
      to,
    ],
    queryFn: () => getAssessments({ data: { ...selection, from, to } }),
    staleTime: ONE_MINUTE,
  })
}

export function examsQuery(grade: number) {
  return queryOptions({
    queryKey: [...POSTS_KEY, "exams", grade],
    queryFn: () => getExams({ data: { grade } }),
    staleTime: ONE_MINUTE,
  })
}

export function postDetailQuery(id: string) {
  return queryOptions({
    queryKey: [...POSTS_KEY, "detail", id],
    queryFn: () => getPostDetail({ data: { id } }),
    staleTime: ONE_MINUTE,
  })
}
