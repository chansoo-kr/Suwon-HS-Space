export type TextPart =
  { type: "text"; value: string } | { type: "link"; value: string }

const URL_PATTERN = /https?:\/\/[^\s<>"']+/g
const TRAILING_PUNCTUATION = /[.,;:!?)\]}]+$/

function isSafeUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

export function linkify(text: string): Array<TextPart> {
  const parts: Array<TextPart> = []
  let cursor = 0
  for (const match of text.matchAll(URL_PATTERN)) {
    const candidate = match[0].replace(TRAILING_PUNCTUATION, "")
    if (!isSafeUrl(candidate)) continue
    if (match.index > cursor) {
      parts.push({ type: "text", value: text.slice(cursor, match.index) })
    }
    parts.push({ type: "link", value: candidate })
    cursor = match.index + candidate.length
  }
  if (cursor < text.length) {
    parts.push({ type: "text", value: text.slice(cursor) })
  }
  return parts
}
