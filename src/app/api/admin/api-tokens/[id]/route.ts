import { NextRequest, NextResponse } from "next/server"

import { prisma } from "@/lib/db"
import { canManageUsers } from "@/lib/rbac"
import { getCurrentUser } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const currentUser = await getCurrentUser()
  if (!currentUser || !canManageUsers(currentUser.role)) {
    return NextResponse.json(
      { status: "error", message: "Nemáte oprávnění." },
      { status: 403 }
    )
  }

  const { id } = await params
  const tokenId = Number(id)

  if (!Number.isInteger(tokenId)) {
    return NextResponse.json(
      { status: "error", message: "Neplatné ID tokenu." },
      { status: 400 }
    )
  }

  const existing = await prisma.apiToken.findUnique({ where: { id: tokenId } })
  if (!existing) {
    return NextResponse.json(
      { status: "error", message: "Token nenalezen." },
      { status: 404 }
    )
  }

  await prisma.apiToken.update({
    where: { id: tokenId },
    data: { revokedAt: new Date(), revokedBy: currentUser.email },
  })

  return NextResponse.json({ status: "ok" })
}
