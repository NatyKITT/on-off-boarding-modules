import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { Prisma } from "@prisma/client"
import { z, ZodError } from "zod"

import { prisma } from "@/lib/db"
import {
  ONBOARDING_TYPES,
  summarizeEmploymentDocumentsStatus,
} from "@/lib/employment-documents"
import {
  buildLinkedEmployeeChangeInfos,
  buildLinkedOffboardingInfo,
  normalizePersonalNumber,
  pickMostRelevantOffboarding,
} from "@/lib/employment-linking"
import { findLatestManagerNoticeInfoBulk } from "@/lib/new-record-manager-watch"
import {
  normalizePersonSnapshot,
  toMentorFields,
  toSupervisorFields,
} from "@/lib/person-snapshot"
import { canReadOnboarding, canWriteOnboarding } from "@/lib/rbac"
import {
  resolveMentorPosition,
  resolveSupervisorPositionByPositionNum,
} from "@/lib/supervisor-snapshot-sync"
import { resolveSupervisorFromPositionNum } from "@/lib/systemizace-superior"

export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

const emptyToUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v

const probationExtensionTypeSchema = z.enum([
  "sick_leave",
  "vacation",
  "family_care",
  "maternity_parental",
  "other_obstacle",
  "unexcused_absence",
])

const probationExtensionSchema = z.object({
  id: z.string(),
  type: probationExtensionTypeSchema,
  from: z.string(),
  to: z.string(),
  days: z.number().int().nonnegative(),
  note: z.string().optional(),
})

const base = z.object({
  titleBefore: z.union([z.string(), z.null()]).optional(),
  name: z.string().min(1, "Jméno je povinné"),
  surname: z.string().min(1, "Příjmení je povinné"),
  titleAfter: z.union([z.string(), z.null()]).optional(),
  email: z
    .preprocess(emptyToUndefined, z.string().email())
    .optional()
    .nullable(),
  phone: z.union([z.string(), z.null()]).optional(),

  positionNum: z.string().min(1, "Číslo funkce je povinné"),
  positionName: z.string().optional(),
  department: z.string().optional(),
  unitName: z.string().optional(),

  startTime: z.union([z.string(), z.null()]).optional(),
  probationEnd: z.preprocess(emptyToUndefined, z.coerce.date()).optional(),
  hasCustomDates: z.boolean().optional(),
  probationExtensions: z.array(probationExtensionSchema).optional(),
  probationExtensionSummary: z.union([z.string(), z.null()]).optional(),
  isOfficial: z.boolean().optional(),

  userEmail: z
    .preprocess(emptyToUndefined, z.string().email())
    .optional()
    .nullable(),
  userName: z.union([z.string(), z.null()]).optional(),
  personalNumber: z.union([z.string(), z.null()]).optional(),

  supervisorName: z.union([z.string(), z.null()]).optional(),
  supervisorEmail: z
    .preprocess(emptyToUndefined, z.string().email())
    .optional()
    .nullable(),
  supervisorPosition: z.union([z.string(), z.null()]).optional(),
  supervisorDepartment: z.union([z.string(), z.null()]).optional(),
  supervisorUnitName: z.union([z.string(), z.null()]).optional(),

  mentorName: z.union([z.string(), z.null()]).optional(),
  mentorEmail: z
    .preprocess(emptyToUndefined, z.string().email())
    .optional()
    .nullable(),
  mentorPosition: z.union([z.string(), z.null()]).optional(),
  mentorDepartment: z.union([z.string(), z.null()]).optional(),
  mentorUnitName: z.union([z.string(), z.null()]).optional(),

  notes: z.union([z.string(), z.null()]).optional(),
})

const createPlannedSchema = base.extend({
  plannedStart: z.preprocess(
    emptyToUndefined,
    z.coerce.date({
      required_error: "Datum plánovaného nástupu je povinné.",
      invalid_type_error: "Neplatné datum plánovaného nástupu.",
    })
  ),
})

const createActualSchema = base.extend({
  plannedStart: z.preprocess(emptyToUndefined, z.coerce.date()).optional(),
  actualStart: z.preprocess(
    emptyToUndefined,
    z.coerce.date({
      required_error: "Datum skutečného nástupu je povinné.",
      invalid_type_error: "Neplatné datum skutečného nástupu.",
    })
  ),
})

type SessionUser = {
  id?: string | null
  email?: string | null
}

type RawOnboardingBody = {
  actualStart?: string | null
  generatedSkippedPersonalNumbers?: unknown
  supervisorManualOverride?: boolean
  [key: string]: unknown
}

type OnboardingRecord = Awaited<
  ReturnType<typeof prisma.employeeOnboarding.findMany>
>[number]

type LinkablePersonalNumber = {
  personalNumber: string | null
}

function buildFullName(parts: Array<string | null | undefined>): string | null {
  const full = parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim()

  return full || null
}

function collectPersonalNumbers<T extends LinkablePersonalNumber>(rows: T[]) {
  return Array.from(
    new Set(
      rows
        .map((row) => normalizePersonalNumber(row.personalNumber))
        .filter((value): value is string => value.length > 0)
    )
  )
}

function groupByPersonalNumber<T extends LinkablePersonalNumber>(rows: T[]) {
  const map = new Map<string, T[]>()

  for (const row of rows) {
    const personalNumber = normalizePersonalNumber(row.personalNumber)

    if (!personalNumber) continue

    const current = map.get(personalNumber) ?? []
    current.push(row)
    map.set(personalNumber, current)
  }

  return map
}

function isResolvableUserId(value: string | null | undefined): value is string {
  return (
    typeof value === "string" && value.startsWith("cm") && value.length > 20
  )
}

/**
 * Vyřeší zobrazitelné jméno pro "cancelledBy" jedním hromadným dotazem
 * místo dotazu per záznam (dřív N+1 při výpisu seznamu nástupů).
 */
async function resolveCancelledByNames(
  cancelledByValues: Array<string | null | undefined>
): Promise<Map<string, string>> {
  const ids = Array.from(new Set(cancelledByValues.filter(isResolvableUserId)))

  if (ids.length === 0) return new Map()

  try {
    const users = await prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, surname: true, email: true },
    })

    const map = new Map<string, string>()

    for (const user of users) {
      const label =
        user.name && user.surname
          ? `${user.name} ${user.surname}`
          : (user.email ?? null)

      if (label) map.set(user.id, label)
    }

    return map
  } catch (error) {
    console.error("Error resolving cancelledBy users:", error)
    return new Map()
  }
}

async function getLinkedOffboardingForOnboarding(
  personalNumber: string | null | undefined,
  probationEnd: Date | null | undefined
) {
  const normalizedPersonalNumber = normalizePersonalNumber(personalNumber)

  if (!normalizedPersonalNumber) {
    return buildLinkedOffboardingInfo({
      offboarding: null,
      probationEnd,
    })
  }

  const linkedOffboardings = await prisma.employeeOffboarding.findMany({
    where: {
      personalNumber: normalizedPersonalNumber,
      deletedAt: null,
    },
    select: {
      id: true,
      personalNumber: true,
      plannedEnd: true,
      actualEnd: true,
      probationStopDecision: true,
    },
  })

  return buildLinkedOffboardingInfo({
    offboarding: pickMostRelevantOffboarding(linkedOffboardings),
    probationEnd,
  })
}

async function getLinkedChangesForPersonalNumber(
  personalNumber: string | null | undefined
) {
  const normalizedPersonalNumber = normalizePersonalNumber(personalNumber)

  if (!normalizedPersonalNumber) return []

  const changes = await prisma.employeeChange.findMany({
    where: {
      personalNumber: normalizedPersonalNumber,
      deletedAt: null,
      status: {
        not: "CANCELLED",
      },
    },
    orderBy: [{ effectiveDate: "desc" }, { id: "desc" }],
  })

  return buildLinkedEmployeeChangeInfos(changes)
}

function serializeOnboardingRecord(
  record: OnboardingRecord,
  linkedOffboarding: ReturnType<typeof buildLinkedOffboardingInfo> = null,
  linkedChanges: ReturnType<typeof buildLinkedEmployeeChangeInfos> = [],
  cancelledByNamesById: Map<string, string> = new Map(),
  documentsSummary: ReturnType<typeof summarizeEmploymentDocumentsStatus> = {
    overall: "NONE",
    documents: [],
  }
) {
  const cancelledByName = record.cancelledBy
    ? (cancelledByNamesById.get(record.cancelledBy) ?? record.cancelledBy)
    : null

  return {
    ...record,
    plannedStart: record.plannedStart?.toISOString() ?? null,
    actualStart: record.actualStart?.toISOString() ?? null,
    probationEnd: record.probationEnd?.toISOString() ?? null,
    hasCustomDates: record.hasCustomDates,
    probationExtensions: Array.isArray(record.probationExtensions)
      ? record.probationExtensions
      : [],
    probationExtensionSummary: record.probationExtensionSummary ?? null,
    mentorAssignedFrom: record.mentorAssignedFrom?.toISOString() ?? null,
    mentorAssignedTo: record.mentorAssignedTo?.toISOString() ?? null,
    mentorNotificationSentAt:
      record.mentorNotificationSentAt?.toISOString() ?? null,
    cancelledAt: record.cancelledAt?.toISOString() ?? null,
    cancelledBy: cancelledByName,
    cancelReason: record.cancelReason ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    deletedAt: record.deletedAt?.toISOString() ?? null,
    supervisorName: buildFullName([
      record.supervisorTitleBefore,
      record.supervisorName,
      record.supervisorSurname,
      record.supervisorTitleAfter,
    ]),
    supervisorEmail: record.supervisorEmail ?? null,
    supervisorPosition: record.supervisorPosition ?? null,
    supervisorDepartment: record.supervisorDepartment ?? null,
    supervisorUnitName: record.supervisorUnitName ?? null,
    mentorName: buildFullName([
      record.mentorTitleBefore,
      record.mentorName,
      record.mentorSurname,
      record.mentorTitleAfter,
    ]),
    mentorEmail: record.mentorEmail ?? null,
    mentorPosition: record.mentorPosition ?? null,
    mentorDepartment: record.mentorDepartment ?? null,
    mentorUnitName: record.mentorUnitName ?? null,
    linkedOffboarding,
    linkedChanges,
    documentsSummary,
  }
}

async function serializeOnboardingRecordWithLinks(record: OnboardingRecord) {
  const linkedOffboarding = await getLinkedOffboardingForOnboarding(
    record.personalNumber,
    record.probationEnd
  )

  const linkedChanges = await getLinkedChangesForPersonalNumber(
    record.personalNumber
  )

  const cancelledByNamesById = await resolveCancelledByNames([
    record.cancelledBy,
  ])

  return serializeOnboardingRecord(
    record,
    linkedOffboarding,
    linkedChanges,
    cancelledByNamesById
  )
}

async function resolveSupervisor(positionNum: string) {
  return await resolveSupervisorFromPositionNum(positionNum)
}

function parseGeneratedSkippedPersonalNumbers(
  raw: RawOnboardingBody
): string[] {
  return Array.isArray(raw.generatedSkippedPersonalNumbers)
    ? raw.generatedSkippedPersonalNumbers
        .filter(
          (value: unknown): value is string =>
            typeof value === "string" &&
            value.trim() !== "" &&
            /^\d+$/.test(value.trim())
        )
        .map((value) => value.trim())
    : []
}

function createEmptySupervisorOverrideFields() {
  return {
    supervisorManualOverride: true,
    supervisorSource: null,
    supervisorGid: null,
    supervisorTitleBefore: null,
    supervisorName: null,
    supervisorSurname: null,
    supervisorTitleAfter: null,
    supervisorEmail: null,
    supervisorPosition: null,
    supervisorDepartment: null,
    supervisorUnitName: null,
    supervisorPersonalNumber: null,
  }
}

async function buildPersonFields(
  data: z.infer<typeof base>,
  manualOverride: boolean
) {
  const resolvedSupervisor = manualOverride
    ? null
    : await resolveSupervisor(data.positionNum)

  const supervisorSnapshot = manualOverride
    ? data.supervisorName ||
      data.supervisorEmail ||
      data.supervisorPosition ||
      data.supervisorDepartment ||
      data.supervisorUnitName
      ? (() => {
          const snapshotInput = {
            source: "MANUAL" as const,
            name: data.supervisorName ?? null,
            email: data.supervisorEmail ?? null,
            position: data.supervisorPosition ?? null,
            positionName: data.supervisorPosition ?? null,
            department: data.supervisorDepartment ?? null,
            unitName: data.supervisorUnitName ?? null,
          }

          return normalizePersonSnapshot(snapshotInput, "MANUAL")
        })()
      : null
    : null

  const supervisorFields = manualOverride
    ? supervisorSnapshot
      ? toSupervisorFields(supervisorSnapshot, true)
      : createEmptySupervisorOverrideFields()
    : (resolvedSupervisor?.fields ?? {})

  const mentorSnapshot =
    data.mentorName ||
    data.mentorEmail ||
    data.mentorPosition ||
    data.mentorDepartment ||
    data.mentorUnitName
      ? normalizePersonSnapshot(
          {
            source: "MANUAL" as const,
            name: data.mentorName ?? null,
            email: data.mentorEmail ?? null,
            position: data.mentorPosition ?? null,
            department: data.mentorDepartment ?? null,
            unitName: data.mentorUnitName ?? null,
          },
          "MANUAL"
        )
      : null

  return {
    supervisorFields,
    mentorFields: mentorSnapshot ? toMentorFields(mentorSnapshot) : {},
    mentorAssignedFrom: mentorSnapshot ? new Date() : null,
  }
}

async function markPersonalNumbers(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  generatedSkipped: string[],
  usedPersonalNumber?: string | null
) {
  if (generatedSkipped.length > 0) {
    await Promise.all(
      generatedSkipped.map((number) =>
        tx.personalNumberGap.upsert({
          where: { number },
          update: { status: "SKIPPED" },
          create: { number, status: "SKIPPED" },
        })
      )
    )
  }

  const used = usedPersonalNumber?.trim()

  if (used) {
    await tx.personalNumberGap.updateMany({
      where: { number: used, status: "SKIPPED" },
      data: { status: "USED", usedAt: new Date() },
    })
  }
}

export async function GET() {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json(
      { status: "error", message: "Unauthorized" },
      { status: 401 }
    )
  }

  if (!canReadOnboarding(session.user.role)) {
    return NextResponse.json(
      {
        status: "error",
        message: "Nemáte oprávnění zobrazit nástupy.",
      },
      { status: 403 }
    )
  }

  try {
    const records = await prisma.employeeOnboarding.findMany({
      where: { deletedAt: null },
      orderBy: [{ plannedStart: "desc" }, { id: "desc" }],
    })

    await Promise.all(
      records.map(async (record) => {
        if (!record.supervisorPosition && !record.supervisorDepartment) {
          const resolved = await resolveSupervisorPositionByPositionNum(
            record.positionNum
          )
          if (resolved) {
            await prisma.employeeOnboarding.update({
              where: { id: record.id },
              data: resolved,
            })
            Object.assign(record, resolved)
          }
        }

        if (!record.mentorPosition && !record.mentorDepartment) {
          const resolvedMentor = await resolveMentorPosition(
            record.mentorName,
            record.mentorEmail
          )
          if (resolvedMentor) {
            await prisma.employeeOnboarding.update({
              where: { id: record.id },
              data: resolvedMentor,
            })
            Object.assign(record, resolvedMentor)
          }
        }
      })
    )

    const personalNumbers = collectPersonalNumbers(records)

    const linkedOffboardings =
      personalNumbers.length > 0
        ? await prisma.employeeOffboarding.findMany({
            where: {
              personalNumber: {
                not: null,
              },
              deletedAt: null,
            },
            select: {
              id: true,
              personalNumber: true,
              plannedEnd: true,
              actualEnd: true,
              probationStopDecision: true,
            },
          })
        : []

    const linkedEmployeeChanges =
      personalNumbers.length > 0
        ? await prisma.employeeChange.findMany({
            where: {
              personalNumber: {
                not: null,
              },
              deletedAt: null,
              status: {
                not: "CANCELLED",
              },
            },
            orderBy: [{ effectiveDate: "desc" }, { id: "desc" }],
          })
        : []

    const offboardingsByPersonalNumber =
      groupByPersonalNumber(linkedOffboardings)

    const changesByPersonalNumber = groupByPersonalNumber(linkedEmployeeChanges)

    const cancelledByNamesById = await resolveCancelledByNames(
      records.map((record) => record.cancelledBy)
    )

    const onboardingIds = records.map((record) => record.id)

    const employmentDocuments =
      onboardingIds.length > 0
        ? await prisma.employmentDocument.findMany({
            where: {
              onboardingId: { in: onboardingIds },
              type: { in: ONBOARDING_TYPES },
            },
            select: {
              onboardingId: true,
              type: true,
              status: true,
              sentAt: true,
              expiresAt: true,
            },
          })
        : []

    const documentsByOnboardingId = new Map<
      number,
      typeof employmentDocuments
    >()

    for (const document of employmentDocuments) {
      const list = documentsByOnboardingId.get(document.onboardingId) ?? []
      list.push(document)
      documentsByOnboardingId.set(document.onboardingId, list)
    }

    const managerNoticeInfo =
      await findLatestManagerNoticeInfoBulk("ONBOARDING")

    const data = records.map((record) => {
      const personalNumber = normalizePersonalNumber(record.personalNumber)

      const linkedOffboarding = pickMostRelevantOffboarding(
        personalNumber
          ? (offboardingsByPersonalNumber.get(personalNumber) ?? [])
          : []
      )

      const linkedChanges = buildLinkedEmployeeChangeInfos(
        personalNumber
          ? (changesByPersonalNumber.get(personalNumber) ?? [])
          : []
      )

      const documentsSummary = summarizeEmploymentDocumentsStatus(
        documentsByOnboardingId.get(record.id) ?? []
      )

      const notice = managerNoticeInfo.get(record.id) ?? null

      return {
        ...serializeOnboardingRecord(
          record,
          buildLinkedOffboardingInfo({
            offboarding: linkedOffboarding,
            probationEnd: record.probationEnd,
          }),
          linkedChanges,
          cancelledByNamesById,
          documentsSummary
        ),
        managerNoticeSentAt: notice?.sentAt ?? null,
        managerNoticeSentBy: notice?.sentBy ?? null,
      }
    })

    return NextResponse.json({ status: "success", data })
  } catch (error) {
    console.error("Error fetching onboarding records:", error)

    return NextResponse.json(
      { status: "error", message: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json(
      { status: "error", message: "Nejste přihlášeni." },
      { status: 401 }
    )
  }

  if (!canWriteOnboarding(session.user.role)) {
    return NextResponse.json(
      {
        status: "error",
        message: "Nemáte oprávnění vytvářet nástupy.",
      },
      { status: 403 }
    )
  }

  try {
    const raw: RawOnboardingBody = await request.json()
    const hasManualSupervisorOverride = raw.supervisorManualOverride === true
    const isActual =
      raw.actualStart != null && String(raw.actualStart).trim() !== ""
    const generatedSkipped = parseGeneratedSkippedPersonalNumbers(raw)

    const createdBy = ((session.user as SessionUser).id ??
      session.user.email ??
      "unknown") as string

    if (isActual) {
      const data = createActualSchema.parse(raw)
      const planned = data.plannedStart ?? data.actualStart
      const { supervisorFields, mentorFields, mentorAssignedFrom } =
        await buildPersonFields(data, hasManualSupervisorOverride)

      const created = await prisma.$transaction(async (tx) => {
        const newEmployee = await tx.employeeOnboarding.create({
          data: {
            name: data.name,
            surname: data.surname,
            titleBefore: data.titleBefore ?? null,
            titleAfter: data.titleAfter ?? null,
            email: data.email ?? null,
            phone: data.phone ?? null,
            plannedStart: planned,
            actualStart: data.actualStart,
            startTime: data.startTime ?? null,
            probationEnd: data.probationEnd ?? null,
            hasCustomDates: data.hasCustomDates ?? false,
            probationExtensions: (data.probationExtensions ??
              []) as Prisma.InputJsonValue,
            probationExtensionSummary: data.probationExtensionSummary ?? null,
            isOfficial: data.isOfficial ?? true,
            positionNum: data.positionNum,
            positionName: data.positionName ?? "",
            department: data.department ?? "",
            unitName: data.unitName ?? "",
            notes: data.notes ?? null,
            userEmail: data.userEmail ?? null,
            userName: data.userName ?? null,
            personalNumber:
              normalizePersonalNumber(data.personalNumber) || null,
            ...supervisorFields,
            ...mentorFields,
            mentorAssignedFrom,
            status: "COMPLETED",
          },
        })

        await markPersonalNumbers(
          tx,
          generatedSkipped,
          normalizePersonalNumber(data.personalNumber) || null
        )

        await tx.onboardingChangeLog.create({
          data: {
            employeeId: newEmployee.id,
            userId: createdBy,
            action: "CREATED",
            field: "initial_creation",
            oldValue: null,
            newValue: JSON.stringify({
              type: "actual_onboarding",
              name: `${data.name} ${data.surname}`,
              position: data.positionName,
              actualStart: data.actualStart.toISOString(),
            }),
          },
        })

        return newEmployee
      })

      return NextResponse.json({
        status: "success",
        data: await serializeOnboardingRecordWithLinks(created),
      })
    }

    const data = createPlannedSchema.parse(raw)
    const { supervisorFields, mentorFields, mentorAssignedFrom } =
      await buildPersonFields(data, hasManualSupervisorOverride)

    const created = await prisma.$transaction(async (tx) => {
      const newEmployee = await tx.employeeOnboarding.create({
        data: {
          name: data.name,
          surname: data.surname,
          titleBefore: data.titleBefore ?? null,
          titleAfter: data.titleAfter ?? null,
          email: data.email ?? null,
          phone: data.phone ?? null,
          plannedStart: data.plannedStart,
          actualStart: null,
          startTime: data.startTime ?? null,
          probationEnd: data.probationEnd ?? null,
          hasCustomDates: data.hasCustomDates ?? false,
          probationExtensions: (data.probationExtensions ??
            []) as Prisma.InputJsonValue,
          probationExtensionSummary: data.probationExtensionSummary ?? null,
          isOfficial: data.isOfficial ?? true,
          positionNum: data.positionNum,
          positionName: data.positionName ?? "",
          department: data.department ?? "",
          unitName: data.unitName ?? "",
          notes: data.notes ?? null,
          userEmail: data.userEmail ?? null,
          userName: data.userName ?? null,
          personalNumber: data.personalNumber ?? null,
          ...supervisorFields,
          ...mentorFields,
          mentorAssignedFrom,
          status: "NEW",
        },
      })

      await markPersonalNumbers(tx, generatedSkipped, data.personalNumber)

      await tx.onboardingChangeLog.create({
        data: {
          employeeId: newEmployee.id,
          userId: createdBy,
          action: "CREATED",
          field: "initial_creation",
          oldValue: null,
          newValue: JSON.stringify({
            type: "planned_onboarding",
            name: `${data.name} ${data.surname}`,
            position: data.positionName,
            plannedStart: data.plannedStart.toISOString(),
          }),
        },
      })

      return newEmployee
    })

    return NextResponse.json({
      status: "success",
      data: await serializeOnboardingRecordWithLinks(created),
    })
  } catch (err) {
    if (err instanceof ZodError) {
      const msg = err.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")

      return NextResponse.json(
        { status: "error", message: `Formulář obsahuje chyby: ${msg}` },
        { status: 400 }
      )
    }

    console.error("Chyba při vytváření nástupu:", err)

    return NextResponse.json(
      {
        status: "error",
        message: "Chyba při vytváření nástupu.",
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 }
    )
  }
}
