import { createFileRoute } from "@tanstack/react-router"
import { ExternalLink } from "lucide-react"
import { PageHeader, Panel } from "@/components/layout/page"
import { EXTERNAL_SERVICES, serviceHost } from "@/features/services/services"
import * as m from "@/paraglide/messages"

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [{ title: `${m.services_title()} · ${m.app_name()}` }],
  }),
  component: ServicesPage,
})

function ServicesPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        title={m.services_title()}
        subtitle={m.services_description()}
      />
      <Panel>
        <ul className="flex flex-col divide-y">
          {EXTERNAL_SERVICES.map((service) => (
            <li key={service.url}>
              <a
                href={service.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-14 items-center gap-4 px-5 py-2 transition-colors hover:bg-secondary"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">
                    {service.name}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {service.description()}
                  </span>
                </span>
                <span className="hidden shrink-0 font-mono text-xs text-muted-foreground sm:inline">
                  {serviceHost(service)}
                </span>
                <ExternalLink
                  aria-hidden
                  className="size-[18px] shrink-0 text-muted-foreground"
                  strokeWidth={1.5}
                />
                <span className="sr-only">{m.services_new_tab()}</span>
              </a>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
