import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { PageHeader } from "@/components/layout/page"
import { classListQuery } from "@/features/neis/queries"
import { PostForm } from "@/features/posts/post-form"
import { todayKst } from "@/lib/date"
import * as m from "@/paraglide/messages"

const TITLES = {
  notice: m.new_notice_title,
  assessment: m.new_assessment_title,
  exam: m.new_exam_title,
}

export const Route = createFileRoute("/_authed/_staff/posts/new")({
  validateSearch: z.object({
    kind: z.enum(["notice", "assessment", "exam"]).catch("notice"),
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(classListQuery)
    return { today: todayKst() }
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: NewPostPage,
})

function NewPostPage() {
  const { kind } = Route.useSearch()
  const { today } = Route.useLoaderData()
  const { viewer } = Route.useRouteContext()
  return (
    <>
      <PageHeader title={TITLES[kind]()} />
      <PostForm
        key={kind}
        kind={kind}
        post={null}
        defaultGrade={viewer.classSelection?.grade ?? 1}
        today={today}
      />
    </>
  )
}
