import { describe, expect, it } from "vitest"
import { linkify } from "./linkify"

describe("linkify", () => {
  it("turns http and https addresses into links", () => {
    expect(linkify("신청: https://example.kr/form?a=1 까지")).toEqual([
      { type: "text", value: "신청: " },
      { type: "link", value: "https://example.kr/form?a=1" },
      { type: "text", value: " 까지" },
    ])
  })

  it("leaves trailing punctuation outside the link", () => {
    expect(linkify("(http://example.kr/a).")).toEqual([
      { type: "text", value: "(" },
      { type: "link", value: "http://example.kr/a" },
      { type: "text", value: ")." },
    ])
  })

  it("never links other schemes or markup", () => {
    const text = 'javascript:alert(1) <a href="data:text/html,x">x</a> ftp://x'
    expect(linkify(text)).toEqual([{ type: "text", value: text }])
  })

  it("returns nothing for empty text", () => {
    expect(linkify("")).toEqual([])
  })
})
