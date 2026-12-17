"use client"

import * as React from "react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { DocumentStatus, EmploymentDocumentType } from "@prisma/client"
import { format } from "date-fns"
import { cs } from "date-fns/locale"
import {
  Eye,
  FileText,
  History as HistoryIcon,
  Lock,
  RotateCw,
  Trash2,
  Unlock,
} from "lucide-react"

import { useCurrentRole } from "@/hooks/use-current-role"
import { useToast } from "@/hooks/use-toast"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import {
  documentEventActionLabel,
  EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES,
  EMPLOYMENT_DOCUMENT_STATUS_LABELS,
  getEmploymentDocumentStatusKind,
  ONBOARDING_TYPES,
  typeLabel,
} from "@/lib/employment-documents"
import { canEditInternalApp } from "@/lib/rbac"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { UnsavedChangesDialog } from "@/components/common/unsaved-changes-dialog"
import { DocumentHistoryDialog } from "@/components/history/document-history-dialog"

import {
  MedicalExamRequestSection,
  type MedicalExamRequestSectionHandle,
} from "./medical-exam-request-section"
import {
  OnboardingInfoSection,
  type OnboardingInfoSectionHandle,
} from "./onboarding-info-section"

type IdentityMismatchItem = {
  field: string
  label: string
  expected: string
  actual: string
}

type EmploymentDocumentLite = {
  id: number
  type: EmploymentDocumentType
  status: DocumentStatus
  createdAt: string
  completedAt: string | null
  fileUrl: string | null
  publicUrl: string | null
  isLocked: boolean
  accessHash: string | null
  expiresAt?: string | null
  sentAt?: string | null
  sentBy?: string | null
  identityMismatches?: IdentityMismatchItem[] | null
  lastEditedBy?: string | null
  lastEditedAt?: string | null
}

function isDocExpired(doc: EmploymentDocumentLite) {
  return getEmploymentDocumentStatusKind(doc) === "SENT_EXPIRED"
}

function needsSending(doc: EmploymentDocumentLite) {
  return getEmploymentDocumentStatusKind(doc) === "NOT_SENT"
}

type EmployeeDocumentsDialogProps = {
  onboardingId: number
  email: string
  employeeName?: string
  positionName?: string | null
  department?: string | null
  unitName?: string | null
  startDate?: string | Date | null
  supervisorName?: string | null
  supervisorEmail?: string | null
  probationEvaluationSentAt?: string | Date | null
  probationEvaluationSentBy?: string | null
  onSent?: () => void
  onDocumentsChanged?: () => void
  readOnly?: boolean
  documentsReadinessStatus?: "IN_PROGRESS" | "READY" | "LOCKED" | null
}

type ActiveTab = "onboarding" | "medicalExam" | "onboardingInfo"

const ALL_TYPES: EmploymentDocumentType[] = [...ONBOARDING_TYPES]

function statusLabel(status: DocumentStatus) {
  switch (status) {
    case "DRAFT":
      return "Čeká na vyplnění"
    case "COMPLETED":
    case "SIGNED":
      return "Vyplněno"
    default:
      return status
  }
}

function formatDateTime(value?: string | Date | null) {
  if (!value) return null

  const date = value instanceof Date ? value : new Date(value)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return format(date, "d.M.yyyy H:mm", { locale: cs })
}

function wasEditedAfterCompletion(
  completedAt?: string | Date | null,
  lastEditedAt?: string | Date | null
) {
  if (!completedAt || !lastEditedAt) return false

  const completed = new Date(completedAt).getTime()
  const edited = new Date(lastEditedAt).getTime()

  return edited - completed > 60_000
}

const TAB_ACTIVE_CLASSES = {
  indigo:
    "bg-indigo-100 text-indigo-900 shadow-sm dark:bg-indigo-900/50 dark:text-indigo-100",
  amber:
    "bg-amber-100 text-amber-900 shadow-sm dark:bg-amber-900/50 dark:text-amber-100",
  emerald:
    "bg-emerald-100 text-emerald-900 shadow-sm dark:bg-emerald-900/50 dark:text-emerald-100",
} as const

const TAB_BG_CLASSES: Record<ActiveTab, string> = {
  onboarding: "bg-indigo-50/40 dark:bg-indigo-950/10",
  medicalExam: "bg-amber-50/40 dark:bg-amber-950/10",
  onboardingInfo: "bg-emerald-50/40 dark:bg-emerald-950/10",
}

function TabButton({
  active,
  onClick,
  color,
  children,
}: {
  active: boolean
  onClick: () => void
  color: keyof typeof TAB_ACTIVE_CLASSES
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onClick()
      }}
      className={
        active
          ? `rounded-md px-3 py-2 text-sm font-medium ${TAB_ACTIVE_CLASSES[color]}`
          : "rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      }
    >
      {children}
    </button>
  )
}

function HeaderInfoTile({
  label,
  value,
}: {
  label: string
  value?: string | null
}) {
  return (
    <div className="rounded-lg border bg-white px-2.5 py-1.5 shadow-sm dark:bg-background">
      <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="break-words text-sm font-medium leading-snug">
        {value || "–"}
      </div>
    </div>
  )
}

type DocumentCardProps = {
  doc: EmploymentDocumentLite
  needsResend: boolean
  sent: boolean
  lockingId: number | null
  regeneratingId: number | null
  resettingId: number | null
  docToReset: EmploymentDocumentLite | null
  readOnly: boolean
  canViewHistory: boolean
  onOpen: () => void
  onOpenPdf: () => void
  onToggleLock: () => void
  onRegenerate: () => void
  onReset: () => void
}

function DocumentCard({
  doc,
  needsResend,
  sent,
  lockingId,
  regeneratingId,
  resettingId,
  docToReset,
  readOnly,
  canViewHistory,
  onOpen,
  onOpenPdf,
  onToggleLock,
  onRegenerate,
  onReset,
}: DocumentCardProps) {
  const submittedAt = formatDateTime(doc.completedAt)
  const lastEditedAt = formatDateTime(doc.lastEditedAt)
  const sentAtLabel = formatDateTime(doc.sentAt)
  const edited = wasEditedAfterCompletion(doc.completedAt, doc.lastEditedAt)
  const statusKind = getEmploymentDocumentStatusKind(doc)
  const expired = statusKind === "SENT_EXPIRED"
  const expiresAtLabel = formatDateTime(doc.expiresAt)
  const hasMismatch = Boolean(doc.identityMismatches?.length)

  function stopDialogActionEvent(event: React.SyntheticEvent) {
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div
      className={`space-y-2 rounded-md border px-3 py-2.5 ${EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES[statusKind].card}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <span className="text-sm font-medium">{typeLabel(doc.type)}</span>

          <div className="space-y-0.5 text-xs text-muted-foreground">
            <div>Vytvořeno: {formatDateTime(doc.createdAt) ?? "—"}</div>

            {sentAtLabel && (
              <div>
                Odesláno: {sentAtLabel}
                {doc.sentBy ? `, ${doc.sentBy}` : ""}
              </div>
            )}

            {submittedAt && (
              <div>
                Vyplněno: {submittedAt}
                {!edited && doc.lastEditedBy ? `, ${doc.lastEditedBy}` : ""}
              </div>
            )}

            {edited && lastEditedAt && (
              <div>
                Naposledy upraveno: {lastEditedAt}
                {doc.lastEditedBy ? `, ${doc.lastEditedBy}` : ""}
              </div>
            )}

            {doc.status === "DRAFT" && expiresAtLabel && (
              <div className={expired ? "font-medium text-red-600" : ""}>
                {expired
                  ? `Platnost odkazu vypršela: ${expiresAtLabel}`
                  : `Odkaz platný do: ${expiresAtLabel}`}
              </div>
            )}
          </div>
        </div>

        <Badge
          variant="outline"
          className={`shrink-0 ${EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES[statusKind].badge}`}
        >
          {EMPLOYMENT_DOCUMENT_STATUS_LABELS[statusKind]}
        </Badge>
      </div>

      {hasMismatch && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
          <div className="font-medium">
            ⚠ Neshoda údajů se zadáním v nástupu:
          </div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {doc.identityMismatches!.map((item) => (
              <li key={item.field}>
                <span className="font-medium">{item.label}:</span> v nástupu „
                {item.expected}“, zaměstnanec vyplnil „{item.actual}“
              </li>
            ))}
          </ul>
        </div>
      )}

      <div
        className="flex flex-wrap items-center gap-2"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
      >
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-w-[76px]"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            stopDialogActionEvent(event)
            onOpen()
          }}
        >
          Otevřít
        </Button>

        {doc.status !== "DRAFT" && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-w-[56px]"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              stopDialogActionEvent(event)
              onOpenPdf()
            }}
          >
            PDF
          </Button>
        )}

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={onRegenerate}
          disabled={regeneratingId === doc.id || readOnly}
          title="Vymazat vyplněná data a vygenerovat nový odkaz k vyplnění"
        >
          {regeneratingId === doc.id ? (
            <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <RotateCw className="size-3" />
          )}
          Nový odkaz
        </Button>

        <Button
          size="icon"
          variant={doc.isLocked ? "default" : "outline"}
          className="size-7"
          onClick={onToggleLock}
          disabled={lockingId === doc.id || readOnly}
          title={doc.isLocked ? "Odemknout" : "Zamknout"}
        >
          {doc.isLocked ? (
            <Lock className="size-3" />
          ) : (
            <Unlock className="size-3" />
          )}
        </Button>

        <Button
          size="icon"
          variant="ghost"
          className="size-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={onReset}
          disabled={resettingId === doc.id || readOnly}
          title="Vymazat data (stejný odkaz zůstane platný)"
        >
          {resettingId === doc.id && docToReset?.id === doc.id ? (
            <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Trash2 className="size-4" />
          )}
        </Button>

        {canViewHistory && (
          <DocumentHistoryDialog
            title={`Historie – ${typeLabel(doc.type)}`}
            fetchUrl={`/api/dokumenty/internal/${doc.id}/history`}
            actionLabel={documentEventActionLabel}
            trigger={
              <Button
                size="icon"
                variant="outline"
                className="size-7"
                title="Historie dokumentu"
              >
                <HistoryIcon className="size-3" />
              </Button>
            }
          />
        )}

        {needsResend && (
          <span className="text-[10px] text-amber-600">
            po změně odešli odkaz znovu
          </span>
        )}

        {sent && !needsResend && (
          <span className="text-[10px] text-emerald-600">odkaz odeslán</span>
        )}
      </div>
    </div>
  )
}

export function EmployeeDocumentsDialog({
  onboardingId,
  email,
  employeeName,
  positionName,
  department,
  unitName,
  startDate,
  onSent,
  onDocumentsChanged,
  readOnly = false,
  documentsReadinessStatus,
}: EmployeeDocumentsDialogProps) {
  const [open, setOpen] = useState(false)

  const role = useCurrentRole()
  const canViewHistory = canEditInternalApp(role)

  const [activeTab, setActiveTab] = useState<ActiveTab>("onboarding")
  const [medicalExamDirty, setMedicalExamDirty] = useState(false)
  const [onboardingInfoDirty, setOnboardingInfoDirty] = useState(false)
  const { isDialogOpen, guardAction, closeDialog, proceed } =
    useUnsavedChangesGuard(medicalExamDirty || onboardingInfoDirty)

  const [documents, setDocuments] = useState<EmploymentDocumentLite[]>([])
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendingOnboardingInfo, setSendingOnboardingInfo] = useState(false)
  const [onboardingInfoSentAt, setOnboardingInfoSentAt] = useState<
    string | null
  >(null)
  const [assigning, setAssigning] = useState(false)
  const [resettingId, setResettingId] = useState<number | null>(null)
  const [regeneratingId, setRegeneratingId] = useState<number | null>(null)
  const [lockingId, setLockingId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [formsPreviewLoading, setFormsPreviewLoading] = useState(false)
  const [formsPreviewOpen, setFormsPreviewOpen] = useState(false)
  const [formsPreviewHtml, setFormsPreviewHtml] = useState<string | null>(null)

  const [emailInput, setEmailInput] = useState(email)
  const [emailSelection, setEmailSelection] = useState<
    EmploymentDocumentType[]
  >([])
  const [pdfEmailSelection, setPdfEmailSelection] = useState<
    EmploymentDocumentType[]
  >([])
  const [sendingPdf, setSendingPdf] = useState(false)
  const [pdfSentTypes, setPdfSentTypes] = useState<EmploymentDocumentType[]>([])
  const [sentTypes, setSentTypes] = useState<EmploymentDocumentType[]>([])
  const [needsResendTypes, setNeedsResendTypes] = useState<
    EmploymentDocumentType[]
  >([])
  const [createSelection, setCreateSelection] =
    useState<EmploymentDocumentType[]>(ONBOARDING_TYPES)

  const [docToReset, setDocToReset] = useState<EmploymentDocumentLite | null>(
    null
  )
  const [docToRegenerate, setDocToRegenerate] =
    useState<EmploymentDocumentLite | null>(null)
  const [renewingExpired, setRenewingExpired] = useState(false)

  const [medicalExamReadiness, setMedicalExamReadiness] = useState<{
    ready: boolean
    blockedReason: string | null
    alreadySentAt: string | null
  } | null>(null)
  const [documentsReadiness, setDocumentsReadiness] = useState<{
    status: "IN_PROGRESS" | "READY" | "LOCKED"
    readyAt: string | null
    lockedAt: string | null
    lockedBy: string | null
  } | null>(null)
  const [locking, setLocking] = useState(false)
  const [unlocking, setUnlocking] = useState(false)

  const emailSectionRef = useRef<HTMLElement | null>(null)
  const medicalExamSectionRef = useRef<MedicalExamRequestSectionHandle | null>(
    null
  )
  const onboardingInfoSectionRef = useRef<OnboardingInfoSectionHandle | null>(
    null
  )

  const { toast } = useToast()

  const knownDocuments = useMemo(
    () => documents.filter((doc) => ALL_TYPES.includes(doc.type)),
    [documents]
  )

  const onboardingDocuments = useMemo(
    () => knownDocuments.filter((doc) => ONBOARDING_TYPES.includes(doc.type)),
    [knownDocuments]
  )

  const expiredOnboardingDocuments = useMemo(
    () => onboardingDocuments.filter(isDocExpired),
    [onboardingDocuments]
  )

  const completedOnboardingDocuments = useMemo(
    () => onboardingDocuments.filter((doc) => doc.status !== "DRAFT"),
    [onboardingDocuments]
  )

  const documentsByType = useMemo(() => {
    const map = new Map<EmploymentDocumentType, EmploymentDocumentLite>()

    for (const doc of knownDocuments) {
      map.set(doc.type, doc)
    }

    return map
  }, [knownDocuments])

  const existingTypes = useMemo(
    () => new Set(knownDocuments.map((doc) => doc.type)),
    [knownDocuments]
  )

  function getPublicUrlForDoc(doc: EmploymentDocumentLite): string | null {
    return doc.publicUrl ?? null
  }

  const loadDocuments = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setLoading(true)
      setError(null)

      try {
        const res = await fetch(`/api/dokumenty?onboardingId=${onboardingId}`, {
          cache: "no-store",
        })

        if (!res.ok) {
          throw new Error("Nepodařilo se načíst dokumenty.")
        }

        const json = await res.json()
        const list = (json?.documents as EmploymentDocumentLite[]) ?? []

        setDocuments(list)

        return list
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : "Nepodařilo se načíst dokumenty. Zkuste to prosím znovu."
        )
        setDocuments([])

        return []
      } finally {
        if (!opts?.silent) setLoading(false)
      }
    },
    [onboardingId]
  )

  const loadMedicalExamReadiness = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/nastupy/${onboardingId}/medical-exam-request`,
        { cache: "no-store" }
      )
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        setMedicalExamReadiness(null)
        return
      }

      const data = json?.data as
        | {
            personalQuestionnaireCompletedAt: string | null
            questionnaireBirthDate: string | null
            questionnaireStreet: string | null
            questionnaireCity: string | null
            medicalExamBirthDate: string | null
            medicalExamAddress: string | null
            medicalExamJobTitle: string | null
            medicalExamJobDescription: string | null
            medicalExamWorkCategory: string | null
            medicalExamType: string | null
            medicalExamExamReason: string | null
            medicalExamVariant: string | null
            medicalExamSignedAt: string | null
            medicalExamRequestSentAt: string | null
            medicalExamRequestSentMessage: string | null
            documentsReadinessStatus: "IN_PROGRESS" | "READY" | "LOCKED"
            documentsReadyAt: string | null
            documentsLockedAt: string | null
            documentsLockedBy: string | null
          }
        | undefined

      if (!data) {
        setMedicalExamReadiness(null)
        setDocumentsReadiness(null)
        return
      }

      setDocumentsReadiness({
        status: data.documentsReadinessStatus,
        readyAt: data.documentsReadyAt,
        lockedAt: data.documentsLockedAt,
        lockedBy: data.documentsLockedBy,
      })

      const hasIdentityData =
        Boolean(data.questionnaireBirthDate || data.medicalExamBirthDate) &&
        Boolean(
          (data.questionnaireStreet && data.questionnaireCity) ||
            data.medicalExamAddress
        )

      const blockedReason = !hasIdentityData
        ? "chybí datum narození a adresa trvalého pobytu (vyplní zaměstnanec v dotazníku, nebo je doplní personální oddělení v záložce „Lékařská prohlídka“)"
        : !data.medicalExamJobTitle ||
            !data.medicalExamJobDescription ||
            !data.medicalExamWorkCategory ||
            !data.medicalExamType ||
            !data.medicalExamVariant
          ? "v záložce „Lékařská prohlídka“ ještě nejsou vyplněné všechny povinné údaje"
          : data.medicalExamType !== "vstupní" && !data.medicalExamExamReason
            ? "u zvoleného druhu prohlídky chybí důvod k jejímu provedení"
            : !data.medicalExamSignedAt
              ? "žádost ještě není elektronicky podepsaná"
              : null

      setMedicalExamReadiness({
        ready: !blockedReason,
        blockedReason,
        alreadySentAt: data.medicalExamRequestSentAt,
      })
    } catch {
      setMedicalExamReadiness(null)
      setDocumentsReadiness(null)
    }
  }, [onboardingId])

  async function handleLockDocuments() {
    setLocking(true)

    try {
      const res = await fetch(`/api/nastupy/${onboardingId}/documents-lock`, {
        method: "POST",
        credentials: "include",
      })
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Zamknutí se nezdařilo.")
      }

      toast({
        title: "Uzamčeno",
        description: "Nástupní dokumenty jsou označené jako hotové.",
      })
      await loadMedicalExamReadiness()
    } catch (err) {
      toast({
        title: "Chyba při zamykání",
        description:
          err instanceof Error ? err.message : "Zamknutí se nezdařilo.",
        variant: "destructive",
      })
    } finally {
      setLocking(false)
    }
  }

  async function handleUnlockDocuments() {
    setUnlocking(true)

    try {
      const res = await fetch(`/api/nastupy/${onboardingId}/documents-unlock`, {
        method: "POST",
        credentials: "include",
      })
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Odemknutí se nezdařilo.")
      }

      toast({ title: "Odemčeno", description: "Dokumenty lze zase upravovat." })
      await loadMedicalExamReadiness()
    } catch (err) {
      toast({
        title: "Chyba při odemykání",
        description:
          err instanceof Error ? err.message : "Odemknutí se nezdařilo.",
        variant: "destructive",
      })
    } finally {
      setUnlocking(false)
    }
  }

  useEffect(() => {
    if (!open) return

    setActiveTab("onboarding")
    setEmailInput(email)
    setSentTypes([])
    setNeedsResendTypes([])
    setPdfSentTypes([])
    setError(null)
    void loadMedicalExamReadiness()

    void (async () => {
      const list = await loadDocuments()
      const defaultSelection = list
        .filter((doc) => ONBOARDING_TYPES.includes(doc.type))
        .filter((doc) => Boolean(getPublicUrlForDoc(doc)) && needsSending(doc))
        .map((doc) => doc.type)

      setEmailSelection(defaultSelection)

      const defaultPdfSelection = list
        .filter((doc) => ONBOARDING_TYPES.includes(doc.type))
        .filter((doc) => doc.status !== "DRAFT")
        .map((doc) => doc.type)

      setPdfEmailSelection(defaultPdfSelection)
    })()
  }, [open, email, loadDocuments, loadMedicalExamReadiness])

  async function handleGenerateSelected() {
    const toCreate = createSelection.filter((type) => !existingTypes.has(type))

    if (!toCreate.length) return

    setAssigning(true)
    setError(null)

    try {
      for (const type of toCreate) {
        const res = await fetch("/api/dokumenty/assign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ onboardingId, documentType: type }),
        })

        if (!res.ok) {
          const response = await res.json().catch(() => null)

          throw new Error(
            response?.message ??
              `Vytvoření dokumentu typu ${typeLabel(type)} se nezdařilo.`
          )
        }
      }

      const refreshed = await loadDocuments()
      const defaultSelection = refreshed
        .filter((doc) => ONBOARDING_TYPES.includes(doc.type))
        .filter((doc) => Boolean(getPublicUrlForDoc(doc)) && needsSending(doc))
        .map((doc) => doc.type)

      setEmailSelection(defaultSelection)

      toast({
        title: "Dokumenty vytvořeny",
        description: "Vybrané dokumenty byly úspěšně vygenerovány.",
      })
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Vytvoření dokumentů se nezdařilo. Zkuste to prosím znovu."

      setError(message)

      toast({
        title: "Chyba při vytváření dokumentů",
        description: message,
        variant: "destructive",
      })
    } finally {
      setAssigning(false)
    }
  }

  async function handleToggleLock(doc: EmploymentDocumentLite) {
    setLockingId(doc.id)
    setError(null)

    try {
      const res = await fetch(`/api/dokumenty/internal/${doc.id}/lock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locked: !doc.isLocked }),
      })

      if (!res.ok) {
        const response = await res.json().catch(() => null)

        throw new Error(
          response?.message ?? "Nepodařilo se změnit stav zámku dokumentu."
        )
      }

      const json = (await res.json()) as {
        document: { id: number; isLocked: boolean }
      }

      setDocuments((previous) =>
        previous.map((item) =>
          item.id === json.document.id
            ? { ...item, isLocked: json.document.isLocked }
            : item
        )
      )

      toast({
        title: json.document.isLocked ? "Dokument zamčen" : "Dokument odemčen",
        description: json.document.isLocked
          ? "Dokument nyní nelze upravovat."
          : "Dokument je znovu otevřený k úpravám.",
      })
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Nepodařilo se změnit stav zámku. Zkuste to prosím znovu."

      setError(message)

      toast({
        title: "Chyba při změně zámku",
        description: message,
        variant: "destructive",
      })
    } finally {
      setLockingId(null)
    }
  }

  async function handleSendEmail(opts?: {
    forceIncludeMedicalExam?: boolean
    docTypesOverride?: EmploymentDocumentType[]
  }) {
    const includeMedicalExamNow = opts?.forceIncludeMedicalExam ?? false
    const docTypesToSend = opts?.docTypesOverride ?? emailSelection
    const selectedDocs = onboardingDocuments
      .map((doc) => {
        const url = getPublicUrlForDoc(doc)

        return url && docTypesToSend.includes(doc.type)
          ? { ...doc, effectiveUrl: url }
          : null
      })
      .filter(Boolean) as (EmploymentDocumentLite & { effectiveUrl: string })[]

    const sendMedicalExam =
      includeMedicalExamNow && Boolean(medicalExamReadiness?.ready)

    if ((!selectedDocs.length && !sendMedicalExam) || !emailInput) return

    setSending(true)
    setError(null)

    try {
      const res = await fetch("/api/dokumenty/send-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailInput,
          employeeName,
          onboardingId,
          documents: selectedDocs.map((doc) => ({
            id: doc.id,
            url: doc.effectiveUrl,
            type: doc.type,
          })),
          includeMedicalExam: sendMedicalExam,
        }),
      })

      if (!res.ok) {
        const response = await res.json().catch(() => null)

        throw new Error(response?.message ?? "Odeslání e-mailu se nezdařilo.")
      }

      const justSentTypes = selectedDocs.map((doc) => doc.type)

      setSentTypes(justSentTypes)
      setNeedsResendTypes((previous) =>
        previous.filter((type) => !justSentTypes.includes(type))
      )

      if (sendMedicalExam) {
        void loadMedicalExamReadiness()
      }

      onSent?.()

      toast({
        title: "E-mail odeslán",
        description:
          sendMedicalExam && selectedDocs.length > 0
            ? "Zaměstnanci byly odeslány odkazy na vybrané dokumenty a žádost o pracovnělékařskou prohlídku."
            : sendMedicalExam
              ? "Zaměstnanci byla odeslána žádost o pracovnělékařskou prohlídku."
              : "Zaměstnanci byly odeslány odkazy na vybrané dokumenty.",
      })
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Odeslání e-mailu se nezdařilo. Zkuste to prosím znovu."

      setError(message)

      toast({
        title: "Chyba při odesílání e-mailu",
        description: message,
        variant: "destructive",
      })
    } finally {
      setSending(false)
    }
  }

  async function handlePreviewFormsEmail() {
    const selectedDocs = onboardingDocuments
      .map((doc) => {
        const url = getPublicUrlForDoc(doc)

        return url && emailSelection.includes(doc.type)
          ? { ...doc, effectiveUrl: url }
          : null
      })
      .filter(Boolean) as (EmploymentDocumentLite & { effectiveUrl: string })[]

    if (!selectedDocs.length) return

    setFormsPreviewLoading(true)

    try {
      const res = await fetch("/api/dokumenty/send-link/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingId,
          documents: selectedDocs.map((doc) => ({
            id: doc.id,
            url: doc.effectiveUrl,
            type: doc.type,
          })),
        }),
      })
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Náhled se nezdařil.")
      }

      setFormsPreviewHtml(json.html)
      setFormsPreviewOpen(true)
    } catch (error) {
      toast({
        title: "Chyba při zobrazení náhledu",
        description:
          error instanceof Error ? error.message : "Náhled se nezdařil.",
        variant: "destructive",
      })
    } finally {
      setFormsPreviewLoading(false)
    }
  }

  async function handleSendOnboardingInfo() {
    if (!emailInput) return

    setSendingOnboardingInfo(true)

    try {
      const res = await fetch(
        `/api/nastupy/${onboardingId}/onboarding-info/send`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ to: emailInput }),
        }
      )

      if (!res.ok) {
        const response = await res.json().catch(() => null)

        throw new Error(response?.message ?? "Odeslání e-mailu se nezdařilo.")
      }

      setOnboardingInfoSentAt(new Date().toISOString())

      toast({
        title: "E-mail odeslán",
        description: "Zaměstnanci byly odeslány nástupní informace.",
      })
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Odeslání e-mailu se nezdařilo. Zkuste to prosím znovu."

      toast({
        title: "Chyba při odesílání e-mailu",
        description: message,
        variant: "destructive",
      })
    } finally {
      setSendingOnboardingInfo(false)
    }
  }

  async function handleSendPdf() {
    const selectedIds = completedOnboardingDocuments
      .filter((doc) => pdfEmailSelection.includes(doc.type))
      .map((doc) => doc.id)

    if (!selectedIds.length || !emailInput) return

    setSendingPdf(true)
    setError(null)

    try {
      const res = await fetch("/api/dokumenty/send-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailInput,
          onboardingId,
          documentIds: selectedIds,
        }),
      })

      if (!res.ok) {
        const response = await res.json().catch(() => null)

        throw new Error(response?.message ?? "Odeslání PDF se nezdařilo.")
      }

      setPdfSentTypes(
        completedOnboardingDocuments
          .filter((doc) => selectedIds.includes(doc.id))
          .map((doc) => doc.type)
      )

      toast({
        title: "PDF odesláno",
        description: "Vyplněné dokumenty byly odeslány e-mailem v příloze.",
      })
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Odeslání PDF se nezdařilo. Zkuste to prosím znovu."

      setError(message)

      toast({
        title: "Chyba při odesílání PDF",
        description: message,
        variant: "destructive",
      })
    } finally {
      setSendingPdf(false)
    }
  }

  async function handleResetDocumentConfirmed(doc: EmploymentDocumentLite) {
    setResettingId(doc.id)
    setError(null)

    try {
      const res = await fetch(`/api/dokumenty/internal/${doc.id}/reset`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
      })

      if (!res.ok) {
        const response = await res.json().catch(() => null)

        throw new Error(response?.message ?? "Reset dokumentu se nezdařil.")
      }

      const updated = (await res.json()) as {
        id: number
        status: DocumentStatus
        completedAt: string | null
        type: EmploymentDocumentType
      }

      setDocuments((previous) =>
        previous.map((docItem) =>
          docItem.id === updated.id
            ? {
                ...docItem,
                status: updated.status,
                completedAt: updated.completedAt,
              }
            : docItem
        )
      )

      setSentTypes((previous) =>
        previous.filter((type) => type !== updated.type)
      )
      setNeedsResendTypes((previous) =>
        previous.includes(updated.type) ? previous : [...previous, updated.type]
      )
      setEmailSelection((previous) =>
        previous.includes(updated.type) ? previous : [...previous, updated.type]
      )

      onDocumentsChanged?.()

      toast({
        title: "Dokument obnoven",
        description: "Vyplněná data byla smazána. Odkaz zůstává stejný.",
      })
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Reset dokumentu se nezdařil. Zkuste to prosím znovu."

      setError(message)

      toast({
        title: "Chyba při resetu dokumentu",
        description: message,
        variant: "destructive",
      })
    } finally {
      setResettingId(null)
      setDocToReset(null)
    }
  }

  async function handleRegenerateConfirmed(doc: EmploymentDocumentLite) {
    setRegeneratingId(doc.id)
    setError(null)

    try {
      const res = await fetch(`/api/dokumenty/internal/${doc.id}/regenerate`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
      })

      if (!res.ok) {
        const response = await res.json().catch(() => null)

        throw new Error(response?.message ?? "Obnovení odkazu se nezdařilo.")
      }

      await loadDocuments({ silent: true })

      setSentTypes((previous) => previous.filter((type) => type !== doc.type))
      setNeedsResendTypes((previous) =>
        previous.includes(doc.type) ? previous : [...previous, doc.type]
      )
      setEmailSelection([doc.type])

      onDocumentsChanged?.()

      toast({
        title: "Odkaz obnoven",
        description:
          "Byl vygenerován nový odkaz. Nezapomeňte znovu odeslat e-mail.",
      })

      emailSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      })
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Obnovení odkazu se nezdařilo. Zkuste to prosím znovu."

      setError(message)

      toast({
        title: "Chyba při obnově odkazu",
        description: message,
        variant: "destructive",
      })
    } finally {
      setRegeneratingId(null)
      setDocToRegenerate(null)
    }
  }

  async function handleRenewExpiredAndPrepareSend() {
    const expired = expiredOnboardingDocuments

    if (!expired.length || renewingExpired) return

    setRenewingExpired(true)
    setError(null)

    const failed: string[] = []

    for (const doc of expired) {
      setRegeneratingId(doc.id)

      try {
        const res = await fetch(
          `/api/dokumenty/internal/${doc.id}/regenerate`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
          }
        )

        if (!res.ok) {
          const response = await res.json().catch(() => null)

          throw new Error(response?.message ?? "Obnovení odkazu se nezdařilo.")
        }
      } catch (error) {
        failed.push(typeLabel(doc.type))
        console.error("Renew expired document failed:", error)
      }
    }

    setRegeneratingId(null)
    await loadDocuments({ silent: true })

    const renewedTypes = expired
      .map((doc) => doc.type)
      .filter((type) => !failed.includes(typeLabel(type)))

    setSentTypes((previous) =>
      previous.filter((type) => !renewedTypes.includes(type))
    )
    setNeedsResendTypes((previous) => {
      const next = new Set(previous)
      renewedTypes.forEach((type) => next.add(type))
      return Array.from(next)
    })
    setEmailSelection(renewedTypes)

    onDocumentsChanged?.()

    setRenewingExpired(false)

    if (renewedTypes.length > 0) {
      toast({
        title: "Odkazy obnoveny",
        description: `Nové odkazy byly vygenerovány pro: ${renewedTypes
          .map((type) => typeLabel(type))
          .join(
            ", "
          )}. Zkontrolujte e-mail níže a odešlete ho tlačítkem „Odeslat e-mail s odkazy".`,
      })
    }

    if (failed.length > 0) {
      toast({
        title: "Některé odkazy se obnovit nepodařilo",
        description: failed.join(", "),
        variant: "destructive",
      })
    }

    emailSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    })
  }

  function openDocument(doc: EmploymentDocumentLite) {
    setOpen(false)

    // Plná navigace obchází klientskou router cache Next.js, která by
    // jinak mohla po vyplnění dokumentu zobrazit starou (prázdnou) verzi.
    window.setTimeout(() => {
      window.location.href = `/dokumenty/internal/${doc.id}`
    }, 80)
  }

  function openPdf(doc: EmploymentDocumentLite) {
    window.open(
      `/api/dokumenty/internal/${doc.id}/pdf`,
      "_blank",
      "noopener,noreferrer"
    )
  }

  function switchTab(next: ActiveTab) {
    if (next === activeTab) return
    guardAction(() => setActiveTab(next))
  }

  function handleDialogOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setOpen(true)
      return
    }

    guardAction(() => {
      setOpen(false)
      setDocToReset(null)
      setDocToRegenerate(null)
    })
  }

  function handleOpenDocumentsClick(
    event: React.MouseEvent<HTMLButtonElement>
  ) {
    event.preventDefault()
    event.stopPropagation()
    setOpen(true)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <Button
          type="button"
          size="sm"
          variant={
            documentsReadinessStatus === "READY" ||
            documentsReadinessStatus === "LOCKED"
              ? "default"
              : "outline"
          }
          title="Dokumenty k nástupu"
          className={
            documentsReadinessStatus === "READY" ||
            documentsReadinessStatus === "LOCKED"
              ? "inline-flex items-center justify-center gap-1 bg-emerald-600 text-white hover:bg-emerald-700"
              : "inline-flex items-center justify-center gap-1"
          }
          onPointerDown={(event) => event.stopPropagation()}
          onClick={handleOpenDocumentsClick}
        >
          <FileText className="size-4" />
          <span className="hidden pt-1.5 sm:inline">Dokumenty</span>
        </Button>

        <DialogContent
          className="flex max-h-[95svh] w-[calc(100vw-2rem)] max-w-4xl flex-col gap-0 p-0"
          style={{ overscrollBehavior: "contain" }}
          onInteractOutside={(event) => {
            event.preventDefault()
          }}
        >
          <DialogHeader className="shrink-0 border-b border-teal-200 bg-teal-50 p-4 pr-12 dark:border-teal-900/60 dark:bg-teal-950/30 sm:px-6 sm:pr-14">
            <div className="flex items-center justify-between gap-2">
              <DialogTitle className="text-xl font-semibold leading-snug">
                Dokumenty k nástupu
              </DialogTitle>
            </div>
            <DialogDescription className="sr-only">
              Správa nástupních dokumentů, žádosti o pracovnělékařskou prohlídku
              a nástupních informací.
            </DialogDescription>

            <div className="mt-2 rounded-lg border bg-white px-3 py-2 text-base font-semibold leading-snug text-foreground shadow-sm dark:bg-background">
              {employeeName || "–"}
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <HeaderInfoTile label="Pozice" value={positionName} />
              <HeaderInfoTile label="Odbor" value={department} />
              <HeaderInfoTile label="Oddělení" value={unitName} />
              <HeaderInfoTile
                label="Datum nástupu"
                value={
                  startDate
                    ? format(new Date(startDate), "d.M.yyyy", { locale: cs })
                    : null
                }
              />
            </div>
          </DialogHeader>

          {documentsReadiness &&
            documentsReadiness.status !== "IN_PROGRESS" && (
              <div className="flex shrink-0 items-center justify-between gap-2 border-b bg-muted/30 px-4 py-2 text-xs sm:px-6">
                {documentsReadiness.status === "LOCKED" ? (
                  <>
                    <span className="text-emerald-700">
                      Uzamčeno jako hotové
                      {documentsReadiness.lockedAt
                        ? ` ${new Date(documentsReadiness.lockedAt).toLocaleString("cs-CZ")}`
                        : ""}
                      {documentsReadiness.lockedBy
                        ? ` (${documentsReadiness.lockedBy})`
                        : ""}
                      .
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleUnlockDocuments()}
                      disabled={unlocking}
                    >
                      {unlocking ? "Odemykám…" : "Odemknout"}
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="text-amber-700">
                      Nástupní dokumenty i žádost o prohlídku jsou 100 % hotové
                      – lze označit jako dokončené.
                    </span>
                    <Button
                      size="sm"
                      onClick={() => void handleLockDocuments()}
                      disabled={locking}
                    >
                      {locking ? "Zamykám…" : "Označit jako hotové a zamknout"}
                    </Button>
                  </>
                )}
              </div>
            )}

          <div className="shrink-0 border-b bg-muted/40 p-2 sm:px-4">
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted p-1">
              <TabButton
                active={activeTab === "onboarding"}
                onClick={() => switchTab("onboarding")}
                color="indigo"
              >
                Nástupní formuláře
              </TabButton>

              <TabButton
                active={activeTab === "medicalExam"}
                onClick={() => switchTab("medicalExam")}
                color="amber"
              >
                Lékařská prohlídka
              </TabButton>

              <TabButton
                active={activeTab === "onboardingInfo"}
                onClick={() => switchTab("onboardingInfo")}
                color="emerald"
              >
                Nástupní informace
              </TabButton>
            </div>
          </div>

          <div
            className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${TAB_BG_CLASSES[activeTab]}`}
            data-lenis-prevent=""
            onWheelCapture={(event) => event.stopPropagation()}
          >
            <div className="space-y-5 p-4 sm:px-6">
              {error && (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </p>
              )}

              {activeTab === "onboarding" && (
                <>
                  <section className="space-y-4">
                    <div className="space-y-2 rounded-md border bg-white p-3 text-sm dark:bg-background">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-medium">Vytvoření dokumentů</div>

                        <div className="flex flex-wrap items-center gap-2">
                          {canViewHistory && (
                            <DocumentHistoryDialog
                              title="Historie – nástupní dokumenty"
                              fetchUrl={`/api/nastupy/${onboardingId}/documents-history`}
                              actionLabel={documentEventActionLabel}
                              trigger={
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="gap-1.5 bg-white dark:bg-background"
                                >
                                  <HistoryIcon className="size-4" />
                                  Historie
                                </Button>
                              }
                            />
                          )}

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void loadDocuments()}
                            disabled={loading}
                            title="Znovu načíst aktuální stav dokumentů (např. pokud byly upraveny jinde)"
                            className="bg-white dark:bg-background"
                          >
                            Obnovit seznam
                          </Button>
                        </div>
                      </div>

                      <p className="text-xs text-muted-foreground">
                        Dokumenty vyplňované při nástupu zaměstnance.
                      </p>

                      <div className="grid gap-2 md:grid-cols-2">
                        {ONBOARDING_TYPES.map((type) => {
                          const exists = existingTypes.has(type)
                          const checked = createSelection.includes(type)

                          return (
                            <label
                              key={type}
                              className="flex items-center gap-2 rounded-md border bg-background px-2 py-1.5 text-xs md:text-sm"
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(value) => {
                                  const isChecked = value === true

                                  setCreateSelection((previous) =>
                                    isChecked
                                      ? [...previous, type]
                                      : previous.filter((item) => item !== type)
                                  )
                                }}
                              />

                              <span className="flex-1">{typeLabel(type)}</span>

                              {exists && (
                                <span className="text-[10px] text-muted-foreground">
                                  již existuje
                                </span>
                              )}
                            </label>
                          )
                        })}
                      </div>

                      <Button
                        size="sm"
                        onClick={() => void handleGenerateSelected()}
                        disabled={
                          assigning ||
                          readOnly ||
                          !createSelection.some(
                            (type) =>
                              !existingTypes.has(type) &&
                              ONBOARDING_TYPES.includes(type)
                          )
                        }
                        className="mt-1 flex items-center gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        {assigning && (
                          <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        )}
                        Vygenerovat vybrané dokumenty
                      </Button>
                    </div>
                  </section>

                  <section className="space-y-2 rounded-md border bg-white p-3 text-sm dark:bg-background">
                    <div className="font-medium">Nástupní dokumenty</div>

                    {expiredOnboardingDocuments.length > 0 && !readOnly && (
                      <div className="flex flex-col gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-2.5 text-sm dark:border-red-900 dark:bg-red-950/20 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-red-800 dark:text-red-300">
                          <span className="font-medium">
                            Platnost odkazu vypršela u:
                          </span>{" "}
                          {expiredOnboardingDocuments
                            .map((doc) => typeLabel(doc.type))
                            .join(", ")}
                          . Zaměstnanec se přes tyto odkazy už nedostane k
                          vyplnění.
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          className="shrink-0 gap-1.5 bg-red-600 text-white hover:bg-red-700"
                          onClick={() =>
                            void handleRenewExpiredAndPrepareSend()
                          }
                          disabled={renewingExpired}
                        >
                          {renewingExpired ? (
                            <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          ) : (
                            <RotateCw className="size-3" />
                          )}
                          Vygenerovat nové odkazy
                        </Button>
                      </div>
                    )}

                    {loading ? (
                      <div className="flex items-center justify-center py-4 text-sm text-muted-foreground">
                        Načítám dokumenty…
                      </div>
                    ) : onboardingDocuments.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Zatím nejsou přiřazeny žádné nástupní dokumenty.
                      </p>
                    ) : (
                      <div className="space-y-2 text-sm">
                        {onboardingDocuments.map((doc) => (
                          <DocumentCard
                            key={doc.id}
                            doc={doc}
                            needsResend={needsResendTypes.includes(doc.type)}
                            sent={sentTypes.includes(doc.type)}
                            lockingId={lockingId}
                            regeneratingId={regeneratingId}
                            resettingId={resettingId}
                            docToReset={docToReset}
                            readOnly={readOnly}
                            canViewHistory={canViewHistory}
                            onOpen={() => openDocument(doc)}
                            onOpenPdf={() => openPdf(doc)}
                            onToggleLock={() => void handleToggleLock(doc)}
                            onRegenerate={() => setDocToRegenerate(doc)}
                            onReset={() => setDocToReset(doc)}
                          />
                        ))}
                      </div>
                    )}
                  </section>

                  <section
                    ref={emailSectionRef}
                    className="space-y-2 rounded-md border bg-white p-3 text-sm dark:bg-background"
                  >
                    <div className="font-medium">
                      Odeslat odkaz na vybrané dokumenty e-mailem
                    </div>

                    <p className="text-xs text-muted-foreground">
                      Na níže uvedenou adresu bude odeslán e-mail s odkazy na
                      vybrané nástupní dokumenty.
                    </p>

                    {needsResendTypes.length > 0 && (
                      <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
                        ⚠ Je potřeba znovu odeslat:{" "}
                        {needsResendTypes
                          .map((type) => typeLabel(type))
                          .join(", ")}
                        .
                      </div>
                    )}

                    <Input
                      type="email"
                      value={emailInput}
                      onChange={(event) => setEmailInput(event.target.value)}
                      placeholder="email zaměstnance"
                      className="bg-white dark:bg-background"
                    />

                    <div className="mt-2 grid gap-2 md:grid-cols-2">
                      {ONBOARDING_TYPES.map((type) => {
                        const doc = documentsByType.get(type)
                        const publicUrl = doc ? getPublicUrlForDoc(doc) : null

                        if (!doc || !publicUrl) {
                          return (
                            <label
                              key={type}
                              className="flex items-center gap-2 rounded-md border bg-muted/30 px-2 py-1.5 text-xs text-muted-foreground md:text-sm"
                            >
                              <Checkbox checked={false} disabled />

                              <span className="flex-1">{typeLabel(type)}</span>

                              <span className="text-[10px]">
                                Dokument ještě nebyl vygenerován
                              </span>
                            </label>
                          )
                        }

                        const checked = emailSelection.includes(type)
                        const statusKind = getEmploymentDocumentStatusKind(doc)

                        return (
                          <label
                            key={type}
                            className="flex items-center gap-2 rounded-md border bg-background px-2 py-1.5 text-xs md:text-sm"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(value) => {
                                const isChecked = value === true

                                setEmailSelection((previous) =>
                                  isChecked
                                    ? [...previous, type]
                                    : previous.filter((item) => item !== type)
                                )
                              }}
                            />

                            <span className="flex-1">{typeLabel(type)}</span>

                            <span
                              className={`text-[10px] ${EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES[statusKind].icon}`}
                            >
                              {EMPLOYMENT_DOCUMENT_STATUS_LABELS[statusKind]}
                            </span>
                          </label>
                        )
                      })}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => void handleSendEmail()}
                        disabled={
                          sending ||
                          readOnly ||
                          !emailInput ||
                          !emailSelection.some((type) => {
                            const doc = documentsByType.get(type)
                            return Boolean(doc && getPublicUrlForDoc(doc))
                          })
                        }
                        className="flex items-center gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        {sending && (
                          <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        )}
                        Odeslat e-mail s odkazy
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handlePreviewFormsEmail()}
                        disabled={
                          formsPreviewLoading ||
                          !emailSelection.some((type) => {
                            const doc = documentsByType.get(type)
                            return Boolean(doc && getPublicUrlForDoc(doc))
                          })
                        }
                        className="gap-1.5 bg-white dark:bg-background"
                      >
                        <Eye className="size-4" />
                        {formsPreviewLoading
                          ? "Načítám náhled…"
                          : "Náhled e-mailu"}
                      </Button>
                    </div>
                  </section>

                  {completedOnboardingDocuments.length > 0 && (
                    <section className="space-y-2 rounded-md border bg-white p-3 text-sm dark:bg-background">
                      <div className="font-medium">
                        Odeslat vyplněné PDF e-mailem
                      </div>

                      <p className="text-xs text-muted-foreground">
                        Na níže uvedenou adresu bude odeslán e-mail s vyplněnými
                        dokumenty přiloženými jako PDF.
                      </p>

                      <Input
                        type="email"
                        value={emailInput}
                        onChange={(event) => setEmailInput(event.target.value)}
                        placeholder="e-mail příjemce"
                        className="bg-white dark:bg-background"
                      />

                      <div className="mt-2 grid gap-2 md:grid-cols-2">
                        {ONBOARDING_TYPES.map((type) => {
                          const doc = documentsByType.get(type)

                          if (!doc || doc.status === "DRAFT") return null

                          const checked = pdfEmailSelection.includes(type)

                          return (
                            <label
                              key={type}
                              className="flex items-center gap-2 rounded-md border bg-background px-2 py-1.5 text-xs md:text-sm"
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(value) => {
                                  const isChecked = value === true

                                  setPdfEmailSelection((previous) =>
                                    isChecked
                                      ? [...previous, type]
                                      : previous.filter((item) => item !== type)
                                  )
                                }}
                              />

                              <span className="flex-1">{typeLabel(type)}</span>

                              <span className="text-[10px] text-muted-foreground">
                                {statusLabel(doc.status)}
                              </span>
                            </label>
                          )
                        })}
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleSendPdf()}
                        disabled={
                          sendingPdf ||
                          !emailInput ||
                          !pdfEmailSelection.some((type) =>
                            completedOnboardingDocuments.some(
                              (doc) => doc.type === type
                            )
                          )
                        }
                        className="mt-1 flex items-center gap-2 bg-white dark:bg-background"
                      >
                        {sendingPdf && (
                          <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        )}
                        Odeslat PDF e-mailem
                      </Button>

                      {pdfSentTypes.length > 0 && (
                        <span className="block text-[10px] text-emerald-600">
                          PDF odesláno
                        </span>
                      )}
                    </section>
                  )}
                </>
              )}

              <div className={activeTab === "medicalExam" ? "block" : "hidden"}>
                <MedicalExamRequestSection
                  ref={medicalExamSectionRef}
                  active={activeTab === "medicalExam"}
                  onboardingId={onboardingId}
                  onDirtyChange={setMedicalExamDirty}
                />
              </div>

              {activeTab === "medicalExam" && (
                <section className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
                  <div className="font-medium">
                    Odeslat žádost o pracovnělékařskou prohlídku e-mailem
                  </div>

                  {!medicalExamReadiness?.ready && (
                    <p className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
                      Zatím nejde odeslat –{" "}
                      {medicalExamReadiness?.blockedReason}.
                    </p>
                  )}

                  <Input
                    type="email"
                    value={emailInput}
                    onChange={(event) => setEmailInput(event.target.value)}
                    placeholder="email zaměstnance"
                    className="bg-white dark:bg-background"
                  />

                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        void handleSendEmail({
                          forceIncludeMedicalExam: true,
                          docTypesOverride: [],
                        })
                      }
                      disabled={
                        sending ||
                        readOnly ||
                        !emailInput ||
                        !medicalExamReadiness?.ready
                      }
                      className="flex items-center gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      {sending && (
                        <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      )}
                      {medicalExamReadiness?.alreadySentAt
                        ? "Odeslat žádost znovu"
                        : "Odeslat žádost"}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        medicalExamSectionRef.current?.openEmailPreview()
                      }
                      className="gap-1.5 bg-white dark:bg-background"
                    >
                      <Eye className="size-4" />
                      Náhled e-mailu
                    </Button>
                  </div>
                </section>
              )}

              <div
                className={activeTab === "onboardingInfo" ? "block" : "hidden"}
              >
                <OnboardingInfoSection
                  ref={onboardingInfoSectionRef}
                  active={activeTab === "onboardingInfo"}
                  onboardingId={onboardingId}
                  onDirtyChange={setOnboardingInfoDirty}
                />
              </div>

              {activeTab === "onboardingInfo" && (
                <section className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
                  <div className="font-medium">
                    Odeslat nástupní informace e-mailem
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Před odesláním uložte rozpracované údaje výše (tlačítko
                    &ldquo;Uložit&rdquo;).
                  </p>

                  <Input
                    type="email"
                    value={emailInput}
                    onChange={(event) => setEmailInput(event.target.value)}
                    placeholder="email zaměstnance"
                    className="bg-white dark:bg-background"
                  />

                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => void handleSendOnboardingInfo()}
                      disabled={
                        sendingOnboardingInfo || readOnly || !emailInput
                      }
                      className="flex items-center gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      {sendingOnboardingInfo && (
                        <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      )}
                      {onboardingInfoSentAt
                        ? "Odeslat nástupní informace znovu"
                        : "Odeslat nástupní informace"}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onboardingInfoSectionRef.current?.openEmailPreview()
                      }
                      className="gap-1.5 bg-white dark:bg-background"
                    >
                      <Eye className="size-4" />
                      Náhled e-mailu
                    </Button>
                  </div>
                </section>
              )}
            </div>
          </div>

          <AlertDialog
            open={Boolean(docToReset)}
            onOpenChange={(isOpen) => {
              if (!isOpen) setDocToReset(null)
            }}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Vymazat vyplněná data dokumentu?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Vyplněné údaje budou odstraněny a dokument se vrátí do stavu
                  „Čeká na vyplnění“.
                  <br />
                  <strong>
                    Odkaz bude stále platný po dobu 14 dní od zaslání e-mailů s
                    dokumenty.
                  </strong>
                </AlertDialogDescription>
              </AlertDialogHeader>

              <AlertDialogFooter>
                <AlertDialogCancel>Zrušit</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => {
                    if (docToReset) {
                      void handleResetDocumentConfirmed(docToReset)
                    }
                  }}
                >
                  Vymazat data
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog
            open={Boolean(docToRegenerate)}
            onOpenChange={(isOpen) => {
              if (!isOpen) setDocToRegenerate(null)
            }}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Vymazat data a vygenerovat nový odkaz?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  <strong>
                    Veškerá dosud vyplněná data budou nenávratně smazána
                  </strong>{" "}
                  a dokument se vrátí do stavu „Čeká na vyplnění“.
                  <br />
                  Zároveň se vygeneruje <strong>nový odkaz</strong> platný 14
                  dní. Starý odkaz přestane fungovat.{" "}
                  <strong>Poté je potřeba e-mail odeslat znovu.</strong>
                </AlertDialogDescription>
              </AlertDialogHeader>

              <AlertDialogFooter>
                <AlertDialogCancel>Zrušit</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => {
                    if (docToRegenerate) {
                      void handleRegenerateConfirmed(docToRegenerate)
                    }
                  }}
                >
                  Vymazat a vygenerovat nový odkaz
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </DialogContent>
      </Dialog>

      <Dialog open={formsPreviewOpen} onOpenChange={setFormsPreviewOpen}>
        <DialogContent className="flex h-[95svh] w-[calc(100vw-2rem)] max-w-4xl flex-col gap-3">
          <DialogHeader>
            <DialogTitle>Náhled e-mailu</DialogTitle>
          </DialogHeader>
          {formsPreviewHtml && (
            <iframe
              title="Náhled e-mailu"
              srcDoc={formsPreviewHtml}
              className="min-h-0 flex-1 rounded-md border"
            />
          )}
        </DialogContent>
      </Dialog>

      <UnsavedChangesDialog
        open={isDialogOpen}
        onStay={closeDialog}
        onDiscard={() => {
          setMedicalExamDirty(false)
          setOnboardingInfoDirty(false)
          proceed()
        }}
      />
    </>
  )
}
