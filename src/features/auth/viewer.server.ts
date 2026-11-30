import { getCookie, setCookie } from "@tanstack/react-start/server"
import { and, eq, ne } from "drizzle-orm"
import { isPlaceholderEmail } from "./placeholder-email"
import { readSession } from "./session.server"
import type { ServerContext } from "@/lib/auth.server"
import type { UserRole } from "@/lib/db/schema"
import type { OAuthProvider } from "@/lib/env"
import type { ClassSelection } from "@/features/profile/class-selection"
import type { SessionUser } from "./session.server"
import { isValidClassSelection } from "@/features/profile/class-selection"
import { recordVisit } from "@/features/stats/store.server"
import { getServerContext } from "@/lib/auth.server"
import { todayKst } from "@/lib/date"
import { user as userTable } from "@/lib/db/schema"
import { getAdminEmails, getEnv } from "@/lib/env"

const CLASS_COOKIE = "shs_class"
const ONE_YEAR_SECONDS = 31_536_000

export type Viewer = {
  providers: Array<OAuthProvider>
  user: {
    id: string
    email: string | null
    name: string
    role: UserRole
  } | null
  classSelection: ClassSelection | null
}

function readClassCookie(): ClassSelection | null {
  const [grade, classNm] = (getCookie(CLASS_COOKIE) ?? "").split("-")
  if (!classNm || !isValidClassSelection(Number(grade), classNm)) return null
  return { grade: Number(grade), classNm }
}

export function writeClassCookie(selection: ClassSelection) {
  setCookie(CLASS_COOKIE, `${selection.grade}-${selection.classNm}`, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().SITE_URL.startsWith("https://"),
    maxAge: ONE_YEAR_SECONDS,
  })
}

async function promoteConfiguredAdmin(
  context: ServerContext,
  sessionUser: SessionUser
): Promise<UserRole> {
  const isListed =
    sessionUser.emailVerified &&
    getAdminEmails().includes(sessionUser.email.toLowerCase())
  if (!isListed || sessionUser.role === "admin") return sessionUser.role
  await context.db
    .update(userTable)
    .set({ role: "admin" })
    .where(and(eq(userTable.id, sessionUser.id), ne(userTable.role, "admin")))
  return "admin"
}

export async function loadViewer(): Promise<Viewer> {
  const viewer: Viewer = {
    providers: [],
    user: null,
    classSelection: readClassCookie(),
  }

  let context: ServerContext | null
  let sessionUser: SessionUser | null
  try {
    context = await getServerContext()
    sessionUser = context ? await readSession(context) : null
  } catch (error) {
    console.error("auth backend unavailable", error)
    return viewer
  }
  if (!context) return viewer
  viewer.providers = context.providers
  if (!sessionUser) return viewer

  await recordVisit(context.db, sessionUser.id, todayKst()).catch(
    (error: unknown) => console.error("visit not recorded", error)
  )

  viewer.user = {
    id: sessionUser.id,
    email: isPlaceholderEmail(sessionUser.email) ? null : sessionUser.email,
    name: sessionUser.name,
    role: await promoteConfiguredAdmin(context, sessionUser),
  }
  if (sessionUser.grade && sessionUser.classNo) {
    viewer.classSelection = {
      grade: sessionUser.grade,
      classNm: sessionUser.classNo,
    }
  }
  return viewer
}
