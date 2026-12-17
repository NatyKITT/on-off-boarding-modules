"use client"

import * as React from "react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { format } from "date-fns"
import {
  AlertTriangle,
  Check,
  CheckCircle,
  ChevronDown,
  History as HistoryIcon,
  Loader2,
  Lock,
  Plus,
  Printer,
  Save,
  Search,
  Send,
  Undo2,
  X,
  XCircle,
} from "lucide-react"
import { useSession } from "next-auth/react"

import type {
  ExitAssetItem,
  ExitChecklistData,
  ExitChecklistItem,
  ExitChecklistSignatures,
  ExitChecklistSignatureValue,
  ExitResolvedValue,
  HandoverRecipient,
  HandoverSendHistoryEntry,
} from "@/types/exit-checklist"
import { EXIT_CHECKLIST_ROWS } from "@/config/exit-checklist-rows"
import {
  EXIT_CHECKLIST_SIGNATORIES,
  LAW_SIGNATORY,
} from "@/config/exit-checklist-signatories"

import { useSignatureName } from "@/hooks/use-signature-name"
import { looksLikePersonName } from "@/lib/exit-checklist-behalf-options"
import {
  getCurrentUserExitChecklistAgenda,
  getExitChecklistCompletionState,
} from "@/lib/exit-checklist-completion"
import { exitChecklistEventActionLabel } from "@/lib/exit-checklist-event-labels"
import {
  entryIdentityKey,
  isActiveSignatureRecipient,
  recipientIdentityKey,
} from "@/lib/exit-checklist-recipient-key"
import { resolveRowSignatoryOverrideName } from "@/lib/exit-checklist-row-signatory"
import { joinNameWithTitles } from "@/lib/format-name"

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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import type { EmployeeItem } from "@/components/common/employee-combobox"
import { EosPersonPickerDialog } from "@/components/common/eos-person-picker-dialog"
import { ExitChecklistAgendaBanner } from "@/components/common/exit-checklist-agenda-banner"
import {
  buildPersonFullName,
  PersonLookupCombobox,
} from "@/components/common/person-lookup-combobox"
import {
  PositionCombobox,
  type PositionSearchItem,
} from "@/components/common/position-combobox"
import { SavingButtonLabel } from "@/components/common/saving-button-label"
import { SignatureRecipientsDialog } from "@/components/common/signature-recipients-dialog"
import { DocumentHistoryDialog } from "@/components/history/document-history-dialog"

type Props = {
  offboardingId?: number
  publicToken?: string
  mode?: "internal" | "public"
  currentUserEmail?: string
  initialData: ExitChecklistData
  onDirtyChange?: (dirty: boolean) => void
  onSavingChange?: (saving: boolean) => void
  onSaved?: (data: ExitChecklistData, requestClose?: boolean) => void
  externalSaveTrigger?: number
  onRequestSave?: () => void
  onRequestDataRefresh?: () => void
}

type HeaderSignatureKey = "employee" | "manager" | "issuer"

type FeedbackDialogState = {
  open: boolean
  type: "success" | "error" | "warning"
  title: string
  message: string
}

const emptySignature = (): ExitChecklistSignatureValue => ({
  signedByName: null,
  signedByEmail: null,
  signedAt: null,
})

const SIGNATURE_SIGNED_NOTE =
  "Elektronicky podepsáno v aplikaci On-Off-Boarding ÚMČ Praha 6."

type ItemSnapshot = Pick<
  ExitChecklistItem,
  "resolved" | "note" | "signedByName" | "signedByEmail" | "signedAt"
>

function snapshotItemsByKey(
  items: ExitChecklistItem[]
): Record<string, ItemSnapshot> {
  const result: Record<string, ItemSnapshot> = {}

  for (const item of items) {
    result[item.key] = {
      resolved: item.resolved,
      note: item.note,
      signedByName: item.signedByName,
      signedByEmail: item.signedByEmail,
      signedAt: item.signedAt,
    }
  }

  return result
}

function valuesEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10)
}

function getDefaultIssuedDate(value?: string | null) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : getTodayIsoDate()
}

function createTempId() {
  try {
    if (typeof globalThis !== "undefined" && globalThis.crypto?.randomUUID) {
      return globalThis.crypto.randomUUID()
    }
  } catch {}

  return `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

const ROWS_ADDED_AFTER_LEGACY_SHAPE = new Set(["espisRokos"])

function mergeItemsWithConfig(
  dataItems: ExitChecklistItem[]
): ExitChecklistItem[] {
  const existingByKey = new Map(dataItems.map((i) => [i.key, i]))

  return EXIT_CHECKLIST_ROWS.filter(
    (row) =>
      existingByKey.has(row.key) || !ROWS_ADDED_AFTER_LEGACY_SHAPE.has(row.key)
  ).map((row) => {
    const found = existingByKey.get(row.key)

    return {
      ...row,
      resolved: found?.resolved ?? null,
      note: found?.note ?? null,
      signedByName: found?.signedByName ?? null,
      signedByEmail: found?.signedByEmail ?? null,
      signedAt: found?.signedAt ?? null,
      additionalNote: found?.additionalNote ?? null,
      additionallyResolvedAt: found?.additionallyResolvedAt ?? null,
      additionallyResolvedByName: found?.additionallyResolvedByName ?? null,
      additionallyResolvedByEmail: found?.additionallyResolvedByEmail ?? null,
    }
  })
}

function normalizeEmail(value?: string | null) {
  return value?.trim().toLowerCase() ?? ""
}

function cleanPositionName(value?: string | null, positionNum?: string | null) {
  const rawValue = (value ?? "").trim()
  const rawPositionNum = (positionNum ?? "").trim()

  if (!rawValue || !rawPositionNum) return rawValue

  const escapedPositionNum = rawPositionNum.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  )

  return rawValue
    .replace(new RegExp(`^${escapedPositionNum}\\s*[—–-]\\s*`), "")
    .replace(new RegExp(`^${escapedPositionNum}\\s+`), "")
    .trim()
}

function formatHandoverPositionLabel(
  positionNum?: string | null,
  positionName?: string | null,
  department?: string | null,
  unitName?: string | null
) {
  const cleanName = cleanPositionName(positionName, positionNum)
  const deptUnit = [department?.trim(), unitName?.trim()]
    .filter(Boolean)
    .join(" – ")

  return [positionNum?.trim(), cleanName, deptUnit].filter(Boolean).join(" — ")
}

function getNoteBorderClass(resolved: ExitResolvedValue, note: string | null) {
  if (resolved === "NO")
    return "border-red-400 focus-visible:ring-red-400 dark:border-red-600"

  if (resolved === "YES" && note?.trim()) {
    return "border-emerald-400 focus-visible:ring-emerald-400 dark:border-emerald-600"
  }

  return ""
}

function renderOrganization(
  text: string,
  managerName?: string | null,
  nameOverride?: string | null
) {
  const lines = text.split("\n").filter(Boolean)

  if (lines.length === 0) return null

  let usedOverride = false

  return (
    <div className="leading-snug">
      <div className="font-semibold">{lines[0]}</div>
      {lines[0] === "Vedoucí odboru" && managerName && (
        <div className="text-xs font-medium text-foreground">{managerName}</div>
      )}
      {lines.slice(1).map((line, i) => {
        const isName = looksLikePersonName(line)
        const displayLine =
          isName && nameOverride && !usedOverride ? nameOverride : line
        if (isName && nameOverride && !usedOverride) usedOverride = true

        return (
          <div
            key={i}
            className={
              isName
                ? "text-xs font-medium text-foreground"
                : "text-xs text-muted-foreground"
            }
          >
            {displayLine}
          </div>
        )
      })}
    </div>
  )
}

function HeaderDetailTile({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="rounded-xl border bg-background px-3 py-2.5">
      <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="text-sm font-medium leading-snug">{value || "–"}</div>
    </div>
  )
}

type HeaderSignatureBlockProps = {
  label: string
  note?: React.ReactNode
  identityName?: string | null
  identityEmail?: string | null
  identityPosition?: string | null
  identityDepartment?: string | null
  interactive?: boolean
  highlighted?: boolean
  highlightLabel?: string
  signDisabledReason?: string
  value: ExitChecklistSignatureValue
  isLocked: boolean
  isAdmin: boolean
  currentUserName: string
  currentUserEmail: string
  onSign: () => void
  onSignBehalf?: () => void
  onRevoke: () => void
  variant?: "default" | "footer"
}

function HeaderSignatureBlock({
  label,
  note,
  identityName,
  identityEmail,
  identityPosition,
  identityDepartment,
  interactive = true,
  highlighted = false,
  highlightLabel = "Vaše agenda",
  signDisabledReason,
  value,
  isLocked,
  isAdmin,
  currentUserName,
  currentUserEmail,
  onSign,
  onSignBehalf,
  onRevoke,
  variant = "default",
}: HeaderSignatureBlockProps) {
  const isSigned = Boolean(value.signedAt)
  const currentUserIsSigner =
    normalizeEmail(value.signedByEmail) === normalizeEmail(currentUserEmail)

  const canRevoke = !isLocked && isSigned && (isAdmin || currentUserIsSigner)
  const canSign =
    interactive &&
    !isLocked &&
    !isSigned &&
    Boolean(currentUserName || currentUserEmail)

  const signedAtDate = value.signedAt
    ? format(new Date(value.signedAt), "d.M.yyyy HH:mm")
    : ""

  const isFooter = variant === "footer"

  return (
    <div
      className={`flex flex-col rounded-xl border p-4 ${
        interactive ? "" : "opacity-60"
      } ${
        isFooter
          ? `bg-white shadow-sm ${
              highlighted
                ? highlightLabel === "Vaše agenda"
                  ? "border-2 border-emerald-400 dark:border-emerald-500"
                  : "border-2 border-purple-400 dark:border-purple-500"
                : "border-white/70"
            }`
          : `bg-background ${
              highlighted
                ? highlightLabel === "Vaše agenda"
                  ? "border-2 border-emerald-400 dark:border-emerald-500"
                  : "border-2 border-purple-400 dark:border-purple-500"
                : ""
            }`
      }`}
      style={{ minHeight: isFooter ? "150px" : "130px" }}
    >
      <div className="mb-2 flex items-center gap-2">
        <Label
          className={`text-sm font-medium ${isFooter ? "text-slate-900" : ""}`}
        >
          {label}
        </Label>
        {highlighted && (
          <Badge
            variant="outline"
            className={`shrink-0 text-[10px] font-semibold ${
              highlightLabel === "Vaše agenda"
                ? "border-emerald-500 bg-emerald-500 text-white dark:border-emerald-500 dark:bg-emerald-600"
                : "border-purple-500 bg-purple-500 text-white dark:border-purple-500 dark:bg-purple-600"
            }`}
          >
            {highlightLabel}
          </Badge>
        )}
      </div>

      {identityName && (
        <div
          className={`mb-2 rounded-md px-3 py-2 text-xs ${
            isFooter ? "bg-[#00847C]/10" : "bg-muted/50"
          }`}
        >
          <div
            className={`font-semibold ${isFooter ? "text-slate-900" : "text-foreground"}`}
          >
            {identityName}
          </div>
          {identityEmail && (
            <div
              className={isFooter ? "text-slate-600" : "text-muted-foreground"}
            >
              {identityEmail}
            </div>
          )}
          {identityPosition && (
            <div
              className={isFooter ? "text-slate-600" : "text-muted-foreground"}
            >
              {identityPosition}
            </div>
          )}
          {identityDepartment && (
            <div
              className={isFooter ? "text-slate-600" : "text-muted-foreground"}
            >
              {identityDepartment}
            </div>
          )}
        </div>
      )}

      <div style={{ minHeight: "52px" }} className="flex-1">
        {isSigned ? (
          <div
            className={`rounded-md px-3 py-2 text-sm ${
              isFooter ? "bg-[#00847C]/10" : "bg-muted/50"
            }`}
          >
            <div
              className={`font-semibold ${isFooter ? "text-slate-900" : "text-foreground"}`}
            >
              {value.signedByName ?? "Podepsáno"}
            </div>
            <div
              className={`text-xs ${isFooter ? "text-slate-600" : "text-muted-foreground"}`}
            >
              {signedAtDate}
            </div>
            <div
              className={`text-xs ${isFooter ? "text-slate-600" : "text-muted-foreground"}`}
            >
              {SIGNATURE_SIGNED_NOTE}
            </div>
          </div>
        ) : (
          <div
            className={`rounded-md border border-dashed px-3 py-2 text-sm ${
              isFooter
                ? "border-[#00847C]/30 text-slate-500"
                : "text-muted-foreground"
            }`}
          >
            Nepodepsáno
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {canSign ? (
          <>
            <Button
              type="button"
              size="sm"
              className="justify-center gap-1.5 whitespace-nowrap bg-[#00847C] text-sm font-medium text-white hover:bg-[#0B6D73]"
              onClick={onSign}
              disabled={Boolean(signDisabledReason)}
              title={signDisabledReason}
            >
              <Check className="size-3.5 shrink-0" />
              Podepsat
            </Button>

            {onSignBehalf && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="justify-center gap-1.5 whitespace-nowrap border-[#00847C] text-sm font-medium text-[#00847C] hover:bg-[#00847C]/10"
                onClick={onSignBehalf}
                disabled={Boolean(signDisabledReason)}
                title={signDisabledReason}
              >
                <Check className="size-3.5 shrink-0" />
                Podepsat v zastoupení
              </Button>
            )}
          </>
        ) : (
          canRevoke && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 justify-start gap-1 whitespace-nowrap text-xs text-slate-500 hover:text-slate-900"
              onClick={onRevoke}
            >
              <Undo2 className="size-3 shrink-0" />
              <span className="text-left">Zrušit podpis</span>
            </Button>
          )
        )}
      </div>

      {note}
    </div>
  )
}

function TableSignatureCell({
  isSigned,
  isMuted,
  signedByName,
  signedAt,
}: {
  isSigned: boolean
  isMuted: boolean
  signedByName?: string | null
  signedAt: string
}) {
  return (
    <div className="flex min-h-[60px] min-w-0 flex-col justify-center py-1">
      {isSigned && !isMuted ? (
        <>
          <span
            className="min-w-0 whitespace-normal break-words text-xs font-semibold leading-tight text-foreground"
            title={signedByName ?? undefined}
          >
            {signedByName}
          </span>
          <span className="mt-1 whitespace-normal break-words text-[10px] leading-tight text-muted-foreground">
            {signedAt}
          </span>
          <span className="whitespace-normal break-words text-[10px] leading-tight text-muted-foreground">
            Elektronicky podepsáno v aplikaci{" "}
            <span className="whitespace-nowrap">On-Off-Boarding</span> ÚMČ Praha
            {" "}6.
          </span>
        </>
      ) : (
        <span className="text-xs text-muted-foreground">
          {isMuted ? "—" : "Nepodepsáno"}
        </span>
      )}
    </div>
  )
}

function TableActionCell({
  showSignButton,
  showRevokeButton,
  signDisabled,
  onSign,
  onSignBehalf,
  onRevoke,
}: {
  showSignButton: boolean
  showRevokeButton: boolean
  signDisabled?: boolean
  onSign: () => void
  onSignBehalf: () => void
  onRevoke: () => void
}) {
  const signDisabledReason = signDisabled
    ? "Nejprve vyplňte povinnou poznámku k odpovědi Ne."
    : undefined

  return (
    <div className="grid w-full grid-rows-2 gap-1.5">
      {showSignButton ? (
        <>
          <Button
            type="button"
            size="sm"
            className="h-auto min-h-7 w-full justify-start gap-1 border-[#00847C] bg-[#00847C] px-1.5 py-1 text-xs text-white hover:bg-[#00766b]"
            disabled={signDisabled}
            title={signDisabledReason}
            onClick={onSign}
          >
            <Check className="size-3 shrink-0" />
            <span className="min-w-0 whitespace-normal text-left leading-tight">
              Podepsat
            </span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-auto min-h-7 w-full justify-start gap-1 bg-white px-1.5 py-1 text-xs text-muted-foreground dark:bg-background"
            disabled={signDisabled}
            title={signDisabledReason ?? "Podepsat v zástupu"}
            onClick={onSignBehalf}
          >
            <Check className="size-3 shrink-0" />
            <span className="min-w-0 whitespace-normal text-left leading-tight">
              Podepsat v zástupu
            </span>
          </Button>
        </>
      ) : showRevokeButton ? (
        <>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-auto min-h-7 w-full justify-start gap-1 px-2 py-1 text-xs text-muted-foreground"
            onClick={onRevoke}
          >
            <Undo2 className="size-3 shrink-0" />
            <span className="min-w-0 whitespace-normal text-left leading-tight">
              Zrušit podpis
            </span>
          </Button>
          <div className="h-7 w-full" aria-hidden="true" />
        </>
      ) : (
        <>
          <div className="h-7 w-full" aria-hidden="true" />
          <div className="h-7 w-full" aria-hidden="true" />
        </>
      )}
    </div>
  )
}

function AdditionalNoteBlock({
  item,
  isInternalMode,
  offboardingId,
  publicToken,
  currentUserName,
  currentUserEmail,
  onSaved,
}: {
  item: ExitChecklistItem
  isInternalMode: boolean
  offboardingId: number | null
  publicToken: string | null
  currentUserName: string
  currentUserEmail: string
  onSaved: (patch: Partial<ExitChecklistItem>) => void
}) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(item.additionalNote ?? "")
  const [saving, setSaving] = useState(false)

  async function save(nextValue: string) {
    setSaving(true)
    try {
      const url =
        isInternalMode && offboardingId
          ? `/api/odchody/${offboardingId}/exit-checklist/item-additional-note`
          : `/api/odchody/public/${publicToken}/item-additional-note`

      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: item.key, note: nextValue }),
      })

      if (!res.ok) throw new Error("save failed")

      const now = new Date().toISOString()
      onSaved({
        additionalNote: nextValue || null,
        additionallyResolvedAt: nextValue ? now : null,
        additionallyResolvedByName: nextValue
          ? currentUserName || currentUserEmail
          : null,
        additionallyResolvedByEmail: nextValue ? currentUserEmail : null,
      })
      setEditing(false)
    } catch {
    } finally {
      setSaving(false)
    }
  }

  if (!editing) {
    if (item.additionalNote) {
      return (
        <div className="space-y-1 rounded-md border border-orange-200 bg-orange-50 px-2 py-1.5 text-[10px] leading-snug text-orange-800 dark:border-orange-900/60 dark:bg-orange-950/30 dark:text-orange-300">
          <div className="whitespace-pre-wrap break-words">
            <span className="font-medium">Dodatečně vyřízeno:</span>{" "}
            {item.additionalNote}
            {item.additionallyResolvedByName
              ? ` (${item.additionallyResolvedByName}${
                  item.additionallyResolvedAt
                    ? `, ${format(new Date(item.additionallyResolvedAt), "d.M.yyyy HH:mm")}`
                    : ""
                })`
              : ""}
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-6 gap-1 px-1.5 text-[10px] text-orange-800 hover:bg-orange-100 dark:text-orange-300 dark:hover:bg-orange-900/20"
            onClick={() => {
              setValue(item.additionalNote ?? "")
              setEditing(true)
            }}
          >
            Upravit
          </Button>
        </div>
      )
    }

    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 gap-1 border-orange-200 bg-orange-50 px-2 text-[10px] text-orange-800 hover:bg-orange-100 dark:border-orange-900/60 dark:bg-orange-950/30 dark:text-orange-300 dark:hover:bg-orange-900/20"
        onClick={() => setEditing(true)}
      >
        <Plus className="size-3 shrink-0" />
        Přidat info
      </Button>
    )
  }

  return (
    <div className="mt-2 flex flex-col gap-1">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Co a kdy bylo dodatečně vyřízeno…"
        rows={2}
        className="min-h-[40px] w-full resize-y bg-background text-[10px] leading-4"
      />
      <div className="flex gap-1">
        <Button
          type="button"
          size="sm"
          className="h-6 px-2 text-[10px]"
          disabled={saving}
          onClick={() => void save(value)}
        >
          Uložit
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-[10px]"
          disabled={saving}
          onClick={() => {
            setEditing(false)
            setValue(item.additionalNote ?? "")
          }}
        >
          Zrušit
        </Button>
      </div>
    </div>
  )
}

function buildHandoverRecipientSendKey(recipients: HandoverRecipient[]) {
  return recipients
    .filter((recipient) => {
      const email = normalizeEmail(recipient.email)
      return (
        Boolean(recipient.name?.trim()) &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      )
    })
    .map((recipient) => ({
      email: normalizeEmail(recipient.email),
      name: recipient.name?.trim() ?? "",
      personalNumber: recipient.personalNumber?.trim() ?? "",
      department: recipient.department?.trim() ?? "",
    }))
    .sort((a, b) => a.email.localeCompare(b.email))
    .map((recipient) =>
      [
        recipient.email,
        recipient.name,
        recipient.personalNumber,
        recipient.department,
      ].join("|")
    )
    .join(";;")
}

function formatDateTime(value?: string | null) {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return format(date, "d.M.yyyy HH:mm")
}

function mergeHandoverSendHistory(
  currentHistory: HandoverSendHistoryEntry[],
  sentRecipients: HandoverRecipient[],
  sentAt: string,
  sentByName: string | null,
  sentByEmail: string | null
): HandoverSendHistoryEntry[] {
  const historyByEmail = new Map<string, HandoverSendHistoryEntry>()

  currentHistory.forEach((entry) => {
    const email = normalizeEmail(entry.email)
    if (!email) return

    historyByEmail.set(email, entry)
  })

  sentRecipients.forEach((recipient) => {
    const email = normalizeEmail(recipient.email)
    if (!email) return

    const previous = historyByEmail.get(email)

    historyByEmail.set(email, {
      id: previous?.id ?? recipient.id ?? createTempId(),
      name: recipient.name || previous?.name || email,
      email,
      personalNumber:
        recipient.personalNumber ?? previous?.personalNumber ?? null,
      department: recipient.department ?? previous?.department ?? null,
      lastSentAt: sentAt,
      lastSentByName: sentByName,
      lastSentByEmail: sentByEmail,
      sentCount: (previous?.sentCount ?? 0) + 1,
    })
  })

  return Array.from(historyByEmail.values())
}

export function ExitChecklistForm({
  offboardingId,
  publicToken,
  mode = "internal",
  currentUserEmail: currentUserEmailProp,
  initialData,
  onDirtyChange,
  onSavingChange,
  onSaved,
  externalSaveTrigger,
  onRequestSave,
  onRequestDataRefresh,
}: Props) {
  const { data: session } = useSession()

  const [lockedAt, setLockedAt] = useState<string | null>(
    initialData.lockedAt ?? null
  )
  const [items, setItems] = useState<ExitChecklistItem[]>(
    mergeItemsWithConfig(initialData.items ?? [])
  )
  const [assets, setAssets] = useState<ExitAssetItem[]>(
    initialData.assets ?? []
  )
  const [noAssets, setNoAssets] = useState(initialData.noAssets ?? false)
  const [confirmClearAssetsOpen, setConfirmClearAssetsOpen] = useState(false)
  const [conflictOfInterest, setConflictOfInterest] = useState<boolean | null>(
    initialData.conflictOfInterest ?? null
  )

  const [handoverOption1, setHandoverOption1] = useState(
    initialData.handover?.option1 ?? false
  )
  const [handoverOption1Note, setHandoverOption1Note] = useState(
    initialData.handover?.option1Note ?? ""
  )
  const [handoverOption1b, setHandoverOption1b] = useState(
    initialData.handover?.option1b ?? false
  )
  const [handoverOption1bTarget, setHandoverOption1bTarget] = useState(
    cleanPositionName(
      initialData.handover?.option1bTarget,
      initialData.handover?.option1bTargetPositionNum
    )
  )
  const [
    handoverOption1bTargetPositionNum,
    setHandoverOption1bTargetPositionNum,
  ] = useState(initialData.handover?.option1bTargetPositionNum ?? "")
  const [
    handoverOption1bTargetDepartment,
    setHandoverOption1bTargetDepartment,
  ] = useState(initialData.handover?.option1bTargetDepartment ?? "")
  const [handoverOption1bTargetUnitName, setHandoverOption1bTargetUnitName] =
    useState(initialData.handover?.option1bTargetUnitName ?? "")
  const [handoverOption2, setHandoverOption2] = useState(
    initialData.handover?.option2 ?? false
  )
  const [handoverOption2Target, setHandoverOption2Target] = useState(
    cleanPositionName(
      initialData.handover?.option2Target,
      initialData.handover?.option2TargetPositionNum
    )
  )
  const [
    handoverOption2TargetPositionNum,
    setHandoverOption2TargetPositionNum,
  ] = useState(initialData.handover?.option2TargetPositionNum ?? "")
  const [handoverOption2TargetDepartment, setHandoverOption2TargetDepartment] =
    useState(initialData.handover?.option2TargetDepartment ?? "")
  const [handoverOption2TargetUnitName, setHandoverOption2TargetUnitName] =
    useState(initialData.handover?.option2TargetUnitName ?? "")
  const [handoverOption3, setHandoverOption3] = useState(
    initialData.handover?.option3 ?? false
  )
  const [handoverOption3Reason, setHandoverOption3Reason] = useState(
    initialData.handover?.option3Reason ?? ""
  )
  const [handoverRecipients, setHandoverRecipients] = useState<
    HandoverRecipient[]
  >(initialData.handover?.handoverRecipients ?? [])
  const includeHandoverAgenda =
    handoverOption1 || handoverOption1b || handoverOption2 || handoverOption3
  const assetsComplete = noAssets || assets.length > 0
  const handoverChoiceReady =
    handoverOption1 ||
    (handoverOption1b &&
      Boolean(
        handoverOption1bTarget.trim() ||
          handoverOption1bTargetPositionNum.trim()
      )) ||
    (handoverOption2 &&
      Boolean(
        handoverOption2Target.trim() || handoverOption2TargetPositionNum.trim()
      )) ||
    (handoverOption3 &&
      Boolean(handoverOption3Reason.trim()) &&
      handoverRecipients.length > 0)
  const handoverSignReady = includeHandoverAgenda && handoverChoiceReady
  const handoverSignBlockedReason = !includeHandoverAgenda
    ? "Nejdřív v sekci C vyberte způsob předání agendy."
    : !handoverChoiceReady
      ? handoverOption1b || handoverOption2
        ? "Nejdřív vyberte cílové funkční místo pro předání agendy."
        : !handoverOption3Reason.trim()
          ? "Nejdřív vyplňte důvod, proč agenda zatím zůstává na neobsazeném funkčním místě."
          : "Nejdřív vyplňte, kdo za dokumenty odpovídá."
      : undefined
  const [, setResponsibleParty] = useState<"KITT6" | "OSS_KT" | null>(
    initialData.handover?.responsibleParty ?? null
  )

  const [handoverSendHistory, setHandoverSendHistory] = useState<
    HandoverSendHistoryEntry[]
  >(initialData.handover?.handoverSendHistory ?? [])

  const [handoverRecipientsSentAt, setHandoverRecipientsSentAt] = useState<
    string | null
  >(initialData.handover?.handoverRecipientsSentAt ?? null)
  const [handoverRecipientsSentByName, setHandoverRecipientsSentByName] =
    useState<string | null>(
      initialData.handover?.handoverRecipientsSentByName ?? null
    )
  const [handoverRecipientsSentByEmail, setHandoverRecipientsSentByEmail] =
    useState<string | null>(
      initialData.handover?.handoverRecipientsSentByEmail ?? null
    )
  const [handoverRecipientsSentHash, setHandoverRecipientsSentHash] = useState<
    string | null
  >(initialData.handover?.handoverRecipientsSentHash ?? null)
  const [handoverRecipientsSentCount, setHandoverRecipientsSentCount] =
    useState<number | null>(
      initialData.handover?.handoverRecipientsSentCount ?? null
    )

  const [signatures, setSignatures] = useState<ExitChecklistSignatures>({
    employee: initialData.signatures?.employee ?? emptySignature(),
    manager: initialData.signatures?.manager ?? emptySignature(),
    issuer: initialData.signatures?.issuer ?? emptySignature(),
    issuedDate: getDefaultIssuedDate(initialData.signatures?.issuedDate),
  })
  const [handoverManagerSignature, setHandoverManagerSignature] =
    useState<ExitChecklistSignatureValue>(
      initialData.handoverManagerSignature ?? emptySignature()
    )
  const [assetsEditedByHR, setAssetsEditedByHR] = useState(
    initialData.assetsEditedByHR ?? null
  )
  const [handoverEditedByHR, setHandoverEditedByHR] = useState(
    initialData.handoverEditedByHR ?? null
  )

  const [managerName, setManagerName] = useState<string>(
    initialData.managerName ?? ""
  )
  const [managerEmail, setManagerEmail] = useState<string>(
    initialData.managerEmail ?? ""
  )
  const [managerPosition, setManagerPosition] = useState<string>(
    initialData.managerPosition ?? ""
  )
  const [managerDepartment, setManagerDepartment] = useState<string>(
    initialData.managerDepartment ?? ""
  )

  const baselineRef = useRef({
    conflictOfInterest: initialData.conflictOfInterest ?? null,
    noAssets: initialData.noAssets ?? false,
    managerEmail: initialData.managerEmail ?? null,
    managerName: initialData.managerName ?? null,
    managerPosition: initialData.managerPosition ?? null,
    managerDepartment: initialData.managerDepartment ?? null,
    assetsEditedByHR: initialData.assetsEditedByHR ?? null,
    handoverEditedByHR: initialData.handoverEditedByHR ?? null,
    handover: initialData.handover ?? null,
    items: snapshotItemsByKey(initialData.items ?? []),
    signatures: {
      employee: initialData.signatures?.employee ?? emptySignature(),
      manager: initialData.signatures?.manager ?? emptySignature(),
      issuer: initialData.signatures?.issuer ?? emptySignature(),
    },
    handoverManagerSignature:
      initialData.handoverManagerSignature ?? emptySignature(),
  })
  const [sectionBResponsible, setSectionBResponsible] = useState(
    initialData.sectionBResponsible ?? null
  )
  const [sectionCResponsible, setSectionCResponsible] = useState(
    initialData.sectionCResponsible ?? null
  )
  const [kitt6OptionContact, setKitt6OptionContact] = useState(
    initialData.kitt6OptionContact ?? null
  )
  const [spisovkaContacts, setSpisovkaContacts] = useState(
    initialData.spisovkaContacts ?? null
  )
  const [dismissedSignatoryDefaults, setDismissedSignatoryDefaults] = useState(
    initialData.dismissedSignatoryDefaults ?? []
  )
  const [unassignedAgenda, setUnassignedAgenda] = useState<string[]>([])
  const [employeeEmailOverride, setEmployeeEmailOverride] = useState<
    string | null
  >(initialData.employeeEmail ?? null)

  const [newRecipientName, setNewRecipientName] = useState("")
  const [newRecipientEmail, setNewRecipientEmail] = useState("")
  const [newRecipientPersonalNumber, setNewRecipientPersonalNumber] =
    useState("")
  const [newRecipientDepartment, setNewRecipientDepartment] = useState("")
  const [newRecipientError, setNewRecipientError] = useState<string | null>(
    null
  )

  const [dirty, setDirty] = useState(false)
  const dirtyRef = useRef(false)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  useEffect(() => {
    savingRef.current = saving
    onSavingChange?.(saving)
  }, [saving, onSavingChange])
  const [lastSaveTrigger, setLastSaveTrigger] = useState<number | undefined>(
    externalSaveTrigger
  )
  const [feedbackDialog, setFeedbackDialog] = useState<FeedbackDialogState>({
    open: false,
    type: "success",
    title: "",
    message: "",
  })
  const [sendPdfDialogOpen, setSendPdfDialogOpen] = useState(false)
  const [pendingDirtyAction, setPendingDirtyAction] = useState<
    { type: "generate" } | { type: "send" } | null
  >(null)
  const [pdfRecipientName, setPdfRecipientName] = useState("")
  const [pdfRecipientEmail, setPdfRecipientEmail] = useState("")
  const [pdfMessage, setPdfMessage] = useState("")
  const [sendingPdf, setSendingPdf] = useState(false)
  const [pdfPickerOpen, setPdfPickerOpen] = useState(false)
  const [foreignSignTarget, setForeignSignTarget] = useState<{
    key: ExitChecklistItem["key"]
    behalf: boolean
  } | null>(null)
  const [pendingRevoke, setPendingRevoke] = useState<{
    label: string
    onConfirm: () => void
  } | null>(null)

  function requestRevoke(label: string, onConfirm: () => void) {
    setPendingRevoke({ label, onConfirm })
  }
  const [pendingSaveAction, setPendingSaveAction] = useState<
    (() => Promise<boolean>) | null
  >(null)
  const [pendingSaveIsLock, setPendingSaveIsLock] = useState(false)

  function handlePdfPersonSelected(employee: EmployeeItem) {
    setPdfRecipientName(
      joinNameWithTitles({
        titleBefore: employee.titleBefore,
        name: employee.name,
        surname: employee.surname,
        titleAfter: employee.titleAfter,
      })
    )
    setPdfRecipientEmail(employee.email ?? "")
  }

  const isInternalMode = mode === "internal"
  const isLocked = Boolean(lockedAt)
  const legacyShape = Boolean(initialData.legacyShape)
  const resolvedOffboardingId = offboardingId ?? initialData.offboardingId
  const role = session?.user.role ?? "USER"
  const isAdmin = role === "ADMIN" || role === "HR" || role === "IT"
  const canOverrideOthersSignature = isInternalMode && isAdmin
  const canInvite =
    isInternalMode && isAdmin && Boolean(resolvedOffboardingId) && !isLocked

  const canLock = isInternalMode && isAdmin
  const canUnlock = canLock && isLocked
  const canGeneratePdf = isInternalMode && Boolean(resolvedOffboardingId)
  const canSendPdf = isInternalMode && isAdmin && Boolean(resolvedOffboardingId)
  const signingDisabledKeys = conflictOfInterest ? [] : ["lawInfo"]
  const lawInfoGreyed = !conflictOfInterest

  const header = useMemo(
    () => ({
      employeeName: initialData.employeeName,
      personalNumber: initialData.personalNumber,
      department: initialData.department,
      unitName: initialData.unitName,
      positionNum: initialData.positionNum ?? null,
      positionName: initialData.positionName ?? null,
      employmentEndDate: initialData.employmentEndDate,
      employeeEmail: employeeEmailOverride,
    }),
    [initialData, employeeEmailOverride]
  )

  const formattedDate = useMemo(
    () =>
      header.employmentEndDate
        ? format(new Date(header.employmentEndDate), "d.M.yyyy")
        : "",
    [header.employmentEndDate]
  )

  const currentUserName = useSignatureName()
  const currentUserEmail = currentUserEmailProp || session?.user?.email || ""
  const currentUserEmailNormalized = normalizeEmail(currentUserEmail)

  const isEmployeeVisitor =
    !isInternalMode &&
    Boolean(initialData.employeeEmail) &&
    currentUserEmailNormalized === normalizeEmail(initialData.employeeEmail)

  const signatureRecipients = useMemo(
    () => initialData.signatureRecipients ?? [],
    [initialData.signatureRecipients]
  )

  function targetRecipientKeys(
    targetEmail: string,
    roleKey?: "manager" | "sectionB" | "sectionC"
  ): Set<string> {
    const targetEmailNormalized = normalizeEmail(targetEmail)
    const keys = new Set<string>([
      recipientIdentityKey({
        email: targetEmailNormalized,
        behalfLabel: undefined,
      }),
    ])
    const targetRecipient = signatureRecipients.find(
      (recipient) =>
        !recipient.revokedAt &&
        !recipient.behalfLabel &&
        normalizeEmail(recipient.email) === targetEmailNormalized
    )
    if (targetRecipient) keys.add(entryIdentityKey(targetRecipient))
    if (roleKey)
      keys.add(entryIdentityKey({ id: roleKey, email: targetEmailNormalized }))
    return keys
  }

  function isVisitorOrSubstituteFor(
    targetEmail: string | null | undefined,
    roleKey?: "manager" | "sectionB" | "sectionC"
  ) {
    if (!targetEmail) return false
    const targetEmailNormalized = normalizeEmail(targetEmail)
    if (currentUserEmailNormalized === targetEmailNormalized) return true

    const targetKeys = targetRecipientKeys(targetEmailNormalized, roleKey)
    return signatureRecipients.some(
      (recipient) =>
        !recipient.revokedAt &&
        Boolean(recipient.substituteForKey) &&
        targetKeys.has(recipient.substituteForKey as string) &&
        normalizeEmail(recipient.email) === currentUserEmailNormalized
    )
  }

  function isSubstituteVisitorFor(
    targetEmail: string | null | undefined,
    roleKey?: "manager" | "sectionB" | "sectionC"
  ) {
    if (!targetEmail) return false
    const targetKeys = targetRecipientKeys(normalizeEmail(targetEmail), roleKey)
    return signatureRecipients.some(
      (recipient) =>
        !recipient.revokedAt &&
        Boolean(recipient.substituteForKey) &&
        targetKeys.has(recipient.substituteForKey as string) &&
        normalizeEmail(recipient.email) === currentUserEmailNormalized
    )
  }

  function substituteBehalfLabelFor(
    targetEmail: string | null | undefined,
    roleKey?: "manager" | "sectionB" | "sectionC"
  ): string | null {
    if (!targetEmail) return null
    const targetKeys = targetRecipientKeys(normalizeEmail(targetEmail), roleKey)
    const match = signatureRecipients.find(
      (recipient) =>
        !recipient.revokedAt &&
        Boolean(recipient.substituteForKey) &&
        targetKeys.has(recipient.substituteForKey as string) &&
        normalizeEmail(recipient.email) === currentUserEmailNormalized
    )
    return match?.behalfLabel ?? null
  }

  const isManagerVisitor =
    !isInternalMode && isVisitorOrSubstituteFor(managerEmail, "manager")

  const isSectionBResponsibleVisitor =
    !isInternalMode &&
    isVisitorOrSubstituteFor(sectionBResponsible?.email, "sectionB")

  const sectionCDivergedFromManager =
    Boolean(managerEmail) &&
    Boolean(sectionCResponsible?.email) &&
    normalizeEmail(sectionCResponsible?.email) !== normalizeEmail(managerEmail)

  const isSectionCResponsibleVisitor =
    !isInternalMode &&
    ((isManagerVisitor && !sectionCDivergedFromManager) ||
      isVisitorOrSubstituteFor(sectionCResponsible?.email, "sectionC"))

  const currentUserIsManagerIdentity = isVisitorOrSubstituteFor(
    managerEmail,
    "manager"
  )
  const showEmployeeHighlight =
    isEmployeeVisitor ||
    (isInternalMode &&
      Boolean(initialData.employeeEmail) &&
      currentUserEmailNormalized === normalizeEmail(initialData.employeeEmail))
  const showManagerHighlight =
    isManagerVisitor || (isInternalMode && currentUserIsManagerIdentity)
  const showSectionBHighlight =
    isSectionBResponsibleVisitor ||
    (isInternalMode &&
      isVisitorOrSubstituteFor(sectionBResponsible?.email, "sectionB"))
  const showSectionCHighlight =
    isSectionCResponsibleVisitor ||
    (isInternalMode &&
      ((currentUserIsManagerIdentity && !sectionCDivergedFromManager) ||
        isVisitorOrSubstituteFor(sectionCResponsible?.email, "sectionC")))

  const assetsSignedByOther =
    Boolean(signatures.issuer.signedAt) &&
    normalizeEmail(signatures.issuer.signedByEmail) !==
      currentUserEmailNormalized
  const assetsFieldsLocked =
    isLocked ||
    isEmployeeVisitor ||
    (assetsSignedByOther && !canOverrideOthersSignature) ||
    (!isInternalMode && !isSectionBResponsibleVisitor)

  const handoverSignedByOther =
    Boolean(handoverManagerSignature.signedAt) &&
    normalizeEmail(handoverManagerSignature.signedByEmail) !==
      currentUserEmailNormalized
  const handoverFieldsLocked =
    isLocked ||
    isEmployeeVisitor ||
    (handoverSignedByOther && !canOverrideOthersSignature) ||
    (!isInternalMode && !isSectionCResponsibleVisitor)

  function markAssetsHrEdit() {
    if (isInternalMode && isAdmin && assetsSignedByOther) {
      setAssetsEditedByHR({
        name: currentUserName || currentUserEmail,
        email: currentUserEmail,
        role,
        at: new Date().toISOString(),
      })
    }
  }

  function markHandoverHrEdit() {
    if (isInternalMode && isAdmin && handoverSignedByOther) {
      setHandoverEditedByHR({
        name: currentUserName || currentUserEmail,
        email: currentUserEmail,
        role,
        at: new Date().toISOString(),
      })
    }
  }

  function hrEditRoleLabel(marker: { role?: string }) {
    if (marker.role === "ADMIN") return "administrátorem"
    if (marker.role === "IT") return "IT"
    return "Personálním oddělením"
  }

  const isPrivilegedRole = isInternalMode && role !== "USER"
  const isCurrentUserAuthorizedSigner =
    isPrivilegedRole ||
    isActiveSignatureRecipient(currentUserEmailNormalized, signatureRecipients)

  const validHandoverRecipients = useMemo(
    () =>
      handoverRecipients.filter((recipient) => {
        const email = normalizeEmail(recipient.email)
        return (
          Boolean(recipient.name?.trim()) &&
          Boolean(email) &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        )
      }),
    [handoverRecipients]
  )

  const handoverRecipientsSendKey = useMemo(
    () => buildHandoverRecipientSendKey(validHandoverRecipients),
    [validHandoverRecipients]
  )

  const displayedHandoverSendHistory = useMemo(() => {
    return [...handoverSendHistory].sort((a, b) => {
      const aTime = a.lastSentAt ? new Date(a.lastSentAt).getTime() : 0
      const bTime = b.lastSentAt ? new Date(b.lastSentAt).getTime() : 0

      return bTime - aTime
    })
  }, [handoverSendHistory])

  const cleanHandoverOption1bTarget = useMemo(
    () =>
      cleanPositionName(
        handoverOption1bTarget,
        handoverOption1bTargetPositionNum
      ),
    [handoverOption1bTarget, handoverOption1bTargetPositionNum]
  )

  const selectedHandoverOption1bPositionLabel = useMemo(
    () =>
      formatHandoverPositionLabel(
        handoverOption1bTargetPositionNum,
        handoverOption1bTarget,
        handoverOption1bTargetDepartment,
        handoverOption1bTargetUnitName
      ),
    [
      handoverOption1bTarget,
      handoverOption1bTargetPositionNum,
      handoverOption1bTargetDepartment,
      handoverOption1bTargetUnitName,
    ]
  )

  const cleanHandoverOption2Target = useMemo(
    () =>
      cleanPositionName(
        handoverOption2Target,
        handoverOption2TargetPositionNum
      ),
    [handoverOption2Target, handoverOption2TargetPositionNum]
  )

  const selectedHandoverOption2PositionLabel = useMemo(
    () =>
      formatHandoverPositionLabel(
        handoverOption2TargetPositionNum,
        handoverOption2Target,
        handoverOption2TargetDepartment,
        handoverOption2TargetUnitName
      ),
    [
      handoverOption2Target,
      handoverOption2TargetPositionNum,
      handoverOption2TargetDepartment,
      handoverOption2TargetUnitName,
    ]
  )

  const initialDataIdentity = useMemo(
    () =>
      [
        initialData.id ?? "new",
        initialData.offboardingId,
        initialData.publicToken ?? "",
      ].join(":"),
    [initialData.id, initialData.offboardingId, initialData.publicToken]
  )

  const setFormDirty = useCallback(
    (nextDirty: boolean) => {
      dirtyRef.current = nextDirty
      setDirty(nextDirty)
      onDirtyChange?.(nextDirty)
    },
    [onDirtyChange]
  )

  function markDirty() {
    setFormDirty(true)
  }

  function markClean() {
    setFormDirty(false)
  }

  useEffect(() => {
    setLockedAt(initialData.lockedAt ?? null)
    setItems(mergeItemsWithConfig(initialData.items ?? []))
    setAssets(initialData.assets ?? [])
    setNoAssets(initialData.noAssets ?? false)
    setConflictOfInterest(initialData.conflictOfInterest ?? null)
    setHandoverOption1(initialData.handover?.option1 ?? false)
    setHandoverOption1Note(initialData.handover?.option1Note ?? "")
    setHandoverOption1b(initialData.handover?.option1b ?? false)
    setHandoverOption1bTarget(
      cleanPositionName(
        initialData.handover?.option1bTarget,
        initialData.handover?.option1bTargetPositionNum
      )
    )
    setHandoverOption1bTargetPositionNum(
      initialData.handover?.option1bTargetPositionNum ?? ""
    )
    setHandoverOption1bTargetDepartment(
      initialData.handover?.option1bTargetDepartment ?? ""
    )
    setHandoverOption1bTargetUnitName(
      initialData.handover?.option1bTargetUnitName ?? ""
    )
    setHandoverOption2(initialData.handover?.option2 ?? false)
    setHandoverOption2Target(
      cleanPositionName(
        initialData.handover?.option2Target,
        initialData.handover?.option2TargetPositionNum
      )
    )
    setHandoverOption2TargetPositionNum(
      initialData.handover?.option2TargetPositionNum ?? ""
    )
    setHandoverOption2TargetDepartment(
      initialData.handover?.option2TargetDepartment ?? ""
    )
    setHandoverOption2TargetUnitName(
      initialData.handover?.option2TargetUnitName ?? ""
    )
    setHandoverOption3(initialData.handover?.option3 ?? false)
    setHandoverOption3Reason(initialData.handover?.option3Reason ?? "")
    setResponsibleParty(initialData.handover?.responsibleParty ?? null)
    setHandoverRecipients(initialData.handover?.handoverRecipients ?? [])
    setHandoverSendHistory(initialData.handover?.handoverSendHistory ?? [])
    setHandoverRecipientsSentAt(
      initialData.handover?.handoverRecipientsSentAt ?? null
    )
    setHandoverRecipientsSentByName(
      initialData.handover?.handoverRecipientsSentByName ?? null
    )
    setHandoverRecipientsSentByEmail(
      initialData.handover?.handoverRecipientsSentByEmail ?? null
    )
    setHandoverRecipientsSentHash(
      initialData.handover?.handoverRecipientsSentHash ?? null
    )
    setHandoverRecipientsSentCount(
      initialData.handover?.handoverRecipientsSentCount ?? null
    )
    setSignatures({
      employee: initialData.signatures?.employee ?? emptySignature(),
      manager: initialData.signatures?.manager ?? emptySignature(),
      issuer: initialData.signatures?.issuer ?? emptySignature(),
      issuedDate: getDefaultIssuedDate(initialData.signatures?.issuedDate),
    })
    setHandoverManagerSignature(
      initialData.handoverManagerSignature ?? emptySignature()
    )
    setAssetsEditedByHR(initialData.assetsEditedByHR ?? null)
    setHandoverEditedByHR(initialData.handoverEditedByHR ?? null)
    setManagerName(initialData.managerName ?? "")
    setManagerEmail(initialData.managerEmail ?? "")
    setManagerPosition(initialData.managerPosition ?? "")
    setManagerDepartment(initialData.managerDepartment ?? "")
    setSectionBResponsible(initialData.sectionBResponsible ?? null)
    setSectionCResponsible(initialData.sectionCResponsible ?? null)
    setKitt6OptionContact(initialData.kitt6OptionContact ?? null)
    setSpisovkaContacts(initialData.spisovkaContacts ?? null)
    setDismissedSignatoryDefaults(initialData.dismissedSignatoryDefaults ?? [])
    markClean()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDataIdentity])

  useEffect(() => {
    if (externalSaveTrigger === undefined) return
    if (externalSaveTrigger === lastSaveTrigger) return
    setLastSaveTrigger(externalSaveTrigger)
    if (!dirtyRef.current) return
    requestSave(() => handleSave(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSaveTrigger])

  function showFeedback(
    type: FeedbackDialogState["type"],
    title: string,
    message: string
  ) {
    setFeedbackDialog({
      open: true,
      type,
      title,
      message,
    })
  }

  function signHeaderSignature(key: HeaderSignatureKey) {
    if (isLocked || (!currentUserName && !currentUserEmail)) return

    if (
      key === "employee" &&
      !isInternalMode &&
      normalizeEmail(initialData.employeeEmail) &&
      currentUserEmailNormalized !== normalizeEmail(initialData.employeeEmail)
    ) {
      showFeedback(
        "error",
        "Nesouhlasí e-mail",
        "Podpis zaměstnance může provést jen odcházející osoba, přihlášená přes Google svým vlastním e-mailem."
      )
      return
    }

    if (!isCurrentUserAuthorizedSigner) {
      showFeedback(
        "error",
        "Nejste v seznamu příjemců",
        "Byli jste odebráni ze seznamu příjemců k podpisu tohoto výstupního listu. Požádejte Personální oddělení o opětovné přidání do seznamu."
      )
      return
    }

    if (key === "issuer" && !assetsComplete) {
      showFeedback(
        "error",
        "Nelze podepsat",
        "Nejdřív v sekci B vyplňte zapůjčený majetek, nebo zaškrtněte, že zaměstnanec žádný nemá."
      )
      return
    }

    const now = new Date().toISOString()

    setSignatures((prev) => {
      if (prev[key]?.signedAt) return prev

      return {
        ...prev,
        [key]: {
          signedByName: currentUserName || currentUserEmail,
          signedByEmail: currentUserEmail || null,
          signedAt: now,
        },
      }
    })

    markDirty()
  }

  function signHeaderSignatureBehalf(key: HeaderSignatureKey) {
    if (isLocked || (!currentUserName && !currentUserEmail)) return

    if (key === "employee") {
      showFeedback(
        "error",
        "Nelze podepsat v zastoupení",
        "Podpis zaměstnance nelze provést v zastoupení, pouze jím samým."
      )
      return
    }

    if (!isCurrentUserAuthorizedSigner) {
      showFeedback(
        "error",
        "Nejste v seznamu příjemců",
        "Byli jste odebráni ze seznamu příjemců k podpisu tohoto výstupního listu. Požádejte Personální oddělení o opětovné přidání do seznamu."
      )
      return
    }

    if (key === "issuer" && !assetsComplete) {
      showFeedback(
        "error",
        "Nelze podepsat",
        "Nejdřív v sekci B vyplňte zapůjčený majetek, nebo zaškrtněte, že zaměstnanec žádný nemá."
      )
      return
    }

    const now = new Date().toISOString()

    setSignatures((prev) => {
      if (prev[key]?.signedAt) return prev

      return {
        ...prev,
        [key]: {
          signedByName: `${currentUserName || currentUserEmail} — v zastoupení`,
          signedByEmail: currentUserEmail || null,
          signedAt: now,
        },
      }
    })

    markDirty()
  }

  function revokeHeaderSignature(key: HeaderSignatureKey) {
    if (isLocked) return

    setSignatures((prev) => {
      const current = prev[key]

      if (!current?.signedAt) return prev

      const signerEmail = normalizeEmail(current.signedByEmail)

      if (
        !canOverrideOthersSignature &&
        signerEmail !== currentUserEmailNormalized
      )
        return prev

      return {
        ...prev,
        [key]: emptySignature(),
      }
    })

    if (key === "issuer") {
      setAssetsEditedByHR(null)
    }

    markDirty()
  }

  function updateResolved(
    key: ExitChecklistItem["key"],
    value: ExitResolvedValue
  ) {
    if (isLocked || signingDisabledKeys.includes(key)) return

    let changed = false

    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item
        if (item.signedAt) return item
        if (item.resolved === value) return item

        changed = true

        return {
          ...item,
          resolved: value,
        }
      })
    )

    if (changed) markDirty()
  }

  function updateItemNote(key: ExitChecklistItem["key"], value: string) {
    if (isLocked || signingDisabledKeys.includes(key)) return

    setItems((prev) =>
      prev.map((item) =>
        item.key === key && !item.signedAt ? { ...item, note: value } : item
      )
    )
    markDirty()
  }

  function applyItemAdditionalNotePatch(
    key: ExitChecklistItem["key"],
    patch: Partial<ExitChecklistItem>
  ) {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item))
    )
  }

  function blockedForMissingNoNote(
    target: ExitChecklistItem | undefined
  ): boolean {
    if (target?.resolved !== "NO") return false
    if (target.note?.trim()) return false

    showFeedback(
      "error",
      "Chybí povinná poznámka",
      "U odpovědi „Ne“ je nutné nejdřív vyplnit poznámku, než agendu podepíšete."
    )
    return true
  }

  function signRow(key: ExitChecklistItem["key"]) {
    if (isLocked || !currentUserEmail || signingDisabledKeys.includes(key)) {
      return
    }

    if (!isCurrentUserAuthorizedSigner) {
      showFeedback(
        "error",
        "Nejste v seznamu příjemců",
        "Byli jste odebráni ze seznamu příjemců k podpisu tohoto výstupního listu. Požádejte Personální oddělení o opětovné přidání do seznamu."
      )
      return
    }

    const target = items.find((item) => item.key === key)
    if (!target || target.signedAt) return
    if (blockedForMissingNoNote(target)) return

    const now = new Date().toISOString()

    setItems((prev) =>
      prev.map((item) =>
        item.key === key
          ? {
              ...item,
              resolved: item.resolved ?? "YES",
              signedByName: currentUserName || currentUserEmail,
              signedByEmail: currentUserEmail,
              signedAt: now,
            }
          : item
      )
    )

    markDirty()
  }

  function signRowOnBehalf(key: ExitChecklistItem["key"]) {
    if (isLocked || !currentUserEmail || signingDisabledKeys.includes(key)) {
      return
    }

    if (!isCurrentUserAuthorizedSigner) {
      showFeedback(
        "error",
        "Nejste v seznamu příjemců",
        "Byli jste odebráni ze seznamu příjemců k podpisu tohoto výstupního listu. Požádejte Personální oddělení o opětovné přidání do seznamu."
      )
      return
    }

    const behalfTarget = items.find((item) => item.key === key)
    if (!behalfTarget || behalfTarget.signedAt) return
    if (blockedForMissingNoNote(behalfTarget)) return

    const now = new Date().toISOString()

    setItems((prev) =>
      prev.map((item) =>
        item.key === key
          ? {
              ...item,
              resolved: item.resolved ?? "YES",
              signedByName: `${currentUserName || currentUserEmail} — v zastoupení`,
              signedByEmail: currentUserEmail,
              signedAt: now,
            }
          : item
      )
    )

    markDirty()
  }

  function revokeSignature(key: ExitChecklistItem["key"]) {
    if (isLocked) return

    const target = items.find((item) => item.key === key)
    if (!target?.signedAt) return

    const signerEmail = normalizeEmail(target.signedByEmail)
    if (
      !canOverrideOthersSignature &&
      signerEmail !== currentUserEmailNormalized
    )
      return

    setItems((prev) =>
      prev.map((item) =>
        item.key === key
          ? {
              ...item,
              resolved: null,
              signedByName: null,
              signedByEmail: null,
              signedAt: null,
            }
          : item
      )
    )

    markDirty()
  }

  function signHandoverManagerSignature(behalf = false) {
    if (isLocked || (!currentUserName && !currentUserEmail)) return
    if (!isInternalMode && !isManagerVisitor) return

    if (!isCurrentUserAuthorizedSigner) {
      showFeedback(
        "error",
        "Nejste v seznamu příjemců",
        "Byli jste odebráni ze seznamu příjemců k podpisu tohoto výstupního listu. Požádejte Personální oddělení o opětovné přidání do seznamu."
      )
      return
    }

    if (!handoverSignReady) {
      showFeedback("error", "Nelze podepsat", handoverSignBlockedReason ?? "")
      return
    }

    const now = new Date().toISOString()

    setHandoverManagerSignature((prev) => {
      if (prev.signedAt) return prev

      return {
        signedByName: behalf
          ? `${currentUserName || currentUserEmail} — v zastoupení`
          : currentUserName || currentUserEmail,
        signedByEmail: currentUserEmail || null,
        signedAt: now,
      }
    })

    markDirty()
  }

  function revokeHandoverManagerSignature() {
    if (isLocked) return
    if (!isInternalMode && !isManagerVisitor) return

    setHandoverManagerSignature((prev) => {
      if (!prev.signedAt) return prev

      const signerEmail = normalizeEmail(prev.signedByEmail)

      if (
        !canOverrideOthersSignature &&
        signerEmail !== currentUserEmailNormalized
      )
        return prev

      return emptySignature()
    })

    setHandoverEditedByHR(null)
    markDirty()
  }

  function addAssetRow() {
    if (assetsFieldsLocked) return

    setAssets((prev) => [
      ...prev,
      {
        id: createTempId(),
        subject: "",
        inventoryNumber: "",
      },
    ])

    markAssetsHrEdit()
    markDirty()
  }

  function updateAsset(
    id: string,
    field: "subject" | "inventoryNumber",
    value: string
  ) {
    if (assetsFieldsLocked) return

    setAssets((prev) =>
      prev.map((a) => (a.id === id ? { ...a, [field]: value } : a))
    )

    markAssetsHrEdit()
    markDirty()
  }

  function removeAsset(id: string) {
    if (assetsFieldsLocked) return

    setAssets((prev) => prev.filter((a) => a.id !== id))
    markAssetsHrEdit()
    markDirty()
  }

  function addRecipientManually() {
    if (handoverFieldsLocked) return
    setNewRecipientError(null)

    const name = newRecipientName.trim()
    const email = newRecipientEmail.trim().toLowerCase()
    const personalNumber = newRecipientPersonalNumber.trim()
    const department = newRecipientDepartment.trim()

    if (!name) {
      setNewRecipientError("Jméno je povinné.")
      return
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNewRecipientError("Zadejte platný e-mail.")
      return
    }

    if (
      handoverRecipients.some(
        (recipient) => normalizeEmail(recipient.email) === email
      )
    ) {
      setNewRecipientError("Tento příjemce je již v seznamu.")
      return
    }

    setHandoverRecipients((prev) => [
      ...prev,
      {
        id: createTempId(),
        name,
        email,
        personalNumber: personalNumber || null,
        department: department || null,
      },
    ])

    setNewRecipientName("")
    setNewRecipientEmail("")
    setNewRecipientPersonalNumber("")
    setNewRecipientDepartment("")
    markHandoverHrEdit()
    markDirty()
  }

  async function handleSendHandoverRecipientInfo(force = false) {
    if (!resolvedOffboardingId || !currentUserEmail) {
      showFeedback(
        "error",
        "Odeslání není dostupné",
        "Informace může odeslat pouze přihlášený uživatel s oprávněním k výstupnímu listu."
      )
      return
    }

    try {
      const res = await fetch(
        `/api/odchody/${resolvedOffboardingId}/exit-checklist/handover-recipients/send`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            force,
            handover: {
              includeHandoverAgenda,
              option1: handoverOption1,
              option1b: handoverOption1b,
              option1bTarget: cleanHandoverOption1bTarget,
              option1bTargetPositionNum: handoverOption1bTargetPositionNum,
              option1bTargetDepartment: handoverOption1bTargetDepartment,
              option1bTargetUnitName: handoverOption1bTargetUnitName,
              option2: handoverOption2,
              option2Target: cleanHandoverOption2Target,
              option2TargetPositionNum: handoverOption2TargetPositionNum,
              option2TargetDepartment: handoverOption2TargetDepartment,
              option2TargetUnitName: handoverOption2TargetUnitName,
              option3: handoverOption3,
              option3Reason: handoverOption3Reason,
              responsibleParty: null,
            },
            recipients: validHandoverRecipients.map((recipient) => ({
              id: recipient.id,
              name: recipient.name,
              email: recipient.email,
              personalNumber: recipient.personalNumber ?? null,
              department: recipient.department ?? null,
            })),
          }),
        }
      )

      const json = await res.json().catch(() => null)

      if (res.status === 409 && json?.code === "ALREADY_SENT" && !force) {
        return
      }

      if (!res.ok) {
        throw new Error(
          json?.message ??
            json?.error ??
            "Nepodařilo se odeslat informace příjemcům."
        )
      }

      const sentAt =
        json?.sentAt ?? json?.data?.sentAt ?? new Date().toISOString()
      const sentByName =
        json?.sentByName ??
        json?.data?.sentByName ??
        currentUserName ??
        currentUserEmail
      const sentByEmail =
        json?.sentByEmail ?? json?.data?.sentByEmail ?? currentUserEmail
      const sentHash =
        json?.sentHash ?? json?.data?.sentHash ?? handoverRecipientsSendKey
      const sentCount =
        typeof json?.sentCount === "number"
          ? json.sentCount
          : typeof json?.data?.sentCount === "number"
            ? json.data.sentCount
            : (handoverRecipientsSentCount ?? 0) + 1

      const updatedRecipientsFromApi =
        json?.recipients ?? json?.data?.recipients ?? null

      const updatedHistoryFromApi =
        json?.handoverSendHistory ??
        json?.data?.handoverSendHistory ??
        json?.history ??
        json?.data?.history ??
        null

      if (Array.isArray(updatedRecipientsFromApi)) {
        setHandoverRecipients(updatedRecipientsFromApi)
      } else {
        const sentEmails = new Set(
          validHandoverRecipients.map((recipient) =>
            normalizeEmail(recipient.email)
          )
        )

        setHandoverRecipients((prev) =>
          prev.map((recipient) => {
            if (!sentEmails.has(normalizeEmail(recipient.email))) {
              return recipient
            }

            return {
              ...recipient,
              handoverInfoLastSentAt: sentAt,
              handoverInfoLastSentByName: sentByName,
              handoverInfoLastSentByEmail: sentByEmail,
              handoverInfoSentCount: (recipient.handoverInfoSentCount ?? 0) + 1,
            }
          })
        )
      }

      if (Array.isArray(updatedHistoryFromApi)) {
        setHandoverSendHistory(updatedHistoryFromApi)
      } else {
        setHandoverSendHistory((prev) =>
          mergeHandoverSendHistory(
            prev,
            validHandoverRecipients,
            sentAt,
            sentByName,
            sentByEmail
          )
        )
      }

      setHandoverRecipientsSentAt(sentAt)
      setHandoverRecipientsSentByName(sentByName)
      setHandoverRecipientsSentByEmail(sentByEmail)
      setHandoverRecipientsSentHash(sentHash)
      setHandoverRecipientsSentCount(sentCount)

      showFeedback(
        "success",
        force ? "Informace byly odeslány znovu" : "Informace byly odeslány",
        `Informace o předávané agendě byly odeslány pro ${validHandoverRecipients.length} osobu/osob.`
      )
    } catch (err) {
      console.warn(
        "[EXIT-CHECKLIST] Informace o předávané agendě se nepodařilo odeslat:",
        err
      )
    }
  }

  async function handleSendHandoverKitt6Info(force = false) {
    if (!resolvedOffboardingId) return

    try {
      const res = await fetch(
        `/api/odchody/${resolvedOffboardingId}/exit-checklist/handover-kitt6-notify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ force }),
        }
      )

      const json = await res.json().catch(() => null)

      if (res.status === 409 && json?.code === "ALREADY_SENT" && !force) {
        return
      }

      if (!res.ok) {
        throw new Error(
          json?.message ?? json?.error ?? "Nepodařilo se odeslat informaci."
        )
      }

      showFeedback(
        "success",
        "Informace byla odeslána",
        `Informace o předání agendy byla odeslána na ${json?.sentTo ?? "KITT6"}.`
      )
    } catch (err) {
      console.warn(
        "[EXIT-CHECKLIST] Informace pro KITT6 se nepodařilo odeslat:",
        err
      )
    }
  }

  async function handleSave(
    lockAfterSave: boolean,
    options?: { requestClose?: boolean }
  ): Promise<boolean> {
    try {
      setSaving(true)

      const saveUrl = isInternalMode
        ? `/api/odchody/${resolvedOffboardingId}/exit-checklist`
        : `/api/odchody/public/${publicToken}`

      const baselineItemsSnapshot = baselineRef.current.items
      const attemptedSignKeys = items
        .filter((item) => {
          const isMine =
            Boolean(item.signedAt) &&
            normalizeEmail(item.signedByEmail) === currentUserEmailNormalized
          if (!isMine) return false

          const baselineItem = baselineItemsSnapshot[item.key]
          const wasAlreadyMine = Boolean(
            baselineItem?.signedAt &&
              normalizeEmail(baselineItem.signedByEmail) ===
                currentUserEmailNormalized
          )
          return !wasAlreadyMine
        })
        .map((item) => item.key)

      const res = await fetch(saveUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          lock: isInternalMode ? lockAfterSave : false,
          baseline: baselineRef.current,
          conflictOfInterest,
          managerEmail: managerEmail || null,
          managerName: managerName || null,
          managerPosition: managerPosition || null,
          managerDepartment: managerDepartment || null,
          handoverManagerSignature,
          assetsEditedByHR,
          handoverEditedByHR,
          items: items.map((i) => ({
            key: i.key,
            resolved: i.resolved,
            note: i.note,
            signedByName: i.signedByName,
            signedByEmail: i.signedByEmail,
            signedAt: i.signedAt,
          })),
          assets: assets.map((a) => ({
            id: a.id,
            subject: a.subject,
            inventoryNumber: a.inventoryNumber,
          })),
          noAssets,
          handover: {
            includeHandoverAgenda,
            option1: handoverOption1,
            option1Note: handoverOption1Note,
            option1b: handoverOption1b,
            option1bTarget: cleanHandoverOption1bTarget,
            option1bTargetPositionNum: handoverOption1bTargetPositionNum,
            option1bTargetDepartment: handoverOption1bTargetDepartment,
            option1bTargetUnitName: handoverOption1bTargetUnitName,
            option2: handoverOption2,
            option2Target: cleanHandoverOption2Target,
            option2TargetPositionNum: handoverOption2TargetPositionNum,
            option2TargetDepartment: handoverOption2TargetDepartment,
            option2TargetUnitName: handoverOption2TargetUnitName,
            option3: handoverOption3,
            option3Reason: handoverOption3Reason,
            responsibleParty: null,
            handoverRecipients,
            handoverSendHistory,
            handoverRecipientsSentAt,
            handoverRecipientsSentByName,
            handoverRecipientsSentByEmail,
            handoverRecipientsSentHash,
            handoverRecipientsSentCount,
          },
          signatures,
        }),
      })

      const json = await res.json().catch(() => null)

      if (!res.ok) {
        showFeedback(
          "error",
          "Nepodařilo se uložit výstupní list",
          json?.message ?? json?.error ?? "Zkuste akci zopakovat."
        )
        return false
      }

      const payload = json as {
        status?: string
        data?: ExitChecklistData
      }

      if (payload.data) {
        setItems(mergeItemsWithConfig(payload.data.items ?? []))
        setAssets(payload.data.assets ?? [])
        setNoAssets(payload.data.noAssets ?? false)
        setLockedAt(payload.data.lockedAt ?? null)
        setConflictOfInterest(payload.data.conflictOfInterest ?? null)
        setSignatures({
          employee: payload.data.signatures?.employee ?? emptySignature(),
          manager: payload.data.signatures?.manager ?? emptySignature(),
          issuer: payload.data.signatures?.issuer ?? emptySignature(),
          issuedDate: getDefaultIssuedDate(payload.data.signatures?.issuedDate),
        })
        setHandoverManagerSignature(
          payload.data.handoverManagerSignature ?? emptySignature()
        )
        setAssetsEditedByHR(payload.data.assetsEditedByHR ?? null)
        setHandoverEditedByHR(payload.data.handoverEditedByHR ?? null)
        setHandoverOption1(payload.data.handover?.option1 ?? false)
        setHandoverOption1Note(payload.data.handover?.option1Note ?? "")
        setHandoverOption1b(payload.data.handover?.option1b ?? false)
        setHandoverOption1bTarget(
          cleanPositionName(
            payload.data.handover?.option1bTarget,
            payload.data.handover?.option1bTargetPositionNum
          )
        )
        setHandoverOption1bTargetPositionNum(
          payload.data.handover?.option1bTargetPositionNum ?? ""
        )
        setHandoverOption1bTargetDepartment(
          payload.data.handover?.option1bTargetDepartment ?? ""
        )
        setHandoverOption1bTargetUnitName(
          payload.data.handover?.option1bTargetUnitName ?? ""
        )
        setHandoverOption2(payload.data.handover?.option2 ?? false)
        setHandoverOption2Target(
          cleanPositionName(
            payload.data.handover?.option2Target,
            payload.data.handover?.option2TargetPositionNum
          )
        )
        setHandoverOption2TargetPositionNum(
          payload.data.handover?.option2TargetPositionNum ?? ""
        )
        setHandoverOption2TargetDepartment(
          payload.data.handover?.option2TargetDepartment ?? ""
        )
        setHandoverOption2TargetUnitName(
          payload.data.handover?.option2TargetUnitName ?? ""
        )
        setHandoverOption3(payload.data.handover?.option3 ?? false)
        setHandoverOption3Reason(payload.data.handover?.option3Reason ?? "")
        setResponsibleParty(payload.data.handover?.responsibleParty ?? null)
        setHandoverRecipients(payload.data.handover?.handoverRecipients ?? [])
        setHandoverSendHistory(
          payload.data.handover?.handoverSendHistory ?? handoverSendHistory
        )
        setHandoverRecipientsSentAt(
          payload.data.handover?.handoverRecipientsSentAt ??
            handoverRecipientsSentAt
        )
        setHandoverRecipientsSentByName(
          payload.data.handover?.handoverRecipientsSentByName ??
            handoverRecipientsSentByName
        )
        setHandoverRecipientsSentByEmail(
          payload.data.handover?.handoverRecipientsSentByEmail ??
            handoverRecipientsSentByEmail
        )
        setHandoverRecipientsSentHash(
          payload.data.handover?.handoverRecipientsSentHash ??
            handoverRecipientsSentHash
        )
        setHandoverRecipientsSentCount(
          payload.data.handover?.handoverRecipientsSentCount ??
            handoverRecipientsSentCount
        )
        setManagerName(payload.data.managerName ?? "")
        setManagerEmail(payload.data.managerEmail ?? "")
        setManagerPosition(payload.data.managerPosition ?? "")
        setManagerDepartment(payload.data.managerDepartment ?? "")
        baselineRef.current = {
          conflictOfInterest: payload.data.conflictOfInterest ?? null,
          noAssets: payload.data.noAssets ?? false,
          managerEmail: payload.data.managerEmail ?? null,
          managerName: payload.data.managerName ?? null,
          managerPosition: payload.data.managerPosition ?? null,
          managerDepartment: payload.data.managerDepartment ?? null,
          assetsEditedByHR: payload.data.assetsEditedByHR ?? null,
          handoverEditedByHR: payload.data.handoverEditedByHR ?? null,
          handover: payload.data.handover ?? null,
          items: snapshotItemsByKey(payload.data.items ?? []),
          signatures: {
            employee: payload.data.signatures?.employee ?? emptySignature(),
            manager: payload.data.signatures?.manager ?? emptySignature(),
            issuer: payload.data.signatures?.issuer ?? emptySignature(),
          },
          handoverManagerSignature:
            payload.data.handoverManagerSignature ?? emptySignature(),
        }
        markClean()

        const rejectedRows = attemptedSignKeys
          .map((key) => {
            const serverItem = (payload.data?.items ?? []).find(
              (i) => i.key === key
            )
            const stillMine = Boolean(
              serverItem?.signedAt &&
                normalizeEmail(serverItem.signedByEmail) ===
                  currentUserEmailNormalized
            )
            if (stillMine) return null

            const rowDef = EXIT_CHECKLIST_ROWS.find((r) => r.key === key)
            return {
              label: rowDef?.obligation ?? key,
              signedByName: serverItem?.signedByName ?? null,
            }
          })
          .filter(
            (row): row is { label: string; signedByName: string | null } =>
              row !== null
          )

        if (rejectedRows.length > 0) {
          const details = rejectedRows
            .map((row) =>
              row.signedByName
                ? `${row.label} (podepsáno: ${row.signedByName})`
                : row.label
            )
            .join(", ")

          showFeedback(
            "warning",
            "Výstupní list byl uložen, ale některé položky mezitím podepsal někdo jiný",
            `Váš podpis se neuložil u těchto položek, protože je mezitím podepsal někdo jiný: ${details}. Ostatní změny a podpisy byly uloženy v pořádku. Pokud si myslíte, že jde o omyl, kontaktujte Personální oddělení.`
          )
        } else {
          showFeedback(
            "success",
            lockAfterSave
              ? "Výstupní list byl uzamčen"
              : "Výstupní list byl uložen",
            lockAfterSave
              ? "Formulář je uložený a uzamčený k dalším úpravám."
              : "Všechny změny a podpisy byly úspěšně zaznamenány."
          )
        }

        if (Boolean(payload.data.handoverManagerSignature?.signedAt)) {
          if (
            payload.data.handover?.option3 &&
            (payload.data.handover?.handoverRecipients?.length ?? 0) > 0
          ) {
            void handleSendHandoverRecipientInfo()
          } else if (
            payload.data.handover?.option2 &&
            Boolean(
              payload.data.handover?.option2Target ||
                payload.data.handover?.option2TargetPositionNum
            ) &&
            !payload.data.handover?.handoverNotifiedAt
          ) {
            void handleSendHandoverKitt6Info()
          }
        }

        onSaved?.(payload.data, options?.requestClose)
        return true
      }

      return false
    } catch (err) {
      console.error("Chyba při ukládání:", err)

      showFeedback(
        "error",
        "Chyba při ukládání",
        err instanceof Error
          ? err.message
          : "Došlo k neočekávané chybě při ukládání."
      )
      return false
    } finally {
      setSaving(false)
    }
  }

  function applyPolledData(serverData: ExitChecklistData) {
    const baseline = baselineRef.current

    if (valuesEqual(conflictOfInterest, baseline.conflictOfInterest)) {
      baseline.conflictOfInterest = serverData.conflictOfInterest ?? null
      setConflictOfInterest(serverData.conflictOfInterest ?? null)
    }

    if (valuesEqual(noAssets, baseline.noAssets)) {
      baseline.noAssets = serverData.noAssets ?? false
      setNoAssets(serverData.noAssets ?? false)
    }

    if (valuesEqual(managerEmail || null, baseline.managerEmail)) {
      baseline.managerEmail = serverData.managerEmail ?? null
      setManagerEmail(serverData.managerEmail ?? "")
    }

    if (valuesEqual(managerName || null, baseline.managerName)) {
      baseline.managerName = serverData.managerName ?? null
      setManagerName(serverData.managerName ?? "")
    }

    if (valuesEqual(managerPosition || null, baseline.managerPosition)) {
      baseline.managerPosition = serverData.managerPosition ?? null
      setManagerPosition(serverData.managerPosition ?? "")
    }

    if (valuesEqual(managerDepartment || null, baseline.managerDepartment)) {
      baseline.managerDepartment = serverData.managerDepartment ?? null
      setManagerDepartment(serverData.managerDepartment ?? "")
    }

    if (valuesEqual(assetsEditedByHR, baseline.assetsEditedByHR)) {
      baseline.assetsEditedByHR = serverData.assetsEditedByHR ?? null
      setAssetsEditedByHR(serverData.assetsEditedByHR ?? null)
    }

    if (valuesEqual(handoverEditedByHR, baseline.handoverEditedByHR)) {
      baseline.handoverEditedByHR = serverData.handoverEditedByHR ?? null
      setHandoverEditedByHR(serverData.handoverEditedByHR ?? null)
    }

    const signatureSlots = ["employee", "manager", "issuer"] as const
    const nextSignatures = { ...signatures }
    let signaturesChanged = false

    signatureSlots.forEach((slot) => {
      if (!valuesEqual(signatures[slot], baseline.signatures[slot])) return

      const serverValue = serverData.signatures?.[slot] ?? emptySignature()
      baseline.signatures[slot] = serverValue

      if (!valuesEqual(serverValue, signatures[slot])) {
        nextSignatures[slot] = serverValue
        signaturesChanged = true
      }
    })

    if (signaturesChanged) {
      setSignatures(nextSignatures)
    }

    if (
      valuesEqual(handoverManagerSignature, baseline.handoverManagerSignature)
    ) {
      const serverValue =
        serverData.handoverManagerSignature ?? emptySignature()
      baseline.handoverManagerSignature = serverValue

      if (!valuesEqual(serverValue, handoverManagerSignature)) {
        setHandoverManagerSignature(serverValue)
      }
    }

    const serverItemsByKey = snapshotItemsByKey(serverData.items ?? [])
    let itemsChanged = false

    const nextItems = items.map((item) => {
      const currentSnapshot: ItemSnapshot = {
        resolved: item.resolved,
        note: item.note,
        signedByName: item.signedByName,
        signedByEmail: item.signedByEmail,
        signedAt: item.signedAt,
      }
      const localBaselineSnapshot = baseline.items[item.key]

      if (
        !localBaselineSnapshot ||
        !valuesEqual(currentSnapshot, localBaselineSnapshot)
      ) {
        return item
      }

      const serverSnapshot = serverItemsByKey[item.key]
      if (!serverSnapshot) return item

      baseline.items[item.key] = serverSnapshot

      if (valuesEqual(serverSnapshot, currentSnapshot)) return item

      itemsChanged = true
      return { ...item, ...serverSnapshot }
    })

    if (itemsChanged) {
      setItems(nextItems)
    }
  }

  const applyPolledDataRef = useRef(applyPolledData)
  useEffect(() => {
    applyPolledDataRef.current = applyPolledData
  })

  useEffect(() => {
    if (isLocked) return
    if (!resolvedOffboardingId && !publicToken) return

    const pollUrl = isInternalMode
      ? `/api/odchody/${resolvedOffboardingId}/exit-checklist`
      : `/api/odchody/public/${publicToken}`

    const interval = window.setInterval(() => {
      if (savingRef.current) return

      void (async () => {
        try {
          const res = await fetch(pollUrl, {
            credentials: "include",
            cache: "no-store",
          })
          if (!res.ok) return

          const json = await res.json().catch(() => null)
          const serverData = json?.data as ExitChecklistData | undefined
          if (!serverData) return

          applyPolledDataRef.current(serverData)
        } catch {
          return
        }
      })()
    }, 45000)

    return () => window.clearInterval(interval)
  }, [isInternalMode, resolvedOffboardingId, publicToken, isLocked])

  function openPdf() {
    if (!resolvedOffboardingId) return

    window.open(
      `/api/odchody/${resolvedOffboardingId}/vystupni-list`,
      "_blank",
      "noopener,noreferrer"
    )
  }

  function requestGeneratePdf() {
    if (dirtyRef.current && !isLocked) {
      setPendingDirtyAction({ type: "generate" })
      return
    }

    openPdf()
  }

  async function confirmDirtySaveAndProceed() {
    const action = pendingDirtyAction
    setPendingDirtyAction(null)
    if (!action) return

    const saved = await handleSave(false)
    if (!saved) return

    if (action.type === "generate") {
      openPdf()
    } else if (action.type === "send") {
      await sendPdfNow()
    }
  }

  async function handleUnlock() {
    if (!resolvedOffboardingId || !canUnlock) return

    try {
      setSaving(true)

      const res = await fetch(
        `/api/odchody/${resolvedOffboardingId}/exit-checklist`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ unlock: true }),
        }
      )

      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(
          json?.message ??
            json?.error ??
            "Výstupní list se nepodařilo odemknout."
        )
      }

      const payload = json as {
        status?: string
        data?: ExitChecklistData
      }

      if (payload.data) {
        setLockedAt(payload.data.lockedAt ?? null)
        onSaved?.(payload.data)
      } else {
        setLockedAt(null)
      }

      markClean()

      showFeedback(
        "success",
        "Výstupní list byl odemknut",
        "Formulář je znovu dostupný pro úpravy."
      )
    } catch (err) {
      showFeedback(
        "error",
        "Nepodařilo se odemknout výstupní list",
        err instanceof Error ? err.message : "Zkuste akci zopakovat."
      )
    } finally {
      setSaving(false)
    }
  }

  function handleSendPdf() {
    if (!resolvedOffboardingId || !canSendPdf) return

    const email = pdfRecipientEmail.trim().toLowerCase()

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showFeedback("error", "Chybí e-mail", "Zadejte platný e-mail příjemce.")
      return
    }

    if (dirtyRef.current && !isLocked) {
      setPendingDirtyAction({ type: "send" })
      return
    }

    void sendPdfNow()
  }

  async function sendPdfNow() {
    if (!resolvedOffboardingId || !canSendPdf) return

    const email = pdfRecipientEmail.trim().toLowerCase()

    try {
      setSendingPdf(true)

      const res = await fetch(
        `/api/odchody/${resolvedOffboardingId}/exit-checklist/send-pdf`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            to: email,
            recipientName: pdfRecipientName.trim() || null,
            message: pdfMessage.trim() || null,
          }),
        }
      )

      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(
          json?.message ?? json?.error ?? "PDF se nepodařilo odeslat."
        )
      }

      setSendPdfDialogOpen(false)
      setPdfRecipientName("")
      setPdfRecipientEmail("")
      setPdfMessage("")

      showFeedback(
        "success",
        "PDF bylo odesláno",
        `Výstupní list byl odeslán jako příloha na adresu ${email}.`
      )
    } catch (err) {
      showFeedback(
        "error",
        "PDF se nepodařilo odeslat",
        err instanceof Error ? err.message : "Zkuste akci zopakovat."
      )
    } finally {
      setSendingPdf(false)
    }
  }

  const pdfButtonLabel =
    dirty && !isLocked ? "Uložit a vygenerovat PDF" : "Vygenerovat PDF"

  const ownRowKeys = useMemo(() => {
    const keys = new Set<string>()
    if (!currentUserEmailNormalized) return keys

    EXIT_CHECKLIST_SIGNATORIES.forEach((signatory) => {
      if (
        signatory.emails.some(
          (email) => normalizeEmail(email) === currentUserEmailNormalized
        )
      ) {
        signatory.rowKeys.forEach((key) => keys.add(key))
      }
    })

    if (
      LAW_SIGNATORY.emails.some(
        (email) => normalizeEmail(email) === currentUserEmailNormalized
      )
    ) {
      LAW_SIGNATORY.rowKeys.forEach((key) => keys.add(key))
    }

    signatureRecipients.forEach((recipient) => {
      if (
        !recipient.revokedAt &&
        normalizeEmail(recipient.email) === currentUserEmailNormalized
      ) {
        ;(recipient.rowKeys ?? []).forEach((key) => keys.add(key))
      }
    })

    if (currentUserIsManagerIdentity) {
      keys.add("handoverProtocol")
    }

    return keys
  }, [
    currentUserEmailNormalized,
    signatureRecipients,
    currentUserIsManagerIdentity,
  ])

  const ownRowSubstituteLabel = useMemo(() => {
    const map = new Map<string, string>()
    if (!currentUserEmailNormalized) return map

    signatureRecipients.forEach((recipient) => {
      if (
        !recipient.revokedAt &&
        recipient.behalfLabel &&
        normalizeEmail(recipient.email) === currentUserEmailNormalized
      ) {
        ;(recipient.rowKeys ?? []).forEach((key) => {
          if (!map.has(key)) map.set(key, recipient.behalfLabel as string)
        })
      }
    })

    if (!map.has("handoverProtocol")) {
      const managerBehalfLabel = substituteBehalfLabelFor(
        managerEmail,
        "manager"
      )
      if (managerBehalfLabel) map.set("handoverProtocol", managerBehalfLabel)
    }

    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserEmailNormalized, signatureRecipients, managerEmail])

  const remainingOwnRowsCount = items.filter(
    (item) =>
      ownRowKeys.has(item.key) &&
      !item.signedAt &&
      !signingDisabledKeys.includes(item.key)
  ).length

  function buildSaveSummary(): { sendLines: string[]; missingLines: string[] } {
    const sendLines: string[] = []

    if (Boolean(handoverManagerSignature.signedAt)) {
      const nextOption2Target = handoverOption2
        ? cleanHandoverOption2Target || handoverOption2TargetPositionNum
        : ""
      const previousNotifiedTo = initialData.handover?.handoverNotifiedTo
      const previousNotifiedTarget =
        initialData.handover?.handoverNotifiedTarget ?? null

      if (
        previousNotifiedTo &&
        (!handoverOption2 || nextOption2Target !== previousNotifiedTarget)
      ) {
        sendLines.push(
          `Kontaktu KITT6 (${previousNotifiedTo}) bude oznámeno, že dříve zvolené předání agendy je zrušené.`
        )
      }

      if (
        handoverOption2 &&
        Boolean(nextOption2Target) &&
        (!previousNotifiedTo || nextOption2Target !== previousNotifiedTarget)
      ) {
        sendLines.push(
          `Informace o předání agendy na jiné funkční místo bude odeslána na kontakt KITT6.`
        )
      }

      const previousSentEmails = (
        initialData.handover?.handoverSendHistory ?? []
      ).filter((entry) => (entry.sentCount ?? 0) > 0 && !entry.cancelledAt)
      const nextRecipientEmails = new Set(
        handoverOption3
          ? validHandoverRecipients.map((r) => normalizeEmail(r.email))
          : []
      )
      const droppedRecipients = previousSentEmails.filter(
        (entry) => !nextRecipientEmails.has(normalizeEmail(entry.email))
      )

      if (droppedRecipients.length > 0) {
        sendLines.push(
          `Osobám, které už dříve dostaly informaci o odpovědnosti za dokumenty, ale v nové volbě už nejsou (${droppedRecipients.map((r) => r.name || r.email).join(", ")}), bude oznámeno zrušení.`
        )
      }

      if (handoverOption3 && validHandoverRecipients.length > 0) {
        const previousSentEmailSet = new Set(
          previousSentEmails.map((entry) => normalizeEmail(entry.email))
        )
        const newlyAdded = validHandoverRecipients.filter(
          (r) => !previousSentEmailSet.has(normalizeEmail(r.email))
        )

        if (newlyAdded.length > 0) {
          sendLines.push(
            `Informace o odpovědnosti za dokumenty bude odeslána: ${newlyAdded.map((r) => r.name || r.email).join(", ")}.`
          )
        }
      }
    }

    const missingLines: string[] = []

    if (pendingSaveIsLock && completion.percent < 100) {
      missingLines.push(
        `Výstupní list ještě není 100% hotový – chybí: ${completion.missingSections.join(", ")}. I tak ho lze uzamknout; Personální oddělení dostane e-mail se seznamem nesplněné agendy.`
      )
    }

    if (!isInternalMode && remainingOwnRowsCount > 0) {
      missingLines.push(
        `Ještě máte ${remainingOwnRowsCount} ${remainingOwnRowsCount === 1 ? "nepodepsanou položku" : "nepodepsané položky"} ve výstupním listu – dokud je nepodepíšete, budou vám dál chodit automatické připomínky.`
      )
    }

    if (isManagerVisitor) {
      const managerMissing: string[] = []

      if (!signatures.manager?.signedAt) {
        managerMissing.push("podpis v patičce formuláře")
      }

      const handoverProtocolRow = items.find(
        (item) => item.key === "handoverProtocol"
      )
      if (!handoverProtocolRow?.signedAt) {
        managerMissing.push(
          "podpis u řádku „předávací protokol“ v sekci A (Vyrovnání závazků)"
        )
      }

      if (!handoverManagerSignature.signedAt) {
        managerMissing.push("vyplnění a podpis sekce C (Předávaná agenda)")
      }

      if (managerMissing.length > 0) {
        missingLines.push(
          `Jako vedoucí odboru ještě musíte dokončit: ${managerMissing.join(", ")}.`
        )
      }
    }

    return { sendLines, missingLines }
  }

  function requestSave(action: () => Promise<boolean>, isLock = false) {
    setPendingSaveIsLock(isLock)
    setPendingSaveAction(() => action)
  }

  function requestSignRow(key: ExitChecklistItem["key"], behalf: boolean) {
    if (!isInternalMode && !ownRowKeys.has(key)) {
      setForeignSignTarget({ key, behalf })
      return
    }
    if (behalf) signRowOnBehalf(key)
    else signRow(key)
  }

  function confirmForeignSign() {
    if (!foreignSignTarget) return
    const { key, behalf } = foreignSignTarget
    setForeignSignTarget(null)
    if (behalf) signRowOnBehalf(key)
    else signRow(key)
  }

  function signAllOwnRows(behalf: boolean) {
    const keysToSign = items
      .filter(
        (item) =>
          ownRowKeys.has(item.key) &&
          !item.signedAt &&
          !signingDisabledKeys.includes(item.key)
      )
      .map((item) => item.key)

    keysToSign.forEach((key) => {
      if (behalf) signRowOnBehalf(key)
      else signRow(key)
    })
  }

  function revokeAllOwnRows() {
    const keysToRevoke = items
      .filter((item) => ownRowKeys.has(item.key) && item.signedAt)
      .map((item) => item.key)

    keysToRevoke.forEach((key) => revokeSignature(key))
  }

  const completion = getExitChecklistCompletionState({
    ...initialData,
    items,
    assets,
    noAssets,
    conflictOfInterest,
    handover: {
      ...initialData.handover,
      includeHandoverAgenda,
      option1: handoverOption1,
      option1b: handoverOption1b,
      option1bTarget: cleanHandoverOption1bTarget,
      option1bTargetPositionNum: handoverOption1bTargetPositionNum,
      option1bTargetDepartment: handoverOption1bTargetDepartment,
      option1bTargetUnitName: handoverOption1bTargetUnitName,
      option2: handoverOption2,
      option2Target: cleanHandoverOption2Target,
      option2TargetPositionNum: handoverOption2TargetPositionNum,
      option2TargetDepartment: handoverOption2TargetDepartment,
      option2TargetUnitName: handoverOption2TargetUnitName,
      option3: handoverOption3,
      option3Reason: handoverOption3Reason,
    },
    handoverManagerSignature,
    signatures,
  })

  const liveAgenda = useMemo(
    () =>
      getCurrentUserExitChecklistAgenda(
        {
          ...initialData,
          items,
          signatures,
          handoverManagerSignature,
          managerEmail,
          sectionBResponsible,
          sectionCResponsible,
        },
        currentUserEmail
      ),
    [
      initialData,
      items,
      signatures,
      handoverManagerSignature,
      managerEmail,
      sectionBResponsible,
      sectionCResponsible,
      currentUserEmail,
    ]
  )

  const signedEmails = useMemo(() => {
    const emails = new Set<string>()
    items.forEach((item) => {
      if (item.signedByEmail) emails.add(normalizeEmail(item.signedByEmail))
    })
    ;[signatures.employee, signatures.manager, signatures.issuer].forEach(
      (value) => {
        if (value.signedByEmail) emails.add(normalizeEmail(value.signedByEmail))
      }
    )
    if (handoverManagerSignature.signedByEmail) {
      emails.add(normalizeEmail(handoverManagerSignature.signedByEmail))
    }
    return Array.from(emails)
  }, [items, signatures, handoverManagerSignature])

  const signedRowKeys = useMemo(
    () => items.filter((item) => item.signedAt).map((item) => item.key),
    [items]
  )

  const isRecipientInvited = (email?: string | null) => {
    const normalized = email?.trim().toLowerCase()
    if (!normalized) return false
    return signatureRecipients.some(
      (r) =>
        !r.revokedAt &&
        r.email.trim().toLowerCase() === normalized &&
        r.invitedAt
    )
  }

  const emptyAgendaLabels: string[] = []
  if (!managerEmail.trim()) {
    emptyAgendaLabels.push("Vedoucí odboru – chybí kontakt")
  } else if (!isRecipientInvited(managerEmail)) {
    emptyAgendaLabels.push("Vedoucí odboru – zatím nepozván k podpisu")
  }
  if (!sectionBResponsible?.email?.trim()) {
    emptyAgendaLabels.push("Odpovědná osoba za sekci B – chybí kontakt")
  } else if (!isRecipientInvited(sectionBResponsible.email)) {
    emptyAgendaLabels.push(
      "Odpovědná osoba za sekci B – zatím nepozvána k podpisu"
    )
  }
  const sectionCEmail = sectionCResponsible?.email?.trim() || managerEmail
  if (!sectionCEmail.trim()) {
    emptyAgendaLabels.push(
      "Odpovědná osoba za sekci C – předání agendy – chybí kontakt"
    )
  } else if (!isRecipientInvited(sectionCEmail)) {
    emptyAgendaLabels.push(
      "Odpovědná osoba za sekci C – předání agendy – zatím nepozvána k podpisu"
    )
  }
  if (!kitt6OptionContact?.email?.trim())
    emptyAgendaLabels.push("Kontakt KITT6 – chybí kontakt")
  if (
    !spisovkaContacts ||
    spisovkaContacts.every((contact) => !contact?.email?.trim())
  ) {
    emptyAgendaLabels.push("Kontakt spisová služba – chybí kontakt")
  }

  const isLockedBadge = isLocked ? (
    <Badge
      variant="outline"
      className="flex items-center gap-1 border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
    >
      <Lock className="size-3" /> Uzamčeno k úpravám
    </Badge>
  ) : (
    <Badge
      variant="outline"
      className={
        isInternalMode
          ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
          : "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300"
      }
    >
      {isInternalMode ? "Rozpracováno" : "Podpisový režim"}
    </Badge>
  )

  return (
    <div className="space-y-6">
      <Dialog
        open={feedbackDialog.open}
        onOpenChange={(open) =>
          setFeedbackDialog((prev) => ({
            ...prev,
            open,
          }))
        }
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
              {feedbackDialog.type === "success" ? (
                <CheckCircle className="size-7 text-green-600 dark:text-green-400" />
              ) : feedbackDialog.type === "warning" ? (
                <AlertTriangle className="size-7 text-amber-600 dark:text-amber-400" />
              ) : (
                <XCircle className="size-7 text-red-600 dark:text-red-400" />
              )}
            </div>
            <DialogTitle className="text-center">
              {feedbackDialog.title}
            </DialogTitle>
            <DialogDescription className="text-center">
              {feedbackDialog.message}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-center pt-2">
            <Button
              type="button"
              onClick={() =>
                setFeedbackDialog((prev) => ({
                  ...prev,
                  open: false,
                }))
              }
            >
              OK
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {isInternalMode && (
        <div className="overflow-hidden rounded-2xl border bg-background shadow-sm">
          <div className="border-b bg-background p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold tracking-tight">
                Správa výstupního listu
              </h3>

              {isLockedBadge}

              <Badge
                variant="outline"
                className={
                  completion.percent === 100
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                    : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                }
              >
                {completion.percent} % dokončeno
              </Badge>

              <Badge
                variant="outline"
                className={
                  conflictOfInterest === true
                    ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                    : conflictOfInterest === false
                      ? "text-muted-foreground"
                      : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400"
                }
              >
                {conflictOfInterest === true
                  ? "Střet zájmů: Ano – Právní odbor podepisuje"
                  : conflictOfInterest === false
                    ? "Střet zájmů: Ne"
                    : "Střet zájmů: nerozhodnuto"}
              </Badge>

              <Badge
                variant="outline"
                className={
                  initialData.signatureRecipientsSentAt
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                    : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                }
              >
                {initialData.signatureRecipientsSentAt
                  ? "Odesláno k podpisu"
                  : "Čeká na odeslání k podpisu"}
              </Badge>

              {!isInternalMode && ownRowKeys.size > 0 && (
                <Badge
                  variant="outline"
                  className={
                    remainingOwnRowsCount === 0
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                      : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                  }
                >
                  {remainingOwnRowsCount === 0
                    ? "0 – vše podepsáno"
                    : `Zbývá ${remainingOwnRowsCount} ${
                        remainingOwnRowsCount === 1 ? "řádek" : "řádků"
                      } k podpisu`}
                </Badge>
              )}
            </div>

            <p className="mt-2 text-sm text-muted-foreground">
              Odeslání k podpisu, přehled osob k podpisu, PDF a historie.
            </p>
          </div>

          <div className="space-y-4 p-5">
            {canInvite && !initialData.signatureRecipientsSentAt && (
              <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  Seznam osob k podpisu ještě nebyl potvrzen a odeslán. Otevřete
                  „Seznam a správa osob k podpisu“ níže a odešlete pozvánky
                  vybraným osobám.
                </span>
              </div>
            )}

            {completion.doneSections.length > 0 && (
              <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                <CheckCircle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-medium">Již podepsáno / vyřízeno:</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                    {completion.doneSections.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                    {items
                      .filter(
                        (item) => item.resolved === "YES" && item.signedAt
                      )
                      .map((item) => (
                        <li key={item.key}>
                          {item.obligation} ({item.organization})
                        </li>
                      ))}
                  </ul>
                </div>
              </div>
            )}

            {completion.missingSections.length > 0 && (
              <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-medium">
                    Zatím není podepsáno / vyplněno:
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                    {completion.missingSections.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {items.some((item) => item.resolved === "NO") && (
              <div className="space-y-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-100">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span className="font-medium">
                    Nesplněná agenda (odpověď „Ne“)
                  </span>
                </div>
                <ul className="space-y-1.5 pl-6 text-xs">
                  {items
                    .filter((item) => item.resolved === "NO")
                    .map((item) => (
                      <li key={item.key} className="space-y-0.5">
                        <div className="font-medium">
                          {item.organization === "Vedoucí odboru" && managerName
                            ? `Vedoucí odboru – ${managerName}`
                            : item.organization}{" "}
                          <span className="font-normal text-red-700 dark:text-red-400">
                            – {item.obligation} –{" "}
                            {item.signedAt
                              ? `podepsáno dne ${format(new Date(item.signedAt), "d.M.yyyy HH:mm")}`
                              : "nepodepsáno"}
                          </span>
                        </div>
                        {item.note && (
                          <div className="mt-0.5 max-h-24 overflow-y-auto rounded border border-red-200 bg-red-100/60 px-2 py-1 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                            <p className="whitespace-pre-wrap break-words">
                              {item.note}
                            </p>
                          </div>
                        )}
                        {item.additionalNote && (
                          <div className="mt-1 rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-orange-800 dark:border-orange-900/60 dark:bg-orange-950/30 dark:text-orange-300">
                            <span className="font-medium">
                              Dodatečně vyřízeno:
                            </span>{" "}
                            {item.additionalNote}
                          </div>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            )}

            <div className="text-xs text-muted-foreground">
              {isLocked
                ? "Výstupní list je uzamčený. Lze vygenerovat PDF, odeslat PDF nebo jej odemknout pro úpravy."
                : isInternalMode
                  ? "Po uzamčení formuláře již nepůjde běžným uživatelům měnit."
                  : "Výstupní list můžete doplnit, podepsat a uložit pod svým přihlášeným účtem."}
            </div>

            {(() => {
              const mergedUnassignedAgenda = [
                ...emptyAgendaLabels,
                ...unassignedAgenda.filter(
                  (label) =>
                    label !== "Vedoucí odboru" &&
                    label !== "Zaměstnanec (odcházející)"
                ),
              ]
              return (
                canInvite &&
                initialData.signatureRecipientsSentAt &&
                mergedUnassignedAgenda.length > 0 && (
                  <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <div>
                      <p className="font-medium">
                        Agenda bez přiřazené osoby – je potřeba ještě doplnit a
                        odeslat pozvánky:
                      </p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                        {mergedUnassignedAgenda.map((label) => (
                          <li key={label}>{label}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )
              )
            })()}

            <div className="flex flex-wrap items-center gap-2 border-t pt-4">
              {canInvite && resolvedOffboardingId && (
                <SignatureRecipientsDialog
                  offboardingId={resolvedOffboardingId}
                  employeeName={header.employeeName ?? ""}
                  employeeEmail={header.employeeEmail ?? null}
                  employeePosition={initialData.positionName ?? null}
                  employeeDepartment={
                    [initialData.department, initialData.unitName]
                      .filter(Boolean)
                      .join(" – ") || null
                  }
                  publicToken={initialData.publicToken ?? null}
                  conflictOfInterest={conflictOfInterest}
                  managerEmail={managerEmail || null}
                  managerName={managerName || null}
                  managerPosition={managerPosition || null}
                  managerDepartment={managerDepartment || null}
                  signedEmails={signedEmails}
                  signedRowKeys={signedRowKeys}
                  employeeSigned={Boolean(signatures.employee.signedAt)}
                  managerHeaderSigned={Boolean(signatures.manager.signedAt)}
                  sectionBSigned={Boolean(signatures.issuer.signedAt)}
                  sectionCSigned={Boolean(handoverManagerSignature.signedAt)}
                  isLocked={isLocked}
                  sectionBResponsible={sectionBResponsible}
                  sectionCResponsible={sectionCResponsible}
                  kitt6OptionContact={kitt6OptionContact}
                  spisovkaContacts={spisovkaContacts}
                  dismissedSignatoryDefaults={dismissedSignatoryDefaults}
                  onDismissedSignatoryDefaultsChange={
                    setDismissedSignatoryDefaults
                  }
                  onUnassignedAgendaChange={setUnassignedAgenda}
                  onEmployeeChange={(value) =>
                    setEmployeeEmailOverride(value.email)
                  }
                  onManagerChange={(value) => {
                    setManagerName(value.name)
                    setManagerEmail(value.email)
                    setManagerPosition(value.position ?? "")
                    setManagerDepartment(value.department ?? "")
                  }}
                  onSectionBResponsibleChange={setSectionBResponsible}
                  onSectionCResponsibleChange={setSectionCResponsible}
                  onKitt6ContactChange={setKitt6OptionContact}
                  onSpisovkaContactsChange={setSpisovkaContacts}
                  onConflictOfInterestChange={setConflictOfInterest}
                  onDataChanged={onRequestDataRefresh}
                />
              )}

              {canGeneratePdf && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={requestGeneratePdf}
                  className="gap-1"
                  disabled={saving || sendingPdf}
                >
                  <Printer className="size-4" /> {pdfButtonLabel}
                </Button>
              )}

              {canSendPdf && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSendPdfDialogOpen(true)}
                  className="gap-1"
                  disabled={saving || sendingPdf}
                >
                  <Send className="size-4" /> Odeslat PDF
                </Button>
              )}

              {canUnlock && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleUnlock()}
                  disabled={saving}
                  className="gap-1"
                >
                  <Undo2 className="size-4" />
                  Odemknout pro úpravy
                </Button>
              )}

              {!isLocked && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="bg-[#00847C] text-white hover:bg-[#0B6D73]"
                    onClick={() =>
                      requestSave(() =>
                        handleSave(false, { requestClose: true })
                      )
                    }
                    disabled={saving}
                  >
                    <SavingButtonLabel
                      saving={saving}
                      savingText="Ukládám…"
                      idleText="Uložit"
                    />
                  </Button>

                  {canLock && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1 bg-background"
                      onClick={() =>
                        requestSave(
                          () => handleSave(true, { requestClose: true }),
                          true
                        )
                      }
                      disabled={saving}
                      title={
                        completion.percent < 100
                          ? "Výstupní list ještě není 100% hotový - před uzamčením se zobrazí upozornění"
                          : undefined
                      }
                    >
                      <Lock className="size-4" />
                      Dokončit a uzamknout
                    </Button>
                  )}
                </>
              )}

              {((isInternalMode && isAdmin) || isEmployeeVisitor) &&
                resolvedOffboardingId && (
                  <DocumentHistoryDialog
                    title="Historie výstupního listu"
                    fetchUrl={`/api/odchody/${resolvedOffboardingId}/exit-checklist/history`}
                    actionLabel={exitChecklistEventActionLabel}
                    trigger={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1"
                      >
                        <HistoryIcon className="size-4" />
                        Historie
                      </Button>
                    }
                  />
                )}
            </div>
          </div>
        </div>
      )}

      <Card className="border-blue-200 bg-blue-50 dark:border-blue-900/60 dark:bg-blue-950/30">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xl font-semibold">Výstupní list</span>
            <div className="flex flex-wrap items-center gap-2">
              {isLockedBadge}
              {!isInternalMode && (
                <>
                  <Badge
                    variant="outline"
                    className={
                      completion.percent === 100
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                        : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                    }
                  >
                    {completion.percent} % dokončeno
                  </Badge>
                  <Badge
                    variant="outline"
                    className={
                      conflictOfInterest === true
                        ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                        : conflictOfInterest === false
                          ? "text-muted-foreground"
                          : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400"
                    }
                  >
                    {conflictOfInterest === true
                      ? "Střet zájmů: Ano"
                      : conflictOfInterest === false
                        ? "Střet zájmů: Ne"
                        : "Střet zájmů: nerozhodnuto"}
                  </Badge>
                  {!isLocked && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-1 bg-background"
                      onClick={requestGeneratePdf}
                    >
                      <Printer className="size-4" />
                      Stáhnout PDF
                    </Button>
                  )}
                  {!isLocked && onRequestSave && (
                    <Button
                      type="button"
                      size="sm"
                      className="gap-1 bg-[#00847C] text-white hover:bg-[#0B6D73]"
                      onClick={onRequestSave}
                      disabled={!dirty || saving}
                    >
                      <SavingButtonLabel
                        saving={saving}
                        savingText="Ukládám…"
                        idleText={
                          <>
                            <Save className="size-4" />
                            Uložit
                          </>
                        }
                      />
                    </Button>
                  )}
                </>
              )}
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-6 text-sm">
          {!isInternalMode && isCurrentUserAuthorizedSigner && (
            <ExitChecklistAgendaBanner agenda={liveAgenda} />
          )}

          {!isInternalMode && !isCurrentUserAuthorizedSigner && (
            <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>
                Nejste v seznamu osob pozvaných k podpisu tohoto výstupního
                listu, takže ho aktuálně nemůžete podepsat ani upravovat.
                Obnovte prosím stránku – pokud si myslíte, že byste mezi
                podepisujícími měli být, požádejte Personální oddělení o přidání
                do seznamu příjemců.
              </span>
            </div>
          )}

          <div className="rounded-xl border bg-background px-4 py-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Zaměstnanec
            </div>
            <div className="text-lg font-semibold leading-snug">
              {header.employeeName || "–"}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <HeaderDetailTile
              label="Osobní číslo"
              value={header.personalNumber}
            />
            <HeaderDetailTile label="Datum skončení" value={formattedDate} />
            <HeaderDetailTile label="Odbor" value={header.department} />
            <HeaderDetailTile label="Oddělení" value={header.unitName} />
            <HeaderDetailTile label="Pozice" value={header.positionName} />
            <HeaderDetailTile label="Číslo funkce" value={header.positionNum} />
          </div>

          {isInternalMode && (
            <div
              className={`flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm ${
                conflictOfInterest === null
                  ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
              }`}
            >
              <span>
                Střet zájmů:{" "}
                {conflictOfInterest === true
                  ? "Ano – zahrnut řádek Právního odboru"
                  : conflictOfInterest === false
                    ? "Ne"
                    : "nerozhodnuto"}
              </span>
              {!isLocked && (
                <span className="text-xs font-normal text-muted-foreground">
                  Rozhodnutí proveďte v okně „Seznam a správa osob k podpisu“.
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-slate-50 dark:bg-slate-900">
        <CardHeader>
          <CardTitle className="text-base">
            A. Vyrovnání závazků zaměstnance k zaměstnavateli
          </CardTitle>
        </CardHeader>

        <CardContent className="bg-background p-0 sm:p-6">
          {!isInternalMode &&
            !isLocked &&
            !isEmployeeVisitor &&
            ownRowKeys.size > 1 &&
            (() => {
              const ownItems = items.filter((item) => ownRowKeys.has(item.key))
              const unsignedOwnCount = ownItems.filter(
                (item) =>
                  !item.signedAt && !signingDisabledKeys.includes(item.key)
              ).length
              const signedOwnCount = ownItems.filter((item) =>
                Boolean(item.signedAt)
              ).length

              if (unsignedOwnCount === 0 && signedOwnCount === 0) return null

              return (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-emerald-50/60 px-4 py-2.5 dark:bg-emerald-950/30 sm:px-6">
                  <span className="text-xs font-medium text-emerald-900 dark:text-emerald-100">
                    Vaše agenda: {signedOwnCount} z {ownItems.length} řádků
                    podepsaných
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {unsignedOwnCount > 0 && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 border-emerald-300 bg-white text-xs dark:border-emerald-700 dark:bg-background"
                          onClick={() => signAllOwnRows(false)}
                        >
                          <Check className="size-3 shrink-0" />
                          Podepsat veškerou svojí agendu ({unsignedOwnCount})
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 border-emerald-300 bg-white text-xs dark:border-emerald-700 dark:bg-background"
                          onClick={() => signAllOwnRows(true)}
                        >
                          <Check className="size-3 shrink-0" />
                          Podepsat veškerou svojí agendu v zástupu (
                          {unsignedOwnCount})
                        </Button>
                      </>
                    )}
                    {signedOwnCount > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-8 gap-1 text-xs text-red-600 dark:text-red-400"
                        onClick={() =>
                          requestRevoke(
                            `všech vašich podepsaných položek (${signedOwnCount})`,
                            revokeAllOwnRows
                          )
                        }
                      >
                        <Undo2 className="size-3 shrink-0" />
                        Zrušit podpis všech ({signedOwnCount})
                      </Button>
                    )}
                  </div>
                </div>
              )
            })()}

          <div className="divide-y lg:hidden">
            {items.map((item) => {
              const isSigned = Boolean(item.signedAt)
              const signedAtDate = item.signedAt
                ? format(new Date(item.signedAt), "d.M.yyyy HH:mm")
                : ""
              const isSigningDisabled = signingDisabledKeys.includes(item.key)
              const isLawInfoGreyed = item.key === "lawInfo" && lawInfoGreyed
              const isOwnRow = ownRowKeys.has(item.key)
              const currentUserIsSigner =
                normalizeEmail(item.signedByEmail) ===
                currentUserEmailNormalized
              const canTouchHandoverProtocol =
                item.key !== "handoverProtocol" ||
                isInternalMode ||
                isManagerVisitor
              const showSignButton =
                !isLocked &&
                !isSigned &&
                !isSigningDisabled &&
                !isEmployeeVisitor &&
                canTouchHandoverProtocol
              const showRevokeButton =
                !isLocked &&
                isSigned &&
                !isSigningDisabled &&
                !isLawInfoGreyed &&
                !isEmployeeVisitor &&
                (canTouchHandoverProtocol || currentUserIsSigner) &&
                (canOverrideOthersSignature || currentUserIsSigner)
              const resolutionEditable =
                !isLocked &&
                !isSigningDisabled &&
                !isSigned &&
                !isEmployeeVisitor
              const noteMissingForNo =
                item.resolved === "NO" && !item.note?.trim()

              return (
                <div
                  key={item.key}
                  className={`space-y-2 px-4 py-3 ${
                    isLawInfoGreyed ? "opacity-50" : ""
                  } ${
                    item.resolved === "NO"
                      ? item.additionalNote
                        ? "bg-orange-50/70 dark:bg-orange-950/30"
                        : "bg-red-50/70 dark:bg-red-950/30"
                      : isOwnRow
                        ? "border-l-4 border-emerald-400 bg-emerald-50/40 dark:border-emerald-600 dark:bg-emerald-950/30"
                        : ""
                  }`}
                >
                  <div className="flex flex-col items-start gap-1 text-xs">
                    {isOwnRow &&
                      (ownRowSubstituteLabel.has(item.key) ? (
                        <Badge
                          variant="outline"
                          className="shrink-0 border-purple-200 bg-purple-50 text-[10px] text-purple-800 dark:border-purple-900/60 dark:bg-purple-950/30 dark:text-purple-300"
                        >
                          V zastoupení za {ownRowSubstituteLabel.get(item.key)}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="shrink-0 border-emerald-200 bg-emerald-50 text-[10px] text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                        >
                          Vaše agenda
                        </Badge>
                      ))}
                    {renderOrganization(
                      item.organization,
                      item.key === "handoverProtocol" ? managerName : null,
                      resolveRowSignatoryOverrideName(
                        [item.key],
                        signatureRecipients
                      )
                    )}
                  </div>

                  <div className="text-sm">{item.obligation}</div>

                  <div className="flex flex-col gap-2 pt-1 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between">
                    {resolutionEditable ? (
                      <div className="inline-flex w-fit items-center gap-2 rounded-md bg-muted px-1 py-0.5 text-[11px]">
                        <button
                          type="button"
                          className={`rounded px-2 py-0.5 ${
                            item.resolved === "YES"
                              ? "bg-green-600 text-white"
                              : "bg-background hover:bg-green-100 dark:hover:bg-green-900/20"
                          }`}
                          onClick={() => updateResolved(item.key, "YES")}
                        >
                          Ano
                        </button>
                        <button
                          type="button"
                          className={`rounded px-2 py-0.5 ${
                            item.resolved === "NO"
                              ? "bg-red-600 text-white"
                              : "bg-background hover:bg-red-100 dark:hover:bg-red-900/20"
                          }`}
                          onClick={() => updateResolved(item.key, "NO")}
                        >
                          Ne
                        </button>
                      </div>
                    ) : (
                      <span className="text-sm font-medium">
                        {isLawInfoGreyed
                          ? "–"
                          : item.resolved === "YES"
                            ? "✓ Ano"
                            : item.resolved === "NO"
                              ? "✗ Ne"
                              : "–"}
                      </span>
                    )}

                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      {showSignButton && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 whitespace-nowrap px-2 text-xs"
                            disabled={noteMissingForNo}
                            title={
                              noteMissingForNo
                                ? "Nejprve vyplňte povinnou poznámku k odpovědi Ne."
                                : undefined
                            }
                            onClick={() => requestSignRow(item.key, false)}
                          >
                            <Check className="size-3 shrink-0" /> Podepsat
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className={`h-7 gap-1 whitespace-nowrap px-2 text-xs ${
                              isOwnRow
                                ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                                : "text-muted-foreground"
                            }`}
                            disabled={noteMissingForNo}
                            title={
                              noteMissingForNo
                                ? "Nejprve vyplňte povinnou poznámku k odpovědi Ne."
                                : undefined
                            }
                            onClick={() => requestSignRow(item.key, true)}
                          >
                            <Check className="size-3 shrink-0" /> Podepsat
                            v&nbsp;zastoupení
                          </Button>
                        </>
                      )}

                      {showRevokeButton && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 whitespace-nowrap px-2 text-xs text-muted-foreground"
                          onClick={() =>
                            requestRevoke(item.obligation, () =>
                              revokeSignature(item.key)
                            )
                          }
                        >
                          <Undo2 className="size-3" /> Zrušit
                        </Button>
                      )}
                    </div>
                  </div>

                  {resolutionEditable && item.resolved !== null && (
                    <div>
                      <Textarea
                        value={item.note ?? ""}
                        onChange={(e) =>
                          updateItemNote(item.key, e.target.value)
                        }
                        placeholder={
                          item.resolved === "NO"
                            ? "Poznámka (povinná u odpovědi Ne)"
                            : "poznámka"
                        }
                        rows={1}
                        ref={(el) => {
                          if (el) {
                            el.style.height = "auto"
                            el.style.height = `${Math.min(el.scrollHeight, 96)}px`
                          }
                        }}
                        className={`max-h-24 min-h-[28px] w-full resize-y overflow-y-auto bg-background py-1 text-[11px] leading-4 ${getNoteBorderClass(
                          item.resolved,
                          item.note
                        )}`}
                      />
                      {noteMissingForNo && (
                        <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">
                          Poznámka je povinná.
                        </p>
                      )}
                    </div>
                  )}

                  {!resolutionEditable && item.note && (
                    <p
                      className={`max-h-24 overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-white px-2 py-1 text-[11px] leading-snug text-muted-foreground dark:bg-background ${
                        getNoteBorderClass(item.resolved, item.note) ||
                        "border-border/60"
                      }`}
                    >
                      {item.note}
                    </p>
                  )}

                  {isSigned && !isLawInfoGreyed && (
                    <div className="text-xs">
                      <span className="font-medium text-foreground">
                        {item.signedByName}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        · {signedAtDate}
                      </span>
                      <div className="text-[10px] text-muted-foreground">
                        {SIGNATURE_SIGNED_NOTE}
                      </div>
                    </div>
                  )}

                  {item.resolved === "NO" && item.signedAt && (
                    <AdditionalNoteBlock
                      item={item}
                      isInternalMode={isInternalMode}
                      offboardingId={resolvedOffboardingId}
                      publicToken={publicToken ?? null}
                      currentUserName={currentUserName}
                      currentUserEmail={currentUserEmail}
                      onSaved={(patch) =>
                        applyItemAdditionalNotePatch(item.key, patch)
                      }
                    />
                  )}
                </div>
              )
            })}
          </div>

          <div className="hidden overflow-x-auto lg:block">
            <Table className="w-full min-w-[560px] table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-1/5 py-2">
                    Odbor / organizace
                  </TableHead>
                  <TableHead className="w-[15%] py-2">Závazek</TableHead>
                  <TableHead className="w-[11%] py-2 text-center">
                    Vyrovnán
                  </TableHead>
                  <TableHead className="w-[15%] py-2 pl-4 text-left">
                    Poznámka
                  </TableHead>
                  <TableHead className="w-[19%] py-2 pl-2">
                    Datum a podpis
                  </TableHead>
                  <TableHead className="sticky right-0 z-10 w-1/5 bg-background py-2 pl-1 pr-3 text-left shadow-[-6px_0_6px_-4px_rgba(0,0,0,0.12)]">
                    Akce
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {items.map((item) => {
                  const isSigned = Boolean(item.signedAt)
                  const signedAtDate = item.signedAt
                    ? format(new Date(item.signedAt), "d.M.yyyy HH:mm")
                    : ""
                  const isSigningDisabled = signingDisabledKeys.includes(
                    item.key
                  )
                  const isLawInfoGreyed =
                    item.key === "lawInfo" && lawInfoGreyed
                  const isOwnRow = ownRowKeys.has(item.key)
                  const currentUserIsSigner =
                    normalizeEmail(item.signedByEmail) ===
                    currentUserEmailNormalized
                  const canTouchHandoverProtocol =
                    item.key !== "handoverProtocol" ||
                    isInternalMode ||
                    isManagerVisitor
                  const showSignButton =
                    !isLocked &&
                    !isSigned &&
                    !isSigningDisabled &&
                    !isEmployeeVisitor &&
                    canTouchHandoverProtocol
                  const showRevokeButton =
                    !isLocked &&
                    isSigned &&
                    !isSigningDisabled &&
                    !isLawInfoGreyed &&
                    !isEmployeeVisitor &&
                    (canTouchHandoverProtocol || currentUserIsSigner) &&
                    (canOverrideOthersSignature || currentUserIsSigner)
                  const resolutionEditable =
                    !isLocked &&
                    !isSigningDisabled &&
                    !isSigned &&
                    !isEmployeeVisitor
                  const noteMissingForNo =
                    item.resolved === "NO" && !item.note?.trim()
                  const rowTintClass =
                    item.resolved === "NO"
                      ? item.additionalNote
                        ? "bg-orange-50/70 dark:bg-orange-950/30"
                        : "bg-red-50/70 dark:bg-red-950/30"
                      : isOwnRow
                        ? "bg-emerald-50/40 dark:bg-emerald-950/30"
                        : ""
                  const ownRowBorderClass =
                    isOwnRow && item.resolved !== "NO"
                      ? "border-l-4 border-emerald-400 dark:border-emerald-600"
                      : ""

                  return (
                    <TableRow
                      key={item.key}
                      className={`group ${isLawInfoGreyed ? "opacity-50" : ""}`}
                      style={{ minHeight: "76px" }}
                    >
                      <TableCell
                        className={`w-1/5 py-2 align-middle text-xs ${rowTintClass} ${ownRowBorderClass}`}
                      >
                        <div className="flex flex-col items-start gap-1">
                          {isOwnRow &&
                            (ownRowSubstituteLabel.has(item.key) ? (
                              <Badge
                                variant="outline"
                                className="shrink-0 border-purple-200 bg-purple-50 text-[10px] text-purple-800 dark:border-purple-900/60 dark:bg-purple-950/30 dark:text-purple-300"
                              >
                                V zastoupení za{" "}
                                {ownRowSubstituteLabel.get(item.key)}
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="shrink-0 border-emerald-200 bg-emerald-50 text-[10px] text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                              >
                                Vaše agenda
                              </Badge>
                            ))}
                          {renderOrganization(
                            item.organization,
                            item.key === "handoverProtocol"
                              ? managerName
                              : null,
                            resolveRowSignatoryOverrideName(
                              [item.key],
                              signatureRecipients
                            )
                          )}
                        </div>
                      </TableCell>
                      <TableCell
                        className={`w-[15%] whitespace-normal break-words py-2 align-middle text-xs leading-snug ${rowTintClass}`}
                      >
                        {item.obligation}
                      </TableCell>
                      <TableCell
                        className={`w-[11%] py-2 text-center align-middle ${rowTintClass}`}
                      >
                        {resolutionEditable ? (
                          <div className="inline-flex w-fit items-center gap-2 rounded-md bg-muted px-1 py-0.5 text-[11px]">
                            <button
                              type="button"
                              className={`rounded px-2 py-0.5 ${
                                item.resolved === "YES"
                                  ? "bg-green-600 text-white"
                                  : "bg-background hover:bg-green-100 dark:hover:bg-green-900/20"
                              }`}
                              onClick={() => updateResolved(item.key, "YES")}
                            >
                              Ano
                            </button>
                            <button
                              type="button"
                              className={`rounded px-2 py-0.5 ${
                                item.resolved === "NO"
                                  ? "bg-red-600 text-white"
                                  : "bg-background hover:bg-red-100 dark:hover:bg-red-900/20"
                              }`}
                              onClick={() => updateResolved(item.key, "NO")}
                            >
                              Ne
                            </button>
                          </div>
                        ) : (
                          <span className="text-sm font-medium">
                            {isLawInfoGreyed
                              ? "–"
                              : item.resolved === "YES"
                                ? "Ano"
                                : item.resolved === "NO"
                                  ? "Ne"
                                  : "–"}
                          </span>
                        )}
                      </TableCell>
                      <TableCell
                        className={`w-[15%] py-2 pl-4 text-left align-middle ${rowTintClass}`}
                      >
                        {resolutionEditable && item.resolved !== null && (
                          <div className="text-left">
                            <Textarea
                              value={item.note ?? ""}
                              onChange={(e) =>
                                updateItemNote(item.key, e.target.value)
                              }
                              placeholder={
                                item.resolved === "NO"
                                  ? "Poznámka (povinná u odpovědi Ne)"
                                  : "poznámka"
                              }
                              rows={2}
                              ref={(el) => {
                                if (el) {
                                  el.style.height = "auto"
                                  el.style.height = `${Math.min(el.scrollHeight, 120)}px`
                                }
                              }}
                              className={`max-h-[120px] min-h-[44px] w-full resize-y overflow-y-auto rounded-md border border-input bg-background px-2 py-1.5 text-left text-xs leading-snug shadow-sm ${getNoteBorderClass(
                                item.resolved,
                                item.note
                              )}`}
                            />
                            {noteMissingForNo && (
                              <p className="mt-1 text-[9px] text-red-600 dark:text-red-400">
                                Poznámka je povinná.
                              </p>
                            )}
                          </div>
                        )}

                        {!resolutionEditable && item.note && (
                          <p
                            className={`max-h-[120px] overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-white px-2 py-1 text-left text-[10px] leading-snug text-muted-foreground dark:bg-background ${
                              getNoteBorderClass(item.resolved, item.note) ||
                              "border-border/60"
                            }`}
                          >
                            {item.note}
                          </p>
                        )}

                        {item.resolved === "NO" && item.signedAt && (
                          <div className="mt-2">
                            <AdditionalNoteBlock
                              item={item}
                              isInternalMode={isInternalMode}
                              offboardingId={resolvedOffboardingId}
                              publicToken={publicToken ?? null}
                              currentUserName={currentUserName}
                              currentUserEmail={currentUserEmail}
                              onSaved={(patch) =>
                                applyItemAdditionalNotePatch(item.key, patch)
                              }
                            />
                          </div>
                        )}
                      </TableCell>
                      <TableCell
                        className={`w-[19%] py-2 pl-2 align-middle ${rowTintClass}`}
                      >
                        <TableSignatureCell
                          isSigned={isSigned}
                          isMuted={isLawInfoGreyed}
                          signedByName={item.signedByName}
                          signedAt={signedAtDate}
                        />
                      </TableCell>
                      <TableCell
                        className={`sticky right-0 z-10 w-1/5 py-2 pl-1 pr-3 align-middle shadow-[-6px_0_6px_-4px_rgba(0,0,0,0.12)] ${rowTintClass || "bg-background group-hover:bg-muted/50"}`}
                      >
                        <TableActionCell
                          showSignButton={showSignButton}
                          showRevokeButton={showRevokeButton}
                          signDisabled={noteMissingForNo}
                          onSign={() => requestSignRow(item.key, false)}
                          onSignBehalf={() => requestSignRow(item.key, true)}
                          onRevoke={() =>
                            requestRevoke(item.obligation, () =>
                              revokeSignature(item.key)
                            )
                          }
                        />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card
        className={`bg-amber-50 dark:bg-amber-950/30 ${
          showSectionBHighlight
            ? isSubstituteVisitorFor(sectionBResponsible?.email, "sectionB")
              ? "border-2 border-purple-400 dark:border-purple-500"
              : "border-2 border-emerald-400 dark:border-emerald-500"
            : ""
        }`}
      >
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span>
              B. Výpis z osobní karty zaměstnance o zapůjčení movitého majetku
            </span>
            {showSectionBHighlight && (
              <Badge
                variant="outline"
                className={`shrink-0 text-[10px] font-semibold text-white ${
                  isSubstituteVisitorFor(sectionBResponsible?.email, "sectionB")
                    ? "border-purple-500 bg-purple-500 dark:border-purple-500 dark:bg-purple-600"
                    : "border-emerald-500 bg-emerald-500 dark:border-emerald-500 dark:bg-emerald-600"
                }`}
              >
                {isSubstituteVisitorFor(sectionBResponsible?.email, "sectionB")
                  ? "Zástup – vaše agenda"
                  : "Vaše agenda"}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">
            (mobilní telefon, fotopřístroje) evidovaného Odborem služeb k datu
            vystavení:
          </p>

          {assetsSignedByOther && !canOverrideOthersSignature && (
            <div className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300">
              <Lock className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Tuto sekci už podepsala jiná pověřená osoba (
                {signatures.issuer.signedByName}) a nelze ji dál upravovat. V
                případě potřeby kontaktujte Personální oddělení.
              </span>
            </div>
          )}

          {!assetsFieldsLocked && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="noAssets"
                className="bg-background"
                checked={noAssets}
                onCheckedChange={(checked) => {
                  const next = Boolean(checked)
                  if (next && assets.length > 0) {
                    setConfirmClearAssetsOpen(true)
                    return
                  }
                  setNoAssets(next)
                  markAssetsHrEdit()
                  markDirty()
                }}
              />
              <Label htmlFor="noAssets" className="cursor-pointer text-sm">
                Zaměstnanec nemá žádný zapůjčený majetek
              </Label>
            </div>
          )}

          {!noAssets && assets.length === 0 && (
            <div className="flex items-start gap-2 rounded-md border border-purple-200 bg-purple-50 px-3 py-2 text-sm text-purple-800 dark:border-purple-900/60 dark:bg-purple-950/30 dark:text-purple-300">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>
                Není vyplněný žádný majetek. Zaškrtněte, že žádný nemá, nebo
                přidejte položky.
              </span>
            </div>
          )}

          <div className="space-y-3 sm:hidden">
            {assets.length === 0 && (
              <p className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">
                Zatím žádné položky. Přidejte je tlačítkem níže.
              </p>
            )}

            {assets.map((asset, index) => (
              <div
                key={asset.id}
                className="rounded-md border bg-white p-3 dark:bg-background"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Položka {index + 1}
                  </p>
                  {!assetsFieldsLocked && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-7 shrink-0"
                      onClick={() => removeAsset(asset.id)}
                      aria-label="Odebrat položku"
                    >
                      ×
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">
                      Předmět
                    </Label>
                    {!assetsFieldsLocked ? (
                      <Input
                        value={asset.subject}
                        onChange={(e) =>
                          updateAsset(asset.id, "subject", e.target.value)
                        }
                        placeholder="např. mobilní telefon"
                        className="bg-background"
                      />
                    ) : (
                      <p className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                        {asset.subject || "—"}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">
                      Inventární číslo
                    </Label>
                    {!assetsFieldsLocked ? (
                      <Input
                        value={asset.inventoryNumber}
                        onChange={(e) =>
                          updateAsset(
                            asset.id,
                            "inventoryNumber",
                            e.target.value
                          )
                        }
                        placeholder="např. 123456"
                        className="bg-background"
                      />
                    ) : (
                      <p className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                        {asset.inventoryNumber || "—"}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden rounded-md border bg-white p-1 dark:bg-background sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Předmět</TableHead>
                  <TableHead className="w-[200px]">Inventární číslo</TableHead>
                  <TableHead className="w-[60px]" />
                </TableRow>
              </TableHeader>

              <TableBody>
                {assets.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3}>
                      <p className="text-sm text-muted-foreground">
                        Zatím žádné položky. Přidejte je tlačítkem níže.
                      </p>
                    </TableCell>
                  </TableRow>
                )}

                {assets.map((asset) => (
                  <TableRow key={asset.id}>
                    <TableCell>
                      {!assetsFieldsLocked ? (
                        <Input
                          value={asset.subject}
                          onChange={(e) =>
                            updateAsset(asset.id, "subject", e.target.value)
                          }
                          placeholder="např. mobilní telefon"
                          className="bg-background"
                        />
                      ) : (
                        <span className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                          {asset.subject || "—"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {!assetsFieldsLocked ? (
                        <Input
                          value={asset.inventoryNumber}
                          onChange={(e) =>
                            updateAsset(
                              asset.id,
                              "inventoryNumber",
                              e.target.value
                            )
                          }
                          placeholder="např. 123456"
                          className="bg-background"
                        />
                      ) : (
                        <span className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                          {asset.inventoryNumber || "—"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!assetsFieldsLocked && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => removeAsset(asset.id)}
                          aria-label="Odebrat"
                        >
                          ×
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {!assetsFieldsLocked && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addAssetRow}
              className="gap-1 border-2 border-dashed border-[#00847C] text-[#00847C] hover:bg-[#00847C]/10"
            >
              <Plus className="size-4" />
              Přidat položku
            </Button>
          )}

          {assetsEditedByHR && (
            <div className="flex justify-end">
              <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
              >
                Upraveno {hrEditRoleLabel(assetsEditedByHR)}
                {" · "}
                {format(new Date(assetsEditedByHR.at), "d.M.yyyy HH:mm")}
              </Badge>
            </div>
          )}

          <div className="border-t pt-4">
            <HeaderSignatureBlock
              label="Za Odbor služeb potvrzuje správnost Výpisu"
              identityName={sectionBResponsible?.name || null}
              identityEmail={sectionBResponsible?.email || null}
              identityPosition={sectionBResponsible?.position || null}
              identityDepartment={sectionBResponsible?.department || null}
              value={signatures.issuer}
              isLocked={isLocked}
              isAdmin={canOverrideOthersSignature}
              interactive={isInternalMode || isSectionBResponsibleVisitor}
              highlighted={showSectionBHighlight}
              highlightLabel={
                isSubstituteVisitorFor(sectionBResponsible?.email, "sectionB")
                  ? "Zástup – vaše agenda"
                  : "Vaše agenda"
              }
              signDisabledReason={
                !assetsComplete
                  ? "Nejdřív v sekci B vyplňte zapůjčený majetek, nebo zaškrtněte, že zaměstnanec žádný nemá."
                  : undefined
              }
              currentUserName={currentUserName}
              currentUserEmail={currentUserEmail}
              onSign={() => signHeaderSignature("issuer")}
              onSignBehalf={() => signHeaderSignatureBehalf("issuer")}
              onRevoke={() =>
                requestRevoke("podpis za Odbor služeb", () =>
                  revokeHeaderSignature("issuer")
                )
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card
        className={`bg-purple-50 dark:bg-purple-950/30 ${
          showSectionCHighlight
            ? isSubstituteVisitorFor(managerEmail, "manager") ||
              isSubstituteVisitorFor(sectionCResponsible?.email, "sectionC")
              ? "border-2 border-purple-400 dark:border-purple-500"
              : "border-2 border-emerald-400 dark:border-emerald-500"
            : ""
        }`}
      >
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span>C. Předávaná agenda</span>

            <div className="flex items-center gap-2">
              {includeHandoverAgenda && (
                <Badge
                  variant="outline"
                  className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                >
                  Vybráno
                </Badge>
              )}
              {showSectionCHighlight && (
                <Badge
                  variant="outline"
                  className={`shrink-0 text-[10px] font-semibold text-white ${
                    isSubstituteVisitorFor(managerEmail, "manager") ||
                    isSubstituteVisitorFor(
                      sectionCResponsible?.email,
                      "sectionC"
                    )
                      ? "border-purple-500 bg-purple-500 dark:border-purple-500 dark:bg-purple-600"
                      : "border-emerald-500 bg-emerald-500 dark:border-emerald-500 dark:bg-emerald-600"
                  }`}
                >
                  {isSubstituteVisitorFor(managerEmail, "manager") ||
                  isSubstituteVisitorFor(sectionCResponsible?.email, "sectionC")
                    ? "Zástup – vaše agenda"
                    : "Vaše agenda"}
                </Badge>
              )}
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <p className="text-sm font-medium">
            Elektronické dokumenty v e-spisu — elektronické předání dokumentů
            proběhne/proběhlo následujícím způsobem (vyberte jeden ze tří
            způsobů):
          </p>

          {!includeHandoverAgenda && (
            <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>
                Je potřeba vybrat jeden ze způsobů předání agendy, jinak nebude
                výstupní list považován za dokončený.
              </span>
            </div>
          )}

          {handoverSignedByOther && !canOverrideOthersSignature && (
            <div className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-300">
              <Lock className="mt-0.5 size-4 shrink-0" />
              <span>
                Tuto sekci už podepsala jiná pověřená osoba (
                {handoverManagerSignature.signedByName}) a nelze ji dál
                upravovat. V případě potřeby kontaktujte Personální oddělení.
              </span>
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Checkbox
                id="handover1"
                className="bg-background"
                checked={handoverOption1}
                onCheckedChange={(checked) => {
                  const next = Boolean(checked)
                  setHandoverOption1(next)

                  if (next) {
                    setHandoverOption1b(false)
                    setHandoverOption1bTarget("")
                    setHandoverOption1bTargetPositionNum("")
                    setHandoverOption1bTargetDepartment("")
                    setHandoverOption1bTargetUnitName("")
                    setHandoverOption2(false)
                    setHandoverOption2Target("")
                    setHandoverOption2TargetPositionNum("")
                    setHandoverOption2TargetDepartment("")
                    setHandoverOption2TargetUnitName("")
                    setHandoverOption3(false)
                    setHandoverOption3Reason("")
                    setResponsibleParty(null)
                    setHandoverRecipients([])
                  } else {
                    setHandoverOption1Note("")
                  }

                  markHandoverHrEdit()
                  markDirty()
                }}
                disabled={handoverFieldsLocked}
              />
              <Label
                htmlFor="handover1"
                className={`text-sm ${
                  handoverFieldsLocked ? "cursor-default" : "cursor-pointer"
                }`}
              >
                {legacyShape
                  ? "Předáno zaměstnancem do spisovny v e-spise nebo předáno na jiné funkční místo"
                  : "Předáno zaměstnancem do spisovny v e-spise"}
              </Label>
            </div>

            {handoverOption1 && (
              <div className="ml-7">
                <Input
                  value={handoverOption1Note}
                  onChange={(e) => {
                    setHandoverOption1Note(e.target.value)
                    markHandoverHrEdit()
                    markDirty()
                  }}
                  placeholder="Poznámka (nepovinné)"
                  disabled={handoverFieldsLocked}
                  className="h-8 bg-background py-1 text-xs"
                />
              </div>
            )}

            {!legacyShape && (
              <div className="space-y-2">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="handover1b"
                    className="bg-background"
                    checked={handoverOption1b}
                    onCheckedChange={(checked) => {
                      const next = Boolean(checked)
                      setHandoverOption1b(next)

                      if (next) {
                        setHandoverOption1(false)
                        setHandoverOption1Note("")
                        setHandoverOption2(false)
                        setHandoverOption2Target("")
                        setHandoverOption2TargetPositionNum("")
                        setHandoverOption2TargetDepartment("")
                        setHandoverOption2TargetUnitName("")
                        setHandoverOption3(false)
                        setHandoverOption3Reason("")
                        setResponsibleParty(null)
                        setHandoverRecipients([])
                      } else {
                        setHandoverOption1bTarget("")
                        setHandoverOption1bTargetPositionNum("")
                        setHandoverOption1bTargetDepartment("")
                        setHandoverOption1bTargetUnitName("")
                      }

                      markHandoverHrEdit()
                      markDirty()
                    }}
                    disabled={handoverFieldsLocked}
                  />
                  <Label
                    htmlFor="handover1b"
                    className={`text-sm ${
                      handoverFieldsLocked ? "cursor-default" : "cursor-pointer"
                    }`}
                  >
                    Předáno na jiné funkční místo
                  </Label>
                </div>

                {handoverOption1b && (
                  <div className="ml-7 space-y-2">
                    <PositionCombobox<PositionSearchItem>
                      positions={[]}
                      showOccupantInfo={false}
                      disabled={handoverFieldsLocked}
                      popoverClassName="w-[420px] p-0"
                      onSelect={(position) => {
                        setHandoverOption1bTargetPositionNum(position.num)
                        setHandoverOption1bTarget(position.name)
                        setHandoverOption1bTargetDepartment(
                          position.dept_name ?? ""
                        )
                        setHandoverOption1bTargetUnitName(
                          position.unit_name ?? ""
                        )
                        markHandoverHrEdit()
                        markDirty()
                      }}
                      trigger={() => (
                        <Button
                          type="button"
                          variant="outline"
                          className="w-full justify-between bg-background"
                          disabled={handoverFieldsLocked}
                        >
                          <span className="truncate">
                            {selectedHandoverOption1bPositionLabel ||
                              "Vyberte funkční místo ze systemizace"}
                          </span>
                          <ChevronDown className="ml-2 size-4 opacity-60" />
                        </Button>
                      )}
                    />

                    {selectedHandoverOption1bPositionLabel && (
                      <p className="text-xs text-muted-foreground">
                        Vybrané funkční místo:{" "}
                        <span className="font-medium">
                          {selectedHandoverOption1bPositionLabel}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="handover2"
                  className="bg-background"
                  checked={handoverOption2}
                  onCheckedChange={(checked) => {
                    const next = Boolean(checked)
                    setHandoverOption2(next)

                    if (next) {
                      setHandoverOption1(false)
                      setHandoverOption1Note("")
                      setHandoverOption1b(false)
                      setHandoverOption1bTarget("")
                      setHandoverOption1bTargetPositionNum("")
                      setHandoverOption1bTargetDepartment("")
                      setHandoverOption1bTargetUnitName("")
                      setHandoverOption3(false)
                      setHandoverOption3Reason("")
                      setResponsibleParty(null)
                      setHandoverRecipients([])
                    } else {
                      setHandoverOption2Target("")
                      setHandoverOption2TargetPositionNum("")
                      setHandoverOption2TargetDepartment("")
                      setHandoverOption2TargetUnitName("")
                    }

                    markHandoverHrEdit()
                    markDirty()
                  }}
                  disabled={handoverFieldsLocked}
                />
                <Label
                  htmlFor="handover2"
                  className={`text-sm ${
                    handoverFieldsLocked ? "cursor-default" : "cursor-pointer"
                  }`}
                >
                  KITT6 předá na jiné funkční místo
                </Label>
              </div>

              {handoverOption2 && (
                <div className="ml-7 space-y-2">
                  <PositionCombobox<PositionSearchItem>
                    positions={[]}
                    showOccupantInfo={false}
                    disabled={handoverFieldsLocked}
                    popoverClassName="w-[420px] p-0"
                    onSelect={(position) => {
                      setHandoverOption2TargetPositionNum(position.num)
                      setHandoverOption2Target(position.name)
                      setHandoverOption2TargetDepartment(
                        position.dept_name ?? ""
                      )
                      setHandoverOption2TargetUnitName(position.unit_name ?? "")
                      markHandoverHrEdit()
                      markDirty()
                    }}
                    trigger={() => (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full justify-between bg-background"
                        disabled={handoverFieldsLocked}
                      >
                        <span className="truncate">
                          {selectedHandoverOption2PositionLabel ||
                            "Vyberte funkční místo ze systemizace"}
                        </span>
                        <ChevronDown className="ml-2 size-4 opacity-60" />
                      </Button>
                    )}
                  />

                  {selectedHandoverOption2PositionLabel && (
                    <p className="text-xs text-muted-foreground">
                      Vybrané funkční místo:{" "}
                      <span className="font-medium">
                        {selectedHandoverOption2PositionLabel}
                      </span>
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="handover3"
                  className="bg-background"
                  checked={handoverOption3}
                  onCheckedChange={(checked) => {
                    const next = Boolean(checked)
                    setHandoverOption3(next)

                    if (next) {
                      setHandoverOption1(false)
                      setHandoverOption1Note("")
                      setHandoverOption1b(false)
                      setHandoverOption1bTarget("")
                      setHandoverOption1bTargetPositionNum("")
                      setHandoverOption1bTargetDepartment("")
                      setHandoverOption1bTargetUnitName("")
                      setHandoverOption2(false)
                      setHandoverOption2Target("")
                      setHandoverOption2TargetPositionNum("")
                      setHandoverOption2TargetDepartment("")
                      setHandoverOption2TargetUnitName("")
                    } else {
                      setHandoverOption3Reason("")
                      setResponsibleParty(null)
                      setHandoverRecipients([])
                      setNewRecipientName("")
                      setNewRecipientEmail("")
                      setNewRecipientPersonalNumber("")
                      setNewRecipientDepartment("")
                      setNewRecipientError(null)
                    }

                    markHandoverHrEdit()
                    markDirty()
                  }}
                  disabled={handoverFieldsLocked}
                />
                <Label
                  htmlFor="handover3"
                  className={`text-sm ${
                    handoverFieldsLocked ? "cursor-default" : "cursor-pointer"
                  }`}
                >
                  Zůstává zatím na neobsazeném funkčním místě z důvodu:
                </Label>
              </div>

              {handoverOption3 && (
                <div className="ml-7 space-y-3">
                  <Input
                    value={handoverOption3Reason}
                    onChange={(e) => {
                      setHandoverOption3Reason(e.target.value)
                      markHandoverHrEdit()
                      markDirty()
                    }}
                    placeholder="Důvod (povinné) – např. do doby nástupu nového zaměstnance"
                    disabled={handoverFieldsLocked}
                    className="bg-background"
                  />

                  <div className="space-y-3 rounded-md border bg-background p-3">
                    <div>
                      <Label className="text-sm font-medium">
                        Za dokumenty odpovídá (povinné)
                      </Label>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Vyberte odpovědnou osobu z EOS nebo ji doplňte ručně.
                        Pokud osoba není v EOS, vyplňte celé jméno a e-mail.
                        Informace se odešle automaticky po vyplnění, podpisu a
                        uložení sekce C.
                      </p>
                    </div>

                    {!handoverFieldsLocked && (
                      <>
                        <PersonLookupCombobox
                          variant="button"
                          placeholder="Vyhledat odpovědnou osobu v eOSu…"
                          excludeActiveOffboardings={false}
                          onSelect={(employee) => {
                            const id = employee.id
                            const email = normalizeEmail(employee.email)

                            if (
                              handoverRecipients.some(
                                (recipient) =>
                                  recipient.id === id ||
                                  normalizeEmail(recipient.email) === email
                              )
                            ) {
                              return
                            }

                            setHandoverRecipients((prev) => [
                              ...prev,
                              {
                                id,
                                name: buildPersonFullName(employee),
                                email: employee.email ?? "",
                                personalNumber: employee.personalNumber,
                                department: employee.department,
                              },
                            ])

                            markHandoverHrEdit()
                            markDirty()
                          }}
                        />

                        <div className="space-y-2 rounded-md border bg-muted/20 p-3">
                          <Label className="text-xs font-medium">
                            Přidat osobu ručně
                          </Label>

                          <div className="grid gap-2 sm:grid-cols-2">
                            <Input
                              placeholder="Celé jméno a příjmení *"
                              value={newRecipientName}
                              onChange={(e) => {
                                setNewRecipientName(e.target.value)
                                setNewRecipientError(null)
                              }}
                              className="h-8 bg-background text-sm"
                            />

                            <Input
                              placeholder="email@praha6.cz *"
                              value={newRecipientEmail}
                              onChange={(e) => {
                                setNewRecipientEmail(e.target.value)
                                setNewRecipientError(null)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault()
                                  addRecipientManually()
                                }
                              }}
                              className="h-8 bg-background text-sm"
                            />

                            <Input
                              placeholder="Osobní číslo"
                              value={newRecipientPersonalNumber}
                              onChange={(e) => {
                                setNewRecipientPersonalNumber(e.target.value)
                                setNewRecipientError(null)
                              }}
                              className="h-8 bg-background text-sm"
                            />

                            <Input
                              placeholder="Odbor / oddělení"
                              value={newRecipientDepartment}
                              onChange={(e) => {
                                setNewRecipientDepartment(e.target.value)
                                setNewRecipientError(null)
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault()
                                  addRecipientManually()
                                }
                              }}
                              className="h-8 bg-background text-sm"
                            />
                          </div>

                          <div className="flex justify-end">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 shrink-0 bg-background"
                              onClick={addRecipientManually}
                            >
                              Přidat
                            </Button>
                          </div>

                          {newRecipientError && (
                            <p className="text-xs text-red-600 dark:text-red-400">
                              {newRecipientError}
                            </p>
                          )}
                        </div>
                      </>
                    )}

                    {handoverRecipients.length > 0 ? (
                      <div className="space-y-1">
                        {handoverRecipients.map((recipient) => (
                          <div
                            key={recipient.id}
                            className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">
                                  {recipient.name}
                                </span>
                                {recipient.personalNumber && (
                                  <span className="font-mono text-muted-foreground">
                                    {recipient.personalNumber}
                                  </span>
                                )}
                              </div>

                              <div className="flex gap-3 text-muted-foreground">
                                {recipient.department && (
                                  <span>{recipient.department}</span>
                                )}
                                {recipient.email && (
                                  <span>{recipient.email}</span>
                                )}
                              </div>
                            </div>

                            {!handoverFieldsLocked && (
                              <button
                                type="button"
                                onClick={() => {
                                  setHandoverRecipients((prev) =>
                                    prev.filter((x) => x.id !== recipient.id)
                                  )
                                  markHandoverHrEdit()
                                  markDirty()
                                }}
                                className="ml-2 shrink-0 text-muted-foreground hover:text-foreground"
                                aria-label="Odebrat příjemce"
                              >
                                <X className="size-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Zatím není uvedena žádná odpovědná osoba.
                      </p>
                    )}

                    {Boolean(currentUserEmail) &&
                      Boolean(resolvedOffboardingId) && (
                        <div className="rounded-md border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-100">
                          <p className="font-medium">
                            Informace se odešlou automaticky osobám uvedeným v
                            poli „Za dokumenty odpovídá“, jakmile vedoucí odboru
                            sekci C vyplní, podepíše a uloží.
                          </p>

                          {displayedHandoverSendHistory.length > 0 ? (
                            <div className="mt-3 rounded-md border border-blue-200 bg-white/70 p-3 dark:border-blue-900/60 dark:bg-background/40">
                              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-blue-900 dark:text-blue-100">
                                Historie odeslání informací
                              </p>

                              <div className="space-y-2">
                                {displayedHandoverSendHistory.map((entry) => (
                                  <div
                                    key={`${entry.id}-${entry.email}`}
                                    className="rounded-md bg-blue-50 px-3 py-2 text-[11px] text-blue-800 dark:bg-blue-950/30 dark:text-blue-300"
                                  >
                                    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                      <div className="min-w-0">
                                        <span className="font-semibold text-foreground">
                                          {entry.name}
                                        </span>
                                        {entry.email && (
                                          <span className="text-blue-700 dark:text-blue-400">
                                            {" "}
                                            · {entry.email}
                                          </span>
                                        )}
                                      </div>

                                      <div className="shrink-0 text-blue-700 dark:text-blue-400">
                                        odesláno {entry.sentCount || 1}×
                                      </div>
                                    </div>

                                    <div className="mt-1 text-blue-700 dark:text-blue-400">
                                      Naposledy{" "}
                                      <span className="font-medium">
                                        {formatDateTime(entry.lastSentAt)}
                                      </span>
                                      {entry.lastSentByName ||
                                      entry.lastSentByEmail ? (
                                        <>
                                          {" "}
                                          uživatelem{" "}
                                          <span className="font-medium">
                                            {entry.lastSentByName ??
                                              entry.lastSentByEmail}
                                          </span>
                                        </>
                                      ) : null}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : handoverRecipientsSentAt ? (
                            <p className="mt-2 text-[11px] text-blue-700 dark:text-blue-400">
                              Zasláno {formatDateTime(handoverRecipientsSentAt)}{" "}
                              uživatelem{" "}
                              <span className="font-medium">
                                {handoverRecipientsSentByName ??
                                  handoverRecipientsSentByEmail ??
                                  "neznámý uživatel"}
                              </span>
                              {handoverRecipientsSentCount &&
                              handoverRecipientsSentCount > 1
                                ? ` · odesláno ${handoverRecipientsSentCount}×`
                                : ""}
                            </p>
                          ) : null}

                          {validHandoverRecipients.length === 0 && (
                            <p className="mt-2 text-[11px] text-blue-700 dark:text-blue-400">
                              Informace se odešlou po přidání alespoň jedné
                              odpovědné osoby s platným e-mailem.
                            </p>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {handoverEditedByHR && (
            <div className="flex justify-end">
              <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
              >
                Upraveno {hrEditRoleLabel(handoverEditedByHR)}
                {" · "}
                {format(new Date(handoverEditedByHR.at), "d.M.yyyy HH:mm")}
              </Badge>
            </div>
          )}

          <div className="border-t pt-4">
            <div
              className={`flex flex-col rounded-md border bg-background p-3 ${
                showSectionCHighlight
                  ? isSubstituteVisitorFor(managerEmail, "manager") ||
                    isSubstituteVisitorFor(
                      sectionCResponsible?.email,
                      "sectionC"
                    )
                    ? "border-2 border-purple-400 dark:border-purple-500"
                    : "border-2 border-emerald-400 dark:border-emerald-500"
                  : ""
              }`}
              style={{ minHeight: "110px" }}
            >
              <div className="mb-2 flex items-center gap-2">
                <Label className="text-sm font-medium">
                  Způsob předání agendy potvrzuje — Vedoucí odboru
                </Label>
                {showSectionCHighlight &&
                  (isSubstituteVisitorFor(managerEmail, "manager") ||
                  isSubstituteVisitorFor(
                    sectionCResponsible?.email,
                    "sectionC"
                  ) ? (
                    <Badge
                      variant="outline"
                      className="shrink-0 border-purple-500 bg-purple-500 text-[10px] font-semibold text-white dark:border-purple-500 dark:bg-purple-600"
                    >
                      Zástup – vaše agenda
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="shrink-0 border-emerald-500 bg-emerald-500 text-[10px] font-semibold text-white dark:border-emerald-500 dark:bg-emerald-600"
                    >
                      Vaše agenda
                    </Badge>
                  ))}
              </div>

              {(sectionCResponsible?.name || managerName) && (
                <div className="mb-2 rounded-md bg-muted/50 px-3 py-2 text-xs">
                  <div className="font-semibold text-foreground">
                    {sectionCResponsible?.name || managerName}
                  </div>
                  {(sectionCResponsible?.email || managerEmail) && (
                    <div className="text-muted-foreground">
                      {sectionCResponsible?.email || managerEmail}
                    </div>
                  )}
                  {(sectionCResponsible?.position || managerPosition) && (
                    <div className="text-muted-foreground">
                      {sectionCResponsible?.position || managerPosition}
                    </div>
                  )}
                  {(sectionCResponsible?.department || managerDepartment) && (
                    <div className="text-muted-foreground">
                      {sectionCResponsible?.department || managerDepartment}
                    </div>
                  )}
                </div>
              )}

              <div style={{ minHeight: "52px" }} className="flex-1">
                {handoverManagerSignature.signedAt ? (
                  <div className="rounded-md bg-muted/50 px-3 py-2 text-sm">
                    <div className="font-semibold text-foreground">
                      {handoverManagerSignature.signedByName ?? "Podepsáno"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {format(
                        new Date(handoverManagerSignature.signedAt),
                        "d.M.yyyy HH:mm"
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {SIGNATURE_SIGNED_NOTE}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
                    Nepodepsáno
                  </div>
                )}
              </div>

              {!isLocked &&
                (isInternalMode ||
                  isManagerVisitor ||
                  (handoverManagerSignature.signedAt &&
                    (canOverrideOthersSignature ||
                      normalizeEmail(handoverManagerSignature.signedByEmail) ===
                        currentUserEmailNormalized))) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(isInternalMode || isManagerVisitor) &&
                      !handoverManagerSignature.signedAt &&
                      Boolean(currentUserName || currentUserEmail) && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="justify-center gap-1.5 whitespace-nowrap bg-[#00847C] text-sm font-medium text-white hover:bg-[#0B6D73]"
                            onClick={() => signHandoverManagerSignature(false)}
                            disabled={!handoverSignReady}
                            title={
                              !handoverSignReady
                                ? handoverSignBlockedReason
                                : undefined
                            }
                          >
                            <Check className="size-3.5 shrink-0" /> Podepsat
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="justify-center gap-1.5 whitespace-nowrap border-[#00847C] text-sm font-medium text-[#00847C] hover:bg-[#00847C]/10"
                            onClick={() => signHandoverManagerSignature(true)}
                            disabled={!handoverSignReady}
                            title={
                              !handoverSignReady
                                ? handoverSignBlockedReason
                                : undefined
                            }
                          >
                            <Check className="size-3.5 shrink-0" /> Podepsat v
                            zastoupení
                          </Button>
                        </>
                      )}

                    {handoverManagerSignature.signedAt &&
                      (canOverrideOthersSignature ||
                        normalizeEmail(
                          handoverManagerSignature.signedByEmail
                        ) === currentUserEmailNormalized) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 justify-start gap-1 whitespace-nowrap text-xs text-muted-foreground"
                          onClick={() =>
                            requestRevoke(
                              "podpis k předávané agendě (sekce C)",
                              revokeHandoverManagerSignature
                            )
                          }
                        >
                          <Undo2 className="size-3" /> Zrušit podpis
                        </Button>
                      )}
                  </div>
                )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-0 bg-gradient-to-br from-[#00847C] to-[#0B6D73]">
        <CardHeader>
          <CardTitle className="text-base text-white">
            Podpisy zaměstnance a vedoucího odboru
          </CardTitle>
          <p className="text-sm text-white/80">
            Závěrečné podpisy v patičce výstupního listu.
          </p>
        </CardHeader>

        <CardContent className="grid items-stretch gap-4 md:grid-cols-2">
          <HeaderSignatureBlock
            variant="footer"
            label="Podpis zaměstnance"
            identityName={initialData.employeeName}
            identityEmail={initialData.employeeEmail}
            identityPosition={initialData.positionName ?? null}
            identityDepartment={
              [initialData.department, initialData.unitName]
                .filter(Boolean)
                .join(" – ") || null
            }
            value={signatures.employee}
            isLocked={isLocked}
            isAdmin={canOverrideOthersSignature}
            currentUserName={currentUserName}
            currentUserEmail={currentUserEmail}
            interactive={isInternalMode || isEmployeeVisitor}
            highlighted={showEmployeeHighlight}
            onSign={() => signHeaderSignature("employee")}
            onRevoke={() =>
              requestRevoke("podpis zaměstnance", () =>
                revokeHeaderSignature("employee")
              )
            }
          />

          <HeaderSignatureBlock
            variant="footer"
            label="Podpis vedoucího odboru"
            identityName={managerName || null}
            identityEmail={managerEmail || null}
            identityPosition={managerPosition || null}
            identityDepartment={managerDepartment || null}
            value={signatures.manager}
            isLocked={isLocked}
            isAdmin={canOverrideOthersSignature && !isEmployeeVisitor}
            currentUserName={isEmployeeVisitor ? "" : currentUserName}
            currentUserEmail={isEmployeeVisitor ? "" : currentUserEmail}
            interactive={
              (isInternalMode || isManagerVisitor) && !isEmployeeVisitor
            }
            highlighted={showManagerHighlight}
            highlightLabel={
              isSubstituteVisitorFor(managerEmail, "manager")
                ? "Zástup – vaše agenda"
                : "Vaše agenda"
            }
            onSign={() => signHeaderSignature("manager")}
            onSignBehalf={() => signHeaderSignatureBehalf("manager")}
            onRevoke={() =>
              requestRevoke("podpis vedoucího odboru", () =>
                revokeHeaderSignature("manager")
              )
            }
          />
        </CardContent>
      </Card>

      {!isLocked && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border p-4 shadow-sm ${
            dirty
              ? "border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30"
              : "bg-background"
          }`}
        >
          <span
            className={`flex items-center gap-1.5 text-sm font-medium ${
              dirty
                ? "text-amber-900 dark:text-amber-200"
                : "text-muted-foreground"
            }`}
          >
            {dirty && <AlertTriangle className="size-4 shrink-0" />}
            {dirty
              ? "Formulář má neuložené změny. Pokud nekliknete na tlačítko „Uložit“, všechny vaše změny budou ztracené a vaše podpisy se neuloží."
              : "Všechny změny jsou uložené."}
          </span>
          <Button
            type="button"
            size="sm"
            className="gap-1 bg-[#00847C] text-white hover:bg-[#0B6D73] disabled:bg-[#00847C]"
            onClick={() =>
              isInternalMode
                ? requestSave(() => handleSave(false, { requestClose: true }))
                : onRequestSave?.()
            }
            disabled={!dirty || saving}
          >
            <SavingButtonLabel
              saving={saving}
              savingText="Ukládám…"
              idleText={
                <>
                  <Save className="size-4" />
                  Uložit
                </>
              }
            />
          </Button>
        </div>
      )}

      <AlertDialog
        open={sendPdfDialogOpen}
        onOpenChange={(open) => {
          if (!sendingPdf) {
            setSendPdfDialogOpen(open)
          }
        }}
      >
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-lg overflow-hidden p-0">
          <div className="p-6 sm:px-8 sm:py-7">
            <AlertDialogHeader className="space-y-3 text-left">
              <AlertDialogTitle className="text-xl font-semibold">
                Odeslat PDF výstupního listu
              </AlertDialogTitle>

              <AlertDialogDescription className="text-sm leading-6">
                Výstupní list bude vygenerován jako PDF a odeslán vybrané osobě
                jako příloha e-mailu.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="mt-5 space-y-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setPdfPickerOpen(true)}
                disabled={sendingPdf}
              >
                <Search className="size-3.5" />
                Vybrat ze zaměstnanců
              </Button>

              <div className="space-y-1.5">
                <Label>Jméno příjemce</Label>
                <Input
                  value={pdfRecipientName}
                  onChange={(e) => setPdfRecipientName(e.target.value)}
                  placeholder="např. Jana Nováková"
                  disabled={sendingPdf}
                />
              </div>

              <div className="space-y-1.5">
                <Label>E-mail příjemce *</Label>
                <Input
                  value={pdfRecipientEmail}
                  onChange={(e) => setPdfRecipientEmail(e.target.value)}
                  placeholder="email@praha6.cz"
                  disabled={sendingPdf}
                />
              </div>

              <EosPersonPickerDialog
                open={pdfPickerOpen}
                onOpenChange={setPdfPickerOpen}
                title="Vybrat zaměstnance"
                onSelect={handlePdfPersonSelected}
                excludeActiveOffboardings={false}
              />

              <div className="space-y-1.5">
                <Label>Doplňující zpráva</Label>
                <Input
                  value={pdfMessage}
                  onChange={(e) => setPdfMessage(e.target.value)}
                  placeholder="Volitelná zpráva k e-mailu"
                  disabled={sendingPdf}
                />
              </div>
            </div>

            <AlertDialogFooter className="mt-6 gap-2 sm:gap-2">
              <AlertDialogCancel
                disabled={sendingPdf}
                className="h-10 min-w-[120px]"
              >
                Zrušit
              </AlertDialogCancel>

              <Button
                type="button"
                className="h-10 min-w-[150px] bg-[#00847C] text-white hover:bg-[#0B6D73]"
                onClick={() => void handleSendPdf()}
                disabled={sendingPdf}
              >
                {sendingPdf ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Odesílám…
                  </>
                ) : (
                  <>
                    <Send className="mr-2 size-4" />
                    Odeslat PDF
                  </>
                )}
              </Button>
            </AlertDialogFooter>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={foreignSignTarget !== null}
        onOpenChange={(open) => {
          if (!open) setForeignSignTarget(null)
        }}
      >
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-lg overflow-hidden p-0">
          <div className="p-6 sm:px-8 sm:py-7">
            <AlertDialogHeader className="space-y-3 text-left">
              <AlertDialogTitle className="text-xl font-semibold">
                Toto není vaše agenda
              </AlertDialogTitle>

              <AlertDialogDescription className="text-sm leading-6">
                Tento řádek obvykle podepisuje jiná osoba. Opravdu ho chcete
                podepsat i přesto?
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter className="mt-6 gap-2 sm:gap-2">
              <AlertDialogCancel
                onClick={() => setForeignSignTarget(null)}
                className="h-10 min-w-[120px]"
              >
                Zpět
              </AlertDialogCancel>

              <Button
                type="button"
                className="h-10 min-w-[150px] bg-[#00847C] text-white hover:bg-[#0B6D73]"
                onClick={confirmForeignSign}
              >
                Přesto podepsat
              </Button>
            </AlertDialogFooter>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingRevoke !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRevoke(null)
        }}
      >
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-lg overflow-hidden p-0">
          <div className="p-6 sm:px-8 sm:py-7">
            <AlertDialogHeader className="space-y-3 text-left">
              <AlertDialogTitle className="text-xl font-semibold">
                Zrušit podpis?
              </AlertDialogTitle>

              <AlertDialogDescription className="text-sm leading-6">
                Opravdu chcete zrušit {pendingRevoke?.label}? Po zrušení bude
                tato část znovu označena jako nepodepsaná a budou vám k ní
                chodit automatické připomínky, dokud ji znovu nepodepíšete.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter className="mt-6 gap-2 sm:gap-2">
              <AlertDialogCancel
                onClick={() => setPendingRevoke(null)}
                className="h-10 min-w-[120px]"
              >
                Zpět
              </AlertDialogCancel>

              <Button
                type="button"
                className="h-10 min-w-[150px] bg-[#00847C] text-white hover:bg-[#0B6D73]"
                onClick={() => {
                  pendingRevoke?.onConfirm()
                  setPendingRevoke(null)
                }}
              >
                Zrušit podpis
              </Button>
            </AlertDialogFooter>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingSaveAction !== null}
        onOpenChange={(open) => {
          if (!open && !saving) setPendingSaveAction(null)
        }}
      >
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-lg overflow-hidden p-0">
          <div className="p-6 sm:px-8 sm:py-7">
            <AlertDialogHeader className="space-y-3 text-left">
              <AlertDialogTitle className="text-xl font-semibold">
                {pendingSaveIsLock
                  ? "Uzamknout výstupní list?"
                  : "Uložit výstupní list?"}
              </AlertDialogTitle>

              <AlertDialogDescription asChild>
                <div className="space-y-3 text-sm leading-6">
                  {(() => {
                    const { sendLines, missingLines } = buildSaveSummary()

                    if (sendLines.length === 0 && missingLines.length === 0) {
                      return (
                        <p>
                          Změny se uloží. Tímto uložením se nikomu nic odesílat
                          nebude.
                        </p>
                      )
                    }

                    return (
                      <>
                        {sendLines.length > 0 && (
                          <div>
                            <p className="font-medium text-foreground">
                              Po uložení se odešle:
                            </p>
                            <ul className="mt-1 list-disc space-y-1 pl-5">
                              {sendLines.map((line, index) => (
                                <li key={index}>{line}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {missingLines.length > 0 && (
                          <div>
                            <p className="font-medium text-amber-800 dark:text-amber-300">
                              Upozornění:
                            </p>
                            <ul className="mt-1 list-disc space-y-1 pl-5 text-amber-800 dark:text-amber-300">
                              {missingLines.map((line, index) => (
                                <li key={index}>{line}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    )
                  })()}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter className="mt-6 gap-2 sm:gap-2">
              <AlertDialogCancel
                onClick={() => setPendingSaveAction(null)}
                disabled={saving}
                className="h-10 min-w-[120px]"
              >
                Zpět k úpravě
              </AlertDialogCancel>

              <Button
                type="button"
                className="h-10 min-w-[150px] bg-[#00847C] text-white hover:bg-[#0B6D73]"
                disabled={saving}
                onClick={async () => {
                  const action = pendingSaveAction
                  if (!action) return
                  await action()
                  setPendingSaveAction(null)
                }}
              >
                <SavingButtonLabel
                  saving={saving}
                  savingText="Ukládám…"
                  idleText={
                    pendingSaveIsLock
                      ? "Uzamknout"
                      : buildSaveSummary().sendLines.length > 0
                        ? "Uložit a odeslat"
                        : "Uložit"
                  }
                />
              </Button>
            </AlertDialogFooter>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={confirmClearAssetsOpen}
        onOpenChange={setConfirmClearAssetsOpen}
      >
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-lg overflow-hidden p-0">
          <div className="p-6 sm:px-8 sm:py-7">
            <AlertDialogHeader className="space-y-3 text-left">
              <AlertDialogTitle className="text-xl font-semibold">
                Vymazat vypsaný majetek?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-6">
                Je vypsáno {assets.length}{" "}
                {assets.length === 1 ? "položka" : "položek"} majetku.
                Zaškrtnutím &bdquo;Zaměstnanec nemá žádný zapůjčený
                majetek&ldquo; se tyto položky vymažou.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <AlertDialogFooter className="mt-6 gap-2 sm:gap-2">
              <AlertDialogCancel className="h-10 min-w-[120px]">
                Zrušit
              </AlertDialogCancel>

              <Button
                type="button"
                className="h-10 min-w-[150px] bg-[#00847C] text-white hover:bg-[#0B6D73]"
                onClick={() => {
                  setAssets([])
                  setNoAssets(true)
                  markAssetsHrEdit()
                  markDirty()
                  setConfirmClearAssetsOpen(false)
                }}
              >
                Vymazat a zaškrtnout
              </Button>
            </AlertDialogFooter>
          </div>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingDirtyAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDirtyAction(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Neuložené změny</AlertDialogTitle>
            <AlertDialogDescription>
              Výstupní list má neuložené změny. Aby{" "}
              {pendingDirtyAction?.type === "send"
                ? "odeslané PDF odpovídalo"
                : "vygenerované PDF odpovídalo"}{" "}
              aktuálnímu stavu, je potřeba je nejdřív uložit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingDirtyAction(null)}>
              Zrušit
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#00847C] text-white hover:bg-[#0B6D73]"
              onClick={() => void confirmDirtySaveAndProceed()}
            >
              Uložit a pokračovat
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
