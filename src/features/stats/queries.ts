import { queryOptions } from "@tanstack/react-query"
import { getUserStats } from "./functions"

const FIVE_MINUTES = 5 * 60_000

export const userStatsQuery = queryOptions({
  queryKey: ["stats", "users"],
  queryFn: () => getUserStats(),
  staleTime: FIVE_MINUTES,
})
