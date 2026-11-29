import handler from "@tanstack/react-start/server-entry"
import { cookieMaxAge, cookieName } from "./paraglide/runtime.js"
import { paraglideMiddleware } from "./paraglide/server.js"

function hasLocaleCookie(request: Request) {
  return (request.headers.get("cookie") ?? "")
    .split(";")
    .some((part) => part.trim().startsWith(`${cookieName}=`))
}

export default {
  fetch(request: Request): Promise<Response> {
    return paraglideMiddleware(request, async ({ locale }) => {
      const response = await handler.fetch(request)
      const isDocument = response.headers
        .get("content-type")
        ?.includes("text/html")
      if (!isDocument || hasLocaleCookie(request)) return response

      const withLocale = new Response(response.body, response)
      withLocale.headers.append(
        "set-cookie",
        `${cookieName}=${locale}; Path=/; Max-Age=${cookieMaxAge}; SameSite=Lax`
      )
      return withLocale
    })
  },
}
