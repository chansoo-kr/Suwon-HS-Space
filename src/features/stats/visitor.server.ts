import { randomUUID } from "node:crypto"
import { getCookie, setCookie } from "@tanstack/react-start/server"
import { formatVisitorCookie, parseVisitorCookie } from "./visitor-id"
import { getEnv } from "@/lib/env"

const VISITOR_COOKIE = "shs_visitor"
const TWO_DAYS_SECONDS = 172_800

export function readOrIssueVisitorId(today: string) {
  const existing = parseVisitorCookie(getCookie(VISITOR_COOKIE), today)
  if (existing) return existing

  const issued = randomUUID()
  setCookie(VISITOR_COOKIE, formatVisitorCookie(today, issued), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().SITE_URL.startsWith("https://"),
    maxAge: TWO_DAYS_SECONDS,
  })
  return issued
}
