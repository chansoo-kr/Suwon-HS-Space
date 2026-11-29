import { X509Certificate } from "node:crypto"
import { describe, expect, it } from "vitest"
import { fixture } from "./__fixtures__/load"
import { CrlError, checkCrl, normalizeSerial, parseLdapUrl } from "./crl"

const NOW = new Date("2027-01-15T00:00:00Z")
const ca = new X509Certificate(fixture("ca.pem"))
const root = new X509Certificate(fixture("root.pem"))
const crl = fixture("ca.crl")

function serialOf(name: string) {
  return new X509Certificate(fixture(`${name}.cert.der`)).serialNumber
}

describe("checkCrl", () => {
  it("reports a listed serial as revoked", () => {
    expect(checkCrl(crl, ca, serialOf("revoked"), NOW)).toBe("revoked")
  })

  it("reports an unlisted serial as good", () => {
    expect(checkCrl(crl, ca, serialOf("personal"), NOW)).toBe("good")
  })

  it("rejects a CRL signed by a different issuer", () => {
    expect(() => checkCrl(crl, root, serialOf("personal"), NOW)).toThrow(
      CrlError
    )
  })

  it("rejects a CRL past its next update", () => {
    const later = new Date("2045-01-01T00:00:00Z")
    expect(() => checkCrl(crl, ca, serialOf("personal"), later)).toThrow(
      "crl expired"
    )
  })

  it("rejects malformed data", () => {
    expect(() => checkCrl(new Uint8Array([1, 2, 3]), ca, "01", NOW)).toThrow(
      "malformed crl"
    )
  })
})

describe("normalizeSerial", () => {
  it("ignores case and leading zeros", () => {
    expect(normalizeSerial("004ddb")).toBe("4DDB")
    expect(normalizeSerial("00")).toBe("0")
  })
})

describe("parseLdapUrl", () => {
  it("splits an EPKI distribution point", () => {
    expect(
      parseLdapUrl(
        "ldap://ldap.epki.go.kr:389/cn=crl1p1dp1,ou=crldp,ou=GPKI,o=Government of Korea,c=KR?certificateRevocationList;binary"
      )
    ).toEqual({
      endpoint: "ldap://ldap.epki.go.kr:389",
      baseDn: "cn=crl1p1dp1,ou=crldp,ou=GPKI,o=Government of Korea,c=KR",
      attribute: "certificateRevocationList;binary",
    })
  })

  it("rejects hosts outside go.kr and other schemes", () => {
    expect(() => parseLdapUrl("ldap://example.com/cn=x?crl")).toThrow(CrlError)
    expect(() => parseLdapUrl("http://ldap.epki.go.kr/crl")).toThrow(CrlError)
  })
})
