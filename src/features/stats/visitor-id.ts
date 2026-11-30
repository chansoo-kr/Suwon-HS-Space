const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function formatVisitorCookie(day: string, visitorId: string) {
  return `${day}.${visitorId}`
}

export function parseVisitorCookie(value: string | undefined, today: string) {
  if (!value) return null
  const [day, visitorId, ...rest] = value.split(".")
  if (rest.length > 0 || day !== today) return null
  return UUID_PATTERN.test(visitorId) ? visitorId : null
}
