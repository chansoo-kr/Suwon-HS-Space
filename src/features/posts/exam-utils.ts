import { daysBetween } from "@/lib/date"

export type ExamEntryView = {
  date: string
  period: number
  subject: string
  scope: string | null
}

type ExamLike = { entries: Array<ExamEntryView> }

export function examRange(exam: ExamLike) {
  const dates = exam.entries.map((entry) => entry.date).sort()
  return { from: dates[0], to: dates[dates.length - 1] }
}

export function pickCurrentExam<T extends ExamLike>(
  exams: Array<T>,
  today: string
): T | null {
  const upcoming = exams
    .filter((exam) => exam.entries.length > 0 && examRange(exam).to >= today)
    .sort((a, b) => examRange(a).from.localeCompare(examRange(b).from))
  return upcoming.at(0) ?? null
}

export type ExamStatus =
  | { state: "upcoming"; days: number }
  | { state: "in_progress" }
  | { state: "finished" }

export function examStatus(exam: ExamLike, today: string): ExamStatus {
  const { from, to } = examRange(exam)
  if (today < from) return { state: "upcoming", days: daysBetween(today, from) }
  if (today <= to) return { state: "in_progress" }
  return { state: "finished" }
}

export function examDates(entries: Array<ExamEntryView>) {
  return [...new Set(entries.map((entry) => entry.date))].sort()
}

export function examPeriods(entries: Array<ExamEntryView>) {
  return [...new Set(entries.map((entry) => entry.period))].sort(
    (a, b) => a - b
  )
}
