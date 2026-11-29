import { z } from "zod"

const optionalText = z.string().min(1).optional()

const schema = z.object({
  SITE_URL: z.url().default("http://localhost:3000"),
  NEIS_API_KEY: optionalText,
  DATABASE_URL: optionalText,
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  GOOGLE_CLIENT_ID: optionalText,
  GOOGLE_CLIENT_SECRET: optionalText,
  DISCORD_CLIENT_ID: optionalText,
  DISCORD_CLIENT_SECRET: optionalText,
  ADMIN_EMAILS: optionalText,
})

type EnvKey = keyof z.infer<typeof schema>

const KEYS = Object.keys(schema.shape) as Array<EnvKey>

export const OAUTH_PROVIDERS = ["google", "discord"] as const
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number]

export function getEnv() {
  return schema.parse(
    Object.fromEntries(
      KEYS.map((key) => {
        const value = process.env[key]?.trim()
        return [key, value ? value : undefined]
      })
    )
  )
}

export function getOAuthCredentials() {
  const env = getEnv()
  const pairs = {
    google: [env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET],
    discord: [env.DISCORD_CLIENT_ID, env.DISCORD_CLIENT_SECRET],
  } as const
  const credentials: Partial<
    Record<OAuthProvider, { clientId: string; clientSecret: string }>
  > = {}
  for (const provider of OAUTH_PROVIDERS) {
    const [clientId, clientSecret] = pairs[provider]
    if (clientId && clientSecret) {
      credentials[provider] = { clientId, clientSecret }
    }
  }
  return credentials
}

export function getAdminEmails() {
  return (getEnv().ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.length > 0)
}
