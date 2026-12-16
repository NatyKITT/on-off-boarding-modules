import { NextRequest } from "next/server"
import {
  EmployeeChangeStatus,
  EmployeeChangeType,
  Prisma,
} from "@prisma/client"

import { changeSelect } from "@/lib/api-1-0-selects"
import { errEnvelope, okEnvelope } from "@/lib/api-envelope"
import { parseCursor, parseDateParam, parseLimit } from "@/lib/api-pagination"
import { requireApiToken } from "@/lib/api-token"
import { prisma } from "@/lib/db"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

export async function GET(req: NextRequest) {
  const { response } = await requireApiToken(req)
  if (response) return response

  const searchParams = req.nextUrl.searchParams
  const limit = parseLimit(searchParams)
  const cursor = parseCursor(searchParams)

  const from = parseDateParam(searchParams, "from")
  const to = parseDateParam(searchParams, "to")
  const since = parseDateParam(searchParams, "since")

  if (from.error || to.error || since.error) {
    return errEnvelope(400, "bad request: from/to/since must be valid dates")
  }

  const statusParam = searchParams.get("status")
  if (statusParam && !(statusParam in EmployeeChangeStatus)) {
    return errEnvelope(400, "bad request: invalid status value")
  }

  const typeParam = searchParams.get("type")
  if (typeParam && !(typeParam in EmployeeChangeType)) {
    return errEnvelope(400, "bad request: invalid type value")
  }

  const includeDeleted = searchParams.get("includeDeleted") === "true"

  const where: Prisma.EmployeeChangeWhereInput = {
    ...(includeDeleted ? {} : { deletedAt: null }),
    ...(statusParam ? { status: statusParam as EmployeeChangeStatus } : {}),
    ...(typeParam ? { type: typeParam as EmployeeChangeType } : {}),
    ...(since.value ? { updatedAt: { gte: since.value } } : {}),
    ...(from.value || to.value
      ? {
          effectiveDate: {
            ...(from.value ? { gte: from.value } : {}),
            ...(to.value ? { lte: to.value } : {}),
          },
        }
      : {}),
  }

  const rows = await prisma.employeeChange.findMany({
    where,
    select: changeSelect,
    orderBy: { id: "asc" },
    take: limit + 1,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
  })

  const hasMore = rows.length > limit
  const data = hasMore ? rows.slice(0, limit) : rows
  const nextCursor = hasMore ? data[data.length - 1].id : null

  return okEnvelope(data, { nextCursor })
}
