import { queryOptions } from "@tanstack/react-query"
import { getTeachers } from "./functions"

export const teachersQuery = queryOptions({
  queryKey: ["teachers"],
  queryFn: () => getTeachers(),
})
