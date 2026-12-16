import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/auth"
import { z } from "zod"

import { prisma } from "@/lib/db"
import { sendOnboardingInfoEmail } from "@/lib/email"
import { joinNameWithTitles } from "@/lib/format-name"
import { normalizeOnboardingInfoData } from "@/lib/onboarding-info"
import { recomputeOnboardingReadiness } from "@/lib/onboarding-readiness"
import { canManageEmploymentDocuments } from "@/lib/rbac"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

function getNumericId(value: string): number | null {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const sendSchema = z.object({
  to: z.string().email("Zadejte platný e-mail."),
})

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ message: "Nejste přihlášeni." }, { status: 401 })
  }

  if (!canManageEmploymentDocuments(session.user.role)) {
    return NextResponse.json(
      { message: "Nemáte oprávnění odesílat tyto e-maily." },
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
  const parsed = sendSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { message: "Zadejte platný e-mail." },
      { status: 400 }
    )
  }

  const onboarding = await prisma.employeeOnboarding.findFirst({
    where: { id: onboardingId, deletedAt: null },
    select: {
      titleBefore: true,
      name: true,
      surname: true,
      titleAfter: true,
      personalNumber: true,
      positionName: true,
      department: true,
      unitName: true,
      isOfficial: true,
      plannedStart: true,
      actualStart: true,
      startTime: true,
      onboardingInfoData: true,
      medicalExamVariant: true,
    },
  })

  if (!onboarding) {
    return NextResponse.json(
      { message: "Nástup nebyl nalezen." },
      { status: 404 }
    )
  }

  const data = normalizeOnboardingInfoData(
    onboarding.onboardingInfoData,
    onboarding.isOfficial,
    onboarding.plannedStart,
    onboarding.actualStart,
    onboarding.startTime,
    onboarding.medicalExamVariant
  )

  const employeeName = joinNameWithTitles({
    titleBefore: onboarding.titleBefore,
    name: onboarding.name,
    surname: onboarding.surname,
    titleAfter: onboarding.titleAfter,
  })

  await sendOnboardingInfoEmail({
    to: parsed.data.to,
    employeeName,
    employeePersonalNumber: onboarding.personalNumber,
    employeePosition: onboarding.positionName,
    employeeDepartment: onboarding.department,
    employeeUnitName: onboarding.unitName,
    meetingAt: data.meetingAt,
    items: data.items.filter((item) => item.checked).map((item) => item.text),
    note: data.note,
    includeWorkingHoursInfo: data.includeWorkingHoursInfo,
    mealVoucherAmount: data.mealVoucherAmount,
  })

  const userId = (session.user as { id?: string }).id
  const userEmail = session.user.email ?? null

  await prisma.employeeOnboarding.update({
    where: { id: onboardingId },
    data: {
      onboardingInfoSentAt: new Date(),
      onboardingInfoSentBy: userEmail,
    },
  })

  if (userId) {
    await prisma.onboardingChangeLog.create({
      data: {
        employeeId: onboardingId,
        userId,
        action: "MAIL_SENT",
        field: "onboarding_info",
        oldValue: null,
        newValue: `Odesláno na ${parsed.data.to}`,
      },
    })
  }

  await recomputeOnboardingReadiness(onboardingId)

  return NextResponse.json({ status: "ok" })
}
