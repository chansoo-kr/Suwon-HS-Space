import { useQuery } from "@tanstack/react-query"
import { ACTIVE_WINDOW_DAYS } from "./active-window"
import { userStatsQuery } from "./queries"
import { Panel, PanelTitle } from "@/components/layout/page"
import { formatCount } from "@/lib/format"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

function StatRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4 px-5">
      <dt className="text-sm text-dim">{label}</dt>
      <dd className="font-mono text-sm tabular-nums">
        {m.stats_count({ count: formatCount(value, getLocale()) })}
      </dd>
    </div>
  )
}

export function UserStats() {
  const { data: stats } = useQuery(userStatsQuery)
  if (!stats) return null
  return (
    <Panel>
      <PanelTitle>{m.stats_title()}</PanelTitle>
      <dl className="flex flex-col py-2">
        <StatRow label={m.stats_registered()} value={stats.registered} />
        <StatRow
          label={m.stats_active({ days: ACTIVE_WINDOW_DAYS })}
          value={stats.active}
        />
        <StatRow label={m.stats_today()} value={stats.today} />
      </dl>
    </Panel>
  )
}
