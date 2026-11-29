import { NowTag } from "./page"
import { shortDate } from "@/lib/format"
import * as m from "@/paraglide/messages"

export function TodayLine({ today }: { today: string }) {
  return (
    <li className="flex h-8 items-center gap-4 px-5">
      <span className="w-28 shrink-0">
        <NowTag>{m.label_today()}</NowTag>
      </span>
      <span aria-hidden className="h-0.5 flex-1 rounded-full bg-brand" />
      <span className="font-mono text-xs text-brand tabular-nums">
        {shortDate(today)}
      </span>
    </li>
  )
}
