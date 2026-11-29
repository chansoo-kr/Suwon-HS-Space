import { queryOptions } from "@tanstack/react-query"
import { getTeacherVerification } from "./functions"

export const teacherVerificationQuery = queryOptions({
  queryKey: ["teacher-verification"],
  queryFn: () => getTeacherVerification(),
})
