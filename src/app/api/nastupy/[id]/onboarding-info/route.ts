import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/auth"
import { z } from "zod"

import { prisma } from "@/lib/db"
import { normalizeOnboardingInfoData } from "@/lib/onboarding-info"
import { canManageEmploymentDocuments } from "@/lib/rbac"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

function getNumericId(value: string): number | null {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const itemSchema = z.object({
  key: z.string(),
  text: z.string(),
  checked: z.boolean(),
  custom: z.boolean(),
})

const patchSchema = z.object({
  meetingAt: z.string().datetime().optional().nullable(),
  items: z.array(itemSchema),
  note: z.string().optional().nullable(),
  includeWorkingHoursInfo: z.boolean(),
  mealVoucherAmount: z.number().positive(),
  isOfficialOverride: z.boolean(),
})

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ message: "Nejste přihlášeni." }, { status: 401 })
  }

  const onboardingId = getNumericId(params.id)
  if (!onboardingId) {
    return NextResponse.json(
      { message: "Neplatné ID nástupu." },
      { status: 400 }
    )
  }

  const onboarding = await prisma.employeeOnboarding.findFirst({
    where: { id: onboardingId, deletedAt: null },
    select: {
      isOfficial: true,
      plannedStart: true,
      actualStart: true,
      startTime: true,
      onboardingInfoData: true,
      onboardingInfoSentAt: true,
      onboardingInfoSentBy: true,
      medicalExamVariant: true,
    },
  })

  if (!onboarding) {
    return NextResponse.json(
      { message: "Nástup nebyl nalezen." },
      { status: 404 }
    )
  }

  const lastSavedLog = await prisma.onboardingChangeLog.findFirst({
    where: {
      employeeId: onboardingId,
      action: "UPDATED",
      field: "onboarding_info",
    },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  })

  const data = normalizeOnboardingInfoData(
    onboarding.onboardingInfoData,
    onboarding.isOfficial,
    onboarding.plannedStart,
    onboarding.actualStart,
    onboarding.startTime,
    onboarding.medicalExamVariant
  )

  return NextResponse.json({
    data: {
      ...data,
      isOfficial: onboarding.isOfficial,
      onboardingInfoSentAt: onboarding.onboardingInfoSentAt,
      onboardingInfoSentBy: onboarding.onboardingInfoSentBy,
      onboardingInfoLastSavedAt: lastSavedLog?.createdAt ?? null,
      medicalExamVariant: onboarding.medicalExamVariant,
    },
  })
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ message: "Nejste přihlášeni." }, { status: 401 })
  }

  if (!canManageEmploymentDocuments(session.user.role)) {
    return NextResponse.json(
      { message: "Nemáte oprávnění upravovat tyto údaje." },
      { status: 403 }
    )
  }

  const onboardingId = getNumericId(params.id)
  if (!onboardingId) {
    return NextResponse.json(
      { message: "Neplatné ID nástupu." },
      { status: 400 }
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { message: "Neplatný požadavek." },
      { status: 400 }
    )
  }

  const existing = await prisma.employeeOnboarding.findFirst({
    where: { id: onboardingId, deletedAt: null },
    select: { id: true },
  })

  if (!existing) {
    return NextResponse.json(
      { message: "Nástup nebyl nalezen." },
      { status: 404 }
    )
  }

  const userId = (session.user as { id?: string }).id

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.employeeOnboarding.update({
      where: { id: onboardingId },
      data: {
        onboardingInfoData: {
          meetingAt: parsed.data.meetingAt ?? null,
          items: parsed.data.items,
          note: parsed.data.note ?? null,
          includeWorkingHoursInfo: parsed.data.includeWorkingHoursInfo,
          mealVoucherAmount: parsed.data.mealVoucherAmount,
          isOfficialOverride: parsed.data.isOfficialOverride,
        },
      },
      select: { onboardingInfoData: true },
    })

    if (userId) {
      await tx.onboardingChangeLog.create({
        data: {
          employeeId: onboardingId,
          userId,
          action: "UPDATED",
          field: "onboarding_info",
          oldValue: null,
          newValue: "Upraveny nástupní informace.",
        },
      })
    }

    return result
  })

  return NextResponse.json({ data: updated.onboardingInfoData })
}
