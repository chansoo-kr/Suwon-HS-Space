import { Link } from "@tanstack/react-router"
import { Paperclip } from "lucide-react"
import { targetsSummary } from "./labels"
import type { PostTargetInput } from "./schema"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { mediumDate } from "@/lib/format"
import * as m from "@/paraglide/messages"
import { getLocale } from "@/paraglide/runtime"

export type PostRowData = {
  id: string
  title: string
  subject: string | null
  createdAt: string
  authorName: string | null
  targets: Array<PostTargetInput>
  attachmentCount: number
}

export function PostRow({
  post,
  leading,
}: {
  post: PostRowData
  leading?: ReactNode
}) {
  return (
    <li>
      <Link
        to="/posts/$postId"
        params={{ postId: post.id }}
        className="flex min-h-14 items-center gap-4 px-5 py-2 transition-colors hover:bg-secondary"
      >
        {leading}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-baseline gap-2">
            {post.subject ? (
              <span className="shrink-0 text-sm text-dim">{post.subject}</span>
            ) : null}
            <span className="truncate text-sm font-medium">{post.title}</span>
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {[
              post.authorName ?? m.posts_author_unknown(),
              mediumDate(post.createdAt, getLocale()),
              targetsSummary(post.targets),
            ].join(" · ")}
          </span>
        </span>
        {post.attachmentCount > 0 ? (
          <span
            className="flex shrink-0 items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums"
            aria-label={m.posts_attachment_count({
              count: post.attachmentCount,
            })}
          >
            <Paperclip className="size-3.5" strokeWidth={1.5} />
            {post.attachmentCount}
          </span>
        ) : null}
      </Link>
    </li>
  )
}

export function WriteButton({
  kind,
}: {
  kind: "notice" | "assessment" | "exam"
}) {
  return (
    <Button size="lg" asChild>
      <Link to="/posts/new" search={{ kind }}>
        {m.posts_write()}
      </Link>
    </Button>
  )
}
