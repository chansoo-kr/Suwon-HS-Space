import { count } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vitest"
import { canEditPost, canWritePosts } from "./permissions"
import { postInputSchema } from "./schema"
import {
  createPost,
  deletePost,
  findAttachment,
  getPost,
  listAssessments,
  listExams,
  listNotices,
  updatePost,
} from "./store.server"
import type { PostInput } from "./schema"
import type { Db } from "@/lib/db/types"
import { attachment, examEntry, postTarget } from "@/lib/db/schema"
import { createTestDb, insertTestUser } from "@/lib/db/testing"

const NOW = new Date("2026-12-01T03:00:00Z")

function notice(title: string, targets: PostInput["targets"]): PostInput {
  return { kind: "notice", title, body: "본문", targets }
}

function assessment(
  title: string,
  dueDate: string,
  classes: Array<string>
): PostInput {
  return {
    kind: "assessment",
    title,
    body: "",
    subject: "수학Ⅰ",
    dueDate,
    targets: classes.map((classNm) => ({ grade: 2, classNm })),
  }
}

const exam: PostInput = {
  kind: "exam",
  title: "2학기 기말고사",
  body: "",
  examTerm: "2-final",
  targets: [{ grade: 2, classNm: null }],
  entries: [
    { date: "2026-12-09", period: 2, subject: "영어Ⅱ", scope: "1~4단원" },
    { date: "2026-12-08", period: 1, subject: "물리학Ⅰ", scope: "" },
    { date: "2026-12-08", period: 1, subject: "화학Ⅰ", scope: "3단원" },
  ],
}

async function titles(rows: Promise<Array<{ title: string }>>) {
  return (await rows).map((row) => row.title)
}

let db: Db

beforeEach(async () => {
  db = await createTestDb()
  await insertTestUser(db, "teacher", "teacher")
  await insertTestUser(db, "other", "teacher")
})

describe("audience", () => {
  beforeEach(async () => {
    await createPost(
      db,
      "teacher",
      notice("2학년 전체", [{ grade: 2, classNm: null }]),
      []
    )
    await createPost(
      db,
      "teacher",
      notice("2학년 3반과 5반", [
        { grade: 2, classNm: "3" },
        { grade: 2, classNm: "5" },
      ]),
      []
    )
    await createPost(
      db,
      "teacher",
      notice("1·3학년 전체", [
        { grade: 1, classNm: null },
        { grade: 3, classNm: null },
      ]),
      []
    )
  })

  it("shows grade-wide and class notices to a targeted class", async () => {
    expect(
      await titles(listNotices(db, { grade: 2, classNm: "3" }, 10))
    ).toEqual(expect.arrayContaining(["2학년 전체", "2학년 3반과 5반"]))
    expect(
      await titles(listNotices(db, { grade: 2, classNm: "3" }, 10))
    ).toHaveLength(2)
  })

  it("hides class notices from other classes and grades", async () => {
    expect(
      await titles(listNotices(db, { grade: 2, classNm: "4" }, 10))
    ).toEqual(["2학년 전체"])
    expect(
      await titles(listNotices(db, { grade: 1, classNm: "3" }, 10))
    ).toEqual(["1·3학년 전체"])
  })

  it("lists each notice once and reports its targets", async () => {
    const [first] = await listNotices(db, { grade: 2, classNm: "5" }, 1)
    expect(first.targets.length).toBeGreaterThan(0)
    expect(first.authorName).toBe("사용자 teacher")
  })
})

describe("assessments", () => {
  it("returns a class's assessments inside the date range in date order", async () => {
    await createPost(db, "teacher", assessment("발표", "2026-12-10", ["3"]), [])
    await createPost(
      db,
      "teacher",
      assessment("보고서", "2026-12-03", ["3", "4"]),
      []
    )
    await createPost(
      db,
      "teacher",
      assessment("다음 달", "2027-01-05", ["3"]),
      []
    )
    await createPost(
      db,
      "teacher",
      assessment("다른 반", "2026-12-04", ["7"]),
      []
    )

    expect(
      await titles(
        listAssessments(
          db,
          { grade: 2, classNm: "3" },
          "2026-12-01",
          "2026-12-31"
        )
      )
    ).toEqual(["보고서", "발표"])
  })
})

describe("exams", () => {
  it("orders the timetable and derives the academic year", async () => {
    await createPost(db, "teacher", exam, [])
    const [listed] = await listExams(db, 2, 5)
    expect(listed.examYear).toBe(2026)
    expect(listed.entries).toEqual([
      { date: "2026-12-08", period: 1, subject: "물리학Ⅰ", scope: null },
      { date: "2026-12-08", period: 1, subject: "화학Ⅰ", scope: "3단원" },
      { date: "2026-12-09", period: 2, subject: "영어Ⅱ", scope: "1~4단원" },
    ])
    expect(await listExams(db, 1, 5)).toEqual([])
  })
})

describe("editing", () => {
  const file = { fileName: "안내문.pdf", storedName: "stored-1", size: 1200 }

  it("replaces targets and timetable rows and swaps attachments", async () => {
    const id = await createPost(db, "teacher", exam, [file])
    const before = await getPost(db, id)
    const removed = await updatePost(
      db,
      id,
      { ...exam, title: "수정된 제목", entries: [exam.entries[0]] },
      [{ fileName: "범위.hwp", storedName: "stored-2", size: 900 }],
      [before?.attachments[0].id ?? ""],
      NOW
    )

    expect(removed).toEqual(["stored-1"])
    const after = await getPost(db, id)
    expect(after).toMatchObject({ title: "수정된 제목", updatedAt: NOW })
    expect(after?.entries).toHaveLength(1)
    expect(after?.attachments.map((item) => item.fileName)).toEqual([
      "범위.hwp",
    ])
  })

  it("does not change the kind of a post", async () => {
    const id = await createPost(db, "teacher", exam, [])
    expect(
      await updatePost(
        db,
        id,
        notice("공지로 변경", [{ grade: 2, classNm: null }]),
        [],
        [],
        NOW
      )
    ).toBeNull()
    expect((await getPost(db, id))?.kind).toBe("exam")
  })

  it("ignores attachment ids that belong to another post", async () => {
    const first = await createPost(db, "teacher", exam, [file])
    const second = await createPost(
      db,
      "teacher",
      notice("다른 글", [{ grade: 2, classNm: null }]),
      []
    )
    const foreign = (await getPost(db, first))?.attachments[0].id ?? ""
    expect(
      await updatePost(
        db,
        second,
        notice("다른 글", [{ grade: 2, classNm: null }]),
        [],
        [foreign],
        NOW
      )
    ).toEqual([])
    expect(await findAttachment(db, foreign)).not.toBeNull()
  })

  it("deletes a post with everything attached to it", async () => {
    const id = await createPost(db, "teacher", exam, [file])
    expect(await deletePost(db, id)).toEqual(["stored-1"])
    expect(await getPost(db, id)).toBeNull()
    for (const table of [postTarget, examEntry, attachment]) {
      const [row] = await db.select({ value: count() }).from(table)
      expect(row.value).toBe(0)
    }
  })
})

describe("input rules", () => {
  it("requires class targets for an assessment", () => {
    const input = {
      ...assessment("발표", "2026-12-10", ["3"]),
      targets: [{ grade: 2, classNm: null }],
    }
    expect(postInputSchema.safeParse(input).success).toBe(false)
    expect(
      postInputSchema.safeParse(assessment("발표", "2026-12-10", ["3"])).success
    ).toBe(true)
  })

  it("requires exactly one whole grade for an exam", () => {
    expect(postInputSchema.safeParse(exam).success).toBe(true)
    expect(
      postInputSchema.safeParse({
        ...exam,
        targets: [{ grade: 2, classNm: "3" }],
      }).success
    ).toBe(false)
    expect(
      postInputSchema.safeParse({
        ...exam,
        targets: [
          { grade: 1, classNm: null },
          { grade: 2, classNm: null },
        ],
      }).success
    ).toBe(false)
    expect(postInputSchema.safeParse({ ...exam, entries: [] }).success).toBe(
      false
    )
  })

  it("rejects duplicate targets, bad dates and empty titles", () => {
    const duplicate = notice("중복", [
      { grade: 2, classNm: "3" },
      { grade: 2, classNm: "3" },
    ])
    expect(postInputSchema.safeParse(duplicate).success).toBe(false)
    expect(
      postInputSchema.safeParse(assessment("발표", "2026-02-30", ["3"])).success
    ).toBe(false)
    expect(
      postInputSchema.safeParse(notice("   ", [{ grade: 2, classNm: null }]))
        .success
    ).toBe(false)
    expect(
      postInputSchema.safeParse(notice("4학년", [{ grade: 4, classNm: null }]))
        .success
    ).toBe(false)
  })
})

describe("permissions", () => {
  it("lets teachers and admins write", () => {
    expect(canWritePosts("teacher")).toBe(true)
    expect(canWritePosts("admin")).toBe(true)
    expect(canWritePosts("student")).toBe(false)
    expect(canWritePosts(undefined)).toBe(false)
  })

  it("lets only the author or an admin edit", () => {
    expect(canEditPost({ id: "teacher", role: "teacher" }, "teacher")).toBe(
      true
    )
    expect(canEditPost({ id: "other", role: "teacher" }, "teacher")).toBe(false)
    expect(canEditPost({ id: "admin", role: "admin" }, "teacher")).toBe(true)
    expect(canEditPost({ id: "teacher", role: "student" }, "teacher")).toBe(
      false
    )
    expect(canEditPost(null, "teacher")).toBe(false)
    expect(canEditPost({ id: "admin", role: "admin" }, null)).toBe(true)
  })
})
