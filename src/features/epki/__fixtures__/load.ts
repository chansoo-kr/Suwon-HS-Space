import { X509Certificate } from "node:crypto"
import { readFileSync } from "node:fs"
import type { Bytes } from "../asn1"
import type { TrustStore } from "../verify"

export const FIXTURE_PASSWORD = "test1234!"

export function fixture(name: string): Bytes {
  return new Uint8Array(readFileSync(new URL(`./${name}`, import.meta.url)))
}

export function fixtureTrust(): TrustStore {
  return {
    roots: [new X509Certificate(fixture("root.pem"))],
    intermediates: [new X509Certificate(fixture("ca.pem"))],
  }
}
