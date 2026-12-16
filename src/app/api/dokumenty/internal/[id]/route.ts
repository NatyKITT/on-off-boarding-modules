import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"
import { DocumentStatus, EmploymentDocumentType, Prisma } from "@prisma/client"

import { prisma } from "@/lib/db"
import { logEmploymentDocumentEvent } from "@/lib/employment-document-events"
import { recomputeOnboardingReadiness } from "@/lib/onboarding-readiness"
import {
  canManageEmploymentDocuments,
  canReadEmploymentDocuments,
} from "@/lib/rbac"
import {
  affidavitSchema,
  getZodObjectKnownKeys,
  payrollInfoSchema,
  personalQuestionnaireSchema,
} from "@/lib/validations/employment-documents"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

interface Params {
  params: { id: string }
}

function formatZodMessage(error: {
  issues: { path: (string | number)[]; message: string }[]
}) {
  const messages = error.issues.map((issue) => issue.message)
  const unique = Array.from(new Set(messages))
  return unique.slice(0, 5).join(" ")
}

const FIELD_LABELS: Partial<
  Record<EmploymentDocumentType, Record<string, string>>
> = {
  AFFIDAVIT: {
    noExperience: "Nemám žádnou praxi",
    experience: "Praxe",
    hasMilitaryService: "Týká se – vojenská/civilní služba",
    militaryService: "Vojenská/civilní služba",
    hasUnpaidLeave: "Týká se – neplacené volno",
    unpaidLeave: "Neplacené volno",
    hasMaternityParental: "Týká se – mateřská/rodičovská dovolená",
    maternityParental: "Mateřská/rodičovská dovolená",
    hasContinuousCare: "Týká se – trvalá péče o dítě",
    continuousCare: "Trvalá péče o dítě",
    hasDisabledChildCare: "Týká se – péče o zdravotně postižené dítě",
    disabledChildCare: "Péče o zdravotně postižené dítě",
    hasCloseRelativeCare: "Týká se – péče o osobu blízkou",
    closeRelativeCare: "Péče o osobu blízkou",
    hasDoctoralStudy: "Týká se – doktorské studium",
    doctoralStudy: "Doktorské studium",
    isTruthful: "Potvrzení pravdivosti",
  },
  PAYROLL_INFO: {
    firstName: "Křestní jméno",
    lastName: "Příjmení",
    birthSurnameDiffers: "Liší se rodné příjmení",
    birthSurname: "Rodné příjmení",
    titleBefore: "Titul před jménem",
    titleAfter: "Titul za jménem",
    academicDegrees: "Vědecká hodnost",
    maritalStatus: "Rodinný stav",
    birthDate: "Datum narození",
    birthNumber: "Rodné číslo",
    birthPlace: "Místo narození",
    birthDistrict: "Okres narození",
    birthState: "Stát narození",
    citizenship: "Státní občanství",
    citizenshipOther: "Státní občanství (jiné)",
    permanentStreet: "Ulice",
    permanentHouseNumber: "Číslo popisné / orientační",
    permanentCity: "Obec",
    permanentPostcode: "PSČ",
    hasChildren: "Má děti",
    children: "Děti",
    healthInsuranceCompany: "Zdravotní pojišťovna",
    healthInsuranceCompanyOther: "Zdravotní pojišťovna (jiná)",
    bankAccountNumber: "Číslo účtu",
    bankName: "Banka",
    bankNameOther: "Banka (jiná)",
    confirmTruthfulness: "Potvrzení prohlášení",
    signatureDate: "Datum odeslání",
  },
  PERSONAL_QUESTIONNAIRE: {
    firstName: "Křestní jméno",
    lastName: "Příjmení",
    birthSurnameDiffers: "Liší se rodné příjmení",
    birthSurname: "Rodné příjmení",
    titleBefore: "Titul před jménem",
    titleAfter: "Titul za jménem",
    academicDegrees: "Vědecká hodnost",
    birthDate: "Datum narození",
    birthNumber: "Rodné číslo",
    birthPlace: "Místo narození",
    birthDistrict: "Okres narození",
    birthState: "Stát narození",
    birthStateOther: "Stát narození (jiné)",
    citizenship: "Státní občanství",
    citizenshipOther: "Státní občanství (jiné)",
    email: "E-mail",
    phoneCountryCode: "Předvolba telefonu",
    phone: "Telefon",
    dataBoxId: "Datová schránka",
    dataBoxDelivery: "Doručování datovou schránkou",
    maritalStatus: "Rodinný stav",
    foreignPermitFrom: "Povolení k pobytu od",
    foreignPermitTo: "Povolení k pobytu do",
    foreignPermitAuthority: "Povolení k pobytu vydal",
    permanentStreet: "Ulice (trvalý pobyt)",
    permanentHouseNumber: "Číslo popisné / orientační (trvalý pobyt)",
    permanentCity: "Obec (trvalý pobyt)",
    permanentPostcode: "PSČ (trvalý pobyt)",
    useDifferentMailingAddress: "Chce jinou doručovací adresu",
    correspondenceStreet: "Ulice (doručování)",
    correspondenceHouseNumber: "Číslo popisné / orientační (doručování)",
    correspondenceCity: "Obec (doručování)",
    correspondencePostcode: "PSČ (doručování)",
    maintenanceContactName: "Kontaktní osoba pro mimořádné situace",
    maintenancePhoneCountryCode: "Předvolba telefonu kontaktní osoby",
    maintenancePhone: "Telefon kontaktní osoby",
    isDisabledPerson: "Osoba se zdravotním postižením",
    receivesPensionBenefits: "Pobírá dávky důchodového pojištění",
    typePensionBenefits: "Druh důchodu",
    disabilityDegree: "Stupeň postižení",
    hasCertificateManagement: "Osvědčení – vedoucí úředníci",
    hasCertificateSpecial: "Osvědčení – zvláštní odborná způsobilost",
    certificateSpecialNames: "Typy osvědčení",
    hasCertificateTraining: "Osvědčení – vstupní školení",
    hasCertificateGeneral: "Osvědčení – úřednická zkouška",
    hasDriverLicense: "Řidičské oprávnění",
    driverLicenseCategories: "Skupiny řidičského oprávnění",
    languages: "Znalost cizích jazyků",
    education: "Vzdělání",
    hasFamilyRelations: "Má příbuzné na ÚMČ Praha 6",
    familyRelations: "Příbuzní na ÚMČ Praha 6",
    finalReadAndUnderstood: "Potvrzení pravdivosti údajů",
    finalTruthfulnessConfirm: "Závazek oznamovat změny",
  },
}

function formatDiffValue(value: unknown): string {
  if (value === undefined || value === null || value === "") return "—"
  if (typeof value === "boolean") return value ? "Ano" : "Ne"
  if (Array.isArray(value)) {
    return value.length > 0 ? `${value.length} položek` : "—"
  }
  if (typeof value === "object") return "změněno"
  return String(value)
}

type FieldChange = {
  field: string
  label: string
  oldValue: string
  newValue: string
}

function diffTopLevelFields(
  type: EmploymentDocumentType,
  oldData: unknown,
  newData: unknown
): FieldChange[] {
  const labels = FIELD_LABELS[type] ?? {}
  const oldObj =
    oldData && typeof oldData === "object"
      ? (oldData as Record<string, unknown>)
      : {}
  const newObj =
    newData && typeof newData === "object"
      ? (newData as Record<string, unknown>)
      : {}

  const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)])
  const changes: FieldChange[] = []

  for (const key of keys) {
    const oldVal = oldObj[key]
    const newVal = newObj[key]

    if (JSON.stringify(oldVal) === JSON.stringify(newVal)) continue

    changes.push({
      field: key,
      label: labels[key] ?? key,
      oldValue: formatDiffValue(oldVal),
      newValue: formatDiffValue(newVal),
    })
  }

  return changes
}

function summarizeChanges(changes: FieldChange[]): string | null {
  if (changes.length === 0) return null

  return changes
    .map((change) => `${change.label}: ${change.oldValue} → ${change.newValue}`)
    .join("; ")
}

export async function GET(_: NextRequest, { params }: Params) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ message: "Nejste přihlášeni." }, { status: 401 })
  }

  if (!canReadEmploymentDocuments(session.user.role)) {
    return NextResponse.json(
      { message: "Nemáte oprávnění zobrazit dokument." },
      { status: 403 }
    )
  }

  const id = Number(params.id)

  if (!Number.isFinite(id)) {
    return NextResponse.json(
      { message: "Neplatné ID dokumentu." },
      { status: 400 }
    )
  }

  const doc = await prisma.employmentDocument.findUnique({
    where: { id },
    select: {
      id: true,
      type: true,
      status: true,
      data: true,
      isLocked: true,
      completedAt: true,
      expiresAt: true,
      lastEditedBy: true,
      lastEditedAt: true,
      lastEditSummary: true,
      onboarding: {
        select: {
          name: true,
          surname: true,
        },
      },
    },
  })

  if (!doc) {
    return NextResponse.json(
      { message: "Dokument nebyl nalezen." },
      { status: 404 }
    )
  }

  return NextResponse.json({ document: doc })
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ message: "Nejste přihlášeni." }, { status: 401 })
  }

  if (!canManageEmploymentDocuments(session.user.role)) {
    return NextResponse.json(
      { message: "Nemáte oprávnění upravovat dokument." },
      { status: 403 }
    )
  }

  const id = Number(params.id)

  if (!Number.isFinite(id)) {
    return NextResponse.json(
      { message: "Neplatné ID dokumentu." },
      { status: 400 }
    )
  }

  const existing = await prisma.employmentDocument.findUnique({
    where: { id },
    select: {
      id: true,
      type: true,
      status: true,
      isLocked: true,
      data: true,
      onboardingId: true,
    },
  })

  if (!existing) {
    return NextResponse.json(
      { message: "Dokument nebyl nalezen." },
      { status: 404 }
    )
  }

  if (existing.isLocked) {
    return NextResponse.json(
      { message: "Dokument je uzamčený. Nejdříve ho odemkněte." },
      { status: 423 }
    )
  }

  const wasAlreadyFilled =
    existing.status === DocumentStatus.COMPLETED ||
    existing.status === DocumentStatus.SIGNED

  const body = await req.json().catch(() => null)

  if (!body || typeof body !== "object" || !("data" in body)) {
    return NextResponse.json(
      { message: "Neplatná data dokumentu." },
      { status: 400 }
    )
  }

  let validatedData: unknown = body.data

  const schema =
    existing.type === EmploymentDocumentType.AFFIDAVIT
      ? affidavitSchema
      : existing.type === EmploymentDocumentType.PERSONAL_QUESTIONNAIRE
        ? personalQuestionnaireSchema
        : existing.type === EmploymentDocumentType.PAYROLL_INFO
          ? payrollInfoSchema
          : null

  if (schema) {
    const parsed = schema.safeParse(body.data)

    if (!parsed.success) {
      return NextResponse.json(
        {
          message:
            formatZodMessage(parsed.error) ||
            "Formulář obsahuje nevyplněné nebo chybné údaje.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      )
    }

    const existingData =
      existing.data &&
      typeof existing.data === "object" &&
      !Array.isArray(existing.data)
        ? (existing.data as Record<string, unknown>)
        : {}
    const knownKeys = getZodObjectKnownKeys(schema)
    const retiredFields = Object.fromEntries(
      Object.entries(existingData).filter(([key]) => !knownKeys.has(key))
    )

    validatedData = { ...retiredFields, ...parsed.data }
  }

  try {
    const editedBy =
      session.user.name ?? session.user.email ?? "neznámý uživatel"
    const editedAt = new Date()

    const changes = wasAlreadyFilled
      ? diffTopLevelFields(existing.type, existing.data, validatedData)
      : []
    const editSummary = summarizeChanges(changes)

    const doc = await prisma.employmentDocument.update({
      where: { id },
      data: {
        data: validatedData as Prisma.InputJsonValue,
        status: DocumentStatus.COMPLETED,
        completedAt: wasAlreadyFilled ? undefined : editedAt,
        lastEditedBy: editedBy,
        lastEditedAt: editedAt,
        lastEditSummary: editSummary,
      },
      select: {
        id: true,
        status: true,
        completedAt: true,
        type: true,
        isLocked: true,
        lastEditedBy: true,
        lastEditedAt: true,
        lastEditSummary: true,
      },
    })

    if (existing.onboardingId) {
      await recomputeOnboardingReadiness(existing.onboardingId)
    }

    await logEmploymentDocumentEvent({
      documentId: doc.id,
      action: "EDITED",
      by: (session.user as { id?: string }).id ?? null,
      byName: editedBy,
      byEmail: session.user.email ?? null,
      message: editSummary || "Dokument byl vyplněn interně.",
    })

    return NextResponse.json({ document: doc, changes })
  } catch (error) {
    console.error("PATCH /api/dokumenty/internal/[id] error", error)

    return NextResponse.json(
      { message: "Uložení dokumentu se nezdařilo." },
      { status: 500 }
    )
  }
}
