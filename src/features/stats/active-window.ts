const DAY_MS = 86_400_000

export const ACTIVE_WINDOW_DAYS = 7

export function activeWindowStart(now: Date) {
  return new Date(now.getTime() - ACTIVE_WINDOW_DAYS * DAY_MS)
}
