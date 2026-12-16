import type {
  MailJobType,
  MailQueue,
  ProbationEvaluationEventAction,
} from "@prisma/client"

import { prisma } from "@/lib/db"
import {
  sendExitChecklistDueSoonReminderEmail,
  sendExitChecklistSignatureReminderEmail,
  sendNewRecordManagerNoticeEmail,
  sendNewRecordManagerUpdateEmail,
  sendNewRecordMissingManagerEmail,
  sendOffboardingDepartureConfirmationEmail,
  sendQueuedProbationEmail,
  sendSystemNotificationEmail,
  type ProbationMailQueuePayload,
  type SystemNotificationAction,
} from "@/lib/email"
import { addProbationEvent } from "@/lib/probation-evaluation-request"

type QueuePayload = Record<string, unknown>

const PROBATION_MAIL_JOB_TYPES: MailJobType[] = [
  "PROBATION_EVALUATION_INVITE",
  "PROBATION_EVALUATION_REMINDER",
  "PROBATION_EVALUATION_HR_INFO",
  "PROBATION_EVALUATION_HR_MISSING_SUPERVISOR",
  "PROBATION_EVALUATION_HR_NOT_COMPLETED",
  "PROBATION_EVALUATION_UNLOCK_REMINDER",
  "NOTICE_WARNING",
  "EXIT_SIGNATURE_INVITE",
  "OFFBOARDING_DEPARTURE_CONFIRMATION",
  "NEW_RECORD_MANAGER_NOTICE",
]

function asPayload(value: unknown): QueuePayload {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as QueuePayload
  }

  return {}
}

function asStr(value: unknown): string | null {
  if (typeof value !== "string") return null

  const trimmed = value.trim()

  return trimmed.length ? trimmed : null
}

function asStrArr(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter((item) => item.includes("@"))
  }

  if (typeof value === "string") {
    return value
      .split(/[;,]/)
      .map((item) => item.trim())
      .filter((item) => item.includes("@"))
  }

  return []
}

function asDisplayStrArr(value: unknown): string[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
}

function asPendingSignerArr(value: unknown): {
  name: string
  position?: string | null
  department?: string | null
  behalfLabel?: string | null
  pendingItems?: string[] | null
}[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null

      const record = item as Record<string, unknown>
      const name = asStr(record.name)

      if (!name) return null

      return {
        name,
        position: asStr(record.position),
        department: asStr(record.department),
        behalfLabel: asStr(record.behalfLabel),
        pendingItems: asDisplayStrArr(record.pendingItems),
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value
  }

  if (typeof value === "string") {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }

  return null
}

function getRecipients(payload: QueuePayload): string[] {
  return Array.from(
    new Set([...asStrArr(payload.recipients), ...asStrArr(payload.to)])
  )
}

const SYSTEM_NOTIFICATION_ACTIONS = new Set<SystemNotificationAction>([
  "employee_onboarding_deleted",
  "employee_offboarding_deleted",
  "employee_restored",
])

function toSystemNotificationPayload(payload: QueuePayload) {
  const rawAction = asStr(payload.type) ?? asStr(payload.kind)
  const action = SYSTEM_NOTIFICATION_ACTIONS.has(
    rawAction as SystemNotificationAction
  )
    ? (rawAction as SystemNotificationAction)
    : "employee_onboarding_deleted"

  return {
    to: getRecipients(payload),
    subject: asStr(payload.subject) ?? "Systémové oznámení",
    action,
    employeeName: asStr(payload.employeeName) ?? "",
    employeePersonalNumber: asStr(payload.employeePersonalNumber),
    employeePosition: asStr(payload.employeePosition),
    employeeDepartment: asStr(payload.employeeDepartment),
    employeeUnitName: asStr(payload.employeeUnitName),
    actorName:
      asStr(payload.actorName) ??
      asStr(payload.createdBy) ??
      asStr(payload.deletedBy) ??
      asStr(payload.restoredBy),
    actionAt:
      asStr(payload.actionAt) ??
      asStr(payload.restoredAt) ??
      asStr(payload.deletedAt) ??
      asStr(payload.createdAt),
    restoredAt: asStr(payload.restoredAt),
    originalDeletedBy: asStr(payload.originalDeletedBy),
    originalDeleteReason: asStr(payload.originalDeleteReason),
    recordLink: asStr(payload.recordLink),
  }
}

function toProbationPayload(payload: QueuePayload): ProbationMailQueuePayload {
  return {
    recipients: asStrArr(payload.recipients),
    to: asStr(payload.to) ?? undefined,
    supervisorEmail: asStr(payload.supervisorEmail),
    employeeName: asStr(payload.employeeName),
    employeePosition:
      asStr(payload.employeePosition) ?? asStr(payload.position),
    employeeDepartment:
      asStr(payload.employeeDepartment) ?? asStr(payload.department),
    employeeUnitName:
      asStr(payload.employeeUnitName) ?? asStr(payload.unitName),
    probationEndDate: asStr(payload.probationEndDate),
    supervisorName: asStr(payload.supervisorName),
    evaluationLink: asStr(payload.evaluationLink),
    formType: asStr(payload.formType),
    recommendation: asStr(payload.recommendation),
    evaluatorName: asStr(payload.evaluatorName),
    evaluatorEmail: asStr(payload.evaluatorEmail),
    subject: asStr(payload.subject),
    intro: asStr(payload.intro),
    message: asStr(payload.message),
    sentByName: asStr(payload.sentByName),
  }
}

function getProbationRequestId(payload: QueuePayload) {
  return asNumber(payload.requestId)
}

function toExitChecklistReminderPayload(payload: QueuePayload) {
  return {
    to: getRecipients(payload),
    employeeName: asStr(payload.employeeName) ?? "",
    employeePersonalNumber: asStr(payload.employeePersonalNumber),
    employeePosition: asStr(payload.employeePosition),
    employeeDepartment: asStr(payload.employeeDepartment),
    employeeUnitName: asStr(payload.employeeUnitName),
    employmentEndDate: asStr(payload.employmentEndDate),
    daysBeforeEnd: asNumber(payload.daysBeforeEnd) ?? 0,
    checklistLink: asStr(payload.checklistLink),
    subject: asStr(payload.subject),
    bannerTitle: asStr(payload.bannerTitle),
    intro: asStr(payload.intro),
    pendingSigners: asPendingSignerArr(payload.pendingSigners),
  }
}

function toOffboardingDepartureConfirmationPayload(payload: QueuePayload) {
  return {
    to: getRecipients(payload),
    employeeName: asStr(payload.employeeName) ?? "",
    employeePersonalNumber: asStr(payload.employeePersonalNumber),
    employeePosition: asStr(payload.employeePosition),
    employeeDepartment: asStr(payload.employeeDepartment),
    employeeUnitName: asStr(payload.employeeUnitName),
    plannedEnd: asStr(payload.plannedEnd),
    odchodyLink: asStr(payload.odchodyLink),
  }
}

function toNewRecordKind(
  value: unknown
): "ONBOARDING" | "OFFBOARDING" | "EMPLOYEE_CHANGE" {
  if (value === "OFFBOARDING" || value === "EMPLOYEE_CHANGE") return value

  return "ONBOARDING"
}

function toNewRecordMissingManagerPayload(payload: QueuePayload) {
  return {
    to: getRecipients(payload),
    kind: toNewRecordKind(payload.kind),
    employeeName: asStr(payload.employeeName) ?? "",
    employeePersonalNumber: asStr(payload.employeePersonalNumber),
    employeePosition: asStr(payload.employeePosition),
    employeeDepartment: asStr(payload.employeeDepartment),
    employeeUnitName: asStr(payload.employeeUnitName),
    plannedDate: asStr(payload.plannedDate),
    recordLink: asStr(payload.recordLink),
  }
}

function toNewRecordManagerNoticePayload(payload: QueuePayload) {
  return {
    to: getRecipients(payload),
    kind: toNewRecordKind(payload.kind),
    employeeName: asStr(payload.employeeName) ?? "",
    employeePersonalNumber: asStr(payload.employeePersonalNumber),
    employeePosition: asStr(payload.employeePosition),
    employeeDepartment: asStr(payload.employeeDepartment),
    employeeUnitName: asStr(payload.employeeUnitName),
    plannedDate: asStr(payload.plannedDate),
    recordLink: asStr(payload.recordLink) ?? "",
  }
}

function toNewRecordManagerUpdateReason(
  value: unknown
):
  | "FIELDS_CHANGED"
  | "MANAGER_REMOVED"
  | "RECORD_CANCELLED"
  | "RECORD_DELETED"
  | "RECORD_RESTORED" {
  if (
    value === "MANAGER_REMOVED" ||
    value === "RECORD_CANCELLED" ||
    value === "RECORD_DELETED" ||
    value === "RECORD_RESTORED"
  ) {
    return value
  }

  return "FIELDS_CHANGED"
}

function toNewRecordManagerUpdatePayload(payload: QueuePayload) {
  return {
    to: getRecipients(payload),
    kind: toNewRecordKind(payload.kind),
    reason: toNewRecordManagerUpdateReason(payload.reason),
    changeSummary: asDisplayStrArr(payload.changeSummary),
    employeeName: asStr(payload.employeeName) ?? "",
    employeePersonalNumber: asStr(payload.employeePersonalNumber),
    employeePosition: asStr(payload.employeePosition),
    employeeDepartment: asStr(payload.employeeDepartment),
    employeeUnitName: asStr(payload.employeeUnitName),
    plannedDate: asStr(payload.plannedDate),
    recordLink: asStr(payload.recordLink),
  }
}

function asBehalfEntryArr(
  value: unknown
): { name: string; position: string | null; department: string | null }[] {
  if (!Array.isArray(value)) return []

  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null

      const record = item as Record<string, unknown>
      const name = asStr(record.name)
      if (!name) return null

      return {
        name,
        position: asStr(record.position),
        department: asStr(record.department),
      }
    })
    .filter(
      (
        entry
      ): entry is {
        name: string
        position: string | null
        department: string | null
      } => entry !== null
    )
}

function toExitSignatureReminderPayload(payload: QueuePayload) {
  return {
    to: asStr(payload.to) ?? "",
    employeeName: asStr(payload.employeeName) ?? "",
    employeePosition: asStr(payload.employeePosition) ?? "",
    employeeDepartment: asStr(payload.employeeDepartment) ?? "",
    employeeUnitName: asStr(payload.employeeUnitName) ?? "",
    employmentEndDate: asStr(payload.employmentEndDate) ?? "",
    daysBeforeEnd: asNumber(payload.daysBeforeEnd) ?? 0,
    signUrl: asStr(payload.signUrl) ?? "",
    roleNote: asStr(payload.roleNote),
    pendingItems: asDisplayStrArr(payload.pendingItems),
    behalfName: asStr(payload.behalfName),
    behalfPosition: asStr(payload.behalfPosition),
    behalfDepartment: asStr(payload.behalfDepartment),
    behalfEntries: asBehalfEntryArr(payload.behalfEntries),
    isEmployee: Boolean(payload.isEmployee),
    isManager: Boolean(payload.isManager),
  }
}

function getProbationEventAuthor(job: MailQueue, payload: QueuePayload) {
  return {
    by:
      asStr(payload.createdBy) ??
      asStr(payload.by) ??
      job.createdBy ??
      "system-cron",
    byName:
      asStr(payload.createdByName) ??
      asStr(payload.byName) ??
      asStr(payload.sentByName) ??
      "Systémový cron",
    byEmail: asStr(payload.createdByEmail) ?? asStr(payload.byEmail),
  }
}

function getProbationSentAction(
  type: string
): ProbationEvaluationEventAction | null {
  if (type.includes("MISSING_SUPERVISOR")) {
    return "MISSING_SUPERVISOR"
  }

  if (type.includes("INVITE")) {
    return "INVITE_SENT"
  }

  if (type.includes("HR_NOT_COMPLETED")) {
    return "HR_REMINDER_SENT"
  }

  if (type.includes("UNLOCK_REMINDER")) {
    return "UNLOCK_REMINDER_SENT"
  }

  if (type.includes("REMINDER")) {
    return "REMINDER_SENT"
  }

  if (type.includes("HR_INFO")) {
    return "HR_INFO_SENT"
  }

  if (type.includes("COMPLETED")) {
    return "HR_INFO_SENT"
  }

  return null
}

function getProbationSentMessage(type: string, payload: QueuePayload) {
  const recipients = getRecipients(payload)
  const recipientText = recipients.length
    ? ` Příjemci: ${recipients.join(", ")}.`
    : ""

  if (type.includes("MISSING_SUPERVISOR")) {
    return `Upozornění na chybějícího vedoucího bylo odesláno z fronty.${recipientText}`
  }

  if (type.includes("INVITE")) {
    return `Pozvánka k vyplnění formuláře vyhodnocení zkušební doby byla odeslána z fronty.${recipientText}`
  }

  if (type.includes("HR_NOT_COMPLETED")) {
    return `Připomínka pro Personální oddělení, že vyhodnocení zkušební doby není vyplněné, byla odeslána z fronty.${recipientText}`
  }

  if (type.includes("UNLOCK_REMINDER")) {
    return `Připomínka, že formulář zůstává odemčený k úpravě, byla odeslána z fronty.${recipientText}`
  }

  if (type.includes("REMINDER")) {
    return `Připomínka k vyplnění formuláře vyhodnocení zkušební doby byla odeslána z fronty.${recipientText}`
  }

  if (type.includes("HR_INFO")) {
    return `Informace pro Personální oddělení k vyhodnocení zkušební doby byla odeslána z fronty.${recipientText}`
  }

  if (type.includes("COMPLETED")) {
    return `Informace o finálním vyplnění vyhodnocení zkušební doby byla odeslána z fronty.${recipientText}`
  }

  return `E-mail k vyhodnocení zkušební doby byl odeslán z fronty.${recipientText}`
}

async function addProbationQueueEvent(args: {
  job: MailQueue
  action: ProbationEvaluationEventAction
  message: string
  error?: string | null
}) {
  try {
    const payload = asPayload(args.job.payload)
    const requestId = getProbationRequestId(payload)

    if (!requestId) return

    const author = getProbationEventAuthor(args.job, payload)

    await prisma.$transaction(async (tx) => {
      await addProbationEvent(tx, {
        requestId,
        action: args.action,
        by: author.by,
        byName: author.byName,
        byEmail: author.byEmail,
        mailQueueId: args.job.id,
        message: args.message,
        meta: {
          source: "queue",
          queueType: String(args.job.type),
          recipients: getRecipients(payload),
          error: args.error ?? null,
        },
      })
    })
  } catch (err) {
    console.error("[MAIL QUEUE EVENT WRITE FAILED]", err)
  }
}

async function markHistory(
  mailQueueId: number,
  status: "SENT" | "FAILED",
  error?: string | null
) {
  await prisma.emailHistory
    .updateMany({
      where: { mailQueueId },
      data: {
        status,
        sentAt: status === "SENT" ? new Date() : undefined,
        error: error ?? null,
      },
    })
    .catch(() => {})
}

async function finishJob(job: MailQueue) {
  await prisma.mailQueue.update({
    where: { id: job.id },
    data: {
      status: "SENT",
      sentAt: new Date(),
      error: null,
    },
  })

  await markHistory(job.id, "SENT")

  const action = getProbationSentAction(String(job.type))

  if (!action) return

  await addProbationQueueEvent({
    job,
    action,
    message: getProbationSentMessage(String(job.type), asPayload(job.payload)),
  })
}

async function failJob(job: MailQueue, error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  const nextRetryCount = job.retryCount + 1
  const canRetry = nextRetryCount < job.maxRetries

  await prisma.mailQueue.update({
    where: { id: job.id },
    data: {
      status: canRetry ? "QUEUED" : "FAILED",
      retryCount: nextRetryCount,
      error: message,
      sendAt: canRetry
        ? new Date(Date.now() + Math.min(nextRetryCount * 5, 30) * 60 * 1000)
        : job.sendAt,
    },
  })

  if (!canRetry) {
    await markHistory(job.id, "FAILED", message)

    await addProbationQueueEvent({
      job,
      action: "EMAIL_FAILED",
      message: `E-mail k vyhodnocení zkušební doby se nepodařilo odeslat z fronty: ${message}`,
      error: message,
    })
  }

  return { canRetry }
}

async function processJob(job: MailQueue) {
  const payload = asPayload(job.payload)

  if (job.type === "NOTICE_WARNING") {
    if (asStr(payload.noticeKind) === "NEW_RECORD_MISSING_MANAGER") {
      await sendNewRecordMissingManagerEmail(
        toNewRecordMissingManagerPayload(payload)
      )
      return
    }

    await sendExitChecklistDueSoonReminderEmail(
      toExitChecklistReminderPayload(payload)
    )
    return
  }

  if (job.type === "NEW_RECORD_MANAGER_NOTICE") {
    if (asStr(payload.reason)) {
      await sendNewRecordManagerUpdateEmail(
        toNewRecordManagerUpdatePayload(payload)
      )
      return
    }

    await sendNewRecordManagerNoticeEmail(
      toNewRecordManagerNoticePayload(payload)
    )
    return
  }

  if (job.type === "OFFBOARDING_DEPARTURE_CONFIRMATION") {
    await sendOffboardingDepartureConfirmationEmail(
      toOffboardingDepartureConfirmationPayload(payload)
    )
    return
  }

  if (job.type === "EXIT_SIGNATURE_INVITE") {
    await sendExitChecklistSignatureReminderEmail(
      toExitSignatureReminderPayload(payload)
    )
    return
  }

  if (job.type === "SYSTEM_NOTIFICATION") {
    await sendSystemNotificationEmail(toSystemNotificationPayload(payload))
    return
  }

  await sendQueuedProbationEmail({
    type: job.type,
    payload: toProbationPayload(payload),
  })
}

export async function processMailQueueBatch(opts?: {
  batchSize?: number
}): Promise<{
  processed: number
  succeeded: number
  failed: number
  permanentlyFailed: number
}> {
  const batchSize = opts?.batchSize ?? 20
  const now = new Date()

  const jobs = await prisma.mailQueue.findMany({
    where: {
      status: "QUEUED",
      type: {
        in: PROBATION_MAIL_JOB_TYPES,
      },
      OR: [{ sendAt: null }, { sendAt: { lte: now } }],
    },
    orderBy: [{ priority: "asc" }, { id: "asc" }],
    take: batchSize,
  })

  let succeeded = 0
  let failed = 0
  let permanentlyFailed = 0
  let processed = 0

  for (const job of jobs) {
    const claim = await prisma.mailQueue.updateMany({
      where: {
        id: job.id,
        status: "QUEUED",
      },
      data: {
        status: "PROCESSING",
        error: null,
      },
    })

    if (claim.count === 0) continue

    processed++

    try {
      await processJob(job)
      await finishJob(job)
      succeeded++
    } catch (error) {
      const { canRetry } = await failJob(job, error)
      failed++
      if (!canRetry) permanentlyFailed++
    }
  }

  return {
    processed,
    succeeded,
    failed,
    permanentlyFailed,
  }
}
