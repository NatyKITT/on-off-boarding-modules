import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

import { generateApiToken } from "@/lib/api-token"
import { prisma } from "@/lib/db"
import { canManageUsers } from "@/lib/rbac"
import { getCurrentUser } from "@/lib/session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const createSchema = z.object({
  userId: z.string().min(1),
  label: z.string().min(1).max(200),
})

export async function GET() {
  const currentUser = await getCurrentUser()
  if (!currentUser || !canManageUsers(currentUser.role)) {
    return NextResponse.json(
      { status: "error", message: "Nemáte oprávnění." },
      { status: 403 }
    )
  }

  const tokens = await prisma.apiToken.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      label: true,
      tokenPrefix: true,
      createdAt: true,
      lastUsedAt: true,
      revokedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          surname: true,
          email: true,
          role: true,
        },
      },
    },
  })

  return NextResponse.json({ status: "ok", data: tokens })
}

export async function POST(req: NextRequest) {
  const currentUser = await getCurrentUser()
  if (!currentUser || !canManageUsers(currentUser.role)) {
    return NextResponse.json(
      { status: "error", message: "Nemáte oprávnění." },
      { status: 403 }
    )
  }

  const body = await req.json().catch(() => null)
  const parsed = createSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      {
        status: "error",
        message: "Neplatná data.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    )
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
  })

  if (!targetUser) {
    return NextResponse.json(
      { status: "error", message: "Uživatel nenalezen." },
      { status: 404 }
    )
  }

  const { token, tokenHash, tokenPrefix } = generateApiToken()

  const created = await prisma.apiToken.create({
    data: {
      userId: targetUser.id,
      label: parsed.data.label,
      tokenHash,
      tokenPrefix,
      createdBy: currentUser.email,
    },
  })

  return NextResponse.json({
    status: "ok",
    data: { id: created.id, token },
  })
}
