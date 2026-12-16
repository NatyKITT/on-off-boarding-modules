import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/auth"

import { prisma } from "@/lib/db"
import { canManageEmploymentDocuments } from "@/lib/rbac"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function getNumericId(value: string): number | null {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ message: "Nejste přihlášeni." }, { status: 401 })
  }

  if (!canManageEmploymentDocuments(session.user.role)) {
    return NextResponse.json(
      { message: "Nemáte oprávnění žádost podepsat." },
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

  const onboarding = await prisma.employeeOnboarding.findFirst({
    where: { id: onboardingId, deletedAt: null },
    select: {
      documentsReadinessStatus: true,
      medicalExamJobTitle: true,
      medicalExamJobDescription: true,
      medicalExamWorkCategory: true,
      medicalExamType: true,
      medicalExamExamReason: true,
      medicalExamVariant: true,
      medicalExamBirthDate: true,
      medicalExamAddress: true,
      documents: {
        where: { type: "PERSONAL_QUESTIONNAIRE" },
        select: { data: true },
        take: 1,
      },
    },
  })

  if (!onboarding) {
    return NextResponse.json(
      { message: "Nástup nebyl nalezen." },
      { status: 404 }
    )
  }

  if (onboarding.documentsReadinessStatus === "LOCKED") {
    return NextResponse.json(
      {
        message:
          "Nástupní dokumenty jsou uzamčené jako hotové. Nejdřív je odemkněte.",
      },
      { status: 423 }
    )
  }

  const questionnaireData =
    (onboarding.documents[0]?.data as Record<string, unknown> | null) ?? {}
  const hasQuestionnaireBirthDate =
    typeof questionnaireData.birthDate === "string" &&
    questionnaireData.birthDate.trim().length > 0
  const hasQuestionnaireAddress =
    typeof questionnaireData.permanentStreet === "string" &&
    questionnaireData.permanentStreet.trim().length > 0

  const hasBirthDate =
    hasQuestionnaireBirthDate || Boolean(onboarding.medicalExamBirthDate)
  const hasAddress =
    hasQuestionnaireAddress || Boolean(onboarding.medicalExamAddress)

  if (!hasBirthDate || !hasAddress) {
    return NextResponse.json(
      {
        message:
          "Nejdřív doplňte datum narození a adresu trvalého pobytu (buď vyplní zaměstnanec v dotazníku, nebo je zadá personální oddělení).",
      },
      { status: 400 }
    )
  }

  if (
    !onboarding.medicalExamJobTitle ||
    !onboarding.medicalExamJobDescription ||
    !onboarding.medicalExamWorkCategory ||
    !onboarding.medicalExamType ||
    !onboarding.medicalExamVariant
  ) {
    return NextResponse.json(
      {
        message:
          "Nejdřív vyplňte pracovní zařazení, druh práce, kategorii práce, druh prohlídky a variantu vstupní prohlídky.",
      },
      { status: 400 }
    )
  }

  if (
    onboarding.medicalExamType !== "vstupní" &&
    !onboarding.medicalExamExamReason
  ) {
    return NextResponse.json(
      {
        message:
          "U zvoleného druhu prohlídky je potřeba vyplnit důvod k jejímu provedení.",
      },
      { status: 400 }
    )
  }

  const signedByName = session.user.name ?? session.user.email ?? "unknown"
  const userId = (session.user as { id?: string }).id
  const signedAt = new Date()

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.employeeOnboarding.update({
      where: { id: onboardingId },
      data: {
        medicalExamSignedByName: signedByName,
        medicalExamSignedAt: signedAt,
      },
      select: { medicalExamSignedByName: true, medicalExamSignedAt: true },
    })

    if (userId) {
      await tx.onboardingChangeLog.create({
        data: {
          employeeId: onboardingId,
          userId,
          action: "UPDATED",
          field: "medical_exam_signed",
          oldValue: null,
          newValue: `Žádost o pracovnělékařskou prohlídku elektronicky podepsána (${signedByName}).`,
        },
      })
    }

    return result
  })

  return NextResponse.json({ data: updated })
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ message: "Nejste přihlášeni." }, { status: 401 })
  }

  if (!canManageEmploymentDocuments(session.user.role)) {
    return NextResponse.json(
      { message: "Nemáte oprávnění podpis žádosti zrušit." },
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

  const onboarding = await prisma.employeeOnboarding.findFirst({
    where: { id: onboardingId, deletedAt: null },
    select: { documentsReadinessStatus: true },
  })

  if (!onboarding) {
    return NextResponse.json(
      { message: "Nástup nebyl nalezen." },
      { status: 404 }
    )
  }

  if (onboarding.documentsReadinessStatus === "LOCKED") {
    return NextResponse.json(
      {
        message:
          "Nástupní dokumenty jsou uzamčené jako hotové. Nejdřív je odemkněte.",
      },
      { status: 423 }
    )
  }

  const userId = (session.user as { id?: string }).id

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.employeeOnboarding.update({
      where: { id: onboardingId },
      data: { medicalExamSignedByName: null, medicalExamSignedAt: null },
      select: { medicalExamSignedByName: true, medicalExamSignedAt: true },
    })

    if (userId) {
      await tx.onboardingChangeLog.create({
        data: {
          employeeId: onboardingId,
          userId,
          action: "UPDATED",
          field: "medical_exam_signed",
          oldValue: null,
          newValue:
            "Elektronický podpis žádosti o pracovnělékařskou prohlídku zrušen.",
        },
      })
    }

    return result
  })

  return NextResponse.json({ data: updated })
}
