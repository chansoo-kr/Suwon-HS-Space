import { Link } from "@tanstack/react-router"
import * as m from "@/paraglide/messages"

const SECTIONS = [
  { to: "/notices", label: m.nav_notices },
  { to: "/assessments", label: m.nav_assessments },
  { to: "/exams", label: m.nav_exams },
] as const

export function SectionTabs() {
  return (
    <nav className="mb-6 inline-flex gap-1 rounded-lg border bg-card p-0.5">
      {SECTIONS.map((section) => (
        <Link
          key={section.to}
          to={section.to}
          className="flex h-8 items-center rounded-md px-3 text-sm text-dim transition-colors hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:font-medium data-[status=active]:text-foreground"
        >
          {section.label()}
        </Link>
      ))}
    </nav>
  )
}
