import { createHash, randomBytes } from "crypto"

import { NextRequest } from "next/server"

import { errEnvelope } from "@/lib/api-envelope"
import { prisma } from "@/lib/db"
import { canReadInternalApp } from "@/lib/rbac"

const TOKEN_PREFIX_LENGTH = 8

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export function generateApiToken() {
  const token = `obt_${randomBytes(32).toString("hex")}`

  return {
    token,
    tokenHash: hashToken(token),
    tokenPrefix: token.slice(0, TOKEN_PREFIX_LENGTH),
  }
}

function extractBearerToken(req: NextRequest) {
  const authHeader = req.headers.get("authorization")?.trim()
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice("Bearer ".length).trim()
  }

  return req.headers.get("x-api-key")?.trim() || null
}

export async function authenticateApiToken(req: NextRequest) {
  const token = extractBearerToken(req)
  if (!token) {
    return null
  }

  const tokenHash = hashToken(token)

  const apiToken = await prisma.apiToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  })

  if (!apiToken || apiToken.revokedAt) {
    return null
  }

  if (!canReadInternalApp(apiToken.user.role)) {
    return null
  }

  await prisma.apiToken.update({
    where: { id: apiToken.id },
    data: { lastUsedAt: new Date() },
  })

  return apiToken.user
}

export async function requireApiToken(req: NextRequest) {
  const user = await authenticateApiToken(req)

  if (!user) {
    return {
      user: null,
      response: errEnvelope(403, "forbidden: valid api token required"),
    }
  }

  return { user, response: null }
}
