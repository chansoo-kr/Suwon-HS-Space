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
  {
    name: "통합 학습실",
    url: "https://social-579.pages.dev",
    description: m.service_social_description,
  },
]

export function serviceHost(service: ExternalService) {
  return new URL(service.url).host
}
