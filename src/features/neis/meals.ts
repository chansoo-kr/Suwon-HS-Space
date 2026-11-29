import { z } from "zod"
import { HOUR_MS, cached } from "./cache"
import { fetchNeis } from "./client"
import { fromNeisDate, toNeisDate } from "@/lib/date"

const mealRowSchema = z.object({
  MMEAL_SC_CODE: z.string(),
  MLSV_YMD: z.string().regex(/^\d{8}$/),
  DDISH_NM: z.string(),
  CAL_INFO: z.string().nullish(),
})

const MEAL_TYPES = { "1": "breakfast", "2": "lunch", "3": "dinner" } as const

export type MealType = (typeof MEAL_TYPES)[keyof typeof MEAL_TYPES]

export type Dish = { name: string; allergens: Array<number> }

export type Meal = {
  date: string
  type: MealType
  dishes: Array<Dish>
  kcal: number | null
}

const MEAL_ORDER: Record<MealType, number> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
}

function isMealCode(code: string): code is keyof typeof MEAL_TYPES {
  return code in MEAL_TYPES
}

export function parseDishes(raw: string): Array<Dish> {
  return raw
    .split(/<br\s*\/?>/i)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const match = /\(([\d.\s]+)\)\s*$/.exec(line)
      const allergens = match
        ? match[1]
            .split(".")
            .map((part) => Number(part.trim()))
            .filter((value) => Number.isInteger(value) && value > 0)
        : []
      const name = (match ? line.slice(0, match.index) : line)
        .replace(/[*#@`~^]+/g, "")
        .trim()
      return { name, allergens }
    })
    .filter((dish) => dish.name.length > 0)
}

export function parseKcal(raw: string | null | undefined) {
  if (!raw) return null
  const value = Number.parseFloat(raw)
  return Number.isFinite(value) ? value : null
}

export function parseMeals(rows: Array<unknown>): Array<Meal> {
  return rows
    .map((row) => mealRowSchema.parse(row))
    .flatMap((row) =>
      isMealCode(row.MMEAL_SC_CODE)
        ? [
            {
              date: fromNeisDate(row.MLSV_YMD),
              type: MEAL_TYPES[row.MMEAL_SC_CODE],
              dishes: parseDishes(row.DDISH_NM),
              kcal: parseKcal(row.CAL_INFO),
            },
          ]
        : []
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || MEAL_ORDER[a.type] - MEAL_ORDER[b.type]
    )
}

export function loadMeals(from: string, to: string) {
  return cached(`meals:${from}:${to}`, HOUR_MS, async () =>
    parseMeals(
      await fetchNeis("mealServiceDietInfo", {
        MLSV_FROM_YMD: toNeisDate(from),
        MLSV_TO_YMD: toNeisDate(to),
      })
    )
  )
}
