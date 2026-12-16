import { NextRequest, NextResponse } from "next/server"
import { ChecklistResolution, Prisma } from "@prisma/client"

import type {
  ExitAssetItem,
  ExitChecklistData,
  ExitChecklistItem,
  ExitChecklistSignatures,
  ExitChecklistSignatureValue,
} from "@/types/exit-checklist"
import { EXIT_CHECKLIST_ROWS } from "@/config/exit-checklist-rows"

import { prisma } from "@/lib/db"
import {
  getHrRecipientsFromEnv,
  sendExitChecklistCompletedEmail,
  sendExitChecklistCompletedToEmployeeEmail,
  sendExitChecklistUnresolvedItemsEmail,
  sendHandoverKitt6Email,
  sendHandoverRecipientEmail,
} from "@/lib/email"
import {
  assetLabel,
  buildHeaderFromOff,
  collectUnresolvedExitChecklistItems,
  computeHandoverSupersededNotifications,
  ExitChecklistTransactionError,
  getBaselineRecord,
  getChecklistByPublicToken,
  handoverSummaryLabel,
  isLegacyExitChecklistShape,
  isPraha6OrKitt6,
  isRowAddedAfterLegacyShape,
  mapToExitChecklistData,
  preserveHandoverSendMetadata,
  resolutionLabel,
  resolveEditableField,
  sanitizeExitChecklistFilename,
  sanitizeHandoverForJson,
  sanitizeHrEditMarker,
  sanitizeIsoDate,
  sanitizeSignaturesForJson,
  sanitizeSignatureValueForJson,
  sanitizeText,
  toTriStateBoolean,
  trackSignatureChange,
  tryFetchExitChecklistPdfBuffer,
  withSerializableRetry,
  type ExitChecklistUnresolvedItem,
} from "@/lib/exit-checklist"
import { getExitChecklistCompletionState } from "@/lib/exit-checklist-completion"
import { logExitChecklistEvent } from "@/lib/exit-checklist-events"
import { isActiveSignatureRecipient } from "@/lib/exit-checklist-recipient-key"
import { resolveManagerNotificationEmails } from "@/lib/offboarding-cron-jobs"
import { canReadExitChecklist } from "@/lib/rbac"
import { getSession } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

function toResolution(value: ExitChecklistItem["resolved"]) {
  if (value === "YES") return ChecklistResolution.YES
  if (value === "NO") return ChecklistResolution.NO

  return ChecklistResolution.NOT_APPLICABLE
}

function getJsonRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}

  return value as Record<string, unknown>
}

function getAppBaseUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    ""
  ).replace(/\/$/, "")
}

function normalizeEmail(value?: string | null) {
  return sanitizeText(value).toLowerCase()
}

function canOverwriteSignature(
  existing: {
    signedByEmail: string | null
    signedAt: Date | null
  },
  currentUserEmail: string,
  canAdmin: boolean
) {
  if (!existing.signedAt) return true
  if (canAdmin) return true

  return (
    normalizeEmail(existing.signedByEmail) === normalizeEmail(currentUserEmail)
  )
}

function isSignatureValue(
  value: unknown
): value is ExitChecklistSignatureValue {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false

  const record = value as Record<string, unknown>

  return (
    "signedByName" in record ||
    "signedByEmail" in record ||
    "signedAt" in record
  )
}

function normalizeCurrentSignatureValue(
  value: unknown
): ExitChecklistSignatureValue {
  const record = getJsonRecord(value)

  return {
    signedByName: sanitizeText(record.signedByName) || null,
    signedByEmail: sanitizeText(record.signedByEmail) || null,
    signedAt: sanitizeText(record.signedAt) || null,
  }
}

function normalizeProtectedSignatureValue(
  incoming: ExitChecklistSignatureValue | undefined,
  existing: ExitChecklistSignatureValue,
  currentUserEmail: string,
  canAdmin: boolean
): ExitChecklistSignatureValue {
  if (!incoming) return existing

  const existingIsSigned = Boolean(existing.signedAt)

  const canTouch =
    !existingIsSigned ||
    canAdmin ||
    Boolean(
      existing.signedByEmail &&
        normalizeEmail(existing.signedByEmail) ===
          normalizeEmail(currentUserEmail)
    )

  if (!canTouch) return existing

  return {
    signedByName: sanitizeText(incoming.signedByName) || null,
    signedByEmail: sanitizeText(incoming.signedByEmail) || null,
    signedAt: sanitizeText(incoming.signedAt) || null,
  }
}

function getCurrentSignatures(currentHeader: Record<string, unknown>) {
  const currentSignaturesRaw = getJsonRecord(currentHeader.signatures)

  return {
    employee: normalizeCurrentSignatureValue(currentSignaturesRaw.employee),
    manager: normalizeCurrentSignatureValue(currentSignaturesRaw.manager),
    issuer: normalizeCurrentSignatureValue(currentSignaturesRaw.issuer),
    issuedDate: sanitizeIsoDate(currentSignaturesRaw.issuedDate),
    managerEmail: sanitizeText(currentSignaturesRaw.managerEmail) || null,
  } satisfies ExitChecklistSignatures
}

function buildNextSignatures(args: {
  incoming: ExitChecklistSignatures
  current: ExitChecklistSignatures
  currentUserEmail: string
  canAdmin: boolean
}): ExitChecklistSignatures {
  return {
    employee: normalizeProtectedSignatureValue(
      args.incoming.employee,
      args.current.employee,
      args.currentUserEmail,
      args.canAdmin
    ),
    manager: normalizeProtectedSignatureValue(
      args.incoming.manager,
      args.current.manager,
      args.currentUserEmail,
      args.canAdmin
    ),
    issuer: normalizeProtectedSignatureValue(
      args.incoming.issuer,
      args.current.issuer,
      args.currentUserEmail,
      args.canAdmin
    ),
    issuedDate: sanitizeIsoDate(
      args.incoming.issuedDate || args.current.issuedDate
    ),
    managerEmail: args.current.managerEmail ?? null,
  }
}

function buildNextHandoverManagerSignature(args: {
  incoming: unknown
  currentHeader: Record<string, unknown>
  currentUserEmail: string
  canAdmin: boolean
}) {
  const current = normalizeCurrentSignatureValue(
    args.currentHeader.handoverManagerSignature
  )

  const incoming = isSignatureValue(args.incoming) ? args.incoming : undefined

  return normalizeProtectedSignatureValue(
    incoming,
    current,
    args.currentUserEmail,
    args.canAdmin
  )
}

function getExistingCompletionMetadata(
  currentHeader: Record<string, unknown>
): Prisma.InputJsonObject {
  return {
    completedAt: sanitizeText(currentHeader.completedAt) || null,
    completedNotificationSentAt:
      sanitizeText(currentHeader.completedNotificationSentAt) || null,
    completedNotificationSentByName:
      sanitizeText(currentHeader.completedNotificationSentByName) || null,
    completedNotificationSentByEmail:
      sanitizeText(currentHeader.completedNotificationSentByEmail) || null,
    completedNotificationSentTo:
      sanitizeText(currentHeader.completedNotificationSentTo) || null,
  }
}

function getExistingSignatureRecipientsMetadata(
  currentHeader: Record<string, unknown>
): Prisma.InputJsonObject {
  return {
    signatureRecipients: Array.isArray(currentHeader.signatureRecipients)
      ? (currentHeader.signatureRecipients as Prisma.InputJsonValue)
      : [],
    signatureRecipientsSentAt:
      sanitizeText(currentHeader.signatureRecipientsSentAt) || null,
    signatureRecipientsSentByName:
      sanitizeText(currentHeader.signatureRecipientsSentByName) || null,
    signatureRecipientsSentByEmail:
      sanitizeText(currentHeader.signatureRecipientsSentByEmail) || null,
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { token: string } }
) {
  const session = await getSession()
  const user = session?.user

  if (!user?.email || !isPraha6OrKitt6(user.email)) {
    return NextResponse.json(
      { status: "error", message: "Nemáte oprávnění k této stránce." },
      { status: 403 }
    )
  }

  if (!canReadExitChecklist(user.role ?? "USER")) {
    return NextResponse.json(
      { status: "error", message: "Nemáte oprávnění číst výstupní list." },
      { status: 403 }
    )
  }

  const checklist = await getChecklistByPublicToken(params.token)

  if (!checklist) {
    return NextResponse.json(
      { status: "error", message: "Výstupní list nebyl nalezen." },
      { status: 404 }
    )
  }

  const data = mapToExitChecklistData(checklist.offboarding, checklist)

  return NextResponse.json({
    status: "success",
    data,
    completion: getExitChecklistCompletionState(data),
  })
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  const session = await getSession()
  const user = session?.user

  if (!user?.email || !isPraha6OrKitt6(user.email)) {
    return NextResponse.json(
      { status: "error", message: "Nemáte oprávnění k této stránce." },
      { status: 403 }
    )
  }

  const checklist = await getChecklistByPublicToken(params.token)

  if (!checklist) {
    return NextResponse.json(
      { status: "error", message: "Výstupní list nebyl nalezen." },
      { status: 404 }
    )
  }

  if (checklist.lockedAt) {
    return NextResponse.json(
      {
        status: "error",
        message:
          "Výstupní list je uzamčený. Změny už nelze uložit; je možné pouze zobrazit nebo vygenerovat PDF.",
      },
      { status: 423 }
    )
  }

  // Ve veřejné verzi se neřeší interní role (ADMIN/HR/IT) - o právu upravovat
  // a podepisovat rozhoduje výhradně seznam pozvaných příjemců podpisu
  // uložený u tohoto konkrétního výstupního listu.
  const canAdmin = false
  const normalizedCurrentUserEmail = normalizeEmail(user.email)
  const headerForAccess = getJsonRecord(checklist.header)
  const rawRecipients = Array.isArray(headerForAccess.signatureRecipients)
    ? headerForAccess.signatureRecipients
    : []
  const validRecipients = rawRecipients.filter(
    (recipient): recipient is { email: string; revokedAt?: string } =>
      Boolean(
        recipient &&
          typeof recipient === "object" &&
          typeof (recipient as { email?: unknown }).email === "string"
      )
  )
  const canSign = isActiveSignatureRecipient(
    normalizedCurrentUserEmail,
    validRecipients
  )
  const canEditContent = canSign

  if (!canSign) {
    return NextResponse.json(
      {
        status: "error",
        message:
          "Nemáte oprávnění podepisovat tento výstupní list. Pokud jste byli k podpisu pozváni, kontaktujte Personální oddělení.",
      },
      { status: 403 }
    )
  }

  const body = await req.json().catch(() => null)

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { status: "error", message: "Chybí tělo požadavku." },
      { status: 400 }
    )
  }

  const bodyRecord = body as Record<string, unknown>
  const { baseline, provided: baselineProvided } = getBaselineRecord(bodyRecord)

  const items = (
    Array.isArray(bodyRecord.items) ? bodyRecord.items : []
  ) as ExitChecklistItem[]

  const assets = (
    Array.isArray(bodyRecord.assets) ? bodyRecord.assets : []
  ) as ExitAssetItem[]

  const checklistId = checklist.id

  type TxOutcome = {
    updatedChecklist: NonNullable<
      Awaited<ReturnType<typeof getChecklistByPublicToken>>
    >
    header: ReturnType<typeof buildHeaderFromOff>
    managerName: string | null
    managerPosition: string | null
    managerDepartment: string | null
    currentHeader: Record<string, unknown>
    currentHandover: unknown
    updatedHeader: Prisma.InputJsonObject
    handoverKitt6Cancellation: { email: string; target: string | null } | null
    handoverRecipientCancellations: { email: string; name: string }[]
    resolutionChanges: string[]
    unresolvedItems: ExitChecklistUnresolvedItem[]
    unresolvedChanged: boolean
    assetsAddedLabels: string[]
    assetsUpdatedLabels: string[]
    assetsRemovedLabels: string[]
    signedLabels: string[]
    clearedLabels: string[]
    conflictOfInterestChanged: boolean
    conflictOfInterest: boolean | null
    handoverChanged: boolean
    nextHandoverSummary: string
  }

  let txOutcome: TxOutcome

  try {
    txOutcome = await withSerializableRetry<TxOutcome>(async (tx) => {
      const checklist = await tx.exitChecklist.findUnique({
        where: { id: checklistId },
        include: {
          items: true,
          assets: true,
          offboarding: true,
        },
      })

      if (!checklist) {
        throw new ExitChecklistTransactionError("NOT_FOUND")
      }

      if (checklist.lockedAt) {
        throw new ExitChecklistTransactionError("LOCKED")
      }

      const currentHeader = getJsonRecord(checklist.header)
      const currentHandover = currentHeader.handover
      const currentSignatures = getCurrentSignatures(currentHeader)

      const normalizedCurrentUserEmail = normalizeEmail(user.email)
      const userEmail = user.email as string

      const assetsLockedForUser =
        !canAdmin &&
        Boolean(currentSignatures.issuer.signedAt) &&
        normalizeEmail(currentSignatures.issuer.signedByEmail) !==
          normalizedCurrentUserEmail

      const noAssets = resolveEditableField({
        canEdit: canEditContent && !assetsLockedForUser,
        bodyValue: bodyRecord.noAssets,
        baselineValue: baseline.noAssets,
        baselineProvided,
        currentValue: Boolean(currentHeader.noAssets),
        sanitizer: Boolean,
      })

      const incomingSignatures = getJsonRecord(
        bodyRecord.signatures
      ) as unknown as ExitChecklistSignatures

      const nextSignatures = buildNextSignatures({
        incoming: incomingSignatures,
        current: currentSignatures,
        currentUserEmail: userEmail,
        canAdmin,
      })

      const nextHandoverManagerSignature = buildNextHandoverManagerSignature({
        incoming: bodyRecord.handoverManagerSignature,
        currentHeader,
        currentUserEmail: userEmail,
        canAdmin,
      })

      const signedLabels: string[] = []
      const clearedLabels: string[] = []

      const currentHandoverManagerSignature = normalizeCurrentSignatureValue(
        currentHeader.handoverManagerSignature
      )

      const handoverLockedForUser =
        !canAdmin &&
        Boolean(currentHandoverManagerSignature.signedAt) &&
        normalizeEmail(currentHandoverManagerSignature.signedByEmail) !==
          normalizedCurrentUserEmail

      trackSignatureChange(
        "Podpis zaměstnance",
        currentSignatures.employee,
        nextSignatures.employee,
        signedLabels,
        clearedLabels
      )
      trackSignatureChange(
        "Podpis vedoucího odboru",
        currentSignatures.manager,
        nextSignatures.manager,
        signedLabels,
        clearedLabels
      )
      trackSignatureChange(
        "Podpis Odboru služeb",
        currentSignatures.issuer,
        nextSignatures.issuer,
        signedLabels,
        clearedLabels
      )
      trackSignatureChange(
        "Podpis k předávané agendě",
        currentHandoverManagerSignature,
        nextHandoverManagerSignature,
        signedLabels,
        clearedLabels
      )

      const existingConflictOfInterest = toTriStateBoolean(
        currentHeader.conflictOfInterest
      )

      const conflictOfInterest = resolveEditableField({
        canEdit: canAdmin,
        bodyValue: bodyRecord.conflictOfInterest,
        baselineValue: baseline.conflictOfInterest,
        baselineProvided,
        currentValue: existingConflictOfInterest,
        sanitizer: toTriStateBoolean,
      })

      const conflictOfInterestChanged =
        existingConflictOfInterest !== conflictOfInterest

      const handoverCanEdit = canEditContent && !handoverLockedForUser
      const sanitizedIncomingHandover = sanitizeHandoverForJson(
        bodyRecord.handover
      )
      const sanitizedCurrentHandover = sanitizeHandoverForJson(currentHandover)

      const handoverChangedByClient =
        handoverCanEdit &&
        sanitizedIncomingHandover !== null &&
        (!baselineProvided ||
          JSON.stringify(sanitizedIncomingHandover) !==
            JSON.stringify(sanitizeHandoverForJson(baseline.handover)))

      const incomingHandover = handoverChangedByClient
        ? sanitizedIncomingHandover
        : sanitizedCurrentHandover

      const handover = preserveHandoverSendMetadata(
        incomingHandover,
        currentHandover
      )

      let finalHandover = handover
      let handoverKitt6Cancellation: {
        email: string
        target: string | null
      } | null = null
      let handoverRecipientCancellations: {
        email: string
        name: string
      }[] = []

      if (handover && Boolean(nextHandoverManagerSignature?.signedAt)) {
        const superseded = computeHandoverSupersededNotifications(
          currentHandover,
          handover
        )
        finalHandover = superseded.handover
        handoverKitt6Cancellation = superseded.kitt6
        handoverRecipientCancellations = superseded.recipients
      }

      const previousHandoverSummary = handoverSummaryLabel(currentHandover)
      const nextHandoverSummary = handoverSummaryLabel(handover)
      const handoverChanged = previousHandoverSummary !== nextHandoverSummary

      const resolutionChanges: string[] = []
      const unresolvedItems: ExitChecklistUnresolvedItem[] = []
      let unresolvedChanged = false

      const isLegacyShape = isLegacyExitChecklistShape(
        checklist.items,
        currentHeader
      )

      for (let index = 0; index < EXIT_CHECKLIST_ROWS.length; index++) {
        const rowDef = EXIT_CHECKLIST_ROWS[index]
        const incoming = items.find((item) => item.key === rowDef.key)
        const existing = checklist.items.find((item) => item.key === rowDef.key)

        if (
          !existing &&
          isLegacyShape &&
          isRowAddedAfterLegacyShape(rowDef.key)
        )
          continue

        const canTouchRow = canOverwriteSignature(
          {
            signedByEmail: existing?.signedByEmail ?? null,
            signedAt: existing?.signedAt ?? null,
          },
          userEmail,
          canAdmin
        )

        const isInactiveLawInfo =
          rowDef.key === "lawInfo" && !conflictOfInterest

        const resolution = isInactiveLawInfo
          ? ChecklistResolution.NOT_APPLICABLE
          : incoming && canTouchRow
            ? toResolution(incoming.resolved)
            : (existing?.resolution ?? ChecklistResolution.NOT_APPLICABLE)

        const signedByNameCandidate = isInactiveLawInfo
          ? null
          : incoming && canTouchRow
            ? sanitizeText(incoming.signedByName) || null
            : (existing?.signedByName ?? null)

        const signedByEmailCandidate = isInactiveLawInfo
          ? null
          : incoming && canTouchRow
            ? sanitizeText(incoming.signedByEmail) || null
            : (existing?.signedByEmail ?? null)

        const signedAtCandidate = isInactiveLawInfo
          ? null
          : incoming && canTouchRow
            ? incoming.signedAt
              ? new Date(incoming.signedAt)
              : null
            : (existing?.signedAt ?? null)

        const note = isInactiveLawInfo
          ? null
          : incoming && canTouchRow
            ? sanitizeText(incoming.note) || null
            : (existing?.note ?? null)

        const blockedForMissingNote =
          resolution === ChecklistResolution.NO && !note

        const signedAt = blockedForMissingNote ? null : signedAtCandidate
        const signedByName = blockedForMissingNote
          ? null
          : signedByNameCandidate
        const signedByEmail = blockedForMissingNote
          ? null
          : signedByEmailCandidate

        if (
          existing &&
          existing.resolution !== resolution &&
          !isInactiveLawInfo
        ) {
          resolutionChanges.push(
            `${rowDef.obligation}: ${resolutionLabel(resolution)}`
          )
        }

        if (resolution === ChecklistResolution.NO) {
          unresolvedItems.push({
            label: rowDef.obligation,
            organization: rowDef.organization,
            note,
            signedByName,
            signedByEmail,
            signedAt: signedAt ? signedAt.toISOString() : null,
            additionalNote: null,
            additionallyResolvedAt: null,
            additionallyResolvedByName: null,
          })

          if (
            existing?.resolution !== ChecklistResolution.NO ||
            (existing?.note ?? null) !== note
          ) {
            unresolvedChanged = true
          }
        }

        trackSignatureChange(
          rowDef.obligation,
          existing
            ? {
                signedAt: existing.signedAt,
                signedByEmail: existing.signedByEmail,
              }
            : null,
          { signedAt, signedByEmail },
          signedLabels,
          clearedLabels
        )

        if (existing) {
          await tx.exitChecklistItem.update({
            where: { id: existing.id },
            data: {
              ...(existing.signedAt
                ? {}
                : {
                    department: rowDef.organization,
                    label: rowDef.obligation,
                  }),
              order: index,
              resolution,
              note,
              signedByName,
              signedByEmail,
              signedAt,
            },
          })
        } else {
          await tx.exitChecklistItem.create({
            data: {
              checklistId: checklist.id,
              key: rowDef.key,
              department: rowDef.organization,
              label: rowDef.obligation,
              order: index,
              resolution,
              note,
              signedByName,
              signedByEmail,
              signedAt,
            },
          })
        }
      }

      const assetsAddedLabels: string[] = []
      const assetsUpdatedLabels: string[] = []
      const assetsRemovedLabels: string[] = []

      if (canEditContent && !assetsLockedForUser) {
        const currentUserId = user.id ?? null

        const existingAssets = await tx.exitChecklistAsset.findMany({
          where: {
            checklistId: checklist.id,
          },
        })

        const existingById = new Map(
          existingAssets.map((asset) => [asset.id, asset])
        )

        const seenExistingIds = new Set<number>()

        for (const asset of assets) {
          const subject = sanitizeText(asset.subject)
          const inventoryNumber = sanitizeText(asset.inventoryNumber) || null

          if (!subject && !inventoryNumber) continue

          const numericId = Number(asset.id)

          if (!Number.isNaN(numericId)) {
            const existing = existingById.get(numericId)

            if (!existing) continue

            seenExistingIds.add(numericId)

            const canTouchAsset =
              canAdmin || existing.createdById === currentUserId

            if (!canTouchAsset) continue

            if (
              existing.subject !== subject ||
              existing.inventoryNumber !== inventoryNumber
            ) {
              assetsUpdatedLabels.push(assetLabel(subject, inventoryNumber))
            }

            await tx.exitChecklistAsset.update({
              where: {
                id: numericId,
              },
              data: {
                subject,
                inventoryNumber,
              },
            })

            continue
          }

          await tx.exitChecklistAsset.create({
            data: {
              checklistId: checklist.id,
              subject,
              inventoryNumber,
              createdById: currentUserId,
            },
          })
          assetsAddedLabels.push(assetLabel(subject, inventoryNumber))
        }

        const deletableAssets = existingAssets.filter(
          (asset) =>
            !seenExistingIds.has(asset.id) &&
            (canAdmin || asset.createdById === currentUserId)
        )

        if (deletableAssets.length > 0) {
          await tx.exitChecklistAsset.deleteMany({
            where: {
              id: {
                in: deletableAssets.map((asset) => asset.id),
              },
            },
          })

          for (const asset of deletableAssets) {
            assetsRemovedLabels.push(
              assetLabel(asset.subject, asset.inventoryNumber)
            )
          }
        }
      }

      const header = buildHeaderFromOff(checklist.offboarding)
      const existingCompletionMetadata =
        getExistingCompletionMetadata(currentHeader)

      const sanitizeTextOrNull = (value: unknown) => sanitizeText(value) || null

      const managerEmail = resolveEditableField({
        canEdit: canAdmin,
        bodyValue: bodyRecord.managerEmail,
        baselineValue: baseline.managerEmail,
        baselineProvided,
        currentValue: sanitizeTextOrNull(currentHeader.managerEmail),
        sanitizer: sanitizeTextOrNull,
      })

      const managerName = resolveEditableField({
        canEdit: canAdmin,
        bodyValue: bodyRecord.managerName,
        baselineValue: baseline.managerName,
        baselineProvided,
        currentValue: sanitizeTextOrNull(currentHeader.managerName),
        sanitizer: sanitizeTextOrNull,
      })

      const managerPosition = resolveEditableField({
        canEdit: canAdmin,
        bodyValue: bodyRecord.managerPosition,
        baselineValue: baseline.managerPosition,
        baselineProvided,
        currentValue: sanitizeTextOrNull(currentHeader.managerPosition),
        sanitizer: sanitizeTextOrNull,
      })

      const managerDepartment = resolveEditableField({
        canEdit: canAdmin,
        bodyValue: bodyRecord.managerDepartment,
        baselineValue: baseline.managerDepartment,
        baselineProvided,
        currentValue: sanitizeTextOrNull(currentHeader.managerDepartment),
        sanitizer: sanitizeTextOrNull,
      })

      const assetsEditedByHR = resolveEditableField({
        canEdit: canAdmin,
        bodyValue: bodyRecord.assetsEditedByHR,
        baselineValue: baseline.assetsEditedByHR,
        baselineProvided,
        currentValue: sanitizeHrEditMarker(currentHeader.assetsEditedByHR),
        sanitizer: sanitizeHrEditMarker,
      })

      const handoverEditedByHR = resolveEditableField({
        canEdit: canAdmin,
        bodyValue: bodyRecord.handoverEditedByHR,
        baselineValue: baseline.handoverEditedByHR,
        baselineProvided,
        currentValue: sanitizeHrEditMarker(currentHeader.handoverEditedByHR),
        sanitizer: sanitizeHrEditMarker,
      })

      const updatedHeaderFields: Prisma.InputJsonObject = {
        employeeName: header.employeeName,
        personalNumber: header.personalNumber,
        department: header.department,
        unitName: header.unitName,
        employmentEndDate: header.employmentEndDate,
        managerEmail,
        managerName,
        managerPosition,
        managerDepartment,
        conflictOfInterest,
        noAssets,
        handoverManagerSignature: sanitizeSignatureValueForJson(
          nextHandoverManagerSignature
        ),
        assetsEditedByHR,
        handoverEditedByHR,
        handover: finalHandover,
        signatures: sanitizeSignaturesForJson(nextSignatures),
        ...existingCompletionMetadata,
        ...getExistingSignatureRecipientsMetadata(currentHeader),
        sectionBResponsible: currentHeader.sectionBResponsible ?? null,
        kitt6OptionContact: currentHeader.kitt6OptionContact ?? null,
      }

      const retiredHeaderFields = Object.fromEntries(
        Object.entries(currentHeader).filter(
          ([key]) => !(key in updatedHeaderFields)
        )
      ) as Prisma.InputJsonObject

      const updatedHeader: Prisma.InputJsonObject = {
        ...retiredHeaderFields,
        ...updatedHeaderFields,
      }

      const updatedChecklist = await tx.exitChecklist.update({
        where: {
          id: checklist.id,
        },
        data: {
          header: updatedHeader,
        },
        include: {
          items: true,
          assets: true,
          offboarding: true,
        },
      })

      return {
        updatedChecklist,
        header,
        managerName,
        managerPosition,
        managerDepartment,
        currentHeader,
        currentHandover,
        updatedHeader,
        handoverKitt6Cancellation,
        handoverRecipientCancellations,
        resolutionChanges,
        unresolvedItems,
        unresolvedChanged,
        assetsAddedLabels,
        assetsUpdatedLabels,
        assetsRemovedLabels,
        signedLabels,
        clearedLabels,
        conflictOfInterestChanged,
        conflictOfInterest,
        handoverChanged,
        nextHandoverSummary,
      }
    })
  } catch (txError) {
    if (txError instanceof ExitChecklistTransactionError) {
      if (txError.code === "LOCKED") {
        return NextResponse.json(
          {
            status: "error",
            message:
              "Výstupní list je uzamčený. Změny už nelze uložit; je možné pouze zobrazit nebo vygenerovat PDF.",
          },
          { status: 423 }
        )
      }

      return NextResponse.json(
        { status: "error", message: "Výstupní list nebyl nalezen." },
        { status: 404 }
      )
    }

    console.error("[EXIT-CHECKLIST PUBLIC PUT] Error:", txError)

    return NextResponse.json(
      {
        status: "error",
        message: "Chyba při ukládání výstupního listu.",
        error: txError instanceof Error ? txError.message : String(txError),
      },
      { status: 500 }
    )
  }

  const {
    updatedChecklist,
    header,
    managerName,
    managerPosition,
    managerDepartment,
    currentHeader,
    currentHandover,
    updatedHeader,
    handoverKitt6Cancellation,
    handoverRecipientCancellations,
    resolutionChanges,
    unresolvedItems,
    unresolvedChanged,
    assetsAddedLabels,
    assetsUpdatedLabels,
    assetsRemovedLabels,
    signedLabels,
    clearedLabels,
    conflictOfInterestChanged,
    conflictOfInterest,
    handoverChanged,
    nextHandoverSummary,
  } = txOutcome

  try {
    if (
      handoverKitt6Cancellation ||
      handoverRecipientCancellations.length > 0
    ) {
      const handoverEmployeeDepartment = [header.department, header.unitName]
        .filter(Boolean)
        .join(" – ")
      const handoverEmploymentEndDate = header.employmentEndDate
        ? new Date(header.employmentEndDate).toLocaleDateString("cs-CZ")
        : ""
      const previousOption3Reason = sanitizeText(
        getJsonRecord(currentHandover).option3Reason
      )

      if (handoverKitt6Cancellation) {
        try {
          await sendHandoverKitt6Email({
            to: handoverKitt6Cancellation.email,
            employeeName: header.employeeName,
            employeePosition: header.positionName ?? "",
            employeeDepartment: handoverEmployeeDepartment,
            employmentEndDate: handoverEmploymentEndDate,
            managerName,
            managerPosition,
            managerDepartment,
            cancelled: true,
          })
        } catch (error) {
          console.error(
            "[EXIT-CHECKLIST PUBLIC PUT] Zrušení předání na KITT6 se nepodařilo oznámit:",
            error
          )
        }
      }

      for (const recipient of handoverRecipientCancellations) {
        try {
          await sendHandoverRecipientEmail({
            to: recipient.email,
            employeeName: header.employeeName,
            employeePosition: header.positionName ?? "",
            employeeDepartment: handoverEmployeeDepartment,
            employmentEndDate: handoverEmploymentEndDate,
            option3Reason: previousOption3Reason || null,
            managerName,
            managerPosition,
            managerDepartment,
            cancelled: true,
          })
        } catch (error) {
          console.error(
            "[EXIT-CHECKLIST PUBLIC PUT] Zrušení odpovědnosti za agendu se nepodařilo oznámit:",
            error
          )
        }
      }
    }

    const actorInfo = {
      by: user.id ?? null,
      byName: user.name ?? user.email ?? null,
      byEmail: user.email ?? null,
    }

    const headerChanges: string[] = []

    if (conflictOfInterestChanged) {
      headerChanges.push(
        `Střet zájmů: ${
          conflictOfInterest === true
            ? "ano"
            : conflictOfInterest === false
              ? "ne"
              : "nerozhodnuto"
        }`
      )
    }

    if (handoverChanged) {
      headerChanges.push(`Předávaná agenda: ${nextHandoverSummary}`)
    }

    const summaryParts: string[] = []

    if (resolutionChanges.length > 0) {
      summaryParts.push(`Vyplněno: ${resolutionChanges.join("; ")}.`)
    }

    if (headerChanges.length > 0) {
      summaryParts.push(`${headerChanges.join("; ")}.`)
    }

    await logExitChecklistEvent({
      checklistId: checklist.id,
      action: "UPDATED",
      ...actorInfo,
      message:
        summaryParts.length > 0
          ? summaryParts.join(" ")
          : "Výstupní list byl uložen (bez věcné změny položek nebo hlavičky).",
    })

    if (assetsAddedLabels.length > 0) {
      await logExitChecklistEvent({
        checklistId: checklist.id,
        action: "ASSET_ADDED",
        ...actorInfo,
        message: `Přidáno k vrácení: ${assetsAddedLabels.join(", ")}.`,
      })
    }

    if (assetsUpdatedLabels.length > 0) {
      await logExitChecklistEvent({
        checklistId: checklist.id,
        action: "ASSET_UPDATED",
        ...actorInfo,
        message: `Upraveno k vrácení: ${assetsUpdatedLabels.join(", ")}.`,
      })
    }

    if (signedLabels.length > 0) {
      await logExitChecklistEvent({
        checklistId: checklist.id,
        action: "ITEM_SIGNED",
        ...actorInfo,
        message: `Elektronicky podepsáno: ${signedLabels.join(", ")}.`,
      })
    }

    if (clearedLabels.length > 0) {
      await logExitChecklistEvent({
        checklistId: checklist.id,
        action: "ITEM_SIGNATURE_CLEARED",
        ...actorInfo,
        message: `Zrušen elektronický podpis: ${clearedLabels.join(", ")}.`,
      })
    }

    if (assetsRemovedLabels.length > 0) {
      await logExitChecklistEvent({
        checklistId: checklist.id,
        action: "ASSET_REMOVED",
        ...actorInfo,
        message: `Odebráno z vrácení: ${assetsRemovedLabels.join(", ")}.`,
      })
    }

    let data: ExitChecklistData = mapToExitChecklistData(
      updatedChecklist.offboarding,
      updatedChecklist
    )

    const completion = getExitChecklistCompletionState(data)

    const alreadyNotified = Boolean(
      sanitizeText(currentHeader.completedNotificationSentAt)
    )

    if (completion.isComplete && !alreadyNotified) {
      const hrRecipients = Array.from(new Set(getHrRecipientsFromEnv()))
      const hrRecipientsSet = new Set(hrRecipients)
      const everyoneElseRecipients = Array.from(
        new Set([
          ...resolveManagerNotificationEmails(data),
          ...(data.spisovkaContacts ?? [])
            .map((contact) => contact.email)
            .filter(Boolean),
        ])
      ).filter((email) => !hrRecipientsSet.has(email))
      const baseUrl = getAppBaseUrl()

      if (
        (hrRecipients.length > 0 || everyoneElseRecipients.length > 0) &&
        baseUrl
      ) {
        try {
          const pdfBuffer = await tryFetchExitChecklistPdfBuffer({
            cookie: req.headers.get("cookie") ?? "",
            baseUrl,
            offboardingId: checklist.offboardingId,
          })

          const completionUnresolvedItems =
            collectUnresolvedExitChecklistItems(data)

          const employeeEmail =
            updatedChecklist.offboarding.userEmail?.trim() || null
          let employeeNotified = false

          const completionEmployeePosition =
            updatedChecklist.offboarding.positionName ?? ""
          const completionEmployeeDepartment = data.department
          const completionEmployeeUnitName = data.unitName
          const completionEmploymentEndDate =
            updatedChecklist.offboarding.actualEnd ??
            updatedChecklist.offboarding.plannedEnd ??
            data.employmentEndDate

          const completionPdfFilename = pdfBuffer
            ? `Vystupni-list-${sanitizeExitChecklistFilename(data.employeeName || String(checklist.offboardingId))}.pdf`
            : null

          if (employeeEmail) {
            try {
              await sendExitChecklistCompletedToEmployeeEmail({
                to: employeeEmail,
                employeeName: data.employeeName,
                employeePosition: completionEmployeePosition,
                employeeDepartment: completionEmployeeDepartment,
                employeeUnitName: completionEmployeeUnitName,
                employmentEndDate: completionEmploymentEndDate,
                pdfBuffer,
                pdfFilename: completionPdfFilename,
                unresolvedItems: completionUnresolvedItems,
              })
              employeeNotified = true
            } catch (employeeEmailError) {
              console.warn(
                "[EXIT-CHECKLIST PUBLIC PUT] Informační e-mail zaměstnanci se nepodařilo odeslat:",
                employeeEmailError
              )
            }
          }

          if (hrRecipients.length > 0) {
            await sendExitChecklistCompletedEmail({
              to: hrRecipients,
              audience: "hr",
              employeeName: data.employeeName,
              employeePosition: completionEmployeePosition,
              employeeDepartment: completionEmployeeDepartment,
              employeeUnitName: completionEmployeeUnitName,
              employmentEndDate: completionEmploymentEndDate,
              completedByName: user.name ?? user.email ?? null,
              checklistUrl: `${baseUrl}/odchody/${checklist.offboardingId}/vystupni-list`,
              pdfBuffer,
              pdfFilename: completionPdfFilename,
              employeeNotified,
              unresolvedItems: completionUnresolvedItems,
            })
          }

          if (everyoneElseRecipients.length > 0) {
            await sendExitChecklistCompletedEmail({
              to: everyoneElseRecipients,
              audience: "info",
              employeeName: data.employeeName,
              employeePosition: completionEmployeePosition,
              employeeDepartment: completionEmployeeDepartment,
              employeeUnitName: completionEmployeeUnitName,
              employmentEndDate: completionEmploymentEndDate,
              completedByName: user.name ?? user.email ?? null,
              checklistUrl: `${baseUrl}/odchody/${checklist.offboardingId}/vystupni-list`,
              pdfBuffer,
              pdfFilename: completionPdfFilename,
              employeeNotified,
              unresolvedItems: completionUnresolvedItems,
            })
          }

          const completedAt = new Date().toISOString()

          const headerWithCompletedNotification: Prisma.InputJsonObject = {
            ...updatedHeader,
            completedAt,
            completedNotificationSentAt: completedAt,
            completedNotificationSentByName: user.name ?? user.email ?? null,
            completedNotificationSentByEmail: user.email ?? null,
            completedNotificationSentTo: [
              ...hrRecipients,
              ...everyoneElseRecipients,
            ].join(", "),
          }

          const completedChecklist = await prisma.exitChecklist.update({
            where: {
              id: checklist.id,
            },
            data: {
              header: headerWithCompletedNotification,
            },
            include: {
              items: true,
              assets: true,
              offboarding: true,
            },
          })

          data = mapToExitChecklistData(
            completedChecklist.offboarding,
            completedChecklist
          )
        } catch (emailError) {
          console.warn(
            "[EXIT-CHECKLIST PUBLIC PUT] Výstupní list je dokončený, ale HR e-mail se nepodařilo odeslat:",
            emailError
          )
        }
      }
    }

    if (unresolvedChanged && unresolvedItems.length > 0) {
      const unresolvedRecipients = Array.from(
        new Set([
          ...getHrRecipientsFromEnv(),
          ...(data.employeeEmail ? [data.employeeEmail] : []),
        ])
      )
      const baseUrl = getAppBaseUrl()

      if (unresolvedRecipients.length > 0) {
        try {
          const unresolvedEndDate =
            updatedChecklist.offboarding.actualEnd ??
            updatedChecklist.offboarding.plannedEnd
          await sendExitChecklistUnresolvedItemsEmail({
            to: unresolvedRecipients,
            employeeName: data.employeeName,
            employeePosition: updatedChecklist.offboarding.positionName ?? "",
            employeeDepartment: [data.department, data.unitName]
              .filter(Boolean)
              .join(" – "),
            employmentEndDate: unresolvedEndDate
              ? new Date(unresolvedEndDate).toLocaleDateString("cs-CZ")
              : sanitizeText(data.employmentEndDate),
            items: unresolvedItems,
            checklistUrl: baseUrl
              ? `${baseUrl}/odchody/${checklist.offboardingId}/vystupni-list`
              : null,
          })
        } catch (emailError) {
          console.warn(
            "[EXIT-CHECKLIST PUBLIC PUT] Souhrn nevyrovnaných položek se nepodařilo odeslat:",
            emailError
          )
        }
      }
    }

    return NextResponse.json({
      status: "success",
      data,
      completion,
    })
  } catch (error) {
    console.error("[EXIT-CHECKLIST PUBLIC PUT] Error:", error)

    return NextResponse.json(
      {
        status: "error",
        message: "Chyba při ukládání výstupního listu.",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
