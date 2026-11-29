import { describe, expect, it } from "vitest"
import {
  academicYear,
  addDays,
  addMonths,
  displayWeekStart,
  formatDate,
  isIsoDate,
  isYearMonth,
  minutesOfDayKst,
  monthRange,
  schoolWeek,
  startOfWeek,
  todayKst,
  weekdayIndex,
} from "./date"

describe("Korea time", () => {
  it("rolls over at midnight in Seoul, not UTC", () => {
    expect(todayKst(new Date("2026-11-29T14:59:59Z"))).toBe("2026-11-29")
    expect(todayKst(new Date("2026-11-29T15:00:00Z"))).toBe("2026-11-30")
    expect(todayKst(new Date("2026-12-31T15:30:00Z"))).toBe("2027-01-01")
  })

  it("reports minutes of the day in Seoul", () => {
    expect(minutesOfDayKst(new Date("2026-11-29T15:00:00Z"))).toBe(0)
    expect(minutesOfDayKst(new Date("2026-11-30T03:30:00Z"))).toBe(750)
  })
})

describe("calendar arithmetic", () => {
  it("validates dates and months", () => {
    expect(isIsoDate("2026-02-28")).toBe(true)
    expect(isIsoDate("2026-02-30")).toBe(false)
    expect(isIsoDate("20260228")).toBe(false)
    expect(isYearMonth("2026-12")).toBe(true)
    expect(isYearMonth("2026-13")).toBe(false)
  })

  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01")
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29")
  })

  it("starts weeks on Monday", () => {
    expect(weekdayIndex("2026-11-30")).toBe(0)
    expect(startOfWeek("2026-12-06")).toBe("2026-11-30")
    expect(schoolWeek("2026-12-02")).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
    ])
  })

  it("shows next week on weekends", () => {
    expect(displayWeekStart("2026-12-04")).toBe("2026-11-30")
    expect(displayWeekStart("2026-12-05")).toBe("2026-12-07")
    expect(displayWeekStart("2026-12-06")).toBe("2026-12-07")
  })

  it("computes month ranges and month steps", () => {
    expect(monthRange("2028-02")).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    })
    expect(addMonths("2026-12", 1)).toBe("2027-01")
    expect(addMonths("2026-01", -1)).toBe("2025-12")
  })

  it("starts the academic year in March", () => {
    expect(academicYear("2027-02-28")).toBe(2026)
    expect(academicYear("2027-03-01")).toBe(2027)
  })

  it("formats a calendar date without shifting it", () => {
    expect(
      formatDate("2026-11-30", "ko", {
        month: "long",
        day: "numeric",
        weekday: "long",
      })
    ).toBe("11월 30일 월요일")
    expect(
      formatDate("2026-11-30", "en", {
        month: "long",
        day: "numeric",
        weekday: "long",
      })
    ).toBe("Monday, November 30")
  })
})
