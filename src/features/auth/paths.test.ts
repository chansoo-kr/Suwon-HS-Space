import { describe, expect, it } from "vitest"
import { safeNextPath } from "./paths"

describe("safeNextPath", () => {
  it.each([
    ["/timetable", "/timetable"],
    ["/meals?week=2026-11-30", "/meals?week=2026-11-30"],
    ["/settings/teacher#form", "/settings/teacher#form"],
  ])("keeps the same-site path %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected)
  })

  it.each([
    undefined,
    null,
    "",
    "timetable",
    "https://evil.example/",
    "//evil.example/",
    "/\\evil.example/",
    "/\tevil",
    "javascript:alert(1)",
  ])("falls back to the home page for %s", (input) => {
    expect(safeNextPath(input)).toBe("/")
  })
})
