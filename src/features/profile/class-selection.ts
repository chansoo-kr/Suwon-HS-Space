export type ClassSelection = { grade: number; classNm: string }

export function isValidClassSelection(grade: number, classNm: string) {
  return (
    Number.isInteger(grade) &&
    grade >= 1 &&
    grade <= 3 &&
    /^[0-9A-Za-z가-힣]{1,10}$/.test(classNm)
  )
}
