import { SCHOOL } from "./school"

const DAY_MS = 86_400_000

const kstParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: SCHOOL.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

function partsOf(now: Date) {
  const parts = Object.fromEntries(
    kstParts.formatToParts(now).map((part) => [part.type, part.value])
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  }
}

export function todayKst(now: Date = new Date()) {
  return partsOf(now).date
}

export function minutesOfDayKst(now: Date = new Date()) {
  return partsOf(now).minutes
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return toUtc(value).toISOString().slice(0, 10) === value
}

function toUtc(iso: string) {
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function fromUtc(date: Date) {
  return date.toISOString().slice(0, 10)
}

export function addDays(iso: string, days: number) {
  return fromUtc(new Date(toUtc(iso).getTime() + days * DAY_MS))
}

export function daysBetween(from: string, to: string) {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS)
}

export function weekdayIndex(iso: string) {
  return (toUtc(iso).getUTCDay() + 6) % 7
}

export function startOfWeek(iso: string) {
  return addDays(iso, -weekdayIndex(iso))
}

export function schoolWeek(iso: string) {
  const monday = startOfWeek(iso)
  return [0, 1, 2, 3, 4].map((offset) => addDays(monday, offset))
}

export function displayWeekStart(today: string) {
  return weekdayIndex(today) >= 5
    ? addDays(startOfWeek(today), 7)
    : startOfWeek(today)
}

export function monthOf(iso: string) {
  return iso.slice(0, 7)
}

export function isYearMonth(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function monthRange(yearMonth: string) {
  const [year, month] = yearMonth.split("-").map(Number)
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return {
    from: `${yearMonth}-01`,
    to: `${yearMonth}-${String(last).padStart(2, "0")}`,
  }
}

export function addMonths(yearMonth: string, months: number) {
  const [year, month] = yearMonth.split("-").map(Number)
  return fromUtc(new Date(Date.UTC(year, month - 1 + months, 1))).slice(0, 7)
}

export function academicYear(iso: string) {
  const [year, month] = iso.split("-").map(Number)
  return month < 3 ? year - 1 : year
}

export function toNeisDate(iso: string) {
  return iso.replaceAll("-", "")
}

export function fromNeisDate(value: string) {
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
}

export function formatDate(
  iso: string,
  locale: string,
  options: Intl.DateTimeFormatOptions
) {
  return new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "UTC",
  }).format(toUtc(iso))
}

export function formatYearMonth(yearMonth: string, locale: string) {
  return formatDate(`${yearMonth}-01`, locale, {
    year: "numeric",
    month: "long",
  })
}
