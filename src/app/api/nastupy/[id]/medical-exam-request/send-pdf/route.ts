import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/auth"
import { z } from "zod"

import { prisma } from "@/lib/db"
import { logEmailHistory, sendEmploymentDocumentPdfEmail } from "@/lib/email"
import { buildEmployeeMeta } from "@/lib/employee-meta"
import {
  buildMedicalExamRequestFilenameStem,
  buildMedicalExamRequestPdf,
} from "@/lib/medical-exam-request-pdf"
import { canSendEmploymentDocuments } from "@/lib/rbac"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function getNumericId(value: string): number | null {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const postSchema = z.object({ email: z.string().email() })

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ message: "Nejste přihlášeni." }, { status: 401 })
  }

  if (!canSendEmploymentDocuments(session.user.role)) {
    return NextResponse.json(
      { message: "Nemáte oprávnění odesílat dokumenty." },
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
  const parsed = postSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { message: "Zadejte platný e-mail příjemce." },
      { status: 400 }
    )
  }

  const onboarding = await prisma.employeeOnboarding.findFirst({
    where: { id: onboardingId, deletedAt: null },
    select: {
      id: true,
      titleBefore: true,
      name: true,
      surname: true,
      titleAfter: true,
      personalNumber: true,
      department: true,
      unitName: true,
      positionName: true,
      medicalExamSignedAt: true,
    },
  })

  if (!onboarding) {
    return NextResponse.json(
      { message: "Nástup nebyl nalezen." },
      { status: 404 }
    )
  }

  if (!onboarding.medicalExamSignedAt) {
    return NextResponse.json(
      {
        message:
          "Žádost ještě není elektronicky podepsaná, nelze ji odeslat jako PDF.",
      },
      { status: 409 }
    )
  }

  const built = await buildMedicalExamRequestPdf(onboardingId)

  if (!built) {
    return NextResponse.json(
      { message: "Žádost se nepodařilo vygenerovat." },
      { status: 500 }
    )
  }

  const { email } = parsed.data
  const meta = buildEmployeeMeta(onboarding)
  const employeeName =
    meta.fullName || `${onboarding.name} ${onboarding.surname}`.trim()

  const { subject, html } = await sendEmploymentDocumentPdfEmail({
    to: email,
    employeeName,
    employeePersonalNumber: onboarding.personalNumber,
    employeePosition: meta.position,
    employeeDepartment: meta.department,
    employeeUnitName: meta.unitName,
    documentLabels: ["Žádost o pracovnělékařskou prohlídku"],
    attachments: [
      {
        filename: `${buildMedicalExamRequestFilenameStem(built.employeeName)}.pdf`,
        content: built.buffer,
        contentType: "application/pdf",
      },
    ],
  })

  const sentBy = session.user.name ?? session.user.email ?? "unknown"
  const userId = (session.user as { id?: string }).id

  await logEmailHistory({
    onboardingEmployeeId: onboardingId,
    emailType: "MANUAL_EMAIL",
    recipients: [email],
    subject,
    content: html,
    status: "SENT",
    createdBy: sentBy,
  })

  if (userId) {
    await prisma.onboardingChangeLog.create({
      data: {
        employeeId: onboardingId,
        userId,
        action: "MAIL_SENT",
        field: "medical_exam_request",
        oldValue: null,
        newValue: `PDF žádosti o pracovnělékařskou prohlídku bylo ručně odesláno na adresu ${email}.`,
      },
    })
  }

  return NextResponse.json({ ok: true, sentTo: email })
}
