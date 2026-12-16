import {
  EDUCATION_CERTIFICATE_TEXT_NON_OFFICIAL_SUFFIX,
  MEDICAL_EXAM_RESULT_TEXT_OWN_DOCTOR,
  MEDICAL_EXAM_RESULT_TEXT_ULZ,
  ONBOARDING_INFO_DEFAULT_MEAL_VOUCHER_AMOUNT,
  ONBOARDING_INFO_ITEMS,
} from "@/config/onboarding-info-items"

type MedicalExamVariant = "ULZ" | "OWN_DOCTOR"

export type OnboardingInfoItemState = {
  key: string
  text: string
  checked: boolean
  custom: boolean
}

export type OnboardingInfoData = {
  meetingAt: string | null
  items: OnboardingInfoItemState[]
  note: string | null
  includeWorkingHoursInfo: boolean
  mealVoucherAmount: number
  isOfficialOverride: boolean
}

export function buildDefaultOnboardingInfoItems(
  isOfficial: boolean,
  medicalExamVariant?: MedicalExamVariant | null
): OnboardingInfoItemState[] {
  return ONBOARDING_INFO_ITEMS.filter(
    (item) => isOfficial || item.defaultForNonOfficial
  ).map((item) => ({
    key: item.key,
    text:
      item.key === "medicalExamResult" && medicalExamVariant === "OWN_DOCTOR"
        ? MEDICAL_EXAM_RESULT_TEXT_OWN_DOCTOR
        : item.key === "medicalExamResult"
          ? MEDICAL_EXAM_RESULT_TEXT_ULZ
          : item.key === "educationCertificate" && !isOfficial
            ? `${item.text}${EDUCATION_CERTIFICATE_TEXT_NON_OFFICIAL_SUFFIX}`
            : item.text,
    checked: isOfficial ? item.defaultForOfficial : item.defaultForNonOfficial,
    custom: false,
  }))
}

export function splitOnboardingInfoItemBoldLead(text: string): {
  bold: string
  rest: string
} {
  const splitIndex = text.indexOf(" (")
  if (splitIndex === -1) return { bold: text, rest: "" }
  return { bold: text.slice(0, splitIndex), rest: text.slice(splitIndex) }
}

export function buildDefaultMeetingAt(
  plannedStart: Date | null,
  actualStart: Date | null,
  startTime: string | null
): string | null {
  const base = actualStart ?? plannedStart
  if (!base) return null

  const result = new Date(base)

  if (startTime) {
    const [hoursStr, minutesStr] = startTime.split(":")
    const hours = Number(hoursStr)
    const minutes = Number(minutesStr)
    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      result.setHours(hours, minutes, 0, 0)
    }
  }

  return result.toISOString()
}

export function normalizeOnboardingInfoData(
  raw: unknown,
  isOfficial: boolean,
  plannedStart: Date | null,
  actualStart: Date | null,
  startTime: string | null,
  medicalExamVariant?: MedicalExamVariant | null
): OnboardingInfoData {
  const defaultMeetingAt = buildDefaultMeetingAt(
    plannedStart,
    actualStart,
    startTime
  )

  if (raw && typeof raw === "object") {
    const data = raw as Partial<OnboardingInfoData>
    const isOfficialOverride =
      typeof data.isOfficialOverride === "boolean"
        ? data.isOfficialOverride
        : isOfficial

    return {
      meetingAt:
        typeof data.meetingAt === "string" ? data.meetingAt : defaultMeetingAt,
      items: Array.isArray(data.items)
        ? data.items
        : buildDefaultOnboardingInfoItems(
            isOfficialOverride,
            medicalExamVariant
          ),
      note: typeof data.note === "string" ? data.note : null,
      includeWorkingHoursInfo:
        typeof data.includeWorkingHoursInfo === "boolean"
          ? data.includeWorkingHoursInfo
          : true,
      mealVoucherAmount:
        typeof data.mealVoucherAmount === "number" && data.mealVoucherAmount > 0
          ? data.mealVoucherAmount
          : ONBOARDING_INFO_DEFAULT_MEAL_VOUCHER_AMOUNT,
      isOfficialOverride,
    }
  }

  return {
    meetingAt: defaultMeetingAt,
    items: buildDefaultOnboardingInfoItems(isOfficial, medicalExamVariant),
    note: null,
    includeWorkingHoursInfo: true,
    mealVoucherAmount: ONBOARDING_INFO_DEFAULT_MEAL_VOUCHER_AMOUNT,
    isOfficialOverride: isOfficial,
  }
}
