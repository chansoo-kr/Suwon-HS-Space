import type { Bytes } from "../asn1"

export class UnsupportedKeyError extends Error {
  constructor() {
    super("unsupported_key")
    this.name = "UnsupportedKeyError"
  }
}

export async function signMessage(
  privateKeyInfo: Bytes,
  message: string
): Promise<Bytes> {
  let key: CryptoKey
  try {
    key = await crypto.subtle.importKey(
      "pkcs8",
      privateKeyInfo,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"]
    )
  } catch {
    throw new UnsupportedKeyError()
  }
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(message)
  )
  return new Uint8Array(signature)
}
