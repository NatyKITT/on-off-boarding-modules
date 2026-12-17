import { NextRequest } from "next/server"
import { auth } from "@/auth"

import { logEmploymentDocumentEvent } from "@/lib/employment-document-events"
import { buildEmploymentDocumentPdf } from "@/lib/employment-document-pdf"
import { canReadEmploymentDocuments } from "@/lib/rbac"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function docTypeLabel(t: string) {
  switch (t) {
    case "AFFIDAVIT":
      return "Čestné prohlášení"
    case "PERSONAL_QUESTIONNAIRE":
      return "Osobní dotazník"
    case "PAYROLL_INFO":
      return "Dotazník pro vedení mzdové agendy"
    default:
      return t
  }
}

function sanitizeFilename(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await auth()

  if (!session?.user) {
    return new Response(JSON.stringify({ message: "Nejste přihlášeni." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    })
  }

  if (!canReadEmploymentDocuments(session.user.role)) {
    return new Response(
      JSON.stringify({ message: "Nemáte oprávnění zobrazit PDF dokument." }),
      {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }
    )
  }

  const id = Number(params.id)

  if (!id || Number.isNaN(id)) {
    return new Response(JSON.stringify({ message: "Neplatné ID dokumentu." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    })
  }

  try {
    const result = await buildEmploymentDocumentPdf(id)

    if (!result) {
      return new Response(
        JSON.stringify({ message: "Dokument nebyl nalezen." }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        }
      )
    }

    await logEmploymentDocumentEvent({
      documentId: id,
      action: "PDF_DOWNLOADED",
      by: (session.user as { id?: string }).id ?? null,
      byName: session.user.name ?? session.user.email ?? null,
      byEmail: session.user.email ?? null,
      message: "PDF dokumentu bylo staženo interně.",
    })

    const filename = `${sanitizeFilename(docTypeLabel(result.docType))}-${sanitizeFilename(result.employeeName || String(id))}.pdf`

    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    const details =
      error instanceof Error ? error.message : JSON.stringify(error)
    console.error("PDF generation error", error)

    return new Response(
      JSON.stringify({
        message: "Nepodařilo se vygenerovat PDF.",
        details,
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    )
  }
}
