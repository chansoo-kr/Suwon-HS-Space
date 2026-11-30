import { createServerFn } from "@tanstack/react-start"
import { countUsers } from "./store.server"
import { getServerContext } from "@/lib/auth.server"

export const getUserStats = createServerFn({ method: "GET" }).handler(
  async () => {
    const context = await getServerContext()
    if (!context) return null
    return countUsers(context.db, new Date())
  }
)
