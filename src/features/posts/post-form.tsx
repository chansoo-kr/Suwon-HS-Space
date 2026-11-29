import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { Plus, X } from "lucide-react"
import { useState } from "react"
import { savePost } from "./functions"
import { examTermLabel } from "./labels"
import { POSTS_KEY } from "./queries"
import {
  ALLOWED_EXTENSIONS,
  EXAM_TERMS,
  POST_LIMITS,
  findFileProblem,
  formatFileSize,
  postInputSchema,
} from "./schema"
import type { SavePostFailure } from "./functions"
import type { PostTargetInput } from "./schema"
import type { FormEvent, ReactNode } from "react"
import type { ExamTerm, PostKind } from "@/lib/db/schema"
import { Panel } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { classListQuery } from "@/features/neis/queries"
import { SCHOOL } from "@/lib/school"
import { cn } from "@/lib/utils"
import * as m from "@/paraglide/messages"

type Failure = SavePostFailure | "failed"

type EntryDraft = {
  date: string
  period: string
  subject: string
  scope: string
}

type Draft = {
  title: string
  body: string
  scope: "grade" | "class"
  grades: Array<number>
  grade: number
  classes: Array<string>
  subject: string
  dueDate: string
  examTerm: ExamTerm
  entries: Array<EntryDraft>
}

export type EditablePost = {
  id: string
  title: string
  body: string
  subject: string | null
  dueDate: string | null
  examTerm: string | null
  targets: Array<PostTargetInput>
  entries: Array<{
    date: string
    period: number
    subject: string
    scope: string | null
  }>
  attachments: Array<{ id: string; fileName: string; size: number }>
}

const FAILURE_MESSAGES: Record<Failure, () => string> = {
  invalid: m.form_error_invalid,
  file_type: m.form_error_file_type,
  file_too_large: m.form_error_file_too_large,
  file_empty: m.form_error_file_empty,
  too_many_files: m.form_error_too_many_files,
  not_found: m.form_error_not_found,
  failed: m.form_error_failed,
}

const FILE_ACCEPT = ALLOWED_EXTENSIONS.map((extension) => `.${extension}`).join(
  ","
)

function initialDraft(
  kind: PostKind,
  post: EditablePost | null,
  defaultGrade: number,
  today: string
): Draft {
  const targets = post?.targets ?? []
  const classTargets = targets.filter((target) => target.classNm !== null)
  const grade = targets.at(0)?.grade ?? defaultGrade
  return {
    title: post?.title ?? "",
    body: post?.body ?? "",
    scope: kind === "assessment" || classTargets.length > 0 ? "class" : "grade",
    grades:
      targets.length > 0
        ? [...new Set(targets.map((target) => target.grade))]
        : [defaultGrade],
    grade,
    classes: classTargets
      .filter((target) => target.grade === grade)
      .flatMap((target) => (target.classNm === null ? [] : [target.classNm])),
    subject: post?.subject ?? "",
    dueDate: post?.dueDate ?? today,
    examTerm: EXAM_TERMS.find((term) => term === post?.examTerm) ?? "1-mid",
    entries:
      post && post.entries.length > 0
        ? post.entries.map((entry) => ({
            date: entry.date,
            period: String(entry.period),
            subject: entry.subject,
            scope: entry.scope ?? "",
          }))
        : [{ date: today, period: "1", subject: "", scope: "" }],
  }
}

function toTargets(kind: PostKind, draft: Draft): Array<PostTargetInput> {
  if (kind === "exam") return [{ grade: draft.grade, classNm: null }]
  if (kind === "assessment" || draft.scope === "class") {
    return draft.classes.map((classNm) => ({ grade: draft.grade, classNm }))
  }
  return draft.grades.map((grade) => ({ grade, classNm: null }))
}

function toInput(kind: PostKind, draft: Draft) {
  const base = {
    kind,
    title: draft.title,
    body: draft.body,
    targets: toTargets(kind, draft),
  }
  if (kind === "assessment") {
    return { ...base, subject: draft.subject, dueDate: draft.dueDate }
  }
  if (kind === "exam") {
    return {
      ...base,
      examTerm: draft.examTerm,
      entries: draft.entries.map((entry) => ({
        ...entry,
        period: Number(entry.period),
      })),
    }
  }
  return base
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  )
}

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="inline-flex gap-1 self-start rounded-lg border p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-8 rounded-md px-3 text-sm text-dim transition-colors hover:text-foreground",
            value === option.value && "bg-secondary font-medium text-foreground"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function CheckList({
  options,
  selected,
  onToggle,
}: {
  options: Array<{ value: string; label: string }>
  selected: Array<string>
  onToggle: (value: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-3">
      {options.map((option) => (
        <label
          key={option.value}
          className="flex h-6 items-center gap-2 text-sm"
        >
          <Checkbox
            checked={selected.includes(option.value)}
            onCheckedChange={() => onToggle(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

function toggle<T>(list: Array<T>, value: T) {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value]
}

const GRADE_OPTIONS: Array<{ value: number; label: string }> =
  SCHOOL.grades.map((grade) => ({
    value: grade,
    label: m.class_picker_grade_option({ grade }),
  }))

export function PostForm({
  kind,
  post,
  defaultGrade,
  today,
}: {
  kind: PostKind
  post: EditablePost | null
  defaultGrade: number
  today: string
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: classList } = useSuspenseQuery(classListQuery)
  const [draft, setDraft] = useState(() =>
    initialDraft(kind, post, defaultGrade, today)
  )
  const [newFiles, setNewFiles] = useState<Array<File>>([])
  const [removeIds, setRemoveIds] = useState<Array<string>>([])
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)

  const update = (patch: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...patch }))
  const updateEntry = (index: number, patch: Partial<EntryDraft>) =>
    update({
      entries: draft.entries.map((entry, position) =>
        position === index ? { ...entry, ...patch } : entry
      ),
    })

  const listedClasses =
    classList.find((entry) => entry.grade === draft.grade)?.classes ?? []
  const classOptions = [...new Set([...listedClasses, ...draft.classes])]
  const keptAttachments = (post?.attachments ?? []).filter(
    (item) => !removeIds.includes(item.id)
  )

  const addFiles = (files: FileList | null) => {
    if (!files) return
    const added = Array.from(files)
    setFailure(null)
    setNewFiles((current) => [...current, ...added])
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = postInputSchema.safeParse(toInput(kind, draft))
    if (!parsed.success) return setFailure("invalid")
    if (keptAttachments.length + newFiles.length > POST_LIMITS.files) {
      return setFailure("too_many_files")
    }
    const fileProblem = newFiles.map(findFileProblem).find(Boolean)
    if (fileProblem) return setFailure(fileProblem)

    const form = new FormData()
    form.set(
      "payload",
      JSON.stringify({
        id: post?.id ?? null,
        input: parsed.data,
        removeAttachmentIds: removeIds,
      })
    )
    for (const file of newFiles) form.append("files", file)

    setPending(true)
    setFailure(null)
    try {
      const result = await savePost({ data: form })
      if (!result.ok) {
        setFailure(result.reason)
        return
      }
      await queryClient.invalidateQueries({ queryKey: POSTS_KEY })
      await navigate({ to: "/posts/$postId", params: { postId: result.id } })
    } catch {
      setFailure("failed")
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex max-w-2xl flex-col gap-6">
      <Panel className="flex flex-col gap-5 p-5">
        <Field label={m.form_title()} htmlFor="post-title">
          <Input
            id="post-title"
            className="h-10"
            maxLength={POST_LIMITS.title}
            value={draft.title}
            onChange={(event) => update({ title: event.target.value })}
          />
        </Field>

        {kind === "assessment" ? (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={m.form_subject()} htmlFor="post-subject">
              <Input
                id="post-subject"
                className="h-10"
                maxLength={POST_LIMITS.subject}
                value={draft.subject}
                onChange={(event) => update({ subject: event.target.value })}
              />
            </Field>
            <Field label={m.form_due_date()} htmlFor="post-due-date">
              <Input
                id="post-due-date"
                type="date"
                className="h-10 font-mono tabular-nums"
                value={draft.dueDate}
                onChange={(event) => update({ dueDate: event.target.value })}
              />
            </Field>
          </div>
        ) : null}

        {kind === "exam" ? (
          <Field label={m.form_exam_term()}>
            <Segmented
              options={EXAM_TERMS.map((term) => ({
                value: term,
                label: examTermLabel(term),
              }))}
              value={draft.examTerm}
              onChange={(examTerm) => update({ examTerm })}
            />
          </Field>
        ) : null}

        <Field label={m.form_targets()}>
          {kind === "notice" ? (
            <Segmented
              options={[
                { value: "grade", label: m.form_scope_grade() },
                { value: "class", label: m.form_scope_class() },
              ]}
              value={draft.scope}
              onChange={(scope) => update({ scope })}
            />
          ) : null}
          {kind === "notice" && draft.scope === "grade" ? (
            <CheckList
              options={GRADE_OPTIONS.map((option) => ({
                value: String(option.value),
                label: m.posts_target_grade({ grade: option.value }),
              }))}
              selected={draft.grades.map(String)}
              onToggle={(value) =>
                update({ grades: toggle(draft.grades, Number(value)) })
              }
            />
          ) : (
            <Segmented
              options={GRADE_OPTIONS}
              value={draft.grade}
              onChange={(grade) => update({ grade, classes: [] })}
            />
          )}
          {kind !== "exam" && draft.scope === "class" ? (
            classOptions.length > 0 ? (
              <CheckList
                options={classOptions.map((classNm) => ({
                  value: classNm,
                  label: m.class_picker_class_option({ classNm }),
                }))}
                selected={draft.classes}
                onToggle={(value) =>
                  update({ classes: toggle(draft.classes, value) })
                }
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {m.form_no_classes()}
              </p>
            )
          ) : null}
        </Field>

        {kind === "exam" ? (
          <Field label={m.form_entries()}>
            <ul className="flex flex-col gap-3">
              {draft.entries.map((entry, index) => (
                <li
                  key={index}
                  className="grid grid-cols-[minmax(0,1fr)_4.5rem_2.25rem] gap-2 sm:grid-cols-[9.5rem_4.5rem_minmax(0,1fr)_minmax(0,1.4fr)_2.25rem]"
                >
                  <Input
                    type="date"
                    aria-label={m.form_entry_date()}
                    className="h-9 font-mono tabular-nums"
                    value={entry.date}
                    onChange={(event) =>
                      updateEntry(index, { date: event.target.value })
                    }
                  />
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    aria-label={m.form_entry_period()}
                    className="h-9 font-mono tabular-nums"
                    value={entry.period}
                    onChange={(event) =>
                      updateEntry(index, { period: event.target.value })
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="sm:order-last"
                    aria-label={m.form_entry_remove()}
                    disabled={draft.entries.length === 1}
                    onClick={() =>
                      update({
                        entries: draft.entries.filter(
                          (_, position) => position !== index
                        ),
                      })
                    }
                  >
                    <X className="size-[18px]" strokeWidth={1.5} />
                  </Button>
                  <Input
                    aria-label={m.form_entry_subject()}
                    placeholder={m.form_entry_subject()}
                    className="col-span-3 h-9 sm:col-span-1"
                    maxLength={POST_LIMITS.subject}
                    value={entry.subject}
                    onChange={(event) =>
                      updateEntry(index, { subject: event.target.value })
                    }
                  />
                  <Input
                    aria-label={m.form_entry_scope()}
                    placeholder={m.form_entry_scope()}
                    className="col-span-3 h-9 sm:col-span-1"
                    maxLength={POST_LIMITS.scope}
                    value={entry.scope}
                    onChange={(event) =>
                      updateEntry(index, { scope: event.target.value })
                    }
                  />
                </li>
              ))}
            </ul>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="self-start"
              disabled={draft.entries.length >= POST_LIMITS.examEntries}
              onClick={() => {
                const last = draft.entries[draft.entries.length - 1]
                const nextPeriod = Math.min(Number(last.period) + 1, 10)
                update({
                  entries: [
                    ...draft.entries,
                    {
                      date: last.date,
                      period: String(nextPeriod || 1),
                      subject: "",
                      scope: "",
                    },
                  ],
                })
              }}
            >
              <Plus className="size-4" strokeWidth={1.5} />
              {m.form_entry_add()}
            </Button>
          </Field>
        ) : null}

        <Field label={m.form_body()} htmlFor="post-body">
          <Textarea
            id="post-body"
            className="min-h-40"
            maxLength={POST_LIMITS.body}
            value={draft.body}
            onChange={(event) => update({ body: event.target.value })}
          />
        </Field>

        <Field label={m.form_files()} htmlFor="post-files">
          <Input
            id="post-files"
            type="file"
            multiple
            accept={FILE_ACCEPT}
            className="h-11 cursor-pointer py-2 file:mr-3 file:h-7 file:rounded-md file:bg-secondary file:px-2 file:text-sm"
            onChange={(event) => {
              addFiles(event.target.files)
              event.target.value = ""
            }}
          />
          <p className="text-xs text-muted-foreground">{m.form_files_hint()}</p>
          {(post?.attachments.length ?? 0) + newFiles.length > 0 ? (
            <ul className="flex flex-col divide-y rounded-lg border">
              {(post?.attachments ?? []).map((item) => {
                const removed = removeIds.includes(item.id)
                return (
                  <li
                    key={item.id}
                    className="flex h-11 items-center gap-3 px-3 text-sm"
                  >
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        removed && "text-muted-foreground line-through"
                      )}
                    >
                      {item.fileName}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {formatFileSize(item.size)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setRemoveIds(toggle(removeIds, item.id))}
                    >
                      {removed ? m.form_file_restore() : m.form_file_remove()}
                    </Button>
                  </li>
                )
              })}
              {newFiles.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex h-11 items-center gap-3 px-3 text-sm"
                >
                  <span className="min-w-0 flex-1 truncate">{file.name}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {formatFileSize(file.size)}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setNewFiles(
                        newFiles.filter((_, position) => position !== index)
                      )
                    }
                  >
                    {m.form_file_remove()}
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </Field>
      </Panel>

      {failure ? (
        <p role="alert" className="text-sm text-destructive">
          {FAILURE_MESSAGES[failure]()}
        </p>
      ) : null}
      <div className="flex items-center gap-2">
        <Button type="submit" className="h-10 px-5" disabled={pending}>
          {pending
            ? m.form_saving()
            : post
              ? m.form_submit_update()
              : m.form_submit_create()}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-10 px-4"
          disabled={pending}
          onClick={() => window.history.back()}
        >
          {m.posts_cancel()}
        </Button>
      </div>
    </form>
  )
}
