import { mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  attachmentHeaders,
  cleanFileName,
  findUploadProblem,
  openStoredFile,
  removeStoredFiles,
  storeFiles,
} from "./attachments.server"
import { POST_LIMITS } from "./schema"

const KB = 1024

describe("upload rules", () => {
  it("accepts allowed documents", () => {
    expect(
      findUploadProblem([
        { name: "평가 계획.HWP", size: 20 * KB },
        { name: "rubric.pdf", size: 300 * KB },
      ])
    ).toBeNull()
  })

  it.each([
    ["script.html", 1 * KB, "file_type"],
    ["run.exe", 1 * KB, "file_type"],
    ["no-extension", 1 * KB, "file_type"],
    ["photo.png.svg", 1 * KB, "file_type"],
    ["empty.pdf", 0, "file_empty"],
    ["huge.zip", POST_LIMITS.fileBytes + 1, "file_too_large"],
  ])("rejects %s", (name, size, problem) => {
    expect(findUploadProblem([{ name, size }])).toBe(problem)
  })

  it("accepts any number of files", () => {
    const files = Array.from({ length: 40 }, (_, index) => ({
      name: `${index}.pdf`,
      size: KB,
    }))
    expect(findUploadProblem(files)).toBeNull()
  })

  it("reports a bad file among good ones", () => {
    const files = [
      { name: "a.pdf", size: KB },
      { name: "run.exe", size: KB },
    ]
    expect(findUploadProblem(files)).toBe("file_type")
  })
})

describe("file names", () => {
  it("drops directories and control characters", () => {
    expect(cleanFileName("..\\..\\secret\\계획.pdf")).toBe("계획.pdf")
    expect(cleanFileName("/etc/passwd")).toBe("passwd")
    expect(cleanFileName("a\u0000b\r\n.pdf")).toBe("ab.pdf")
  })

  it("shortens long names but keeps the extension", () => {
    const name = cleanFileName(`${"가".repeat(400)}.hwpx`)
    expect(name).toHaveLength(POST_LIMITS.fileName)
    expect(name.endsWith(".hwpx")).toBe(true)
  })

  it("builds download headers that never render in the browser", () => {
    const headers = attachmentHeaders('평가 "계획" (1).pdf', 42)
    expect(headers["Content-Type"]).toBe("application/octet-stream")
    expect(headers["X-Content-Type-Options"]).toBe("nosniff")
    expect(headers["Content-Disposition"]).toBe(
      "attachment; filename=\"download\"; filename*=UTF-8''%ED%8F%89%EA%B0%80%20%22%EA%B3%84%ED%9A%8D%22%20%281%29.pdf"
    )
  })
})

describe("storage", () => {
  let directory: string

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "shs-uploads-"))
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it("stores a file under a random name and reads it back", async () => {
    const [stored] = await storeFiles(
      [new File(["내용"], "../계획.pdf")],
      directory
    )
    expect(stored.fileName).toBe("계획.pdf")
    expect(stored.storedName).toMatch(/^[0-9a-f-]{36}$/)
    expect(await readdir(directory)).toEqual([stored.storedName])
    expect(await readFile(join(directory, stored.storedName), "utf8")).toBe(
      "내용"
    )

    const opened = await openStoredFile(stored.storedName, directory)
    expect(opened?.size).toBe(stored.size)
    expect(await new Response(opened?.stream).text()).toBe("내용")
  })

  it("refuses names that are not generated identifiers", async () => {
    await storeFiles([new File(["x"], "a.pdf")], directory)
    expect(await openStoredFile("../a.pdf", directory)).toBeNull()
    expect(
      await openStoredFile("..\\..\\windows\\win.ini", directory)
    ).toBeNull()
    await removeStoredFiles(["../a.pdf", "not-a-uuid"], directory)
    expect(await readdir(directory)).toHaveLength(1)
  })

  it("removes stored files", async () => {
    const stored = await storeFiles(
      [new File(["1"], "a.pdf"), new File(["2"], "b.pdf")],
      directory
    )
    await removeStoredFiles(
      stored.map((file) => file.storedName),
      directory
    )
    expect(await readdir(directory)).toEqual([])
  })
})
