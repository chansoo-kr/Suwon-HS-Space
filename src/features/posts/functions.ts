import { createServerFn } from "@tanstack/react-start"
import { z } from "zod"
import {
  findUploadProblem,
  removeStoredFiles,
  storeFiles,
} from "./attachments.server"
import { canEditPost } from "./permissions"
import { postInputSchema } from "./schema"
import {
  createPost,
  deletePost,
  getPost,
  listAssessments,
  listExams,
  listNotices,
  updatePost,
} from "./store.server"
import type { UploadProblem } from "./attachments.server"
import { staffMiddleware } from "@/features/auth/middleware"
import { isValidClassSelection } from "@/features/profile/class-selection"
import { addDays, isIsoDate } from "@/lib/date"
import { getDb } from "@/lib/db/client.server"

const MAX_RANGE_DAYS = 92
const EXAM_LIST_LIMIT = 12

const audienceSchema = z
  .object({ grade: z.number().int(), classNm: z.string() })
  .refine((value) => isValidClassSelection(value.grade, value.classNm))

function iso<T extends object>(row: T & { createdAt: Date }) {
  return { ...row, createdAt: row.createdAt.toISOString() }
}

export const getNotices = createServerFn({ method: "GET" })
  .validator(
    audienceSchema.and(z.object({ limit: z.number().int().min(1).max(50) }))
  )
  .handler(async ({ data }) => {
    const db = await getDb()
    if (!db) return []
    return (await listNotices(db, data, data.limit)).map(iso)
  })

export const getAssessments = createServerFn({ method: "GET" })
  .validator(
    audienceSchema.and(
      z
        .object({
          from: z.string().refine(isIsoDate),
          to: z.string().refine(isIsoDate),
        })
        .refine(
          (range) =>
            range.from <= range.to &&
            range.to <= addDays(range.from, MAX_RANGE_DAYS)
        )
    )
  )
  .handler(async ({ data }) => {
    const db = await getDb()
    if (!db) return []
    return (await listAssessments(db, data, data.from, data.to)).map(iso)
  })

export const getExams = createServerFn({ method: "GET" })
  .validator(z.object({ grade: z.number().int().min(1).max(3) }))
  .handler(async ({ data }) => {
    const db = await getDb()
    if (!db) return []
    return (await listExams(db, data.grade, EXAM_LIST_LIMIT)).map(iso)
  })

export const getPostDetail = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    const db = await getDb()
    const found = db ? await getPost(db, data.id) : null
    if (!found) return null
    return { ...iso(found), updatedAt: found.updatedAt.toISOString() }
  })

export type SavePostFailure = UploadProblem | "invalid" | "not_found"

type SavePostResult =
  { ok: true; id: string } | { ok: false; reason: SavePostFailure }

const savePayloadSchema = z.object({
  id: z.uuid().nullable(),
  input: postInputSchema,
  removeAttachmentIds: z.array(z.uuid()).max(20),
})

function readSaveForm(data: unknown) {
  if (!(data instanceof FormData)) throw new Error("invalid_form")
  const payload = data.get("payload")
  const files = data.getAll("files").filter((item) => item instanceof File)
  return { payload: typeof payload === "string" ? payload : "", files }
}

export const savePost = createServerFn({ method: "POST" })
  .middleware([staffMiddleware])
  .validator(readSaveForm)
  .handler(async ({ data, context }): Promise<SavePostResult> => {
    let json: unknown
    try {
      json = JSON.parse(data.payload)
    } catch {
      return { ok: false, reason: "invalid" }
    }
    const parsed = savePayloadSchema.safeParse(json)
    if (!parsed.success) return { ok: false, reason: "invalid" }
    const { id, input, removeAttachmentIds } = parsed.data

    const existing = id ? await getPost(context.db, id) : null
    if (id) {
      if (!existing || existing.kind !== input.kind) {
        return { ok: false, reason: "not_found" }
      }
      const actor = { id: context.userId, role: context.role }
      if (!canEditPost(actor, existing.authorId)) throw new Error("forbidden")
    }

    const keptCount = existing
      ? existing.attachments.filter(
          (item) => !removeAttachmentIds.includes(item.id)
        ).length
      : 0
    const problem = findUploadProblem(data.files, keptCount)
    if (problem) return { ok: false, reason: problem }

    const stored = await storeFiles(data.files)
    try {
      if (!id) {
        const createdId = await createPost(
          context.db,
          context.userId,
          input,
          stored
        )
        return { ok: true, id: createdId }
      }
      const removed = await updatePost(
        context.db,
        id,
        input,
        stored,
        removeAttachmentIds,
        new Date()
      )
      if (removed === null) {
        await removeStoredFiles(stored.map((file) => file.storedName))
        return { ok: false, reason: "not_found" }
      }
      await removeStoredFiles(removed)
      return { ok: true, id }
    } catch (error) {
      await removeStoredFiles(stored.map((file) => file.storedName))
      throw error
    }
  })

export const removePost = createServerFn({ method: "POST" })
  .middleware([staffMiddleware])
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data, context }) => {
    const existing = await getPost(context.db, data.id)
    if (!existing) return { ok: true }
    const actor = { id: context.userId, role: context.role }
    if (!canEditPost(actor, existing.authorId)) throw new Error("forbidden")
    await removeStoredFiles(await deletePost(context.db, data.id))
    return { ok: true }
  })
