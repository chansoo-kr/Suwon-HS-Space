import { useQueryClient } from "@tanstack/react-query"
import { useRouterState } from "@tanstack/react-router"
import { useEffect } from "react"
import { trackVisit } from "./functions"
import { userStatsQuery } from "./queries"
import { todayKst } from "@/lib/date"

let trackedDay: string | null = null

export function useVisitBeacon() {
  const queryClient = useQueryClient()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  useEffect(() => {
    const today = todayKst()
    if (trackedDay === today) return
    trackedDay = today
    trackVisit()
      .then(({ changed }) => {
        if (!changed) return
        return queryClient.invalidateQueries({
          queryKey: userStatsQuery.queryKey,
        })
      })
      .catch(() => {
        trackedDay = null
      })
  }, [pathname, queryClient])
}
