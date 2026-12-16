import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/auth"
import { z } from "zod"

import { prisma } from "@/lib/db"
import { previewOnboardingInfoEmail } from "@/lib/email"
import { joinNameWithTitles } from "@/lib/format-name"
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

const previewSchema = z.object({
  meetingAt: z.string().datetime().optional().nullable(),
  items: z.array(itemSchema),
  note: z.string().optional().nullable(),
  includeWorkingHoursInfo: z.boolean(),
  mealVoucherAmount: z.number().positive(),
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
      { message: "Nemáte oprávnění zobrazit náhled." },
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
  const parsed = previewSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { message: "Neplatný požadavek." },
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
    },
  })

  if (!onboarding) {
    return NextResponse.json(
      { message: "Nástup nebyl nalezen." },
      { status: 404 }
    )
  }

  const employeeName = joinNameWithTitles({
    titleBefore: onboarding.titleBefore,
    name: onboarding.name,
    surname: onboarding.surname,
    titleAfter: onboarding.titleAfter,
  })

  const { subject, html } = previewOnboardingInfoEmail({
    employeeName,
    employeePersonalNumber: onboarding.personalNumber,
    employeePosition: onboarding.positionName,
    employeeDepartment: onboarding.department,
    employeeUnitName: onboarding.unitName,
    meetingAt: parsed.data.meetingAt ?? null,
    items: parsed.data.items
      .filter((item) => item.checked)
      .map((item) => item.text),
    note: parsed.data.note ?? null,
    includeWorkingHoursInfo: parsed.data.includeWorkingHoursInfo,
    mealVoucherAmount: parsed.data.mealVoucherAmount,
  })

  return NextResponse.json({ subject, html })
}
