import { randomUUID } from "crypto"

import { NextResponse } from "next/server"

const ENVELOPE_DOMAIN = "onboarding.kitt6.cz"

function envelopeId() {
  return `<${randomUUID()}@${ENVELOPE_DOMAIN}>`
}

export function okEnvelope(data: unknown, extra?: Record<string, unknown>) {
  return NextResponse.json({
    id: envelopeId(),
    status: "ok",
    result: { code: 200, text: "ok" },
    data,
    ...extra,
  })
}

export function errEnvelope(httpStatus: number, text: string) {
  return NextResponse.json(
    {
      id: envelopeId(),
      status: "err",
      result: { code: httpStatus, text },
    },
    { status: httpStatus }
  )
}
