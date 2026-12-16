import {
  ChecklistResolution,
  Prisma,
  type EmployeeOffboarding,
  type ExitChecklistAsset as ExitChecklistAssetModel,
  type ExitChecklistItem as ExitChecklistItemModel,
} from "@prisma/client"

import type {
  ExitAssetItem,
  ExitChecklistData,
  ExitChecklistHrEditMarker,
  ExitChecklistItem,
  ExitChecklistResponsiblePerson,
  ExitChecklistRowKey,
  ExitChecklistSignatureRecipient,
  ExitChecklistSignatures,
  ExitChecklistSignatureValue,
  HandoverAgendaData,
  HandoverRecipient,
  HandoverSendHistoryEntry,
} from "@/types/exit-checklist"
import { EXIT_CHECKLIST_ROWS } from "@/config/exit-checklist-rows"

import { prisma } from "@/lib/db"
import {
  entryIdentityKey,
  generateRecipientId,
} from "@/lib/exit-checklist-recipient-key"
import { resolveSupervisorFromPositionNum } from "@/lib/systemizace-superior"

export type ChecklistWithRelations = Prisma.ExitChecklistGetPayload<{
  include: {
    items: true
    assets: true
    offboarding: true
  }
}>

export function buildEmployeeName(off: {
  titleBefore?: string | null
  name: string
  surname: string
  titleAfter?: string | null
}) {
  return [off.titleBefore, off.name, off.surname, off.titleAfter]
    .filter(Boolean)
    .join(" ")
    .trim()
}

export function buildHeaderFromOff(off: EmployeeOffboarding) {
  const employeeName = buildEmployeeName(off)
  const endDate = off.actualEnd ?? off.plannedEnd

  return {
    employeeName,
    personalNumber: off.personalNumber ?? null,
    department: off.department,
    unitName: off.unitName,
    positionName: off.positionName ?? null,
    employmentEndDate: endDate
      ? new Date(endDate).toISOString()
      : new Date().toISOString(),
  }
}

export function sanitizeText(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : ""
}

function foldName(value: unknown): string {
  return sanitizeText(value).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}

export function sanitizeHrEditMarker(
  value: unknown
): Prisma.InputJsonValue | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null

  const raw = value as Record<string, unknown>
  const name = sanitizeText(raw.name)
  const email = sanitizeText(raw.email)
  const role = sanitizeText(raw.role)
  const at = sanitizeText(raw.at)

  if (!name && !email) return null

  return {
    name,
    email,
    ...(role ? { role } : {}),
    at: at || new Date().toISOString(),
  }
}

export function sanitizeHrEditMarkerForResponse(
  value: unknown
): ExitChecklistHrEditMarker | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null

  const raw = value as Record<string, unknown>
  const name = sanitizeText(raw.name)
  const email = sanitizeText(raw.email)
  const role = sanitizeText(raw.role)
  const at = sanitizeText(raw.at)

  if (!name && !email) return null

  return {
    name,
    email,
    ...(role ? { role } : {}),
    at: at || new Date().toISOString(),
  }
}

export function toTriStateBoolean(value: unknown): boolean | null {
  if (value === true) return true
  if (value === false) return false
  return null
}

export function getBaselineRecord(bodyRecord: Record<string, unknown>): {
  baseline: Record<string, unknown>
  provided: boolean
} {
  const raw = bodyRecord.baseline

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { baseline: {}, provided: false }
  }

  return { baseline: raw as Record<string, unknown>, provided: true }
}

export function resolveEditableField<T>(args: {
  canEdit: boolean
  bodyValue: unknown
  baselineValue: unknown
  baselineProvided: boolean
  currentValue: T
  sanitizer: (value: unknown) => T
}): T {
  if (!args.canEdit) return args.currentValue

  const nextValue = args.sanitizer(args.bodyValue)

  const changedByClient =
    !args.baselineProvided ||
    JSON.stringify(nextValue) !==
      JSON.stringify(args.sanitizer(args.baselineValue))

  return changedByClient ? nextValue : args.currentValue
}

export function sanitizeResponsibleParty(
  value: unknown
): "KITT6" | "OSS_KT" | null {
  if (value === "KITT6" || value === "OSS_KT") return value
  return null
}

export function sanitizeIsoDate(value: unknown): string {
  const text = sanitizeText(value)
  if (!text) return ""

  const d = new Date(text)
  if (Number.isNaN(d.getTime())) return ""

  return d.toISOString().slice(0, 10)
}

function getRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  return value as Record<string, unknown>
}

export function resolutionLabel(value: ChecklistResolution): string {
  if (value === ChecklistResolution.YES) return "Ano"
  if (value === ChecklistResolution.NO) return "Ne"
  return "Nepodává se"
}

export function resolveHandoverOption2Target(value: unknown): string {
  const h = getRecord(value)

  return (
    sanitizeText(h.option2TargetUnitName) ||
    sanitizeText(h.option2Target) ||
    sanitizeText(h.option2TargetPositionNum)
  )
}

export function resolveHandoverOption2TargetDetails(value: unknown): {
  positionNum: string
  positionName: string
  department: string
} {
  const h = getRecord(value)

  const positionNum = sanitizeText(h.option2TargetPositionNum)
  const rawName = sanitizeText(h.option2Target)
  const positionName =
    positionNum && rawName.startsWith(positionNum)
      ? rawName
          .slice(positionNum.length)
          .replace(/^\s*[—–-]\s*/, "")
          .trim()
      : rawName

  const department = [
    sanitizeText(h.option2TargetDepartment),
    sanitizeText(h.option2TargetUnitName),
  ]
    .filter(Boolean)
    .join(" – ")

  return { positionNum, positionName, department }
}

export function handoverSummaryLabel(value: unknown): string {
  const h = getRecord(value)

  if (!h.includeHandoverAgenda) return "nevyplněna"

  const parts: string[] = []

  if (h.option1) parts.push("předáno do spisovny v e-spise")
  if (h.option1b) parts.push("předáno na jiné funkční místo")
  if (h.option2) parts.push("KITT6 předá dokumenty na jiné funkční místo")
  if (h.option3) parts.push("zůstává na neobsazeném funkčním místě")

  return parts.length > 0 ? parts.join("; ") : "nevyplněna"
}

export function trackSignatureChange(
  label: string,
  before: {
    signedAt: string | Date | null
    signedByEmail: string | null
  } | null,
  after: {
    signedAt: string | Date | null
    signedByEmail: string | null
  } | null,
  signedLabels: string[],
  clearedLabels: string[]
) {
  const wasSigned = Boolean(before?.signedAt)
  const isSigned = Boolean(after?.signedAt)

  const beforeEmail = (before?.signedByEmail ?? "").trim().toLowerCase()
  const afterEmail = (after?.signedByEmail ?? "").trim().toLowerCase()

  if (!wasSigned && isSigned) {
    signedLabels.push(label)
  } else if (wasSigned && !isSigned) {
    clearedLabels.push(label)
  } else if (wasSigned && isSigned && beforeEmail !== afterEmail) {
    signedLabels.push(label)
  }
}

export function assetLabel(
  subject: string,
  inventoryNumber: string | null
): string {
  return inventoryNumber ? `${subject} (${inventoryNumber})` : subject
}

function sanitizeNullableText(value: unknown): string | null {
  return sanitizeText(value) || null
}

function sanitizeNullableNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value

  if (typeof value === "string") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }

  return null
}

function normalizeEmail(value: unknown): string {
  return sanitizeText(value).toLowerCase()
}

function createStableId(parts: Array<string | null | undefined>) {
  const value = parts
    .map((part) => sanitizeText(part))
    .filter(Boolean)
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")

  return value || `item-${Date.now()}`
}

export function sanitizeSignatureValueForJson(
  value: unknown
): Prisma.InputJsonObject {
  const raw = getRecord(value)

  return {
    signedByName: sanitizeText(raw.signedByName),
    signedByEmail: sanitizeText(raw.signedByEmail),
    signedAt: sanitizeText(raw.signedAt),
  }
}

export function sanitizeSignatureValueForResponse(
  value: unknown
): ExitChecklistSignatureValue {
  const raw = getRecord(value)

  return {
    signedByName: sanitizeText(raw.signedByName) || null,
    signedByEmail: sanitizeText(raw.signedByEmail) || null,
    signedAt: sanitizeText(raw.signedAt) || null,
  }
}

function sanitizeHandoverRecipientsForResponse(
  raw: Record<string, unknown>
): HandoverRecipient[] {
  if (!Array.isArray(raw.handoverRecipients)) return []

  return raw.handoverRecipients
    .filter((item): item is Record<string, unknown> => {
      return Boolean(item) && typeof item === "object"
    })
    .map((item) => {
      const email = normalizeEmail(item.email)
      const name = sanitizeText(item.name)

      return {
        id:
          sanitizeText(item.id) ||
          email ||
          createStableId([name, sanitizeText(item.personalNumber)]),
        name,
        email,
        personalNumber: sanitizeNullableText(item.personalNumber),
        department: sanitizeNullableText(item.department),

        handoverInfoLastSentAt: sanitizeNullableText(
          item.handoverInfoLastSentAt
        ),
        handoverInfoLastSentByName: sanitizeNullableText(
          item.handoverInfoLastSentByName
        ),
        handoverInfoLastSentByEmail: sanitizeNullableText(
          item.handoverInfoLastSentByEmail
        ),
        handoverInfoSentCount: sanitizeNullableNumber(
          item.handoverInfoSentCount
        ),
      }
    })
    .filter((recipient) => Boolean(recipient.name && recipient.email))
}

function sanitizeHandoverRecipientsForJson(
  raw: Record<string, unknown>
): Prisma.InputJsonArray {
  return sanitizeHandoverRecipientsForResponse(raw).map(
    (recipient): Prisma.InputJsonObject => ({
      id: recipient.id,
      name: recipient.name,
      email: recipient.email,
      personalNumber: recipient.personalNumber,
      department: recipient.department,

      handoverInfoLastSentAt: recipient.handoverInfoLastSentAt ?? null,
      handoverInfoLastSentByName: recipient.handoverInfoLastSentByName ?? null,
      handoverInfoLastSentByEmail:
        recipient.handoverInfoLastSentByEmail ?? null,
      handoverInfoSentCount: recipient.handoverInfoSentCount ?? null,
    })
  )
}

function normalizeHistoryEntry(
  item: Record<string, unknown>
): HandoverSendHistoryEntry | null {
  const email = normalizeEmail(item.email)
  if (!email) return null

  const name = sanitizeText(item.name) || email

  return {
    id: sanitizeText(item.id) || email,
    name,
    email,
    personalNumber: sanitizeNullableText(item.personalNumber),
    department: sanitizeNullableText(item.department),
    lastSentAt: sanitizeNullableText(item.lastSentAt),
    lastSentByName: sanitizeNullableText(item.lastSentByName),
    lastSentByEmail: sanitizeNullableText(item.lastSentByEmail),
    sentCount: sanitizeNullableNumber(item.sentCount) ?? 0,
    cancelledAt: sanitizeNullableText(item.cancelledAt),
  }
}

function upsertHistoryEntry(
  map: Map<string, HandoverSendHistoryEntry>,
  next: HandoverSendHistoryEntry
) {
  const existing = map.get(next.email)

  if (!existing) {
    map.set(next.email, next)
    return
  }

  const existingTime = existing.lastSentAt
    ? new Date(existing.lastSentAt).getTime()
    : 0
  const nextTime = next.lastSentAt ? new Date(next.lastSentAt).getTime() : 0

  const useNextAsMain = nextTime >= existingTime

  map.set(next.email, {
    id: useNextAsMain ? next.id : existing.id,
    name: useNextAsMain ? next.name : existing.name,
    email: next.email,
    personalNumber:
      (useNextAsMain ? next.personalNumber : existing.personalNumber) ??
      existing.personalNumber ??
      next.personalNumber ??
      null,
    department:
      (useNextAsMain ? next.department : existing.department) ??
      existing.department ??
      next.department ??
      null,
    lastSentAt: useNextAsMain ? next.lastSentAt : existing.lastSentAt,
    lastSentByName: useNextAsMain
      ? next.lastSentByName
      : existing.lastSentByName,
    lastSentByEmail: useNextAsMain
      ? next.lastSentByEmail
      : existing.lastSentByEmail,
    sentCount: Math.max(existing.sentCount ?? 0, next.sentCount ?? 0),
    cancelledAt: useNextAsMain
      ? (next.cancelledAt ?? null)
      : (existing.cancelledAt ?? null),
  })
}

function sanitizeHandoverSendHistoryForResponse(
  raw: Record<string, unknown>
): HandoverSendHistoryEntry[] {
  const historyByEmail = new Map<string, HandoverSendHistoryEntry>()

  if (Array.isArray(raw.handoverSendHistory)) {
    for (const item of raw.handoverSendHistory) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue

      const entry = normalizeHistoryEntry(item as Record<string, unknown>)
      if (entry) upsertHistoryEntry(historyByEmail, entry)
    }
  }

  if (Array.isArray(raw.handoverRecipients)) {
    for (const item of raw.handoverRecipients) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue

      const record = item as Record<string, unknown>
      const email = normalizeEmail(record.email)
      const lastSentAt = sanitizeNullableText(record.handoverInfoLastSentAt)
      const sentCount = sanitizeNullableNumber(record.handoverInfoSentCount)

      if (!email || (!lastSentAt && !sentCount)) continue

      upsertHistoryEntry(historyByEmail, {
        id: sanitizeText(record.id) || email,
        name: sanitizeText(record.name) || email,
        email,
        personalNumber: sanitizeNullableText(record.personalNumber),
        department: sanitizeNullableText(record.department),
        lastSentAt,
        lastSentByName: sanitizeNullableText(record.handoverInfoLastSentByName),
        lastSentByEmail: sanitizeNullableText(
          record.handoverInfoLastSentByEmail
        ),
        sentCount: sentCount ?? 0,
      })
    }
  }

  return Array.from(historyByEmail.values()).sort((a, b) => {
    const aTime = a.lastSentAt ? new Date(a.lastSentAt).getTime() : 0
    const bTime = b.lastSentAt ? new Date(b.lastSentAt).getTime() : 0

    return bTime - aTime
  })
}

function sanitizeHandoverSendHistoryForJson(
  raw: Record<string, unknown>
): Prisma.InputJsonArray {
  return sanitizeHandoverSendHistoryForResponse(raw).map(
    (entry): Prisma.InputJsonObject => ({
      id: entry.id,
      name: entry.name,
      email: entry.email,
      personalNumber: entry.personalNumber,
      department: entry.department,
      lastSentAt: entry.lastSentAt,
      lastSentByName: entry.lastSentByName,
      lastSentByEmail: entry.lastSentByEmail,
      sentCount: entry.sentCount,
      cancelledAt: entry.cancelledAt ?? null,
    })
  )
}

function getHandoverSendMetadataForJson(raw: Record<string, unknown>): {
  handoverRecipientsSentAt: string | null
  handoverRecipientsSentByName: string | null
  handoverRecipientsSentByEmail: string | null
  handoverRecipientsSentHash: string | null
  handoverRecipientsSentCount: number | null
  handoverSendHistory: Prisma.InputJsonArray
  handoverNotifiedAt: string | null
  handoverNotifiedTo: string | null
  handoverNotifiedTarget: string | null
} {
  return {
    handoverRecipientsSentAt: sanitizeNullableText(
      raw.handoverRecipientsSentAt
    ),
    handoverRecipientsSentByName: sanitizeNullableText(
      raw.handoverRecipientsSentByName
    ),
    handoverRecipientsSentByEmail: sanitizeNullableText(
      raw.handoverRecipientsSentByEmail
    ),
    handoverRecipientsSentHash: sanitizeNullableText(
      raw.handoverRecipientsSentHash
    ),
    handoverRecipientsSentCount: sanitizeNullableNumber(
      raw.handoverRecipientsSentCount
    ),
    handoverSendHistory: sanitizeHandoverSendHistoryForJson(raw),
    handoverNotifiedAt: sanitizeNullableText(raw.handoverNotifiedAt),
    handoverNotifiedTo: sanitizeNullableText(raw.handoverNotifiedTo),
    handoverNotifiedTarget: sanitizeNullableText(raw.handoverNotifiedTarget),
  }
}

function getHandoverSendMetadataForResponse(
  raw: Record<string, unknown>
): Pick<
  HandoverAgendaData,
  | "handoverRecipientsSentAt"
  | "handoverRecipientsSentByName"
  | "handoverRecipientsSentByEmail"
  | "handoverRecipientsSentHash"
  | "handoverRecipientsSentCount"
  | "handoverSendHistory"
  | "handoverNotifiedAt"
  | "handoverNotifiedTo"
  | "handoverNotifiedTarget"
> {
  return {
    handoverRecipientsSentAt: sanitizeNullableText(
      raw.handoverRecipientsSentAt
    ),
    handoverRecipientsSentByName: sanitizeNullableText(
      raw.handoverRecipientsSentByName
    ),
    handoverRecipientsSentByEmail: sanitizeNullableText(
      raw.handoverRecipientsSentByEmail
    ),
    handoverRecipientsSentHash: sanitizeNullableText(
      raw.handoverRecipientsSentHash
    ),
    handoverRecipientsSentCount: sanitizeNullableNumber(
      raw.handoverRecipientsSentCount
    ),
    handoverSendHistory: sanitizeHandoverSendHistoryForResponse(raw),
    handoverNotifiedAt: sanitizeNullableText(raw.handoverNotifiedAt),
    handoverNotifiedTo: sanitizeNullableText(raw.handoverNotifiedTo),
    handoverNotifiedTarget: sanitizeNullableText(raw.handoverNotifiedTarget),
  }
}

function getCompletionMetadataForResponse(
  raw: Record<string, unknown>
): Pick<
  ExitChecklistData,
  | "completedAt"
  | "completedNotificationSentAt"
  | "completedNotificationSentByName"
  | "completedNotificationSentByEmail"
  | "completedNotificationSentTo"
> {
  return {
    completedAt: sanitizeNullableText(raw.completedAt),
    completedNotificationSentAt: sanitizeNullableText(
      raw.completedNotificationSentAt
    ),
    completedNotificationSentByName: sanitizeNullableText(
      raw.completedNotificationSentByName
    ),
    completedNotificationSentByEmail: sanitizeNullableText(
      raw.completedNotificationSentByEmail
    ),
    completedNotificationSentTo: sanitizeNullableText(
      raw.completedNotificationSentTo
    ),
  }
}

function mergeHistoryArrays(
  nextHistory: unknown,
  previousHistory: unknown
): Prisma.InputJsonArray {
  const mergedRaw: Record<string, unknown> = {
    handoverSendHistory: [
      ...(Array.isArray(previousHistory) ? previousHistory : []),
      ...(Array.isArray(nextHistory) ? nextHistory : []),
    ],
  }

  return sanitizeHandoverSendHistoryForJson(mergedRaw)
}

export function sanitizeHandoverForJson(
  value: unknown
): Prisma.InputJsonObject | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null

  const raw = value as Record<string, unknown>
  const includeHandoverAgenda = Boolean(raw.includeHandoverAgenda)

  const metadata = getHandoverSendMetadataForJson(raw)

  if (!includeHandoverAgenda) {
    return {
      includeHandoverAgenda: false,
      option1: false,
      option1Note: "",
      option1b: false,
      option1bTarget: "",
      option1bTargetPositionNum: "",
      option1bTargetDepartment: "",
      option1bTargetUnitName: "",
      option2: false,
      option2Target: "",
      option2TargetPositionNum: "",
      option2TargetDepartment: "",
      option2TargetUnitName: "",
      option3: false,
      option3Reason: "",
      responsibleParty: null,
      handoverRecipients: [],
      ...metadata,
    }
  }

  const option1 = Boolean(raw.option1)
  const option1b = Boolean(raw.option1b)
  const option2 = Boolean(raw.option2)
  const option3 = Boolean(raw.option3)

  const option1Note = option1 ? sanitizeText(raw.option1Note) : ""

  const option1bTarget = option1b ? sanitizeText(raw.option1bTarget) : ""
  const option1bTargetPositionNum = option1b
    ? sanitizeText(raw.option1bTargetPositionNum)
    : ""
  const option1bTargetDepartment = option1b
    ? sanitizeText(raw.option1bTargetDepartment)
    : ""
  const option1bTargetUnitName = option1b
    ? sanitizeText(raw.option1bTargetUnitName)
    : ""

  const option2Target = option2 ? sanitizeText(raw.option2Target) : ""
  const option2TargetPositionNum = option2
    ? sanitizeText(raw.option2TargetPositionNum)
    : ""
  const option2TargetDepartment = option2
    ? sanitizeText(raw.option2TargetDepartment)
    : ""
  const option2TargetUnitName = option2
    ? sanitizeText(raw.option2TargetUnitName)
    : ""

  const option3Reason = option3 ? sanitizeText(raw.option3Reason) : ""
  const responsibleParty = option3
    ? sanitizeResponsibleParty(raw.responsibleParty)
    : null

  const handoverRecipients = option3
    ? sanitizeHandoverRecipientsForJson(raw)
    : []

  return {
    includeHandoverAgenda: true,
    option1,
    option1Note,
    option1b,
    option1bTarget,
    option1bTargetPositionNum,
    option1bTargetDepartment,
    option1bTargetUnitName,
    option2,
    option2Target,
    option2TargetPositionNum,
    option2TargetDepartment,
    option2TargetUnitName,
    option3,
    option3Reason,
    responsibleParty,
    handoverRecipients,
    ...metadata,
  }
}

export function sanitizeHandoverForResponse(
  value: unknown
): HandoverAgendaData | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined
  }

  const raw = value as Record<string, unknown>
  const includeHandoverAgenda = Boolean(raw.includeHandoverAgenda)

  const metadata = getHandoverSendMetadataForResponse(raw)

  if (!includeHandoverAgenda) {
    return {
      includeHandoverAgenda: false,
      option1: false,
      option1Note: "",
      option1b: false,
      option1bTarget: "",
      option1bTargetPositionNum: "",
      option1bTargetDepartment: "",
      option1bTargetUnitName: "",
      option2: false,
      option2Target: "",
      option2TargetPositionNum: "",
      option2TargetDepartment: "",
      option2TargetUnitName: "",
      option3: false,
      option3Reason: "",
      responsibleParty: null,
      handoverRecipients: [],
      ...metadata,
    }
  }

  const option1 = Boolean(raw.option1)
  const option1b = Boolean(raw.option1b)
  const option2 = Boolean(raw.option2)
  const option3 = Boolean(raw.option3)

  const handoverRecipients = option3
    ? sanitizeHandoverRecipientsForResponse(raw)
    : []

  return {
    includeHandoverAgenda: true,
    option1,
    option1Note: option1 ? sanitizeText(raw.option1Note) : "",
    option1b,
    option1bTarget: option1b ? sanitizeText(raw.option1bTarget) : "",
    option1bTargetPositionNum: option1b
      ? sanitizeText(raw.option1bTargetPositionNum)
      : "",
    option1bTargetDepartment: option1b
      ? sanitizeText(raw.option1bTargetDepartment)
      : "",
    option1bTargetUnitName: option1b
      ? sanitizeText(raw.option1bTargetUnitName)
      : "",
    option2,
    option2Target: option2 ? sanitizeText(raw.option2Target) : "",
    option2TargetPositionNum: option2
      ? sanitizeText(raw.option2TargetPositionNum)
      : "",
    option2TargetDepartment: option2
      ? sanitizeText(raw.option2TargetDepartment)
      : "",
    option2TargetUnitName: option2
      ? sanitizeText(raw.option2TargetUnitName)
      : "",
    option3,
    option3Reason: option3 ? sanitizeText(raw.option3Reason) : "",
    responsibleParty: option3
      ? sanitizeResponsibleParty(raw.responsibleParty)
      : null,
    handoverRecipients,
    ...metadata,
  }
}

export function preserveHandoverSendMetadata(
  nextHandover: Prisma.InputJsonObject | null,
  previousHandover: unknown
): Prisma.InputJsonObject | null {
  if (!nextHandover) return nextHandover

  const previousRaw = getRecord(previousHandover)
  const previousMetadata = getHandoverSendMetadataForJson(previousRaw)
  const nextRecord = nextHandover as Record<string, unknown>

  const nextMetadata = getHandoverSendMetadataForJson(nextRecord)
  const mergedHistory = mergeHistoryArrays(
    nextMetadata.handoverSendHistory,
    previousMetadata.handoverSendHistory
  )

  return {
    ...nextHandover,

    handoverRecipientsSentAt:
      nextMetadata.handoverRecipientsSentAt ??
      previousMetadata.handoverRecipientsSentAt ??
      null,

    handoverRecipientsSentByName:
      nextMetadata.handoverRecipientsSentByName ??
      previousMetadata.handoverRecipientsSentByName ??
      null,

    handoverRecipientsSentByEmail:
      nextMetadata.handoverRecipientsSentByEmail ??
      previousMetadata.handoverRecipientsSentByEmail ??
      null,

    handoverRecipientsSentHash:
      nextMetadata.handoverRecipientsSentHash ??
      previousMetadata.handoverRecipientsSentHash ??
      null,

    handoverRecipientsSentCount:
      nextMetadata.handoverRecipientsSentCount ??
      previousMetadata.handoverRecipientsSentCount ??
      null,

    handoverNotifiedAt:
      nextMetadata.handoverNotifiedAt ??
      previousMetadata.handoverNotifiedAt ??
      null,

    handoverNotifiedTo:
      nextMetadata.handoverNotifiedTo ??
      previousMetadata.handoverNotifiedTo ??
      null,

    handoverNotifiedTarget:
      nextMetadata.handoverNotifiedTarget ??
      previousMetadata.handoverNotifiedTarget ??
      null,

    handoverSendHistory: mergedHistory,
  }
}

export interface HandoverSupersededKitt6Notice {
  email: string
  target: string | null
}

export interface HandoverSupersededResult {
  handover: Prisma.InputJsonObject
  kitt6: HandoverSupersededKitt6Notice | null
  recipients: HandoverSendHistoryEntry[]
}

export function computeHandoverSupersededNotifications(
  previousHandover: unknown,
  nextHandover: Prisma.InputJsonObject
): HandoverSupersededResult {
  const next = { ...nextHandover } as Record<string, unknown>
  const previous = getRecord(previousHandover)

  const previousNotifiedTo = sanitizeNullableText(previous.handoverNotifiedTo)
  const previousNotifiedTarget = sanitizeNullableText(
    previous.handoverNotifiedTarget
  )
  const nextOption2 = Boolean(next.option2)
  const nextTarget = nextOption2 ? resolveHandoverOption2Target(next) : ""

  let kitt6: HandoverSupersededKitt6Notice | null = null

  if (
    previousNotifiedTo &&
    (!nextOption2 || nextTarget !== previousNotifiedTarget)
  ) {
    kitt6 = { email: previousNotifiedTo, target: previousNotifiedTarget }
    next.handoverNotifiedAt = null
    next.handoverNotifiedTo = null
    next.handoverNotifiedTarget = null
  }

  const nextOption3 = Boolean(next.option3)
  const nextRecipientEmails = new Set(
    (Array.isArray(next.handoverRecipients) ? next.handoverRecipients : [])
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === "object"
      )
      .map((item) => normalizeEmail(item.email))
      .filter(Boolean)
  )

  const history = sanitizeHandoverSendHistoryForResponse(next)
  const recipients: HandoverSendHistoryEntry[] = []

  const nextHistory = history.map((entry) => {
    const stillActive = nextOption3 && nextRecipientEmails.has(entry.email)

    if (entry.sentCount > 0 && !entry.cancelledAt && !stillActive) {
      recipients.push(entry)
      return { ...entry, cancelledAt: new Date().toISOString() }
    }

    return entry
  })

  if (recipients.length > 0) {
    next.handoverSendHistory = sanitizeHandoverSendHistoryForJson({
      handoverSendHistory: nextHistory,
    })
  }

  return { handover: next as Prisma.InputJsonObject, kitt6, recipients }
}

export function sanitizeSignaturesForJson(
  value: unknown
): Prisma.InputJsonObject {
  const raw = getRecord(value)

  return {
    employee: sanitizeSignatureValueForJson(raw.employee),
    manager: sanitizeSignatureValueForJson(raw.manager),
    issuer: sanitizeSignatureValueForJson(raw.issuer),
    issuedDate: sanitizeIsoDate(raw.issuedDate),
    managerEmail: sanitizeNullableText(raw.managerEmail),
  }
}

export function sanitizeSignaturesForResponse(
  value: unknown
): ExitChecklistSignatures {
  const raw = getRecord(value)

  return {
    employee: sanitizeSignatureValueForResponse(raw.employee),
    manager: sanitizeSignatureValueForResponse(raw.manager),
    issuer: sanitizeSignatureValueForResponse(raw.issuer),
    issuedDate: sanitizeIsoDate(raw.issuedDate),
    managerEmail: sanitizeNullableText(raw.managerEmail),
  }
}

function sanitizeRowKeys(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined

  const keys = value
    .filter((key): key is string => typeof key === "string")
    .map((key) => sanitizeText(key))
    .filter(Boolean)

  return keys.length > 0 ? keys : undefined
}

export function sanitizeSignatureRecipientsForResponse(
  value: unknown
): ExitChecklistSignatureRecipient[] {
  if (!Array.isArray(value)) return []

  return value
    .filter((item): item is Record<string, unknown> => {
      return Boolean(item) && typeof item === "object"
    })
    .map((item) => {
      const id = sanitizeNullableText(item.id)
      const rowKeys = sanitizeRowKeys(item.rowKeys)
      const behalfLabel = sanitizeNullableText(item.behalfLabel)
      const invitedAt = sanitizeNullableText(item.invitedAt)
      const revokedAt = sanitizeNullableText(item.revokedAt)
      const substituteForKey = sanitizeNullableText(item.substituteForKey)
      const position = sanitizeNullableText(item.position)
      const department = sanitizeNullableText(item.department)

      return {
        ...(id ? { id } : {}),
        name: sanitizeText(item.name),
        email: normalizeEmail(item.email),
        ...(rowKeys ? { rowKeys } : {}),
        ...(behalfLabel ? { behalfLabel } : {}),
        ...(invitedAt ? { invitedAt } : {}),
        ...(revokedAt ? { revokedAt } : {}),
        ...(substituteForKey ? { substituteForKey } : {}),
        ...(position ? { position } : {}),
        ...(department ? { department } : {}),
      }
    })
    .filter((item) => item.name && item.email)
}

const DEFAULT_SECTION_B_RESPONSIBLE: ExitChecklistResponsiblePerson = {
  name: "Ing. Martina Krýzová",
  position: "vedoucí Oddělení vnitřní správy",
  department: "Odbor služeb",
  email: "mkryzova@praha6.cz",
}

const DEFAULT_KITT6_OPTION_CONTACT: ExitChecklistResponsiblePerson = {
  name: "Vladimír Šuvarina",
  position: "ředitel KITT6",
  department: "KITT6",
  email: "vsuvarina@praha6.cz",
}

const DEFAULT_SPISOVKA_CONTACT_1: ExitChecklistResponsiblePerson = {
  name: "Bc. Martin Rokos",
  position: "vedoucí Oddělení spisové služby",
  department: "Kancelář tajemníka",
  email: "mrokos@praha6.cz",
}

const DEFAULT_SPISOVKA_CONTACT_2: ExitChecklistResponsiblePerson = {
  name: "Eva Málková",
  position: "archivářka, Oddělení spisové služby",
  department: "Kancelář tajemníka",
  email: "emalkova@praha6.cz",
}

export function sanitizeResponsiblePersonForResponse(
  value: unknown,
  fallback: ExitChecklistResponsiblePerson
): ExitChecklistResponsiblePerson {
  if (value === undefined) return fallback

  const raw = getRecord(value)
  return {
    name: sanitizeText(raw.name),
    position: sanitizeText(raw.position),
    department: sanitizeText(raw.department),
    email: normalizeEmail(sanitizeText(raw.email)),
  }
}

export type ExitChecklistUnresolvedItem = {
  label: string
  organization: string
  note: string | null
  signedByName: string | null
  signedByEmail: string | null
  signedAt: string | null
  additionalNote: string | null
  additionallyResolvedAt: string | null
  additionallyResolvedByName: string | null
}

export function collectUnresolvedExitChecklistItems(
  data: ExitChecklistData
): ExitChecklistUnresolvedItem[] {
  return data.items
    .filter((item) => item.resolved === "NO")
    .map((item) => ({
      label: item.obligation,
      organization: item.organization,
      note: item.note,
      signedByName: item.signedByName,
      signedByEmail: item.signedByEmail,
      signedAt: item.signedAt,
      additionalNote: item.additionalNote,
      additionallyResolvedAt: item.additionallyResolvedAt,
      additionallyResolvedByName: item.additionallyResolvedByName,
    }))
}

export function sanitizeResponsiblePersonForJson(
  value: unknown,
  fallback: ExitChecklistResponsiblePerson
): Prisma.InputJsonObject {
  return sanitizeResponsiblePersonForResponse(
    value,
    fallback
  ) as unknown as Prisma.InputJsonObject
}

export function sanitizeKitt6ContactForResponse(
  value: unknown
): ExitChecklistResponsiblePerson {
  return sanitizeResponsiblePersonForResponse(
    value,
    DEFAULT_KITT6_OPTION_CONTACT
  )
}

export function sanitizeKitt6ContactForJson(
  value: unknown
): Prisma.InputJsonObject {
  return sanitizeKitt6ContactForResponse(
    value
  ) as unknown as Prisma.InputJsonObject
}

export function sanitizeSpisovkaContactsForResponse(
  value: unknown
): ExitChecklistResponsiblePerson[] {
  const raw = Array.isArray(value) ? value : []

  const extra: ExitChecklistResponsiblePerson[] = raw
    .slice(2)
    .map((entry): ExitChecklistResponsiblePerson | null => {
      const record = getRecord(entry)
      const email = sanitizeText(record.email)
      if (!email) return null
      return {
        name: sanitizeText(record.name) || email,
        position: sanitizeText(record.position) || undefined,
        department: sanitizeText(record.department) || undefined,
        email: normalizeEmail(email),
      }
    })
    .filter((entry): entry is ExitChecklistResponsiblePerson => entry !== null)

  return [
    sanitizeResponsiblePersonForResponse(raw[0], DEFAULT_SPISOVKA_CONTACT_1),
    sanitizeResponsiblePersonForResponse(raw[1], DEFAULT_SPISOVKA_CONTACT_2),
    ...extra,
  ]
}

export function sanitizeSpisovkaContactsForJson(
  value: unknown
): Prisma.InputJsonValue {
  return sanitizeSpisovkaContactsForResponse(
    value
  ) as unknown as Prisma.InputJsonValue
}

export function mergeSignatureRecipients(
  existing: unknown,
  additions: unknown
): ExitChecklistSignatureRecipient[] {
  const byKey = new Map<string, ExitChecklistSignatureRecipient>()

  for (const recipient of sanitizeSignatureRecipientsForResponse(existing)) {
    byKey.set(entryIdentityKey(recipient), recipient)
  }

  for (const recipient of sanitizeSignatureRecipientsForResponse(additions)) {
    const key = entryIdentityKey(recipient)
    const previous = byKey.get(key)

    byKey.set(
      key,
      previous
        ? {
            ...previous,
            ...recipient,
            id: recipient.id ?? previous.id,
            rowKeys: recipient.rowKeys ?? previous.rowKeys,
            position: recipient.position ?? previous.position,
            department: recipient.department ?? previous.department,
          }
        : recipient
    )
  }

  return Array.from(byKey.values()).map((recipient) =>
    recipient.id ? recipient : { ...recipient, id: generateRecipientId() }
  )
}

export function resolveExitChecklistPendingItems(args: {
  isEmployee: boolean
  isManager: boolean
  isSectionB: boolean
  isSectionC?: boolean
  sectionCDiverged?: boolean
  ignoreSignedStatus?: boolean
  rowKeys: string[]
  employeeSignedAt?: string | Date | null
  managerSignedAt?: string | Date | null
  issuerSignedAt?: string | Date | null
  handoverManagerSignedAt?: string | Date | null
  assetsComplete: boolean
  items: Array<{
    key: string
    obligation: string
    signedAt?: string | Date | null
  }>
}): string[] {
  const result: string[] = []
  const ignoreSigned = args.ignoreSignedStatus ?? false

  if (args.isManager) {
    const handoverProtocolItem = args.items.find(
      (candidate) => candidate.key === "handoverProtocol"
    )
    if (
      handoverProtocolItem &&
      (ignoreSigned || !handoverProtocolItem.signedAt)
    ) {
      result.push(`Sekce A – ${handoverProtocolItem.obligation}`)
    }
  }

  args.rowKeys.forEach((key) => {
    if (key === "handoverProtocol") return
    const item = args.items.find((candidate) => candidate.key === key)
    if (item && (ignoreSigned || !item.signedAt)) {
      result.push(`Sekce A – ${item.obligation}`)
    }
  })

  if (
    args.isSectionB &&
    (ignoreSigned || !args.assetsComplete || !args.issuerSignedAt)
  ) {
    result.push("Sekce B – vyplnění a podpis vyrovnání majetku")
  }

  if (
    (args.isSectionC || (args.isManager && !args.sectionCDiverged)) &&
    (ignoreSigned || !args.handoverManagerSignedAt)
  ) {
    result.push("Sekce C – vyplnění způsobu předání agendy a podpis")
  }

  if (args.isEmployee && (ignoreSigned || !args.employeeSignedAt)) {
    result.push("Podpis zaměstnance v patičce formuláře")
  }

  if (args.isManager && (ignoreSigned || !args.managerSignedAt)) {
    result.push("Podpis vedoucího odboru v patičce formuláře")
  }

  return result
}

const ROWS_ADDED_IN_EXIT_CHECKLIST_SHAPE_V2 = new Set<ExitChecklistRowKey>([
  "espisRokos",
])

export function isRowAddedAfterLegacyShape(key: ExitChecklistRowKey): boolean {
  return ROWS_ADDED_IN_EXIT_CHECKLIST_SHAPE_V2.has(key)
}

export function isLegacyExitChecklistShape(
  items: Array<{ signedAt: Date | string | null }>,
  header: Record<string, unknown>
): boolean {
  const signatures = getRecord(header.signatures)
  const employeeSignature = getRecord(signatures.employee)
  const managerSignature = getRecord(signatures.manager)
  const issuerSignature = getRecord(signatures.issuer)
  const handoverManagerSignature = getRecord(header.handoverManagerSignature)

  const anySigned =
    items.some((item) => Boolean(item.signedAt)) ||
    Boolean(employeeSignature.signedAt) ||
    Boolean(managerSignature.signedAt) ||
    Boolean(issuerSignature.signedAt) ||
    Boolean(handoverManagerSignature.signedAt)

  const recipients = Array.isArray(header.signatureRecipients)
    ? (header.signatureRecipients as Array<Record<string, unknown>>)
    : []

  const anySent =
    Boolean(header.signatureRecipientsSentAt) ||
    recipients.some((recipient) => Boolean(recipient.invitedAt))

  return anySigned || anySent
}

export function mapToExitChecklistData(
  off: EmployeeOffboarding,
  checklist: {
    id: number
    publicToken: string
    lockedAt: Date | null
    items: ExitChecklistItemModel[]
    assets: ExitChecklistAssetModel[]
    header: Prisma.JsonValue
  }
): ExitChecklistData {
  const header = buildHeaderFromOff(off)

  const headerData = getRecord(checklist.header)

  const itemAdditionalNotes = getRecord(
    headerData.itemAdditionalNotes
  ) as Record<
    string,
    {
      note?: string | null
      resolvedAt?: string | null
      resolvedByName?: string | null
      resolvedByEmail?: string | null
    }
  >

  const items: ExitChecklistItem[] = EXIT_CHECKLIST_ROWS.map((row) => {
    const dbItem = checklist.items.find((i) => i.key === row.key)
    const additional = itemAdditionalNotes[row.key] ?? null

    let resolved: "YES" | "NO" | null = null
    if (dbItem?.resolution === ChecklistResolution.YES) resolved = "YES"
    else if (dbItem?.resolution === ChecklistResolution.NO) resolved = "NO"

    return {
      ...row,
      resolved,
      note: dbItem?.note ?? null,
      signedByName: dbItem?.signedByName ?? null,
      signedByEmail: dbItem?.signedByEmail ?? null,
      signedAt: dbItem?.signedAt
        ? new Date(dbItem.signedAt).toISOString()
        : null,
      additionalNote: sanitizeText(additional?.note) || null,
      additionallyResolvedAt: sanitizeText(additional?.resolvedAt) || null,
      additionallyResolvedByName:
        sanitizeText(additional?.resolvedByName) || null,
      additionallyResolvedByEmail:
        sanitizeText(additional?.resolvedByEmail) || null,
    }
  })

  const retiredItemsWithHistory: ExitChecklistItem[] = checklist.items
    .filter(
      (dbItem) =>
        !EXIT_CHECKLIST_ROWS.some((row) => row.key === dbItem.key) &&
        (dbItem.signedAt ||
          dbItem.note ||
          dbItem.resolution !== "NOT_APPLICABLE")
    )
    .map((dbItem) => {
      const additional = itemAdditionalNotes[dbItem.key] ?? null

      let resolved: "YES" | "NO" | null = null
      if (dbItem.resolution === ChecklistResolution.YES) resolved = "YES"
      else if (dbItem.resolution === ChecklistResolution.NO) resolved = "NO"

      return {
        key: dbItem.key as ExitChecklistRowKey,
        organization: dbItem.department,
        obligation: dbItem.label,
        resolved,
        note: dbItem.note ?? null,
        signedByName: dbItem.signedByName ?? null,
        signedByEmail: dbItem.signedByEmail ?? null,
        signedAt: dbItem.signedAt
          ? new Date(dbItem.signedAt).toISOString()
          : null,
        additionalNote: sanitizeText(additional?.note) || null,
        additionallyResolvedAt: sanitizeText(additional?.resolvedAt) || null,
        additionallyResolvedByName:
          sanitizeText(additional?.resolvedByName) || null,
        additionallyResolvedByEmail:
          sanitizeText(additional?.resolvedByEmail) || null,
      }
    })

  const allItems = [...items, ...retiredItemsWithHistory]

  const isLegacyShape = isLegacyExitChecklistShape(checklist.items, headerData)

  const visibleItems = isLegacyShape
    ? allItems.filter((item) => !isRowAddedAfterLegacyShape(item.key))
    : allItems

  const assets: ExitAssetItem[] = checklist.assets.map(
    (asset: ExitChecklistAssetModel) => ({
      id: String(asset.id),
      subject: asset.subject,
      inventoryNumber: asset.inventoryNumber ?? "",
      createdById: asset.createdById ?? null,
    })
  )

  const handover = sanitizeHandoverForResponse(headerData.handover)
  const signatures = sanitizeSignaturesForResponse(headerData.signatures)
  const completionMetadata = getCompletionMetadataForResponse(headerData)
  const signatureRecipients = sanitizeSignatureRecipientsForResponse(
    headerData.signatureRecipients
  )

  const headerManagerEmailValue = sanitizeText(headerData.managerEmail) || null
  const headerManagerNameValue = sanitizeText(headerData.managerName) || null
  const headerManagerPositionValue =
    sanitizeText(headerData.managerPosition) || null
  const headerManagerDepartmentValue =
    sanitizeText(headerData.managerDepartment) || null

  const signatureListNotYetSent = !sanitizeNullableText(
    headerData.signatureRecipientsSentAt
  )

  const managerEmailValue = signatureListNotYetSent
    ? sanitizeText(off.supervisorEmail) || headerManagerEmailValue
    : headerManagerEmailValue
  const managerNameValue = signatureListNotYetSent
    ? sanitizeText(off.supervisorName) || headerManagerNameValue
    : headerManagerNameValue

  const managerNameMatchesSupervisor =
    Boolean(managerNameValue) &&
    Boolean(off.supervisorName) &&
    foldName(managerNameValue) === foldName(off.supervisorName)
  const managerEmailMatchesSupervisor =
    Boolean(managerEmailValue) &&
    managerEmailValue!.trim().toLowerCase() ===
      (off.supervisorEmail ?? "").trim().toLowerCase()
  const managerMatchesSupervisor =
    managerNameMatchesSupervisor || managerEmailMatchesSupervisor
  const managerPositionValue = signatureListNotYetSent
    ? sanitizeText(off.supervisorPosition) || headerManagerPositionValue
    : headerManagerPositionValue ||
      (managerMatchesSupervisor ? sanitizeText(off.supervisorPosition) : "") ||
      null
  const managerDepartmentValue = signatureListNotYetSent
    ? sanitizeText(off.supervisorDepartment) || headerManagerDepartmentValue
    : headerManagerDepartmentValue ||
      (managerMatchesSupervisor
        ? sanitizeText(off.supervisorDepartment)
        : "") ||
      null

  return {
    id: checklist.id,
    offboardingId: off.id,
    publicToken: checklist.publicToken,
    conflictOfInterest:
      typeof headerData.conflictOfInterest === "boolean"
        ? headerData.conflictOfInterest
        : null,
    positionNum: off.positionNum ?? null,
    positionName: header.positionName,

    employeeName: header.employeeName,
    personalNumber: header.personalNumber,
    department: header.department,
    unitName: header.unitName,
    employmentEndDate: header.employmentEndDate,
    employeeEmail: off.userEmail ?? null,

    managerEmail: managerEmailValue,
    managerName: managerNameValue,
    managerPosition: managerPositionValue,
    managerDepartment: managerDepartmentValue,
    handoverManagerSignature:
      sanitizeSignatureValueForResponse(headerData.handoverManagerSignature) ??
      null,
    assetsEditedByHR: sanitizeHrEditMarkerForResponse(
      headerData.assetsEditedByHR
    ),
    handoverEditedByHR: sanitizeHrEditMarkerForResponse(
      headerData.handoverEditedByHR
    ),

    lockedAt: checklist.lockedAt
      ? new Date(checklist.lockedAt).toISOString()
      : null,

    ...completionMetadata,

    legacyShape: isLegacyShape,
    items: visibleItems,
    assets,
    noAssets: Boolean(headerData.noAssets),
    handover,
    signatures,

    signatureRecipients,
    signatureRecipientsSentAt: sanitizeNullableText(
      headerData.signatureRecipientsSentAt
    ),
    signatureRecipientsSentByName: sanitizeNullableText(
      headerData.signatureRecipientsSentByName
    ),
    signatureRecipientsSentByEmail: sanitizeNullableText(
      headerData.signatureRecipientsSentByEmail
    ),

    signatureSetupConfirmedAt: sanitizeNullableText(
      headerData.signatureSetupConfirmedAt
    ),
    signatureSetupConfirmedByName: sanitizeNullableText(
      headerData.signatureSetupConfirmedByName
    ),
    signatureSetupConfirmedByEmail: sanitizeNullableText(
      headerData.signatureSetupConfirmedByEmail
    ),

    sectionBResponsible: sanitizeResponsiblePersonForResponse(
      headerData.sectionBResponsible,
      DEFAULT_SECTION_B_RESPONSIBLE
    ),
    sectionCResponsible: sanitizeResponsiblePersonForResponse(
      headerData.sectionCResponsible,
      {
        name: managerNameValue || "Vedoucí odboru",
        email: managerEmailValue || "",
        position: managerPositionValue || undefined,
        department: managerDepartmentValue || undefined,
      }
    ),
    kitt6OptionContact: sanitizeKitt6ContactForResponse(
      headerData.kitt6OptionContact
    ),
    spisovkaContacts: sanitizeSpisovkaContactsForResponse(
      headerData.spisovkaContacts
    ),
    dismissedSignatoryDefaults: Array.isArray(
      headerData.dismissedSignatoryDefaults
    )
      ? headerData.dismissedSignatoryDefaults.filter(
          (key): key is string => typeof key === "string"
        )
      : [],
  }
}

export async function getOrCreateChecklist(offboardingId: number) {
  const off = await prisma.employeeOffboarding.findUnique({
    where: { id: offboardingId },
    include: {
      exitChecklist: {
        include: {
          items: true,
          assets: true,
          offboarding: true,
        },
      },
    },
  })

  if (!off) return null

  if (!off.exitChecklist) {
    const header: Record<string, unknown> = buildHeaderFromOff(off)

    if (off.supervisorName || off.supervisorEmail) {
      if (off.supervisorName) header.managerName = off.supervisorName
      if (off.supervisorEmail) header.managerEmail = off.supervisorEmail
      if (off.supervisorPosition)
        header.managerPosition = off.supervisorPosition
      if (off.supervisorDepartment)
        header.managerDepartment = off.supervisorDepartment
    } else if (off.positionNum) {
      const resolved = await resolveSupervisorFromPositionNum(off.positionNum)

      if (resolved?.snapshot) {
        const managerName = buildEmployeeName({
          titleBefore: resolved.snapshot.titleBefore,
          name: resolved.snapshot.name ?? "",
          surname: resolved.snapshot.surname ?? "",
          titleAfter: resolved.snapshot.titleAfter,
        })

        if (managerName) header.managerName = managerName
        if (resolved.snapshot.email)
          header.managerEmail = resolved.snapshot.email
        if (resolved.snapshot.position)
          header.managerPosition = resolved.snapshot.position
        if (resolved.snapshot.department)
          header.managerDepartment = resolved.snapshot.department
      }
    }

    try {
      const created = await prisma.exitChecklist.create({
        data: {
          offboardingId,
          header: header as Prisma.InputJsonObject,
          items: {
            create: EXIT_CHECKLIST_ROWS.map((row, index) => ({
              key: row.key,
              department: row.organization,
              label: row.obligation,
              order: index,
              resolution: ChecklistResolution.NOT_APPLICABLE,
            })),
          },
        },
        include: {
          items: true,
          assets: true,
          offboarding: true,
        },
      })

      return { off, checklist: created }
    } catch (error) {
      const isUniqueConstraintError =
        error &&
        typeof error === "object" &&
        "code" in error &&
        (error as { code?: string }).code === "P2002"

      if (!isUniqueConstraintError) throw error

      const existing = await prisma.exitChecklist.findUnique({
        where: { offboardingId },
        include: {
          items: true,
          assets: true,
          offboarding: true,
        },
      })

      if (!existing) throw error

      return { off, checklist: existing }
    }
  }

  return {
    off,
    checklist: off.exitChecklist,
  }
}

export async function getChecklistByPublicToken(token: string) {
  return prisma.exitChecklist.findUnique({
    where: { publicToken: token },
    include: {
      items: true,
      assets: true,
      offboarding: true,
    },
  })
}

export class ExitChecklistTransactionError extends Error {
  code: "NOT_FOUND" | "LOCKED"

  constructor(code: "NOT_FOUND" | "LOCKED") {
    super(code)
    this.code = code
  }
}

export async function withSerializableRetry<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  maxAttempts = 3
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 5000,
        timeout: 20000,
      })
    } catch (error) {
      const isRetryableConflict =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"

      if (!isRetryableConflict || attempt === maxAttempts) {
        throw error
      }
    }
  }

  throw new Error(
    "Nepodařilo se uložit výstupní list kvůli opakovanému souběžnému zápisu."
  )
}

export function isPraha6OrKitt6(email?: string | null) {
  const domain = (email ?? "").split("@")[1]?.toLowerCase() ?? ""
  return domain === "praha6.cz" || domain === "kitt6.cz"
}

export function sanitizeExitChecklistFilename(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export async function tryFetchExitChecklistPdfBuffer(args: {
  cookie: string
  baseUrl: string
  offboardingId: number
}): Promise<Buffer | null> {
  try {
    const res = await fetch(
      `${args.baseUrl}/api/odchody/${args.offboardingId}/vystupni-list`,
      {
        cache: "no-store",
        headers: {
          cookie: args.cookie,
          "x-internal-fetch": "1",
        },
      }
    )

    if (!res.ok) return null

    const arrayBuffer = await res.arrayBuffer()
    return Buffer.from(arrayBuffer)
  } catch (error) {
    console.warn(
      "[exit-checklist] PDF výstupního listu se nepodařilo vygenerovat pro přílohu:",
      error
    )
    return null
  }
}
