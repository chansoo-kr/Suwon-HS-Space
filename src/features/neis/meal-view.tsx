import type { Meal, MealType } from "./meals"
import { NowTag } from "@/components/layout/page"
import { cn } from "@/lib/utils"
import * as m from "@/paraglide/messages"

const MEAL_CUTOFF_MINUTES: Record<MealType, number> = {
  breakfast: 8 * 60 + 30,
  lunch: 13 * 60 + 30,
  dinner: 19 * 60 + 30,
}

const ALLERGEN_LABELS = [
  m.allergen_1,
  m.allergen_2,
  m.allergen_3,
  m.allergen_4,
  m.allergen_5,
  m.allergen_6,
  m.allergen_7,
  m.allergen_8,
  m.allergen_9,
  m.allergen_10,
  m.allergen_11,
  m.allergen_12,
  m.allergen_13,
  m.allergen_14,
  m.allergen_15,
  m.allergen_16,
  m.allergen_17,
  m.allergen_18,
  m.allergen_19,
]

export function mealLabel(type: MealType) {
  return {
    breakfast: m.meal_breakfast,
    lunch: m.meal_lunch,
    dinner: m.meal_dinner,
  }[type]()
}

export function nextMealType(meals: Array<Meal>, minutes: number) {
  return meals.find((meal) => MEAL_CUTOFF_MINUTES[meal.type] > minutes)?.type
}

export function MealBlock({
  meal,
  size,
  isNext = false,
}: {
  meal: Meal
  size: "lg" | "sm"
  isNext?: boolean
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-sm text-dim">{mealLabel(meal.type)}</h3>
          {isNext ? <NowTag>{m.label_next()}</NowTag> : null}
        </div>
        {meal.kcal === null ? null : (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {m.meals_kcal({ kcal: Math.round(meal.kcal) })}
          </span>
        )}
      </div>
      <ul
        className={cn(
          size === "lg"
            ? "grid gap-x-8 gap-y-2 text-lg leading-7 sm:grid-cols-2"
            : "flex flex-col gap-1 text-sm leading-5"
        )}
      >
        {meal.dishes.map((dish, index) => (
          <li
            key={`${dish.name}-${index}`}
            className="flex items-baseline gap-2"
          >
            <span>{dish.name}</span>
            {dish.allergens.length > 0 ? (
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {dish.allergens.join(" ")}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AllergenLegend() {
  return (
    <section className="mt-8 flex flex-col gap-3">
      <h2 className="text-sm text-dim">{m.allergens_title()}</h2>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {ALLERGEN_LABELS.map((label, index) => (
          <li key={index} className="flex items-baseline gap-1.5">
            <span className="font-mono tabular-nums">{index + 1}</span>
            {label()}
          </li>
        ))}
      </ul>
    </section>
  )
}
