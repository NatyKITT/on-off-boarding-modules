import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"

import { prisma } from "@/lib/db"
import { getSiblingPrefillSuggestion } from "@/lib/employment-document-prefill"
import {
  canManageEmploymentDocuments,
  canReadEmploymentDocuments,
} from "@/lib/rbac"

import { InternalDocumentShell } from "./internal-document-shell"

export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"
export const revalidate = 0

type PageProps = {
  params: { id: string }
}

export default async function InternalDocumentPage({ params }: PageProps) {
  const session = await auth()

  if (!session?.user) {
    redirect("/signin")
  }

  const id = Number(params.id)

  if (!Number.isFinite(id)) {
    notFound()
  }

  const role = session.user.role

  if (!canReadEmploymentDocuments(role)) {
    redirect("/no-access")
  }

  const doc = await prisma.employmentDocument.findUnique({
    where: { id },
    select: {
      id: true,
      type: true,
      status: true,
      isLocked: true,
      data: true,
      createdAt: true,
      completedAt: true,
      lastEditedBy: true,
      lastEditedAt: true,
      lastEditSummary: true,
      onboarding: {
        select: {
          id: true,
          titleBefore: true,
          name: true,
          surname: true,
          titleAfter: true,
          department: true,
          unitName: true,
          positionName: true,
        },
      },
    },
  })

  if (!doc) {
    notFound()
  }

  const canEditInternalDocument = canManageEmploymentDocuments(role)

  const prefillSuggestion =
    doc.status === "DRAFT" && doc.onboarding
      ? await getSiblingPrefillSuggestion(doc.onboarding.id, doc.type)
      : null

  return (
    <main className="flex min-h-screen flex-col items-center bg-slate-50 py-10 dark:bg-slate-950">
      <div className="w-full max-w-3xl rounded-xl bg-white p-6 shadow-sm dark:bg-background">
        <InternalDocumentShell
          document={doc}
          canEdit={canEditInternalDocument}
          role={role}
          prefillSuggestion={prefillSuggestion}
        />
      </div>
    </main>
  )
}
