import { describe, expect, it } from "vitest"
import { isCrawler } from "./crawler"

describe("crawler detection", () => {
  it("lets ordinary browsers through", () => {
    expect(
      isCrawler(
        "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      )
    ).toBe(false)
    expect(
      isCrawler(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
      )
    ).toBe(false)
  })

  it("flags search crawlers, link previews and headless browsers", () => {
    expect(
      isCrawler(
        "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
      )
    ).toBe(true)
    expect(isCrawler("Mozilla/5.0 (compatible; Yeti/1.1; NaverBot)")).toBe(true)
    expect(isCrawler("facebookexternalhit/1.1 (link preview)")).toBe(true)
    expect(
      isCrawler("Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/131.0.0.0")
    ).toBe(true)
  })

  it("flags requests without a user agent", () => {
    expect(isCrawler(null)).toBe(true)
    expect(isCrawler("")).toBe(true)
  })
})
