import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"

import { prisma } from "@/lib/db"
import { typeLabel } from "@/lib/employment-documents"
import { canEditInternalApp } from "@/lib/rbac"

export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json(
      { status: "error", message: "Nejste přihlášeni." },
      { status: 401 }
    )
  }

  if (!canEditInternalApp(session.user.role)) {
    return NextResponse.json(
      {
        status: "error",
        message: "Nemáte oprávnění zobrazit historii dokumentů.",
      },
      { status: 403 }
    )
  }

  const id = Number(params.id)

  if (!Number.isFinite(id)) {
    return NextResponse.json(
      { status: "error", message: "Neplatné ID zaměstnance." },
      { status: 400 }
    )
  }

  const events = await prisma.employmentDocumentEvent.findMany({
    where: { document: { onboardingId: id } },
    orderBy: { createdAt: "desc" },
    include: { document: { select: { type: true } } },
  })

  return NextResponse.json({
    status: "success",
    data: events.map((event) => ({
      id: event.id,
      action: event.action,
      by: event.byName || event.byEmail || event.by || null,
      message: event.message,
      createdAt: event.createdAt.toISOString(),
      typeLabel: typeLabel(event.document.type),
    })),
  })
}
