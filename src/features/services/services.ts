import * as m from "@/paraglide/messages"

export type ExternalService = {
  name: string
  url: string
  description: () => string
}

export const EXTERNAL_SERVICES: Array<ExternalService> = [
  {
    name: "Suwon Lingo",
    url: "https://suwon-lingo.waffly.xyz",
    description: m.service_lingo_description,
  },
]

export function serviceHost(service: ExternalService) {
  return new URL(service.url).host
}
