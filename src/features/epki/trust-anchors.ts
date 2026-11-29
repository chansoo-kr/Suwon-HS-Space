import { X509Certificate } from "node:crypto"
import rootPem from "./trust/gpki-root-ca1.pem?raw"
import moeCaPem from "./trust/moe-ca134100031.pem?raw"
import type { TrustStore } from "./verify"

export const EPKI_PERSONAL_POLICY = "1.2.410.100001.5.3.1.3"

const PINNED = {
  root: "407c276bead2e4af0661ef6697341dec0a1f9434e4eafb2d3d32a90549d9de4a",
  moeCa: "7ad6daeeaefab87225ab0bf9fbf874a17311a3718d1f86ef14ee67511b89b7e3",
} as const

function loadPinned(pem: string, fingerprint: string) {
  const certificate = new X509Certificate(pem)
  const actual = certificate.fingerprint256.replaceAll(":", "").toLowerCase()
  if (actual !== fingerprint) {
    throw new Error("EPKI trust anchor fingerprint mismatch")
  }
  return certificate
}

let store: TrustStore | null = null

export function getEpkiTrustStore(): TrustStore {
  store ??= {
    roots: [loadPinned(rootPem, PINNED.root)],
    intermediates: [loadPinned(moeCaPem, PINNED.moeCa)],
  }
  return store
}
