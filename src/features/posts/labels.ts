import type { PostTargetInput } from "./schema"
import type { ExamTerm } from "@/lib/db/schema"
import * as m from "@/paraglide/messages"

const EXAM_TERM_LABELS: Record<ExamTerm, () => string> = {
  "1-mid": m.exam_term_1_mid,
  "1-final": m.exam_term_1_final,
  "2-mid": m.exam_term_2_mid,
  "2-final": m.exam_term_2_final,
}

export function examTermLabel(term: string | null) {
  return term && term in EXAM_TERM_LABELS
    ? EXAM_TERM_LABELS[term as ExamTerm]()
    : ""
}

export function targetLabel(target: PostTargetInput) {
  return target.classNm === null
    ? m.posts_target_grade({ grade: target.grade })
    : m.grade_class({ grade: target.grade, classNm: target.classNm })
}

export function targetsSummary(targets: Array<PostTargetInput>) {
  return targets.map(targetLabel).join(", ")
}
