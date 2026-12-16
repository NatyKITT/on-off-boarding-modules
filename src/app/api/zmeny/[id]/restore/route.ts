import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/auth"

import { prisma } from "@/lib/db"
import { buildManagerNotifyPromptForRemoval } from "@/lib/new-record-manager-watch"
import { canWriteEmployeeChanges } from "@/lib/rbac"

export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

export async function POST(
  _: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json(
      { status: "error", message: "Nejste přihlášeni." },
      { status: 401 }
    )
  }

  if (!canWriteEmployeeChanges(session.user.role)) {
    return NextResponse.json(
      { status: "error", message: "Nemáte oprávnění obnovovat změny." },
      { status: 403 }
    )
  }

  const id = Number(params.id)

  if (!Number.isFinite(id)) {
    return NextResponse.json(
      { status: "error", message: "Neplatné ID." },
      { status: 400 }
    )
  }

  const record = await prisma.employeeChange.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      surname: true,
      deletedAt: true,
      appliedAt: true,
    },
  })

  if (!record) {
    return NextResponse.json(
      { status: "error", message: "Záznam nenalezen." },
      { status: 404 }
    )
  }

  if (!record.deletedAt) {
    return NextResponse.json(
      { status: "error", message: "Záznam není smazán." },
      { status: 409 }
    )
  }

  const userKey =
    (session.user as { id?: string; email?: string }).id ??
    session.user.email ??
    "unknown"

  await prisma.$transaction(async (tx) => {
    await tx.employeeChange.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
        deleteReason: null,
        updatedAt: new Date(),
      },
    })

    await tx.employeeChangeLog.create({
      data: {
        employeeId: record.id,
        userId: userKey,
        action: "RESTORED",
        field: "deleted_at",
        oldValue: record.deletedAt?.toISOString() ?? null,
        newValue: null,
      },
    })
  })

  const managerNotifyPrompt =
    record.appliedAt === null
      ? await buildManagerNotifyPromptForRemoval({
          kind: "EMPLOYEE_CHANGE",
          recordId: record.id,
          reason: "RECORD_RESTORED",
        })
      : null

  return NextResponse.json({
    status: "success",
    message: "Záznam byl úspěšně obnoven.",
    data: {
      id: record.id,
      name: `${record.name} ${record.surname}`,
    },
    managerNotifyPrompt,
  })
}
