import { drizzleAdapter } from "@better-auth/drizzle-adapter"
import { betterAuth } from "better-auth"
import { tanstackStartCookies } from "better-auth/tanstack-start"
import { getDb } from "./db/client.server"
import * as schema from "./db/schema"
import { getEnv, getOAuthCredentials } from "./env"
import { emailOrPlaceholder } from "@/features/auth/placeholder-email"
import type { Db } from "./db/types"
import type { OAuthProvider } from "./env"

type AuthSettings = {
  baseURL: string
  secret: string
  providers: Partial<
    Record<OAuthProvider, { clientId: string; clientSecret: string }>
  >
}

export function createAuth(db: Db, settings: AuthSettings) {
  return betterAuth({
    baseURL: settings.baseURL,
    secret: settings.secret,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    socialProviders: {
      ...settings.providers,
      ...(settings.providers.discord
        ? {
            discord: {
              ...settings.providers.discord,
              mapProfileToUser: (profile: {
                id: string
                email?: string | null
              }) => ({ email: emailOrPlaceholder("discord", profile) }),
            },
          }
        : {}),
    },
    disabledPaths: ["/update-user"],
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: true,
          defaultValue: "student",
          input: false,
        },
        grade: { type: "number", required: false, input: false },
        classNo: { type: "string", required: false, input: false },
        locale: { type: "string", required: false, input: false },
      },
    },
    plugins: [tanstackStartCookies()],
  })
}

export type Auth = ReturnType<typeof createAuth>

export type ServerContext = {
  db: Db
  auth: Auth
  providers: Array<OAuthProvider>
}

let context: Promise<ServerContext> | null = null

async function build(
  pending: Promise<Db>,
  secret: string
): Promise<ServerContext> {
  const db = await pending
  const providers = getOAuthCredentials()
  return {
    db,
    auth: createAuth(db, {
      baseURL: getEnv().SITE_URL,
      secret,
      providers,
    }),
    providers: Object.keys(providers) as Array<OAuthProvider>,
  }
}

export function isAuthConfigured() {
  const env = getEnv()
  return Boolean(env.DATABASE_URL && env.BETTER_AUTH_SECRET)
}

export function getServerContext(): Promise<ServerContext> | null {
  const secret = getEnv().BETTER_AUTH_SECRET
  const pending = getDb()
  if (!secret || !pending) return null
  context ??= build(pending, secret).catch((error: unknown) => {
    context = null
    throw error
  })
  return context
}
