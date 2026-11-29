type Entry = { value: unknown; expiresAt: number }

const MAX_ENTRIES = 500
const entries = new Map<string, Entry>()
const inFlight = new Map<string, Promise<unknown>>()

export const HOUR_MS = 3_600_000

function remember(key: string, entry: Entry) {
  entries.delete(key)
  entries.set(key, entry)
  if (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value
    if (oldest !== undefined) entries.delete(oldest)
  }
}

export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  now: () => number = Date.now
): Promise<T> {
  const existing = entries.get(key)
  if (existing && existing.expiresAt > now()) return existing.value as T

  const pending = inFlight.get(key)
  if (pending) return pending as Promise<T>

  const request = load()
    .then((value) => {
      remember(key, { value, expiresAt: now() + ttlMs })
      return value
    })
    .catch((error: unknown) => {
      if (existing) return existing.value as T
      throw error
    })
    .finally(() => {
      inFlight.delete(key)
    })

  inFlight.set(key, request)
  return request
}

export function clearCache() {
  entries.clear()
  inFlight.clear()
}
