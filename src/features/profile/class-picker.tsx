import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { useState } from "react"
import { saveClassSelection } from "./functions"
import type { ClassSelection } from "./class-selection"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { viewerQueryOptions } from "@/features/auth/queries"
import { classListQuery } from "@/features/neis/queries"
import { SCHOOL } from "@/lib/school"
import * as m from "@/paraglide/messages"

export function ClassPicker({ value }: { value: ClassSelection | null }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: classList } = useSuspenseQuery(classListQuery)
  const [grade, setGrade] = useState<number | null>(value?.grade ?? null)
  const [pending, setPending] = useState(false)

  const gradeOptions = [
    ...new Set([...SCHOOL.grades, ...classList.map((entry) => entry.grade)]),
  ].sort((a, b) => a - b)
  const listedClasses =
    classList.find((entry) => entry.grade === grade)?.classes ?? []
  const classOptions =
    value && value.grade === grade && !listedClasses.includes(value.classNm)
      ? [value.classNm, ...listedClasses]
      : listedClasses

  const save = async (selection: ClassSelection) => {
    setPending(true)
    try {
      await saveClassSelection({ data: selection })
      await queryClient.invalidateQueries({
        queryKey: viewerQueryOptions.queryKey,
      })
      await router.invalidate()
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Select
        value={grade === null ? "" : String(grade)}
        onValueChange={(next) => setGrade(Number(next))}
        disabled={pending}
      >
        <SelectTrigger
          aria-label={m.class_picker_grade()}
          className="h-9 min-w-24 bg-card data-[size=default]:h-9"
        >
          <SelectValue placeholder={m.class_picker_grade()} />
        </SelectTrigger>
        <SelectContent>
          {gradeOptions.map((option) => (
            <SelectItem key={option} value={String(option)}>
              {m.class_picker_grade_option({ grade: option })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={value && grade === value.grade ? value.classNm : ""}
        onValueChange={(classNm) => {
          if (grade !== null) void save({ grade, classNm })
        }}
        disabled={pending || grade === null || classOptions.length === 0}
      >
        <SelectTrigger
          aria-label={m.class_picker_class()}
          className="h-9 min-w-24 bg-card data-[size=default]:h-9"
        >
          <SelectValue placeholder={m.class_picker_class()} />
        </SelectTrigger>
        <SelectContent>
          {classOptions.map((option) => (
            <SelectItem key={option} value={option}>
              {m.class_picker_class_option({ classNm: option })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
