const PLACEHOLDER_DOMAIN = "placeholder.invalid"

export function placeholderEmail(provider: string, accountId: string) {
  return `${accountId}@${provider}.${PLACEHOLDER_DOMAIN}`
}

export function isPlaceholderEmail(email: string) {
  return email.toLowerCase().endsWith(`.${PLACEHOLDER_DOMAIN}`)
}

export function emailOrPlaceholder(
  provider: string,
  profile: { id: string; email?: string | null }
) {
  const email = profile.email?.trim()
  return email ? email : placeholderEmail(provider, profile.id)
}
