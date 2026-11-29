import { beforeEach, describe, expect, it } from "vitest"
import { cached, clearCache } from "./cache"
import { parseClasses } from "./classes"
import { NeisError, parseNeisResponse } from "./client"
import { parseDishes, parseKcal, parseMeals } from "./meals"
import { parseSchedule } from "./schedule"
import { parseTimetable } from "./timetable"

function envelope(endpoint: string, rows: Array<object>) {
  return {
    [endpoint]: [
      {
        head: [
          { list_total_count: rows.length },
          { RESULT: { CODE: "INFO-000", MESSAGE: "정상 처리되었습니다." } },
        ],
      },
      { row: rows },
    ],
  }
}

describe("parseNeisResponse", () => {
  it("returns rows from a successful response", () => {
    const rows = [{ A: "1" }, { A: "2" }]
    expect(parseNeisResponse("x", envelope("x", rows))).toEqual(rows)
  })

  it("treats INFO-200 as no data", () => {
    const body = {
      RESULT: { CODE: "INFO-200", MESSAGE: "해당하는 데이터가 없습니다." },
    }
    expect(parseNeisResponse("x", body)).toEqual([])
  })

  it("throws on an error code", () => {
    const body = {
      RESULT: { CODE: "ERROR-290", MESSAGE: "인증키가 유효하지 않습니다." },
    }
    expect(() => parseNeisResponse("x", body)).toThrow(NeisError)
  })

  it("throws on an unexpected shape", () => {
    expect(() => parseNeisResponse("x", { y: [] })).toThrow(NeisError)
    expect(() => parseNeisResponse("x", "oops")).toThrow(NeisError)
  })
})

describe("meals", () => {
  it("splits dishes and reads allergen numbers", () => {
    expect(
      parseDishes(
        "현미밥 <br/>돈육김치찌개 (5.9.10)<br/>*수제돈까스 (1.2.5.6.10.12.13)<br/>깍두기(9)"
      )
    ).toEqual([
      { name: "현미밥", allergens: [] },
      { name: "돈육김치찌개", allergens: [5, 9, 10] },
      { name: "수제돈까스", allergens: [1, 2, 5, 6, 10, 12, 13] },
      { name: "깍두기", allergens: [9] },
    ])
  })

  it("removes marker characters the school adds to dish names", () => {
    expect(parseDishes("백순두부탕` (5.6)<br/>#배추겉절이`")).toEqual([
      { name: "백순두부탕", allergens: [5, 6] },
      { name: "배추겉절이", allergens: [] },
    ])
  })

  it("keeps parentheses that are part of a dish name", () => {
    expect(parseDishes("우유(급식)")).toEqual([
      { name: "우유(급식)", allergens: [] },
    ])
  })

  it("reads calories", () => {
    expect(parseKcal("850.3 Kcal")).toBe(850.3)
    expect(parseKcal(null)).toBeNull()
    expect(parseKcal("미정")).toBeNull()
  })

  it("orders meals by date and time of day", () => {
    const meals = parseMeals([
      {
        MMEAL_SC_CODE: "3",
        MLSV_YMD: "20261130",
        DDISH_NM: "석식밥",
        CAL_INFO: "700 Kcal",
      },
      {
        MMEAL_SC_CODE: "2",
        MLSV_YMD: "20261130",
        DDISH_NM: "중식밥",
        CAL_INFO: "800 Kcal",
      },
      { MMEAL_SC_CODE: "2", MLSV_YMD: "20261127", DDISH_NM: "금요일밥" },
      { MMEAL_SC_CODE: "9", MLSV_YMD: "20261127", DDISH_NM: "알수없음" },
    ])
    expect(meals.map((meal) => [meal.date, meal.type])).toEqual([
      ["2026-11-27", "lunch"],
      ["2026-11-30", "lunch"],
      ["2026-11-30", "dinner"],
    ])
  })
})

describe("parseTimetable", () => {
  it("groups periods by day and merges split classes", () => {
    const days = parseTimetable([
      { ALL_TI_YMD: "20261201", PERIO: "2", ITRT_CNTNT: "수학Ⅰ" },
      { ALL_TI_YMD: "20261130", PERIO: "1", ITRT_CNTNT: "문학" },
      { ALL_TI_YMD: "20261130", PERIO: "2", ITRT_CNTNT: "물리학Ⅰ" },
      { ALL_TI_YMD: "20261130", PERIO: "2", ITRT_CNTNT: "화학Ⅰ" },
      { ALL_TI_YMD: "20261130", PERIO: "2", ITRT_CNTNT: "화학Ⅰ" },
      { ALL_TI_YMD: "20261130", PERIO: "3", ITRT_CNTNT: null },
    ])
    expect(days).toEqual([
      {
        date: "2026-11-30",
        periods: [
          { period: 1, subjects: ["문학"] },
          { period: 2, subjects: ["물리학Ⅰ", "화학Ⅰ"] },
        ],
      },
      { date: "2026-12-01", periods: [{ period: 2, subjects: ["수학Ⅰ"] }] },
    ])
  })
})

describe("parseSchedule", () => {
  it("merges consecutive days and drops Saturday closures", () => {
    const events = parseSchedule([
      { AA_YMD: "20261205", EVENT_NM: "토요휴업일", SBTR_DD_SC_NM: "휴업일" },
      {
        AA_YMD: "20261209",
        EVENT_NM: "2학기 기말고사",
        SBTR_DD_SC_NM: "해당없음",
      },
      {
        AA_YMD: "20261208",
        EVENT_NM: "2학기 기말고사",
        SBTR_DD_SC_NM: "해당없음",
      },
      {
        AA_YMD: "20261210",
        EVENT_NM: "2학기 기말고사",
        SBTR_DD_SC_NM: "해당없음",
      },
      { AA_YMD: "20261225", EVENT_NM: "성탄절", SBTR_DD_SC_NM: "공휴일" },
      {
        AA_YMD: "20261231",
        EVENT_NM: "2학기 기말고사",
        SBTR_DD_SC_NM: "해당없음",
      },
    ])
    expect(events).toEqual([
      {
        name: "2학기 기말고사",
        from: "2026-12-08",
        to: "2026-12-10",
        dayOff: false,
      },
      { name: "성탄절", from: "2026-12-25", to: "2026-12-25", dayOff: true },
      {
        name: "2학기 기말고사",
        from: "2026-12-31",
        to: "2026-12-31",
        dayOff: false,
      },
    ])
  })
})

describe("parseClasses", () => {
  it("lists classes per grade in numeric order", () => {
    expect(
      parseClasses([
        { GRADE: "2", CLASS_NM: "10" },
        { GRADE: "1", CLASS_NM: "2" },
        { GRADE: "2", CLASS_NM: "9" },
        { GRADE: "1", CLASS_NM: "1" },
        { GRADE: "1", CLASS_NM: "1" },
        { GRADE: "3", CLASS_NM: null },
      ])
    ).toEqual([
      { grade: 1, classes: ["1", "2"] },
      { grade: 2, classes: ["9", "10"] },
    ])
  })
})

describe("cached", () => {
  beforeEach(clearCache)

  it("reuses a fresh value and reloads after expiry", async () => {
    let clock = 0
    let calls = 0
    const load = () => Promise.resolve(++calls)
    expect(await cached("k", 100, load, () => clock)).toBe(1)
    clock = 50
    expect(await cached("k", 100, load, () => clock)).toBe(1)
    clock = 150
    expect(await cached("k", 100, load, () => clock)).toBe(2)
  })

  it("serves the stale value when a reload fails", async () => {
    let clock = 0
    await cached(
      "k",
      100,
      () => Promise.resolve("old"),
      () => clock
    )
    clock = 500
    const value = await cached(
      "k",
      100,
      () => Promise.reject(new Error("down")),
      () => clock
    )
    expect(value).toBe("old")
  })

  it("propagates the failure when nothing is cached", async () => {
    await expect(
      cached("k", 100, () => Promise.reject(new Error("down")))
    ).rejects.toThrow("down")
  })

  it("shares one in-flight request", async () => {
    let calls = 0
    const load = () =>
      new Promise<number>((resolve) => setTimeout(() => resolve(++calls), 5))
    const [a, b] = await Promise.all([
      cached("k", 100, load),
      cached("k", 100, load),
    ])
    expect([a, b, calls]).toEqual([1, 1, 1])
  })
})
