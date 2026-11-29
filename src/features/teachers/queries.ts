import { queryOptions } from "@tanstack/react-query"
import { listTeachers } from "./functions"

export const teachersQuery = queryOptions({
  queryKey: ["teachers"],
  queryFn: () => listTeachers(),
})
