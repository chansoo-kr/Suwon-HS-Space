import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { isCrawler } from "./crawler"
import { countUsers, recordBrowserVisit } from "./store.server"
import { readOrIssueVisitorId } from "./visitor.server"
import { readSession } from "@/features/auth/session.server"
import { getServerContext } from "@/lib/auth.server"
import { todayKst } from "@/lib/date"

export const getUserStats = createServerFn({ method: "GET" }).handler(
  async () => {
    const context = await getServerContext()
    if (!context) return null
    return countUsers(context.db, new Date())
  }
)

export const trackVisit = createServerFn({ method: "POST" }).handler(
  async () => {
    const context = await getServerContext()
    if (!context || isCrawler(getRequestHeaders().get("user-agent"))) {
      return { changed: false }
    }
    const today = todayKst()
    const signedIn = (await readSession(context)) !== null
    const changed = await recordBrowserVisit(
      context.db,
      readOrIssueVisitorId(today),
      signedIn,
      today
    )
    return { changed }
  }
)
