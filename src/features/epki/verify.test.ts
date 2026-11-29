import { describe, expect, it } from "vitest"
import { fixture, fixtureTrust } from "./__fixtures__/load"
import { signMessage } from "./browser/sign"
import { EPKI_PERSONAL_POLICY, getEpkiTrustStore } from "./trust-anchors"
import { verifyCertificateSignature } from "./verify"
import type { VerificationInput } from "./verify"

const MESSAGE = "suwon-hs-space teacher verification\nuser:u1\nnonce:n1"
const NOW = new Date("2027-01-15T00:00:00Z")

async function inputFor(
  name: string,
  overrides: Partial<VerificationInput> = {}
): Promise<VerificationInput> {
  return {
    certificate: fixture(`${name}.cert.der`),
    signature: await signMessage(fixture(`${name}.key.pk8`), MESSAGE),
    message: MESSAGE,
    trust: fixtureTrust(),
    now: NOW,
    requiredPolicy: EPKI_PERSONAL_POLICY,
    ...overrides,
  }
}

describe("verifyCertificateSignature", () => {
  it("accepts a personal certificate with a valid signature", async () => {
    const result = verifyCertificateSignature(await inputFor("personal"))
    expect(result).toMatchObject({
      ok: true,
      certificate: {
        subjectCn: "123홍길동001",
        subjectOu: "경기도교육청 / people",
      },
    })
    if (!result.ok) return
    expect(result.certificate.fingerprint).toMatch(/^[0-9a-f]{64}$/)
    expect(result.certificate.crlUrls).toEqual([
      "ldap://ldap.epki.go.kr:389/cn=crl1p1dp1,ou=crldp,ou=GPKI,o=Government of Korea,c=KR?certificateRevocationList;binary",
    ])
  })

  it("rejects a certificate from another issuer", async () => {
    expect(verifyCertificateSignature(await inputFor("outsider"))).toEqual({
      ok: false,
      reason: "untrusted_issuer",
    })
  })

  it("rejects the fixture chain against the real EPKI anchors", async () => {
    const input = await inputFor("personal", { trust: getEpkiTrustStore() })
    expect(verifyCertificateSignature(input)).toEqual({
      ok: false,
      reason: "untrusted_issuer",
    })
  })

  it("rejects a server certificate", async () => {
    expect(verifyCertificateSignature(await inputFor("server"))).toEqual({
      ok: false,
      reason: "not_personal",
    })
  })

  it("rejects an expired certificate", async () => {
    const input = await inputFor("personal", {
      now: new Date("2040-01-01T00:00:00Z"),
    })
    expect(verifyCertificateSignature(input)).toEqual({
      ok: false,
      reason: "expired",
    })
  })

  it("rejects a signature over a different message", async () => {
    const input = await inputFor("personal", { message: `${MESSAGE}x` })
    expect(verifyCertificateSignature(input)).toEqual({
      ok: false,
      reason: "invalid_signature",
    })
  })

  it("rejects a signature made with another key", async () => {
    const input = await inputFor("personal", {
      signature: await signMessage(fixture("revoked.key.pk8"), MESSAGE),
    })
    expect(verifyCertificateSignature(input)).toEqual({
      ok: false,
      reason: "invalid_signature",
    })
  })

  it("rejects bytes that are not a certificate", async () => {
    const input = await inputFor("personal", {
      certificate: new Uint8Array([0x30, 0x03, 0x01, 0x01, 0xff]),
    })
    expect(verifyCertificateSignature(input)).toEqual({
      ok: false,
      reason: "invalid_certificate",
    })
  })
})

describe("EPKI trust anchors", () => {
  it("loads the pinned root and Ministry of Education CA as a valid chain", () => {
    const { roots, intermediates } = getEpkiTrustStore()
    expect(roots[0].subject).toContain("CN=GPKIRootCA1")
    expect(intermediates[0].subject).toContain("CN=CA134100031")
    expect(intermediates[0].checkIssued(roots[0])).toBe(true)
    expect(intermediates[0].verify(roots[0].publicKey)).toBe(true)
  })
})
