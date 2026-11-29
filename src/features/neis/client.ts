import { z } from "zod"
import { getEnv } from "@/lib/env"
import { SCHOOL } from "@/lib/school"

const NEIS_BASE_URL = "https://open.neis.go.kr/hub"
const NO_DATA_CODE = "INFO-200"
const OK_CODE = "INFO-000"
const PAGE_SIZE = 1000
const SAMPLE_PAGE_SIZE = 5
const TIMEOUT_MS = 8000

const resultSchema = z.object({ CODE: z.string(), MESSAGE: z.string() })
const rowSchema = z.record(z.string(), z.unknown())
const sectionSchema = z.record(z.string(), z.unknown())

export type NeisRow = z.infer<typeof rowSchema>

export class NeisError extends Error {
  constructor(
    readonly code: string,
    message: string
  ) {
    super(`NEIS ${code}: ${message}`)
    this.name = "NeisError"
  }
}

export function parseNeisResponse(endpoint: string, body: unknown): NeisRow[] {
  const topLevel = z.object({ RESULT: resultSchema }).safeParse(body)
  if (topLevel.success) {
    if (topLevel.data.RESULT.CODE === NO_DATA_CODE) return []
    throw new NeisError(topLevel.data.RESULT.CODE, topLevel.data.RESULT.MESSAGE)
  }

  const envelope = z.record(z.string(), z.array(sectionSchema)).safeParse(body)
  const sections = envelope.success ? envelope.data[endpoint] : undefined
  if (!sections) throw new NeisError("INVALID", "unexpected response shape")

  const head = z
    .array(sectionSchema)
    .parse(sections.find((section) => "head" in section)?.head)
  const result = resultSchema.parse(
    head.find((entry) => "RESULT" in entry)?.RESULT
  )
  if (result.CODE !== OK_CODE) throw new NeisError(result.CODE, result.MESSAGE)

  return z
    .array(rowSchema)
    .parse(sections.find((section) => "row" in section)?.row ?? [])
}

export async function fetchNeis(
  endpoint: string,
  params: Record<string, string>
): Promise<NeisRow[]> {
  const url = new URL(`${NEIS_BASE_URL}/${endpoint}`)
  const apiKey = getEnv().NEIS_API_KEY
  if (apiKey) url.searchParams.set("KEY", apiKey)
  url.searchParams.set("Type", "json")
  url.searchParams.set("pIndex", "1")
  url.searchParams.set("pSize", String(apiKey ? PAGE_SIZE : SAMPLE_PAGE_SIZE))
  url.searchParams.set("ATPT_OFCDC_SC_CODE", SCHOOL.officeCode)
  url.searchParams.set("SD_SCHUL_CODE", SCHOOL.schoolCode)
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value)
  }

  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) {
    throw new NeisError(String(response.status), response.statusText)
  }
  return parseNeisResponse(endpoint, await response.json())
}
