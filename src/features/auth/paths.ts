const FALLBACK_PATH = "/"

function isControlCharacter(character: string) {
  const code = character.charCodeAt(0)
  return code < 0x20 || code === 0x7f
}

export function safeNextPath(next: string | null | undefined) {
  if (!next || !next.startsWith("/")) return FALLBACK_PATH
  if (next.startsWith("//") || next.includes("\\")) return FALLBACK_PATH
  if ([...next].some(isControlCharacter)) return FALLBACK_PATH
  try {
    const resolved = new URL(next, "http://internal.invalid")
    if (resolved.origin !== "http://internal.invalid") return FALLBACK_PATH
    return `${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return FALLBACK_PATH
  }
}
