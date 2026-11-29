import { queryOptions } from "@tanstack/react-query"
import { getViewer } from "./functions"

export const viewerQueryOptions = queryOptions({
  queryKey: ["viewer"],
  queryFn: () => getViewer(),
  staleTime: 5 * 60_000,
})
