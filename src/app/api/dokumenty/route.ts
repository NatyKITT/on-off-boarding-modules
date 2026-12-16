import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"

import { prisma } from "@/lib/db"
import { detectIdentityMismatch } from "@/lib/employment-document-identity-check"
import { canReadEmploymentDocuments } from "@/lib/rbac"

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ message: "Nejste přihlášeni." }, { status: 401 })
  }

  if (!canReadEmploymentDocuments(session.user.role)) {
    return NextResponse.json(
      { message: "Nemáte oprávnění zobrazit dokumenty." },
      { status: 403 }
    )
  }

  const onboardingIdParam = req.nextUrl.searchParams.get("onboardingId")
  const onboardingId = onboardingIdParam ? Number(onboardingIdParam) : NaN

  if (!onboardingIdParam || Number.isNaN(onboardingId)) {
    return NextResponse.json(
      { message: "Neplatný parametr onboardingId." },
      { status: 400 }
    )
  }

  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ?? req.nextUrl.origin
  ).replace(/\/$/, "")

  const documents = await prisma.employmentDocument.findMany({
    where: { onboardingId },
    select: {
      id: true,
      type: true,
      status: true,
      createdAt: true,
      completedAt: true,
      fileUrl: true,
      accessHash: true,
      isLocked: true,
      expiresAt: true,
      sentAt: true,
      sentBy: true,
      lastEditedBy: true,
      lastEditedAt: true,
      data: true,
    },
    orderBy: { createdAt: "desc" },
  })

  const onboarding = await prisma.employeeOnboarding.findUnique({
    where: { id: onboardingId },
    select: {
      titleBefore: true,
      name: true,
      surname: true,
      titleAfter: true,
      email: true,
    },
  })

  const docsWithUrl = documents.map((document) => {
    const { data, ...rest } = document

    const identityMismatches =
      onboarding && data && typeof data === "object"
        ? detectIdentityMismatch(
            document.type,
            data as Record<string, unknown>,
            onboarding
          )
        : []

    return {
      ...rest,
      publicUrl: document.accessHash
        ? `${baseUrl}/dokumenty/${document.accessHash}`
        : null,
      identityMismatches: identityMismatches.length ? identityMismatches : null,
    }
  })

  return NextResponse.json({ documents: docsWithUrl })
}
