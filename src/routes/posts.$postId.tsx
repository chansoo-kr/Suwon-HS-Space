import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, notFound } from "@tanstack/react-router"
import { z } from "zod"
import { RouteNotFound } from "@/components/layout/route-states"
import { canEditPost } from "@/features/posts/permissions"
import { PostDetail } from "@/features/posts/post-detail"
import { postDetailQuery } from "@/features/posts/queries"
import { todayKst } from "@/lib/date"
import * as m from "@/paraglide/messages"

export const Route = createFileRoute("/posts/$postId")({
  loader: async ({ context, params }) => {
    if (!z.uuid().safeParse(params.postId).success) throw notFound()
    const post = await context.queryClient.ensureQueryData(
      postDetailQuery(params.postId)
    )
    if (!post) throw notFound()
    return { today: todayKst(), title: post.title }
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? ""} · ${m.app_name()}` },
      { name: "robots", content: "noindex" },
    ],
  }),
  notFoundComponent: RouteNotFound,
  component: PostPage,
})

function PostPage() {
  const { today } = Route.useLoaderData()
  const { postId } = Route.useParams()
  const { viewer } = Route.useRouteContext()
  const { data: post } = useSuspenseQuery(postDetailQuery(postId))
  if (!post) return <RouteNotFound />
  return (
    <div className="max-w-3xl">
      <PostDetail
        post={post}
        today={today}
        editable={canEditPost(viewer.user, post.authorId)}
      />
    </div>
  )
}
