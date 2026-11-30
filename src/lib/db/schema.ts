import { relations, sql } from "drizzle-orm"
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"

export const USER_ROLES = ["student", "teacher", "admin"] as const
export type UserRole = (typeof USER_ROLES)[number]

export const POST_KINDS = ["notice", "assessment", "exam"] as const
export type PostKind = (typeof POST_KINDS)[number]

export const EXAM_TERMS = ["1-mid", "1-final", "2-mid", "2-final"] as const
export type ExamTerm = (typeof EXAM_TERMS)[number]

export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    image: text("image"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    role: text("role").default("student").notNull(),
    grade: integer("grade"),
    classNo: text("class_no"),
    locale: text("locale"),
    lastSeenOn: date("last_seen_on", { mode: "string" }),
  },
  (table) => [
    check(
      "user_role_check",
      sql`${table.role} in ('student', 'teacher', 'admin')`
    ),
    check("user_grade_check", sql`${table.grade} between 1 and 3`),
    check(
      "user_class_no_check",
      sql`char_length(${table.classNo}) between 1 and 10`
    ),
    check("user_locale_check", sql`${table.locale} in ('ko', 'en')`),
    index("user_last_seen_on_idx").on(table.lastSeenOn),
  ]
)

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)]
)

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)]
)

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
)

export const epkiChallenge = pgTable(
  "epki_challenge",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    nonce: text("nonce").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("epki_challenge_user_created_idx").on(table.userId, table.createdAt),
  ]
)

export const teacherVerification = pgTable("teacher_verification", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  certFingerprint: text("cert_fingerprint").notNull().unique(),
  certSerial: text("cert_serial").notNull(),
  subjectCn: text("subject_cn").notNull(),
  subjectOu: text("subject_ou"),
  certNotAfter: timestamp("cert_not_after", { withTimezone: true }).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokedBy: text("revoked_by").references(() => user.id, {
    onDelete: "set null",
  }),
})

export const visit = pgTable(
  "visit",
  {
    day: date("day", { mode: "string" }).notNull(),
    visitorId: uuid("visitor_id").notNull(),
    signedIn: boolean("signed_in").default(false).notNull(),
  },
  (table) => [primaryKey({ columns: [table.day, table.visitorId] })]
)

export const post = pgTable(
  "post",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: text("kind").$type<PostKind>().notNull(),
    authorId: text("author_id").references(() => user.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    subject: text("subject"),
    dueDate: date("due_date", { mode: "string" }),
    examYear: integer("exam_year"),
    examTerm: text("exam_term").$type<ExamTerm>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "post_kind_check",
      sql`${table.kind} in ('notice', 'assessment', 'exam')`
    ),
    check(
      "post_assessment_check",
      sql`${table.kind} <> 'assessment' or (${table.subject} is not null and ${table.dueDate} is not null)`
    ),
    check(
      "post_exam_check",
      sql`${table.kind} <> 'exam' or (${table.examYear} is not null and ${table.examTerm} in ('1-mid', '1-final', '2-mid', '2-final'))`
    ),
    index("post_kind_created_idx").on(table.kind, table.createdAt),
    index("post_due_date_idx").on(table.dueDate),
  ]
)

export const postTarget = pgTable(
  "post_target",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    grade: integer("grade").notNull(),
    classNo: text("class_no"),
  },
  (table) => [
    check("post_target_grade_check", sql`${table.grade} between 1 and 3`),
    check(
      "post_target_class_no_check",
      sql`char_length(${table.classNo}) between 1 and 10`
    ),
    index("post_target_post_idx").on(table.postId),
    index("post_target_audience_idx").on(table.grade, table.classNo),
  ]
)

export const examEntry = pgTable(
  "exam_entry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    period: integer("period").notNull(),
    subject: text("subject").notNull(),
    scope: text("scope"),
    position: integer("position").notNull(),
  },
  (table) => [
    check("exam_entry_period_check", sql`${table.period} between 1 and 10`),
    index("exam_entry_post_idx").on(table.postId),
  ]
)

export const attachment = pgTable(
  "attachment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    storedName: text("stored_name").notNull().unique(),
    size: integer("size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("attachment_post_idx").on(table.postId)]
)

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}))

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}))
