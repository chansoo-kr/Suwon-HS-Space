import { describe, expect, it } from "vitest"
import { formatVisitorCookie, parseVisitorCookie } from "./visitor-id"

const TODAY = "2027-01-15"
const ID = "3f2b6c1e-8a4d-4f0b-9c7e-1d2a3b4c5d6e"

describe("visitor cookie", () => {
  it("reads back the id it was issued with on the same day", () => {
    expect(parseVisitorCookie(formatVisitorCookie(TODAY, ID), TODAY)).toBe(ID)
  })

  it("drops an id issued on another day", () => {
    expect(
      parseVisitorCookie(formatVisitorCookie("2027-01-14", ID), TODAY)
    ).toBeNull()
  })

  it("rejects missing or malformed values", () => {
    expect(parseVisitorCookie(undefined, TODAY)).toBeNull()
    expect(parseVisitorCookie(`${TODAY}.not-a-uuid`, TODAY)).toBeNull()
    expect(parseVisitorCookie(`${TODAY}.${ID}.extra`, TODAY)).toBeNull()
    expect(parseVisitorCookie(ID, TODAY)).toBeNull()
  })
})
