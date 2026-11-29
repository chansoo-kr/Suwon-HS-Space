import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { examRange, examStatus, pickCurrentExam } from "./exam-utils"
import { assessmentsQuery, examsQuery, noticesQuery } from "./queries"
import type { ClassSelection } from "@/features/profile/class-selection"
import type { ReactNode } from "react"
import { EmptyText, NowTag, Panel, PanelTitle } from "@/components/layout/page"
import { addDays, todayKst } from "@/lib/date"
import { shortDate, shortRange } from "@/lib/format"
import * as m from "@/paraglide/messages"

export const TODAY_NOTICE_LIMIT = 3
export const TODAY_ASSESSMENT_DAYS = 14

function PanelLink({
  to,
  children,
}: {
  to: "/notices" | "/assessments" | "/exams"
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className="text-sm text-dim transition-colors hover:text-foreground"
    >
      {children}
    </Link>
  )
}

const ROW_LINK =
  "flex min-h-10 items-center gap-4 px-5 py-1 transition-colors hover:bg-secondary"

export function TodayExam({ grade, today }: { grade: number; today: string }) {
  const { data: exams } = useQuery(examsQuery(grade))
  const exam = exams ? pickCurrentExam(exams, today) : null
  if (!exam) return null

  const status = examStatus(exam, today)
  const range = examRange(exam)
  const todaySubjects = exam.entries.filter((entry) => entry.date === today)
  return (
    <Panel>
      <PanelTitle
        action={<PanelLink to="/exams">{m.today_exam_timetable()}</PanelLink>}
      >
        {exam.title}
      </PanelTitle>
      {status.state === "upcoming" ? (
        <div className="flex items-baseline justify-between gap-4 p-5">
          <span className="font-mono text-[28px] leading-none font-medium tabular-nums">
            {m.exam_dday({ days: status.days })}
          </span>
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            {shortRange(range.from, range.to)}
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-3 p-5">
          <NowTag>{m.exam_in_progress()}</NowTag>
          {todaySubjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {m.exam_no_exam_today()}
            </p>
          ) : (
            <ol className="flex flex-col gap-2">
              {todaySubjects.map((entry, index) => (
                <li
                  key={`${entry.period}-${index}`}
                  className="flex items-baseline gap-4 text-sm"
                >
                  <span className="w-4 font-mono text-muted-foreground tabular-nums">
                    {entry.period}
                  </span>
                  {entry.subject}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </Panel>
  )
}

export function TodayAssessments({
  selection,
  today,
}: {
  selection: ClassSelection
  today: string
}) {
  const { data: assessments } = useQuery(
    assessmentsQuery(selection, today, addDays(today, TODAY_ASSESSMENT_DAYS))
  )
  return (
    <Panel>
      <PanelTitle
        action={
          <PanelLink to="/assessments">{m.today_all_assessments()}</PanelLink>
        }
      >
        {m.today_assessments()}
      </PanelTitle>
      {!assessments || assessments.length === 0 ? (
        <EmptyText>{m.today_no_assessments()}</EmptyText>
      ) : (
        <ul className="flex flex-col py-2">
          {assessments.map((assessment) => (
            <li key={assessment.id}>
              <Link
                to="/posts/$postId"
                params={{ postId: assessment.id }}
                className={ROW_LINK}
              >
                <span className="w-12 shrink-0 font-mono text-sm text-muted-foreground tabular-nums">
                  {shortDate(assessment.dueDate ?? "")}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm">{assessment.title}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {assessment.subject}
                  </span>
                </span>
                {assessment.dueDate === today ? (
                  <span className="ml-auto shrink-0">
                    <NowTag>{m.label_today()}</NowTag>
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function TodayNotices({ selection }: { selection: ClassSelection }) {
  const { data: notices } = useQuery(
    noticesQuery(selection, TODAY_NOTICE_LIMIT)
  )
  return (
    <Panel>
      <PanelTitle
        action={<PanelLink to="/notices">{m.today_all_notices()}</PanelLink>}
      >
        {m.today_notices()}
      </PanelTitle>
      {!notices || notices.length === 0 ? (
        <EmptyText>{m.today_no_notices()}</EmptyText>
      ) : (
        <ul className="flex flex-col py-2">
          {notices.map((notice) => (
            <li key={notice.id}>
              <Link
                to="/posts/$postId"
                params={{ postId: notice.id }}
                className={ROW_LINK}
              >
                <span className="w-24 shrink-0 font-mono text-sm text-muted-foreground tabular-nums">
                  {shortDate(todayKst(new Date(notice.createdAt)))}
                </span>
                <span className="truncate text-sm">{notice.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
