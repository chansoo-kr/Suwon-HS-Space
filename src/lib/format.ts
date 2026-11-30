import { formatDate, todayKst } from "./date"

export function shortDate(iso: string) {
  return `${iso.slice(5, 7)}.${iso.slice(8, 10)}`
}

export function shortRange(from: string, to: string) {
  return from === to ? shortDate(from) : `${shortDate(from)}–${shortDate(to)}`
}

export function weekdayShort(iso: string, locale: string) {
  return formatDate(iso, locale, { weekday: "short" })
}

export function longDate(iso: string, locale: string) {
  return formatDate(iso, locale, {
    month: "long",
    day: "numeric",
    weekday: "long",
  })
}

export function mediumDate(timestamp: string, locale: string) {
  return formatDate(todayKst(new Date(timestamp)), locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

export function formatCount(value: number, locale: string) {
  return new Intl.NumberFormat(locale).format(value)
}
