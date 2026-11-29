import { describe, expect, it } from "vitest"
import {
  emailOrPlaceholder,
  isPlaceholderEmail,
  placeholderEmail,
} from "./placeholder-email"

describe("placeholder email", () => {
  it("keeps the email a provider returns", () => {
    expect(
      emailOrPlaceholder("discord", { id: "42", email: "user@example.com" })
    ).toBe("user@example.com")
  })

  it.each([null, undefined, "", "  "])(
    "builds a stable address when the provider returns %j",
    (email) => {
      expect(emailOrPlaceholder("discord", { id: "42", email })).toBe(
        "42@discord.placeholder.invalid"
      )
    }
  )

  it("recognises only generated addresses", () => {
    expect(isPlaceholderEmail(placeholderEmail("discord", "42"))).toBe(true)
    expect(isPlaceholderEmail("42@Discord.Placeholder.Invalid")).toBe(true)
    expect(isPlaceholderEmail("user@example.com")).toBe(false)
    expect(isPlaceholderEmail("placeholder.invalid@example.com")).toBe(false)
  })
})
