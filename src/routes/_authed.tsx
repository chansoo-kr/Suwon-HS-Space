import { Outlet, createFileRoute, redirect } from "@tanstack/react-router"

export const Route = createFileRoute("/_authed")({
  beforeLoad: ({ context, location }) => {
    const user = context.viewer.user
    if (!user) {
      throw redirect({ to: "/login", search: { next: location.href } })
    }
    return { user }
  },
  component: Outlet,
})
