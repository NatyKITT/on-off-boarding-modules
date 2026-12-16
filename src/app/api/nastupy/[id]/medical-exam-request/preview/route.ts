import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/auth"
import { MedicalExamVariant } from "@prisma/client"
import { z } from "zod"

import { prisma } from "@/lib/db"
import { previewMedicalExamRequestEmail } from "@/lib/email"
import { buildEmployeeMeta } from "@/lib/employee-meta"
import { canManageEmploymentDocuments } from "@/lib/rbac"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

function getNumericId(value: string): number | null {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const previewSchema = z.object({
  variant: z.nativeEnum(MedicalExamVariant),
  appointmentAt: z.string().datetime().optional().nullable(),
  selfArranged: z.boolean().optional(),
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

  const meta = buildEmployeeMeta(onboarding)

  const { subject, html } = previewMedicalExamRequestEmail({
    employeeName: meta.fullName || `${onboarding.name} ${onboarding.surname}`,
    employeePersonalNumber: onboarding.personalNumber,
    employeePosition: meta.position,
    employeeDepartment: meta.department,
    employeeUnitName: meta.unitName,
    variant: parsed.data.variant,
    appointmentAt: parsed.data.appointmentAt ?? null,
    selfArranged: parsed.data.selfArranged ?? false,
  })

  return NextResponse.json({ subject, html })
}
