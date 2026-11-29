import { describe, expect, it } from "vitest"
import {
  examDates,
  examPeriods,
  examRange,
  examStatus,
  pickCurrentExam,
} from "./exam-utils"

function exam(name: string, dates: Array<string>) {
  return {
    name,
    entries: dates.map((date, index) => ({
      date,
      period: (index % 3) + 1,
      subject: "과목",
      scope: null,
    })),
  }
}

const midterm = exam("중간", ["2026-10-13", "2026-10-12", "2026-10-14"])
const final = exam("기말", ["2026-12-08", "2026-12-10"])

describe("exam schedule helpers", () => {
  it("finds the first and last day", () => {
    expect(examRange(midterm)).toEqual({ from: "2026-10-12", to: "2026-10-14" })
    expect(examDates(midterm.entries)).toEqual([
      "2026-10-12",
      "2026-10-13",
      "2026-10-14",
    ])
    expect(examPeriods(midterm.entries)).toEqual([1, 2, 3])
  })

  it("picks the exam that is running or comes next", () => {
    const exams = [final, midterm]
    expect(pickCurrentExam(exams, "2026-10-01")?.name).toBe("중간")
    expect(pickCurrentExam(exams, "2026-10-14")?.name).toBe("중간")
    expect(pickCurrentExam(exams, "2026-10-15")?.name).toBe("기말")
    expect(pickCurrentExam(exams, "2026-12-11")).toBeNull()
    expect(pickCurrentExam([], "2026-12-11")).toBeNull()
  })

  it("counts down to the first day and reports the exam period", () => {
    expect(examStatus(final, "2026-11-30")).toEqual({
      state: "upcoming",
      days: 8,
    })
    expect(examStatus(final, "2026-12-08")).toEqual({ state: "in_progress" })
    expect(examStatus(final, "2026-12-09")).toEqual({ state: "in_progress" })
    expect(examStatus(final, "2026-12-11")).toEqual({ state: "finished" })
  })
})
