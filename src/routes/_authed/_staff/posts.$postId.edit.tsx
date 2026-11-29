import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, notFound, redirect } from "@tanstack/react-router"
import { z } from "zod"
import { PageHeader } from "@/components/layout/page"
import { RouteNotFound } from "@/components/layout/route-states"
import { classListQuery } from "@/features/neis/queries"
import { canEditPost } from "@/features/posts/permissions"
import { PostForm } from "@/features/posts/post-form"
import { postDetailQuery } from "@/features/posts/queries"
import { todayKst } from "@/lib/date"
import * as m from "@/paraglide/messages"

export const Route = createFileRoute("/_authed/_staff/posts/$postId/edit")({
  loader: async ({ context, params }) => {
    if (!z.uuid().safeParse(params.postId).success) throw notFound()
    const [post] = await Promise.all([
      context.queryClient.ensureQueryData(postDetailQuery(params.postId)),
      context.queryClient.ensureQueryData(classListQuery),
    ])
    if (!post) throw notFound()
    if (!canEditPost(context.user, post.authorId)) {
      throw redirect({ to: "/posts/$postId", params })
    }
    return { today: todayKst() }
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  notFoundComponent: RouteNotFound,
  component: EditPostPage,
})

function EditPostPage() {
  const { today } = Route.useLoaderData()
  const { postId } = Route.useParams()
  const { data: post } = useSuspenseQuery(postDetailQuery(postId))
  if (!post) return <RouteNotFound />
  return (
    <>
      <PageHeader title={m.edit_post_title()} />
      <PostForm
        key={post.id}
        kind={post.kind}
        post={post}
        defaultGrade={post.targets.at(0)?.grade ?? 1}
        today={today}
      />
    </>
  )
}
