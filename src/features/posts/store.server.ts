import {
  and,
  asc,
  between,
  count,
  desc,
  eq,
  exists,
  inArray,
  isNull,
  or,
  sql,
} from "drizzle-orm"
import type { PostInput } from "./schema"
import type { PostKind } from "@/lib/db/schema"
import type { Db } from "@/lib/db/types"
import { academicYear } from "@/lib/date"
import { attachment, examEntry, post, postTarget, user } from "@/lib/db/schema"

export type Audience = { grade: number; classNm: string }

export type StoredFile = { fileName: string; storedName: string; size: number }

const summaryColumns = {
  id: post.id,
  kind: post.kind,
  title: post.title,
  subject: post.subject,
  dueDate: post.dueDate,
  examYear: post.examYear,
  examTerm: post.examTerm,
  createdAt: post.createdAt,
  authorId: post.authorId,
  authorName: user.name,
}

function targetExists(db: Db, grade: number, classNm: string | null) {
  return exists(
    db
      .select({ one: sql`1` })
      .from(postTarget)
      .where(
        and(
          eq(postTarget.postId, post.id),
          eq(postTarget.grade, grade),
          classNm === null
            ? isNull(postTarget.classNo)
            : or(isNull(postTarget.classNo), eq(postTarget.classNo, classNm))
        )
      )
  )
}

type SummaryRow = {
  id: string
  kind: PostKind
  title: string
  subject: string | null
  dueDate: string | null
  examYear: number | null
  examTerm: string | null
  createdAt: Date
  authorId: string | null
  authorName: string | null
}

async function withTargets(db: Db, rows: Array<SummaryRow>) {
  if (rows.length === 0) return []
  const ids = rows.map((row) => row.id)
  const [targets, attachmentCounts] = await Promise.all([
    db
      .select({
        postId: postTarget.postId,
        grade: postTarget.grade,
        classNm: postTarget.classNo,
      })
      .from(postTarget)
      .where(inArray(postTarget.postId, ids))
      .orderBy(asc(postTarget.grade), asc(postTarget.classNo)),
    db
      .select({ postId: attachment.postId, value: count() })
      .from(attachment)
      .where(inArray(attachment.postId, ids))
      .groupBy(attachment.postId),
  ])
  return rows.map((row) => ({
    ...row,
    targets: targets
      .filter((target) => target.postId === row.id)
      .map(({ grade, classNm }) => ({ grade, classNm })),
    attachmentCount:
      attachmentCounts.find((entry) => entry.postId === row.id)?.value ?? 0,
  }))
}

function entriesOf(db: Db, postIds: Array<string>) {
  return db
    .select({
      postId: examEntry.postId,
      date: examEntry.date,
      period: examEntry.period,
      subject: examEntry.subject,
      scope: examEntry.scope,
    })
    .from(examEntry)
    .where(inArray(examEntry.postId, postIds))
    .orderBy(
      asc(examEntry.date),
      asc(examEntry.period),
      asc(examEntry.position)
    )
}

export async function listNotices(db: Db, audience: Audience, limit: number) {
  const rows = await db
    .select(summaryColumns)
    .from(post)
    .leftJoin(user, eq(user.id, post.authorId))
    .where(
      and(
        eq(post.kind, "notice"),
        targetExists(db, audience.grade, audience.classNm)
      )
    )
    .orderBy(desc(post.createdAt))
    .limit(limit)
  return withTargets(db, rows)
}

export async function listAssessments(
  db: Db,
  audience: Audience,
  from: string,
  to: string
) {
  const rows = await db
    .select(summaryColumns)
    .from(post)
    .leftJoin(user, eq(user.id, post.authorId))
    .where(
      and(
        eq(post.kind, "assessment"),
        between(post.dueDate, from, to),
        targetExists(db, audience.grade, audience.classNm)
      )
    )
    .orderBy(asc(post.dueDate), asc(post.createdAt))
  return withTargets(db, rows)
}

export async function listExams(db: Db, grade: number, limit: number) {
  const rows = await db
    .select(summaryColumns)
    .from(post)
    .leftJoin(user, eq(user.id, post.authorId))
    .where(and(eq(post.kind, "exam"), targetExists(db, grade, null)))
    .orderBy(desc(post.createdAt))
    .limit(limit)
  if (rows.length === 0) return []
  const [summaries, entries] = await Promise.all([
    withTargets(db, rows),
    entriesOf(
      db,
      rows.map((row) => row.id)
    ),
  ])
  return summaries.map((summary) => ({
    ...summary,
    entries: entries
      .filter((entry) => entry.postId === summary.id)
      .map(({ postId: _postId, ...entry }) => entry),
  }))
}

export async function getPost(db: Db, id: string) {
  const rows = await db
    .select({ ...summaryColumns, body: post.body, updatedAt: post.updatedAt })
    .from(post)
    .leftJoin(user, eq(user.id, post.authorId))
    .where(eq(post.id, id))
  const row = rows.at(0)
  if (!row) return null

  const [summaries, entries, attachments] = await Promise.all([
    withTargets(db, [row]),
    entriesOf(db, [id]),
    db
      .select({
        id: attachment.id,
        fileName: attachment.fileName,
        size: attachment.size,
      })
      .from(attachment)
      .where(eq(attachment.postId, id))
      .orderBy(asc(attachment.createdAt), asc(attachment.fileName)),
  ])
  return {
    ...summaries[0],
    body: row.body,
    updatedAt: row.updatedAt,
    entries: entries.map(({ postId: _postId, ...entry }) => entry),
    attachments,
  }
}

function postColumns(input: PostInput) {
  const firstExamDate =
    input.kind === "exam"
      ? input.entries.map((entry) => entry.date).sort()[0]
      : null
  return {
    title: input.title,
    body: input.body,
    subject: input.kind === "assessment" ? input.subject : null,
    dueDate: input.kind === "assessment" ? input.dueDate : null,
    examTerm: input.kind === "exam" ? input.examTerm : null,
    examYear: firstExamDate ? academicYear(firstExamDate) : null,
  }
}

type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0]

async function writeChildren(
  tx: Transaction,
  postId: string,
  input: PostInput,
  files: Array<StoredFile>
) {
  await tx.insert(postTarget).values(
    input.targets.map((target) => ({
      postId,
      grade: target.grade,
      classNo: target.classNm,
    }))
  )
  if (input.kind === "exam") {
    await tx.insert(examEntry).values(
      input.entries.map((entry, position) => ({
        postId,
        date: entry.date,
        period: entry.period,
        subject: entry.subject,
        scope: entry.scope.length > 0 ? entry.scope : null,
        position,
      }))
    )
  }
  if (files.length > 0) {
    await tx
      .insert(attachment)
      .values(files.map((file) => ({ postId, ...file })))
  }
}

export function createPost(
  db: Db,
  authorId: string,
  input: PostInput,
  files: Array<StoredFile>
) {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(post)
      .values({ kind: input.kind, authorId, ...postColumns(input) })
      .returning({ id: post.id })
    await writeChildren(tx, created.id, input, files)
    return created.id
  })
}

export function updatePost(
  db: Db,
  id: string,
  input: PostInput,
  files: Array<StoredFile>,
  removeAttachmentIds: Array<string>,
  now: Date
) {
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(post)
      .set({ ...postColumns(input), updatedAt: now })
      .where(and(eq(post.id, id), eq(post.kind, input.kind)))
      .returning({ id: post.id })
    if (updated.length === 0) return null

    await tx.delete(postTarget).where(eq(postTarget.postId, id))
    await tx.delete(examEntry).where(eq(examEntry.postId, id))
    const removed =
      removeAttachmentIds.length > 0
        ? await tx
            .delete(attachment)
            .where(
              and(
                eq(attachment.postId, id),
                inArray(attachment.id, removeAttachmentIds)
              )
            )
            .returning({ storedName: attachment.storedName })
        : []
    await writeChildren(tx, id, input, files)
    return removed.map((row) => row.storedName)
  })
}

export function deletePost(db: Db, id: string) {
  return db.transaction(async (tx) => {
    const files = await tx
      .select({ storedName: attachment.storedName })
      .from(attachment)
      .where(eq(attachment.postId, id))
    await tx.delete(post).where(eq(post.id, id))
    return files.map((file) => file.storedName)
  })
}

export async function findAttachment(db: Db, id: string) {
  const rows = await db
    .select({
      fileName: attachment.fileName,
      storedName: attachment.storedName,
      size: attachment.size,
    })
    .from(attachment)
    .where(eq(attachment.id, id))
  return rows.at(0) ?? null
}
