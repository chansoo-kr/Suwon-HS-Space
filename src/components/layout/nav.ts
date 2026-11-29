import { CalendarDays, LayoutList, House, UtensilsCrossed } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import * as m from "@/paraglide/messages"

export type NavItem = {
  to: "/" | "/meals" | "/timetable" | "/calendar"
  label: () => string
  icon: LucideIcon
  exact: boolean
}

export const MAIN_NAV: Array<NavItem> = [
  { to: "/", label: m.nav_today, icon: House, exact: true },
  { to: "/meals", label: m.nav_meals, icon: UtensilsCrossed, exact: false },
  { to: "/timetable", label: m.nav_timetable, icon: LayoutList, exact: false },
  { to: "/calendar", label: m.nav_calendar, icon: CalendarDays, exact: false },
]
