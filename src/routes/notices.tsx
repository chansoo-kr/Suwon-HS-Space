import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import type { ClassSelection } from "@/features/profile/class-selection"
import { EmptyText, PageHeader, Panel } from "@/components/layout/page"
import { classListQuery } from "@/features/neis/queries"
import { canWritePosts } from "@/features/posts/permissions"
import { PostRow, WriteButton } from "@/features/posts/post-list"
import { noticesQuery } from "@/features/posts/queries"
import { SectionTabs } from "@/features/posts/section-tabs"
import { ClassPicker } from "@/features/profile/class-picker"
import * as m from "@/paraglide/messages"

const LIST_LIMIT = 50

export const Route = createFileRoute("/notices")({
  loader: async ({ context }) => {
    const selection = context.viewer.classSelection
    await Promise.all([
      context.queryClient.ensureQueryData(classListQuery),
      selection
        ? context.queryClient.ensureQueryData(
            noticesQuery(selection, LIST_LIMIT)
          )
        : null,
    ])
  },
  head: () => ({
    meta: [
      { title: `${m.notices_title()} · ${m.app_name()}` },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NoticesPage,
})

function NoticeList({ selection }: { selection: ClassSelection }) {
  const { data: notices } = useSuspenseQuery(
    noticesQuery(selection, LIST_LIMIT)
  )
  if (notices.length === 0) {
    return <EmptyText>{m.posts_empty_notices()}</EmptyText>
  }
  return (
    <ul className="flex flex-col divide-y">
      {notices.map((notice) => (
        <PostRow key={notice.id} post={notice} />
      ))}
    </ul>
  )
}

function NoticesPage() {
  const { viewer } = Route.useRouteContext()
  const selection = viewer.classSelection
  return (
    <div className="max-w-3xl">
      <PageHeader
        title={m.notices_title()}
        subtitle={selection ? m.grade_class(selection) : undefined}
      >
        <ClassPicker value={selection} />
        {canWritePosts(viewer.user?.role) ? (
          <WriteButton kind="notice" />
        ) : null}
      </PageHeader>
      <SectionTabs />
      <Panel>
        {selection ? (
          <NoticeList selection={selection} />
        ) : (
          <EmptyText>{m.posts_pick_class()}</EmptyText>
        )}
      </Panel>
    </div>
  )
}
