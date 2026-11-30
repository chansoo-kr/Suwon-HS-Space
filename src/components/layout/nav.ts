import {
  CalendarDays,
  ClipboardList,
  House,
  LayoutGrid,
  LayoutList,
  Megaphone,
  PenLine,
  UtensilsCrossed,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import * as m from "@/paraglide/messages"

export type NavItem = {
  to:
    | "/"
    | "/meals"
    | "/timetable"
    | "/calendar"
    | "/notices"
    | "/assessments"
    | "/exams"
    | "/services"
  label: () => string
  icon: LucideIcon
  exact: boolean
}

const TODAY: NavItem = {
  to: "/",
  label: m.nav_today,
  icon: House,
  exact: true,
}
const MEALS: NavItem = {
  to: "/meals",
  label: m.nav_meals,
  icon: UtensilsCrossed,
  exact: false,
}
const TIMETABLE: NavItem = {
  to: "/timetable",
  label: m.nav_timetable,
  icon: LayoutList,
  exact: false,
}
const CALENDAR: NavItem = {
  to: "/calendar",
  label: m.nav_calendar,
  icon: CalendarDays,
  exact: false,
}
const NOTICES: NavItem = {
  to: "/notices",
  label: m.nav_notices,
  icon: Megaphone,
  exact: false,
}

const SERVICES: NavItem = {
  to: "/services",
  label: m.nav_services,
  icon: LayoutGrid,
  exact: false,
}

export const MAIN_NAV: Array<NavItem> = [TODAY, MEALS, TIMETABLE, CALENDAR]

export const POST_NAV: Array<NavItem> = [
  NOTICES,
  {
    to: "/assessments",
    label: m.nav_assessments,
    icon: ClipboardList,
    exact: false,
  },
  { to: "/exams", label: m.nav_exams, icon: PenLine, exact: false },
]

export const LINK_NAV: Array<NavItem> = [SERVICES]

export type MobileNavItem = NavItem & { sections: Array<string> }

export const MOBILE_NAV: Array<MobileNavItem> = [
  { ...TODAY, sections: [] },
  { ...MEALS, sections: ["/meals"] },
  { ...TIMETABLE, sections: ["/timetable"] },
  {
    ...NOTICES,
    sections: ["/notices", "/assessments", "/exams", "/posts"],
  },
  {
    ...CALENDAR,
    label: m.nav_calendar_short,
    sections: ["/calendar"],
  },
  { ...SERVICES, sections: ["/services"] },
]

export function isNavItemActive(item: MobileNavItem, pathname: string) {
  if (item.exact) return pathname === item.to
  return item.sections.some(
    (section) => pathname === section || pathname.startsWith(`${section}/`)
  )
}
