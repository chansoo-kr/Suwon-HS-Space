import { z } from "zod"
import { HOUR_MS, cached } from "./cache"
import { fetchNeis } from "./client"

const classRowSchema = z.object({
  GRADE: z.string(),
  CLASS_NM: z.string().nullish(),
})

export type ClassList = Array<{ grade: number; classes: Array<string> }>

export function parseClasses(rows: Array<unknown>): ClassList {
  const grades = new Map<number, Set<string>>()
  for (const row of rows.map((item) => classRowSchema.parse(item))) {
    const grade = Number(row.GRADE)
    const classNm = row.CLASS_NM?.trim()
    if (!Number.isInteger(grade) || !classNm) continue
    const classes = grades.get(grade) ?? new Set<string>()
    classes.add(classNm)
    grades.set(grade, classes)
  }
  return [...grades.entries()]
    .sort(([a], [b]) => a - b)
    .map(([grade, classes]) => ({
      grade,
      classes: [...classes].sort((a, b) =>
        a.localeCompare(b, "ko", { numeric: true })
      ),
    }))
}

export function loadClasses(year: number) {
  return cached(`classes:${year}`, 12 * HOUR_MS, async () =>
    parseClasses(await fetchNeis("classInfo", { AY: String(year) }))
  )
}
