import { Link, useRouter } from "@tanstack/react-router"
import { Button } from "@/components/ui/button"
import * as m from "@/paraglide/messages"

export function RouteError() {
  const router = useRouter()
  return (
    <div className="flex flex-col items-start gap-4 py-16">
      <h1 className="text-xl font-medium">{m.error_title()}</h1>
      <Button variant="outline" onClick={() => router.invalidate()}>
        {m.error_retry()}
      </Button>
    </div>
  )
}

export function RouteNotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-16">
      <h1 className="text-xl font-medium">{m.not_found_title()}</h1>
      <Button variant="outline" asChild>
        <Link to="/">{m.not_found_back()}</Link>
      </Button>
    </div>
  )
}
