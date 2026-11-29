export const SCHOOL = {
  officeCode: "J10",
  schoolCode: "7530174",
  grades: [1, 2, 3],
  timeZone: "Asia/Seoul",
} as const

export type Grade = (typeof SCHOOL.grades)[number]
