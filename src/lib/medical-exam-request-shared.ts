export const MEDICAL_EXAM_TYPE_OPTIONS = [
  "vstupní",
  "periodická",
  "mimořádná",
  "výstupní",
  "následná po skončení rizikové práce",
] as const

export const MEDICAL_EXAM_WORK_CATEGORY_OPTIONS = ["1", "2", "2R", "3", "4"]

export const MEDICAL_EXAM_WORK_REGIME_OPTIONS = [
  "Jednosměnný",
  "Dvousměnný",
  "Třísměnný",
  "Nepřetržitý provoz",
  "Pružná pracovní doba",
] as const

export const MEDICAL_EXAM_WORK_REGIME_CUSTOM_VALUE = "__custom__"

const MEDICAL_EXAM_PART_DELIMITER = "|"

export function encodeMedicalExamParts(parts: string[]): string {
  return parts.map((part) => part.trim()).join(MEDICAL_EXAM_PART_DELIMITER)
}

export function decodeMedicalExamParts(
  value: string | null,
  count: number
): string[] {
  if (!value) return Array(count).fill("")

  if (value.includes(MEDICAL_EXAM_PART_DELIMITER)) {
    const parts = value.split(MEDICAL_EXAM_PART_DELIMITER)
    return Array.from({ length: count }, (_, i) => parts[i] ?? "")
  }

  return Array.from({ length: count }, (_, i) => (i === 0 ? value : ""))
}

export function buildMedicalExamJobTitleDisplay(value: string | null): string {
  const [position] = decodeMedicalExamParts(value, 1)
  return position
}

export function buildMedicalExamAddressDisplay(value: string | null): string {
  const [street, houseNumber, postcode, city] = decodeMedicalExamParts(value, 4)
  return [
    [street, houseNumber].filter(Boolean).join(" "),
    [postcode, city].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ")
}
