import { createHmac } from "node:crypto"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vitest"
import { createAuth } from "./auth.server"
import { user } from "./db/schema"
import { createTestDb } from "./db/testing"

const SETTINGS = {
  baseURL: "http://localhost:3000",
  secret: "test-secret-test-secret-test-secret-1234",
  providers: {
    google: { clientId: "google-id", clientSecret: "google-secret" },
    discord: { clientId: "discord-id", clientSecret: "discord-secret" },
  },
}

describe("Better Auth on the project schema", () => {
  it("starts a social sign-in and stores its state", async () => {
    const auth = createAuth(await createTestDb(), SETTINGS)
    const result = await auth.api.signInSocial({
      body: {
        provider: "discord",
        callbackURL: "/auth/complete?next=%2Ftimetable",
        disableRedirect: true,
      },
    })
    const url = new URL(result.url ?? "")
    expect(url.hostname).toBe("discord.com")
    expect(url.searchParams.get("client_id")).toBe("discord-id")
    expect(url.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/api/auth/callback/discord"
    )
  })

  it("creates users as students and resolves their sessions", async () => {
    const auth = createAuth(await createTestDb(), SETTINGS)
    const context = await auth.$context
    const created = await context.internalAdapter.createUser(
      { name: "홍길동", email: "teacher@example.com", emailVerified: true },
      { method: "admin" }
    )
    const session = await context.internalAdapter.createSession(created.id)
    const found = await context.internalAdapter.findSession(session.token)

    expect(found?.user).toMatchObject({
      email: "teacher@example.com",
      role: "student",
      grade: null,
      classNo: null,
      locale: null,
    })
  })

  it("reads role and class from a signed session cookie", async () => {
    const db = await createTestDb()
    const auth = createAuth(db, SETTINGS)
    const context = await auth.$context
    const created = await context.internalAdapter.createUser(
      { name: "홍길동", email: "teacher@example.com", emailVerified: true },
      { method: "admin" }
    )
    await db
      .update(user)
      .set({ role: "teacher", grade: 2, classNo: "3" })
      .where(eq(user.id, created.id))
    const session = await context.internalAdapter.createSession(created.id)
    const signature = createHmac("sha256", SETTINGS.secret)
      .update(session.token)
      .digest("base64")
    const cookie = encodeURIComponent(`${session.token}.${signature}`)

    const resolved = await auth.api.getSession({
      headers: new Headers({
        cookie: `${context.authCookies.sessionToken.name}=${cookie}`,
      }),
    })
    expect(resolved?.user).toMatchObject({
      id: created.id,
      role: "teacher",
      grade: 2,
      classNo: "3",
    })

    const forged = encodeURIComponent(`${session.token}.${"A".repeat(43)}=`)
    expect(
      await auth.api.getSession({
        headers: new Headers({
          cookie: `${context.authCookies.sessionToken.name}=${forged}`,
        }),
      })
    ).toBeNull()
  })

  it("accepts a Discord account that has no email", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        id: "42",
        username: "phone-only",
        global_name: "전화번호 가입자",
        avatar: null,
        discriminator: "0",
        verified: false,
        email: null,
      })
    )
    const auth = createAuth(await createTestDb(), SETTINGS)
    const context = await auth.$context
    const discord = context.socialProviders.find(
      (provider) => provider.id === "discord"
    )
    const info = await discord?.getUserInfo({ accessToken: "token" })
    fetchMock.mockRestore()

    expect(info?.user).toMatchObject({
      name: "전화번호 가입자",
      email: "42@discord.placeholder.invalid",
      emailVerified: false,
    })
  })

  it("has no session without a cookie", async () => {
    const auth = createAuth(await createTestDb(), SETTINGS)
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull()
  })

  it("does not expose the profile update endpoint", async () => {
    const auth = createAuth(await createTestDb(), SETTINGS)
    const response = await auth.handler(
      new Request("http://localhost:3000/api/auth/update-user", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ name: "x" }),
      })
    )
    expect(response.status).toBe(404)
  })
})
