import { randomUUID } from "node:crypto"
import { createReadStream } from "node:fs"
import { mkdir, stat, unlink, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { Readable } from "node:stream"
import { POST_LIMITS, findFileProblem } from "./schema"
import type { FileProblem } from "./schema"
import type { StoredFile } from "./store.server"

const STORED_NAME_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export type UploadProblem = FileProblem | "too_many_files"

export function getUploadDir() {
  return resolve(process.env.UPLOAD_DIR?.trim() || ".data/uploads")
}

export function cleanFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? ""
  const cleaned = Array.from(base)
    .filter((character) => {
      const code = character.charCodeAt(0)
      return code >= 0x20 && code !== 0x7f
    })
    .join("")
    .trim()
  if (cleaned.length <= POST_LIMITS.fileName) return cleaned
  const dot = cleaned.lastIndexOf(".")
  const extension = dot < 0 ? "" : cleaned.slice(dot)
  return cleaned.slice(0, POST_LIMITS.fileName - extension.length) + extension
}

export function findUploadProblem(
  files: Array<{ name: string; size: number }>,
  existingCount: number
): UploadProblem | null {
  if (existingCount + files.length > POST_LIMITS.files) return "too_many_files"
  for (const file of files) {
    const problem = findFileProblem({
      name: cleanFileName(file.name),
      size: file.size,
    })
    if (problem) return problem
  }
  return null
}

function storedPath(directory: string, storedName: string) {
  if (!STORED_NAME_PATTERN.test(storedName)) return null
  return join(directory, storedName)
}

export async function storeFiles(
  files: Array<File>,
  directory: string = getUploadDir()
): Promise<Array<StoredFile>> {
  await mkdir(directory, { recursive: true })
  const stored: Array<StoredFile> = []
  try {
    for (const file of files) {
      const storedName = randomUUID()
      await writeFile(
        join(directory, storedName),
        new Uint8Array(await file.arrayBuffer()),
        { flag: "wx" }
      )
      stored.push({
        fileName: cleanFileName(file.name),
        storedName,
        size: file.size,
      })
    }
  } catch (error) {
    await removeStoredFiles(
      stored.map((file) => file.storedName),
      directory
    )
    throw error
  }
  return stored
}

export async function removeStoredFiles(
  storedNames: Array<string>,
  directory: string = getUploadDir()
) {
  await Promise.all(
    storedNames.map(async (storedName) => {
      const path = storedPath(directory, storedName)
      if (path) await unlink(path).catch(() => undefined)
    })
  )
}

export async function openStoredFile(
  storedName: string,
  directory: string = getUploadDir()
) {
  const path = storedPath(directory, storedName)
  if (!path) return null
  try {
    const info = await stat(path)
    return {
      size: info.size,
      stream: Readable.toWeb(createReadStream(path)) as ReadableStream,
    }
  } catch {
    return null
  }
}

export function attachmentHeaders(fileName: string, size: number) {
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  )
  return {
    "Content-Type": "application/octet-stream",
    "Content-Length": String(size),
    "Content-Disposition": `attachment; filename="download"; filename*=UTF-8''${encoded}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  }
}
