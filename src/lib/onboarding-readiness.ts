import { prisma } from "@/lib/db"
import { ONBOARDING_TYPES } from "@/lib/employment-documents"

export async function isOnboardingDocumentsComplete(
  onboardingId: number,
  options?: { alreadyReachedReadyBefore?: boolean }
): Promise<boolean> {
  const documents = await prisma.employmentDocument.findMany({
    where: { onboardingId, type: { in: ONBOARDING_TYPES } },
    select: { type: true, status: true },
  })

  if (documents.length === 0) return false

  if (
    !options?.alreadyReachedReadyBefore &&
    documents.length < ONBOARDING_TYPES.length
  ) {
    return false
  }

  return documents.every((document) => document.status !== "DRAFT")
}

export async function recomputeOnboardingReadiness(
  onboardingId: number
): Promise<void> {
  const onboarding = await prisma.employeeOnboarding.findFirst({
    where: { id: onboardingId, deletedAt: null },
    select: {
      documentsReadinessStatus: true,
      documentsReadyAt: true,
      medicalExamRequestSentAt: true,
      onboardingInfoSentAt: true,
    },
  })

  if (!onboarding) return
  if (onboarding.documentsReadinessStatus === "LOCKED") return

  const documentsComplete = await isOnboardingDocumentsComplete(onboardingId, {
    alreadyReachedReadyBefore: Boolean(onboarding.documentsReadyAt),
  })
  const medicalExamSent = Boolean(onboarding.medicalExamRequestSentAt)
  const onboardingInfoSent = Boolean(onboarding.onboardingInfoSentAt)
  const isReady = documentsComplete && medicalExamSent && onboardingInfoSent

  const nextStatus = isReady ? "READY" : "IN_PROGRESS"

  if (nextStatus === onboarding.documentsReadinessStatus) return

  await prisma.employeeOnboarding.update({
    where: { id: onboardingId },
    data: {
      documentsReadinessStatus: nextStatus,
      documentsReadyAt: isReady ? new Date() : null,
    },
  })
}
