import { useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { Download } from "lucide-react"
import { useState } from "react"
import { ExamScopes, ExamTable } from "./exam-table"
import { removePost } from "./functions"
import { examTermLabel, targetsSummary } from "./labels"
import { linkify } from "./linkify"
import { POSTS_KEY } from "./queries"
import { formatFileSize } from "./schema"
import type { EditablePost } from "./post-form"
import type { PostKind } from "@/lib/db/schema"
import { Panel } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { formatDate } from "@/lib/date"
import { mediumDate } from "@/lib/format"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

export type PostView = EditablePost & {
  kind: PostKind
  createdAt: string
  authorName: string | null
}

const LIST_ROUTES = {
  notice: "/notices",
  assessment: "/assessments",
  exam: "/exams",
} as const

function Body({ text }: { text: string }) {
  return (
    <p className="text-[15px] leading-7 break-words whitespace-pre-wrap">
      {linkify(text).map((part, index) =>
        part.type === "link" ? (
          <a
            key={index}
            href={part.value}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-brand underline underline-offset-4"
          >
            {part.value}
          </a>
        ) : (
          part.value
        )
      )}
    </p>
  )
}

function DeleteButton({ post }: { post: PostView }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)

  const remove = async () => {
    setPending(true)
    try {
      await removePost({ data: { id: post.id } })
      await queryClient.invalidateQueries({ queryKey: POSTS_KEY })
      await navigate({ to: LIST_ROUTES[post.kind] })
    } finally {
      setPending(false)
    }
  }

  if (!confirming) {
    return (
      <Button variant="ghost" size="lg" onClick={() => setConfirming(true)}>
        {m.posts_delete()}
      </Button>
    )
  }
  return (
    <>
      <Button
        variant="destructive"
        size="lg"
        disabled={pending}
        onClick={remove}
      >
        {m.posts_delete_confirm()}
      </Button>
      <Button
        variant="ghost"
        size="lg"
        disabled={pending}
        onClick={() => setConfirming(false)}
      >
        {m.posts_cancel()}
      </Button>
    </>
  )
}

export function PostDetail({
  post,
  today,
  editable,
}: {
  post: PostView
  today: string
  editable: boolean
}) {
  const locale = getLocale()
  const heading =
    post.kind === "exam" ? examTermLabel(post.examTerm) : post.subject

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-2">
          {heading ? <p className="text-sm text-dim">{heading}</p> : null}
          <h1 className="text-[28px] leading-9 font-medium break-words">
            {post.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {[
              post.authorName ?? m.posts_author_unknown(),
              mediumDate(post.createdAt, locale),
              targetsSummary(post.targets),
            ].join(" · ")}
          </p>
        </div>
        {editable ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="lg" asChild>
              <Link to="/posts/$postId/edit" params={{ postId: post.id }}>
                {m.posts_edit()}
              </Link>
            </Button>
            <DeleteButton post={post} />
          </div>
        ) : null}
      </header>

      {post.kind === "assessment" && post.dueDate ? (
        <p className="font-mono text-sm tabular-nums">
          {m.posts_due({
            date: formatDate(post.dueDate, locale, {
              month: "long",
              day: "numeric",
              weekday: "short",
            }),
          })}
        </p>
      ) : null}

      {post.kind === "exam" && post.entries.length > 0 ? (
        <div>
          <ExamTable entries={post.entries} today={today} />
          <ExamScopes entries={post.entries} />
        </div>
      ) : null}

      {post.body.length > 0 ? <Body text={post.body} /> : null}

      {post.attachments.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm text-dim">{m.posts_attachments()}</h2>
          <Panel>
            <ul className="flex flex-col divide-y">
              {post.attachments.map((item) => (
                <li key={item.id}>
                  <a
                    href={`/api/files/${item.id}`}
                    download={item.fileName}
                    className="flex h-12 items-center gap-3 px-5 text-sm transition-colors hover:bg-secondary"
                  >
                    <Download
                      className="size-[18px] shrink-0 text-muted-foreground"
                      strokeWidth={1.5}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {item.fileName}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {formatFileSize(item.size)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Panel>
        </section>
      ) : null}
    </article>
  )
}
