import { NextRequest } from "next/server"

import { changeSelect } from "@/lib/api-1-0-selects"
import { errEnvelope, okEnvelope } from "@/lib/api-envelope"
import { requireApiToken } from "@/lib/api-token"
import { prisma } from "@/lib/db"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { response } = await requireApiToken(req)
  if (response) return response

  const { id } = await params
  const idNum = Number(id)

  if (!Number.isInteger(idNum) || idNum <= 0) {
    return errEnvelope(400, "bad request: id must be a positive integer")
  }

  const includeDeleted =
    req.nextUrl.searchParams.get("includeDeleted") === "true"

  const row = await prisma.employeeChange.findUnique({
    where: { id: idNum },
    select: changeSelect,
  })

  if (!row || (row.deletedAt && !includeDeleted)) {
    return errEnvelope(
      404,
      "not found: zaměstnanecká změna s tímto id neexistuje"
    )
  }

  return okEnvelope(row)
}
