import { Outlet, createFileRoute, redirect } from "@tanstack/react-router"
import { canWritePosts } from "@/features/posts/permissions"

export const Route = createFileRoute("/_authed/_staff")({
  beforeLoad: ({ context }) => {
    if (!canWritePosts(context.user.role)) throw redirect({ to: "/" })
  },
  component: Outlet,
})
