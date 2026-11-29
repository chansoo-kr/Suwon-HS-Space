import { z } from "zod"
import type { ExamTerm } from "@/lib/db/schema"
import { isValidClassSelection } from "@/features/profile/class-selection"
import { isIsoDate } from "@/lib/date"

export const EXAM_TERMS: ReadonlyArray<ExamTerm> = [
  "1-mid",
  "1-final",
  "2-mid",
  "2-final",
]

export const POST_LIMITS = {
  title: 120,
  body: 10_000,
  subject: 40,
  scope: 500,
  targets: 40,
  examEntries: 80,
  files: 5,
  fileBytes: 10 * 1024 * 1024,
  fileName: 200,
} as const

export const ALLOWED_EXTENSIONS = [
  "pdf",
  "hwp",
  "hwpx",
  "docx",
  "pptx",
  "xlsx",
  "png",
  "jpg",
  "jpeg",
  "zip",
] as const

export type PostTargetInput = { grade: number; classNm: string | null }

const targetSchema = z
  .object({
    grade: z.number().int().min(1).max(3),
    classNm: z.string().nullable(),
  })
  .refine(
    (target) =>
      target.classNm === null ||
      isValidClassSelection(target.grade, target.classNm)
  )

function targetKey(target: PostTargetInput) {
  return `${target.grade}:${target.classNm ?? ""}`
}

const targetsSchema = z
  .array(targetSchema)
  .min(1)
  .max(POST_LIMITS.targets)
  .refine((targets) => new Set(targets.map(targetKey)).size === targets.length)

const base = {
  title: z.string().trim().min(1).max(POST_LIMITS.title),
  body: z.string().trim().max(POST_LIMITS.body),
  targets: targetsSchema,
}

const examEntrySchema = z.object({
  date: z.string().refine(isIsoDate),
  period: z.number().int().min(1).max(10),
  subject: z.string().trim().min(1).max(POST_LIMITS.subject),
  scope: z.string().trim().max(POST_LIMITS.scope),
})

export type ExamEntryInput = z.infer<typeof examEntrySchema>

export const postInputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("notice"), ...base }),
  z
    .object({
      kind: z.literal("assessment"),
      ...base,
      subject: z.string().trim().min(1).max(POST_LIMITS.subject),
      dueDate: z.string().refine(isIsoDate),
    })
    .refine((input) =>
      input.targets.every((target) => target.classNm !== null)
    ),
  z
    .object({
      kind: z.literal("exam"),
      ...base,
      examTerm: z.enum(["1-mid", "1-final", "2-mid", "2-final"]),
      entries: z.array(examEntrySchema).min(1).max(POST_LIMITS.examEntries),
    })
    .refine(
      (input) => input.targets.length === 1 && input.targets[0].classNm === null
    ),
])

export type PostInput = z.infer<typeof postInputSchema>

export type FileProblem = "file_type" | "file_too_large" | "file_empty"

export function fileExtension(fileName: string) {
  const dot = fileName.lastIndexOf(".")
  return dot < 0 ? "" : fileName.slice(dot + 1).toLowerCase()
}

export function findFileProblem(file: {
  name: string
  size: number
}): FileProblem | null {
  const allowed: ReadonlyArray<string> = ALLOWED_EXTENSIONS
  if (!allowed.includes(fileExtension(file.name))) return "file_type"
  if (file.size === 0) return "file_empty"
  if (file.size > POST_LIMITS.fileBytes) return "file_too_large"
  return null
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
