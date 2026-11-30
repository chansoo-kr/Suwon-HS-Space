import { describe, expect, it } from "vitest"
import { EXTERNAL_SERVICES, serviceHost } from "./services"

describe("external services", () => {
  it("links only to https pages", () => {
    for (const service of EXTERNAL_SERVICES) {
      expect(new URL(service.url).protocol).toBe("https:")
    }
  })

  it("lists each address once", () => {
    const hosts = EXTERNAL_SERVICES.map(serviceHost)
    expect(new Set(hosts).size).toBe(hosts.length)
  })

  it("shows the address without the scheme", () => {
    expect(
      serviceHost({
        name: "Example",
        url: "https://lingo.example.com/start",
        description: () => "",
      })
    ).toBe("lingo.example.com")
  })
})
