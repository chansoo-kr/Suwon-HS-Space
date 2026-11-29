import { ChevronLeft, ChevronRight } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-8 font-medium">{title}</h1>
        {subtitle ? <p className="text-sm text-dim">{subtitle}</p> : null}
      </div>
      {children ? (
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      ) : null}
    </header>
  )
}

export function Panel({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn("rounded-xl border bg-card", className)}>
      {children}
    </section>
  )
}

export function PanelTitle({
  children,
  action,
}: {
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex h-12 items-center justify-between gap-4 border-b px-5">
      <h2 className="text-sm font-medium">{children}</h2>
      {action}
    </div>
  )
}

export function EmptyText({ children }: { children: ReactNode }) {
  return <p className="px-5 py-6 text-sm text-muted-foreground">{children}</p>
}

export function NowTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand">
      <span aria-hidden className="h-3 w-0.5 rounded-full bg-brand" />
      {children}
    </span>
  )
}

export function RangeNav({
  label,
  previousLabel,
  nextLabel,
  currentLabel,
  isCurrent,
  onPrevious,
  onNext,
  onCurrent,
}: {
  label: string
  previousLabel: string
  nextLabel: string
  currentLabel: string
  isCurrent: boolean
  onPrevious: () => void
  onNext: () => void
  onCurrent: () => void
}) {
  return (
    <div className="flex items-center gap-1">
      {isCurrent ? null : (
        <Button variant="outline" size="lg" onClick={onCurrent}>
          {currentLabel}
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={previousLabel}
        onClick={onPrevious}
      >
        <ChevronLeft className="size-[18px]" strokeWidth={1.5} />
      </Button>
      <span className="min-w-32 text-center text-sm text-dim tabular-nums">
        {label}
      </span>
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={nextLabel}
        onClick={onNext}
      >
        <ChevronRight className="size-[18px]" strokeWidth={1.5} />
      </Button>
    </div>
  )
}
