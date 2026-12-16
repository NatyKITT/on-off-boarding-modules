"use client"

import * as React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { addMonths, format, parseISO } from "date-fns"
import { cs } from "date-fns/locale"
import { useLenis } from "lenis/react"
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarDays,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit,
  History as HistoryIcon,
  Info,
  Mail,
  Minus,
  RotateCcw,
  Trash2,
  User,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react"

import { type Position } from "@/types/position"

import { useIsReadonly } from "@/hooks/use-current-role"
import { useDismissableHighlight } from "@/hooks/use-dismissable-highlight"
import { useFacetedFilter } from "@/hooks/use-faceted-filter"
import { useTextFilter } from "@/hooks/use-text-filter"
import {
  EMPTY_DAY_RANGE,
  getDateProgressBucket,
  getDaysRemaining,
  isDayRangeActive,
  matchesDayRange,
  type DayRangeValue,
} from "@/lib/dates"
import {
  EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES,
  EMPLOYMENT_DOCUMENT_STATUS_LABELS,
  typeLabel as employmentDocumentTypeLabel,
  ONBOARDING_TYPES,
  type EmploymentDocumentsSummary,
} from "@/lib/employment-documents"
import { getEmployeeChangeTypeLabel } from "@/lib/employment-linking"
import {
  buildDistinctOptions,
  buildOptionsWithEmpty,
  FILTER_EMPTY_VALUE,
  filterAvailableOptions,
} from "@/lib/filter-options"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ProbationProgressBar } from "@/components/ui/probation-progress-bar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ActiveFilterChips } from "@/components/common/active-filter-chips"
import { AssignCompanyDataDialog } from "@/components/common/assign-company-data-dialog"
import {
  BulkSelectableRecordList,
  type BulkSelectableRecord,
} from "@/components/common/bulk-selectable-record-list"
import { EmployeeDocumentsDialog } from "@/components/common/employee-documents-dialog"
import { LinkedRecordInfoButton } from "@/components/common/linked-record-info-button"
import { ListPageSkeleton } from "@/components/common/list-page-skeleton"
import { ManagerNoticeStatusRow } from "@/components/common/manager-notice-status-row"
import {
  ManagerNotifyDialog,
  type ManagerNotifyPrompt,
} from "@/components/common/manager-notify-dialog"
import { ManagerSendNoticeDialog } from "@/components/common/manager-send-notice-dialog"
import { MonthFilter } from "@/components/common/month-filter"
import {
  MultiSelectFilter,
  type MultiSelectOption,
} from "@/components/common/multi-select-filter"
import { PersonSnapshotCard } from "@/components/common/person-snapshot-card"
import { RangeFacetFilter } from "@/components/common/range-facet-filter"
import { SearchInput } from "@/components/common/search-input"
import { CombinedReportLauncher } from "@/components/emails/combined-report-launcher"
import type {
  FormValues,
  PersonalNumberMeta,
  ProbationExtension,
} from "@/components/forms/onboarding-form"
import { OnboardingFormClient } from "@/components/forms/onboarding-form-client"
import { DeletedRecordsDialog } from "@/components/history/deleted-records-dialog"
import { HistoryDialog } from "@/components/history/history-dialog"

type LinkedOffboardingInfo = {
  id: number
  plannedEnd: string | null
  actualEnd: string | null
  exitDate: string | null
  isActualExit: boolean
  leftDuringProbation: boolean
  probationStopDecision?: "STOP" | "KEEP" | null
  probationShouldBeStopped: boolean
  rowMuted: boolean
  label: string
  description: string
}

type Arrival = {
  id: number
  name: string
  surname: string
  titleBefore?: string | null
  titleAfter?: string | null
  email: string
  department: string
  unitName: string
  positionName: string
  positionNum?: string | null
  plannedStart: string
  actualStart?: string | null
  startTime?: string | null
  probationEnd?: string | null
  hasCustomDates?: boolean | null
  probationExtensions?: ProbationExtension[] | null
  probationExtensionSummary?: string | null

  userEmail?: string | null
  userName?: string | null
  personalNumber?: string | null
  notes?: string | null
  status?: "NEW" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"

  supervisorName?: string | null
  supervisorEmail?: string | null
  supervisorPosition?: string | null
  supervisorDepartment?: string | null
  supervisorUnitName?: string | null
  managerNoticeSentAt?: string | null
  managerNoticeSentBy?: string | null
  mentorName?: string | null
  mentorEmail?: string | null
  mentorPosition?: string | null
  mentorDepartment?: string | null
  mentorUnitName?: string | null

  probationEvaluationSentAt?: string | null
  probationEvaluationSentBy?: string | null

  cancelledAt?: string | null
  cancelledBy?: string | null
  cancelReason?: string | null

  linkedOffboarding?: LinkedOffboardingInfo | null
  documentsSummary?: EmploymentDocumentsSummary | null
  medicalExamRequestSentAt?: string | null
  onboardingInfoSentAt?: string | null
  documentsReadinessStatus?: "IN_PROGRESS" | "READY" | "LOCKED" | null
}

const managerialKeywords = ["vedení", "ředitel", "vedoucí", "tajemník"]

const stripAccents = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

function isManagerialPosition(positionName?: string | null) {
  if (!positionName) return false

  const normalized = stripAccents(positionName)

  return managerialKeywords.some((keyword) =>
    normalized.includes(stripAccents(keyword))
  )
}

function DocumentStatusIcon({
  status,
}: {
  status: keyof typeof EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES
}) {
  const colorClass = EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES[status]?.icon

  switch (status) {
    case "SENT_EXPIRED":
      return <AlertTriangle className={`size-3 shrink-0 ${colorClass}`} />
    case "NOT_SENT":
      return <Mail className={`size-3 shrink-0 ${colorClass}`} />
    case "SENT_PENDING":
      return <Clock className={`size-3 shrink-0 ${colorClass}`} />
    case "SENT_COMPLETED":
      return <CheckCircle className={`size-3 shrink-0 ${colorClass}`} />
    default:
      return null
  }
}

function DocumentsStatusCell({
  summary,
  medicalExamRequestSentAt,
  onboardingInfoSentAt,
}: {
  summary?: EmploymentDocumentsSummary | null
  medicalExamRequestSentAt?: string | null
  onboardingInfoSentAt?: string | null
}) {
  const extraRows = [
    {
      key: "medicalExam",
      label: "Lékařská prohlídka",
      sent: Boolean(medicalExamRequestSentAt),
    },
    {
      key: "onboardingInfo",
      label: "Nástupní informace",
      sent: Boolean(onboardingInfoSentAt),
    },
  ]

  if (!summary || summary.documents.length === 0) {
    return (
      <div className="space-y-1">
        {ONBOARDING_TYPES.map((type) => (
          <div
            key={type}
            title="Dokument ještě nebyl vygenerován – je potřeba ho vygenerovat"
            className="flex items-center gap-1.5 text-xs text-slate-400"
          >
            <Minus className="size-3 shrink-0" />
            <span className="truncate">
              {employmentDocumentTypeLabel(type)}
            </span>
          </div>
        ))}
        {extraRows.map((row) => (
          <div
            key={row.key}
            title={row.sent ? "Odesláno" : "Ještě nebylo odesláno"}
            className="flex items-center gap-1.5 text-xs"
          >
            <DocumentStatusIcon
              status={row.sent ? "SENT_COMPLETED" : "NOT_SENT"}
            />
            <span className="truncate">{row.label}</span>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-1">
      {summary.documents.map((document) => (
        <div
          key={document.type}
          title={EMPLOYMENT_DOCUMENT_STATUS_LABELS[document.status]}
          className="flex items-center gap-1.5 text-xs"
        >
          <DocumentStatusIcon status={document.status} />
          <span className="truncate">
            {employmentDocumentTypeLabel(document.type)}
          </span>
        </div>
      ))}
      {extraRows.map((row) => (
        <div
          key={row.key}
          title={row.sent ? "Odesláno" : "Ještě nebylo odesláno"}
          className="flex items-center gap-1.5 text-xs"
        >
          <DocumentStatusIcon
            status={row.sent ? "SENT_COMPLETED" : "NOT_SENT"}
          />
          <span className="truncate">{row.label}</span>
        </div>
      ))}
    </div>
  )
}

type ArrivalFacetKey =
  | "status"
  | "department"
  | "unitName"
  | "position"
  | "positionType"
  | "supervisor"
  | "mentor"

const STATUS_OPTIONS: MultiSelectOption[] = [
  { value: "planned", label: "Plánované" },
  { value: "actual", label: "Skutečné" },
  { value: "cancelled", label: "Neuskutečněné" },
  { value: "all", label: "Vše" },
]

const POSITION_TYPE_OPTIONS: MultiSelectOption[] = [
  { value: "MANAGERIAL", label: "Vedoucí pozice" },
  { value: "REGULAR", label: "Řadová pozice" },
]

const PROBATION_PROGRESS_OPTIONS: MultiSelectOption[] = [
  { value: "ACTIVE", label: "Aktivní / běžící" },
  { value: "STOPPED", label: "Pozastaveno (odchod během zkušební)" },
  { value: "TODAY", label: "Dnes (0 dní)" },
  { value: "WITHIN_7", label: "Do 7 dnů" },
  { value: "WITHIN_30", label: "Do 30 dnů" },
  { value: "WITHIN_60", label: "Do 2 měsíců" },
  { value: "WITHIN_120", label: "Do 4 měsíců" },
  { value: "LATER", label: "Více než 4 měsíce" },
  { value: "ENDED", label: "Ukončeno (100 %)" },
]

function arrivalStatus(arrival: Arrival): "planned" | "actual" | "cancelled" {
  if (arrival.cancelledAt) return "cancelled"
  if (arrival.actualStart) return "actual"

  return "planned"
}

function arrivalProbationTags(arrival: Arrival): string[] {
  if (arrivalStatus(arrival) === "cancelled") return []
  if (arrival.linkedOffboarding?.probationShouldBeStopped) return ["STOPPED"]

  const bucket = getDateProgressBucket(arrival.probationEnd)
  if (!bucket) return []

  if (bucket === "OVERDUE") return ["ENDED"]

  return [bucket, "ACTIVE"]
}

function formatIsoDate(date: Date) {
  return format(date, "yyyy-MM-dd")
}

function isWeekday(date: Date) {
  const day = date.getDay()
  return day >= 1 && day <= 5
}

function addWeekdaysAfterDate(baseDate: Date, days: number) {
  const result = new Date(baseDate)
  let remaining = Math.max(0, days)

  while (remaining > 0) {
    result.setDate(result.getDate() + 1)

    if (isWeekday(result)) {
      remaining -= 1
    }
  }

  return result
}

function sumProbationExtensionDays(extensions?: ProbationExtension[] | null) {
  return (extensions ?? []).reduce(
    (sum, extension) => sum + (extension.days || 0),
    0
  )
}

function computeBaseProbationEnd(
  start?: string | null,
  positionName?: string | null
) {
  if (!start) return null

  const date = new Date(`${start}T00:00:00`)

  if (Number.isNaN(date.getTime())) return null

  const months = isManagerialPosition(positionName) ? 8 : 4

  return formatIsoDate(addMonths(date, months))
}

function computeProbationEndForStart(arrival: Arrival, start: string) {
  const extensions = arrival.probationExtensions ?? []

  if (extensions.length > 0) {
    const base = computeBaseProbationEnd(start, arrival.positionName)
    if (!base) return arrival.probationEnd?.slice(0, 10) ?? null

    const baseDate = new Date(`${base}T00:00:00`)
    const extensionDays = sumProbationExtensionDays(extensions)

    return formatIsoDate(addWeekdaysAfterDate(baseDate, extensionDays))
  }

  if (arrival.hasCustomDates) {
    return arrival.probationEnd?.slice(0, 10) ?? null
  }

  return computeBaseProbationEnd(start, arrival.positionName)
}

type EmployeeChangeInfo = {
  id: number
  type:
    | "POSITION"
    | "NAME"
    | "NAME_AND_POSITION"
    | "MATERNITY_LEAVE"
    | "RETURN_FROM_MATERNITY_LEAVE"
  status?: "DRAFT" | "APPLIED" | "CANCELLED" | string | null
  effectiveDate?: string | null
  personalNumber?: string | null

  oldTitleBefore?: string | null
  newTitleBefore?: string | null
  oldName?: string | null
  newName?: string | null
  oldSurname?: string | null
  newSurname?: string | null
  oldTitleAfter?: string | null
  newTitleAfter?: string | null

  oldDepartment?: string | null
  newDepartment?: string | null
  oldUnitName?: string | null
  newUnitName?: string | null
  oldPositionName?: string | null
  newPositionName?: string | null
  oldPositionNum?: string | null
  newPositionNum?: string | null

  notes?: string | null
}

function normalizeEmployeeChanges(payload: unknown): EmployeeChangeInfo[] {
  const rows = Array.isArray(payload)
    ? payload
    : payload &&
        typeof payload === "object" &&
        Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : []

  return rows.filter(
    (row): row is EmployeeChangeInfo =>
      Boolean(row) &&
      typeof row === "object" &&
      typeof (row as { id?: unknown }).id === "number"
  )
}

function groupChangesByPersonalNumber(rows: EmployeeChangeInfo[]) {
  const map = new Map<string, EmployeeChangeInfo[]>()

  for (const row of rows) {
    const personalNumber = row.personalNumber?.trim()
    if (!personalNumber || row.status === "CANCELLED") continue

    const current = map.get(personalNumber) ?? []
    current.push(row)
    map.set(personalNumber, current)
  }

  return map
}

function changeTypeLabel(type?: EmployeeChangeInfo["type"] | null) {
  if (!type) return "Zaměstnanecká změna"
  return getEmployeeChangeTypeLabel(type)
}

function buildOldFullNameFromChange(change: EmployeeChangeInfo) {
  return [
    change.oldTitleBefore,
    change.oldName,
    change.oldSurname,
    change.oldTitleAfter,
  ]
    .map((v) => v?.trim())
    .filter(Boolean)
    .join(" ")
}

function buildNewFullNameFromChange(change: EmployeeChangeInfo) {
  const pick = (oldValue?: string | null, newValue?: string | null) =>
    (newValue?.trim() || oldValue?.trim() || "").trim()

  return [
    pick(change.oldTitleBefore, change.newTitleBefore),
    pick(change.oldName, change.newName),
    pick(change.oldSurname, change.newSurname),
    pick(change.oldTitleAfter, change.newTitleAfter),
  ]
    .filter(Boolean)
    .join(" ")
}

function buildOldPositionLine(change: EmployeeChangeInfo) {
  return [change.oldPositionName, change.oldDepartment, change.oldUnitName]
    .map((v) => v?.trim())
    .filter(Boolean)
    .join(" · ")
}

function buildNewPositionLine(change: EmployeeChangeInfo) {
  const pick = (oldValue?: string | null, newValue?: string | null) =>
    (newValue?.trim() || oldValue?.trim() || "").trim()

  return [
    pick(change.oldPositionName, change.newPositionName),
    pick(change.oldDepartment, change.newDepartment),
    pick(change.oldUnitName, change.newUnitName),
  ]
    .filter(Boolean)
    .join(" · ")
}

function formatOptionalDate(value?: string | null) {
  if (!value) return "–"

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? "–" : format(date, "d.M.yyyy")
}

function EmployeeChangeInfoButton({
  changes,
  employeeName,
}: {
  changes: EmployeeChangeInfo[]
  employeeName: string
}) {
  const router = useRouter()

  if (changes.length === 0) return null

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          title="Zobrazit související zaměstnanecké změny"
          className="inline-flex items-center justify-center gap-1 whitespace-nowrap border-amber-200 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-900/20 dark:hover:text-amber-300"
        >
          <Info className="size-4" />
          <span className="hidden sm:inline">Propojené změny</span>
          <span className="sr-only sm:hidden">Propojené změny</span>
        </Button>
      </DialogTrigger>

      <DialogContent
        className="max-w-2xl"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/20">
              <Info className="size-5 text-amber-700 dark:text-amber-400" />
            </div>
            <div>
              <DialogTitle>Propojené změny</DialogTitle>
              <DialogDescription>
                {employeeName} · pouze informační náhled, údaje v nástupech ani
                odchodech se tím nepřepisují.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
          {changes.map((change) => {
            const showName =
              change.type === "NAME" || change.type === "NAME_AND_POSITION"
            const showPosition =
              change.type === "POSITION" || change.type === "NAME_AND_POSITION"

            return (
              <div
                key={change.id}
                className="rounded-lg border bg-muted/30 p-3"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {changeTypeLabel(change.type)}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Účinnost: {formatOptionalDate(change.effectiveDate)}
                    </span>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/zmeny?highlight=${change.id}`)}
                  >
                    Otevřít změnu
                  </Button>
                </div>

                {showName && (
                  <div className="mb-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-md bg-background px-3 py-2">
                      <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Původní jméno
                      </div>
                      <div className="break-words text-sm text-muted-foreground">
                        {buildOldFullNameFromChange(change) || "–"}
                      </div>
                    </div>
                    <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-900/60 dark:bg-amber-950/30">
                      <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                        Nové jméno
                      </div>
                      <div className="break-words text-sm font-semibold text-amber-900 dark:text-amber-100">
                        {buildNewFullNameFromChange(change) || "–"}
                      </div>
                    </div>
                  </div>
                )}

                {showPosition && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-md bg-background px-3 py-2">
                      <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Původní pozice
                      </div>
                      <div className="break-words text-sm text-muted-foreground">
                        {buildOldPositionLine(change) || "–"}
                      </div>
                    </div>
                    <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-900/60 dark:bg-amber-950/30">
                      <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                        Nová pozice
                      </div>
                      <div className="break-words text-sm font-semibold text-amber-900 dark:text-amber-100">
                        {buildNewPositionLine(change) || "–"}
                      </div>
                    </div>
                  </div>
                )}

                {change.type === "MATERNITY_LEAVE" && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
                    Odchod na mateřskou/rodičovskou dovolenou
                  </div>
                )}

                {change.type === "RETURN_FROM_MATERNITY_LEAVE" && (
                  <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100">
                    Návrat z mateřské/rodičovské dovolené
                  </div>
                )}

                {change.notes?.trim() ? (
                  <div className="mt-2 rounded bg-background px-2 py-1 text-xs text-muted-foreground">
                    Poznámka: {change.notes}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function arrivalToInitial(d: Arrival): Partial<FormValues> {
  return {
    titleBefore: d.titleBefore ?? "",
    name: d.name ?? "",
    surname: d.surname ?? "",
    titleAfter: d.titleAfter ?? "",
    email: d.email ?? "",
    positionNum: d.positionNum ?? "",
    positionName: d.positionName ?? "",
    department: d.department ?? "",
    unitName: d.unitName ?? "",
    plannedStart: d.plannedStart ? d.plannedStart.slice(0, 10) : "",
    actualStart: d.actualStart ? d.actualStart.slice(0, 10) : "",
    startTime: d.startTime ?? "",
    probationEnd: d.probationEnd ? d.probationEnd.slice(0, 10) : "",
    hasCustomDates: d.hasCustomDates ?? undefined,
    probationExtensions: d.probationExtensions ?? undefined,
    userEmail: d.userEmail ?? "",
    userName: d.userName ?? "",
    personalNumber: d.personalNumber ?? "",
    notes: d.notes ?? "",
    status: d.status,

    supervisorName: d.supervisorName ?? "",
    supervisorEmail: d.supervisorEmail ?? "",
    supervisorPosition: d.supervisorPosition ?? "",
    supervisorDepartment: d.supervisorDepartment ?? "",
    supervisorUnitName: d.supervisorUnitName ?? "",
    mentorName: d.mentorName ?? "",
    mentorEmail: d.mentorEmail ?? "",
  }
}

type GroupedData = {
  [year: string]: {
    [month: string]: Arrival[]
  }
}

interface SuccessModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  message: string
  icon?: React.ReactNode
}

const SuccessModal: React.FC<SuccessModalProps> = ({
  open,
  onOpenChange,
  title,
  message,
  icon,
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-md">
      <div className="flex items-center gap-4">
        {icon || (
          <CheckCircle className="size-12 text-green-500 dark:text-green-400" />
        )}
        <div className="space-y-2">
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
      </div>
      <div className="flex justify-end">
        <Button onClick={() => onOpenChange(false)}>OK</Button>
      </div>
    </DialogContent>
  </Dialog>
)

interface ErrorModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  message: string
}

const ErrorModal: React.FC<ErrorModalProps> = ({
  open,
  onOpenChange,
  title,
  message,
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sm:max-w-md">
      <div className="flex items-center gap-4">
        <XCircle className="size-12 text-red-500 dark:text-red-400" />
        <div className="space-y-2">
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
      </div>
      <div className="flex justify-end">
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Zavřít
        </Button>
      </div>
    </DialogContent>
  </Dialog>
)

type RawPosition = {
  id?: unknown
  num?: unknown
  name?: unknown
  dept_name?: unknown
  unit_name?: unknown
}

function normalizePositions(payload: unknown): Position[] {
  const arr = Array.isArray((payload as { data?: unknown })?.data)
    ? (payload as { data: unknown[] }).data
    : Array.isArray(payload)
      ? (payload as unknown[])
      : []

  const raw = arr.filter(
    (v): v is RawPosition => v != null && typeof v === "object" && "num" in v
  )

  const mapped: Position[] = raw.map((v) => {
    const num = String(v.num as string | number)
    return {
      id: num,
      num,
      name: typeof v.name === "string" ? v.name : "",
      dept_name: typeof v.dept_name === "string" ? v.dept_name : "",
      unit_name: typeof v.unit_name === "string" ? v.unit_name : "",
      supervisorName:
        typeof (v as Record<string, unknown>).supervisorName === "string"
          ? ((v as Record<string, unknown>).supervisorName as string)
          : typeof (v as Record<string, unknown>).supervisor_name === "string"
            ? ((v as Record<string, unknown>).supervisor_name as string)
            : "",
      supervisorEmail:
        typeof (v as Record<string, unknown>).supervisorEmail === "string"
          ? ((v as Record<string, unknown>).supervisorEmail as string)
          : typeof (v as Record<string, unknown>).supervisor_email === "string"
            ? ((v as Record<string, unknown>).supervisor_email as string)
            : "",
      personName:
        typeof (v as Record<string, unknown>).personName === "string"
          ? ((v as Record<string, unknown>).personName as string)
          : undefined,
      personPersonalNumber:
        typeof (v as Record<string, unknown>).personPersonalNumber === "string"
          ? ((v as Record<string, unknown>).personPersonalNumber as string)
          : undefined,
      personGid:
        typeof (v as Record<string, unknown>).personGid === "string"
          ? ((v as Record<string, unknown>).personGid as string)
          : undefined,
    }
  })

  const score = (p: Position) =>
    (p.name ? 1 : 0) + (p.dept_name ? 1 : 0) + (p.unit_name ? 1 : 0)

  const byNum = new Map<string, Position>()
  for (const p of mapped) {
    const existing = byNum.get(p.num)
    if (!existing) byNum.set(p.num, p)
    else byNum.set(p.num, score(p) > score(existing) ? p : existing)
  }

  const deduped = Array.from(byNum.values())

  if (process.env.NODE_ENV !== "production") {
    const dupCount = mapped.length - deduped.length
    if (dupCount > 0) {
      console.warn(
        `[systemizace] Deduplikováno ${dupCount} pozic. Backend vrací duplicity.`
      )
    }
  }

  return deduped
}

const groupByYearAndMonth = (
  data: Arrival[],
  dateField: "plannedStart" | "actualStart"
): GroupedData => {
  const grouped: GroupedData = {}

  data.forEach((item) => {
    const dateStr = item[dateField] || item.plannedStart
    if (!dateStr) return

    const date = new Date(dateStr)
    const year = String(date.getFullYear())
    const month = format(date, "yyyy-MM")

    if (!grouped[year]) grouped[year] = {}
    if (!grouped[year][month]) grouped[year][month] = []
    grouped[year][month].push(item)
  })

  return grouped
}

function toBulkSelectableRecords(
  data: Arrival[],
  dateField: "plannedStart" | "actualStart",
  dateLabelPrefix: string
): BulkSelectableRecord[] {
  return data
    .map((item) => {
      const dateStr = item[dateField] || item.plannedStart
      if (!dateStr) return null

      const date = new Date(dateStr)
      return {
        id: item.id,
        label: `${item.name} ${item.surname}`,
        dateLabel: `${dateLabelPrefix} ${format(date, "d.M.yyyy")}`,
        monthKey: format(date, "yyyy-MM"),
        monthLabel: format(date, "LLLL yyyy", { locale: cs }),
      }
    })
    .filter((record): record is BulkSelectableRecord => record !== null)
}

function getLatestYearAndMonth(
  data: Arrival[],
  dateField: "plannedStart" | "actualStart"
): { year?: string; month?: string } {
  if (!data.length) return {}

  const sorted = [...data].sort((a, b) => {
    const aDate = new Date((a[dateField] || a.plannedStart) ?? "").getTime()
    const bDate = new Date((b[dateField] || b.plannedStart) ?? "").getTime()
    return bDate - aDate
  })

  const latest = sorted[0]
  const dateStr = (latest[dateField] || latest.plannedStart) ?? ""
  if (!dateStr) return {}

  return { year: dateStr.slice(0, 4), month: dateStr.slice(0, 7) }
}

function getAllYearsAndMonths(grouped: GroupedData): {
  years: string[]
  months: string[]
} {
  const years = Object.keys(grouped)
  const months = years.flatMap((year) => Object.keys(grouped[year]))

  return { years, months }
}

function ResponsiveTableShell({
  children,
  minWidth = "min-w-[1200px] lg:min-w-[1800px]",
  recordCount,
}: {
  children: React.ReactNode
  minWidth?: string
  recordCount?: number
}) {
  const topScrollRef = useRef<HTMLDivElement>(null)
  const bodyScrollRef = useRef<HTMLDivElement>(null)
  const [contentWidth, setContentWidth] = useState(0)
  const isSyncingRef = useRef<"top" | "body" | null>(null)
  const showTopScroll = typeof recordCount !== "number" || recordCount > 3

  useEffect(() => {
    if (!showTopScroll) return
    const body = bodyScrollRef.current
    if (!body) return
    const update = () => setContentWidth(body.scrollWidth)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(body)
    return () => ro.disconnect()
  }, [showTopScroll])

  return (
    <div className="w-full max-w-full">
      {showTopScroll && (
        <div
          ref={topScrollRef}
          className="w-full overflow-x-auto overscroll-x-contain"
          style={{ height: 14 }}
          onScroll={() => {
            if (isSyncingRef.current === "body") return
            isSyncingRef.current = "top"
            if (bodyScrollRef.current && topScrollRef.current) {
              bodyScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft
            }
            isSyncingRef.current = null
          }}
        >
          <div style={{ width: contentWidth, height: 1 }} />
        </div>
      )}
      <div
        ref={bodyScrollRef}
        className="w-full max-w-full overflow-x-auto overscroll-x-contain"
        onScroll={() => {
          if (isSyncingRef.current === "top") return
          isSyncingRef.current = "body"
          if (bodyScrollRef.current && topScrollRef.current) {
            topScrollRef.current.scrollLeft = bodyScrollRef.current.scrollLeft
          }
          isSyncingRef.current = null
        }}
      >
        <div className={`w-full ${minWidth}`}>{children}</div>
      </div>
    </div>
  )
}

export default function OnboardingPage() {
  const sp = useSearchParams()
  const router = useRouter()
  const isReadonly = useIsReadonly()
  const lenis = useLenis()

  const [planned, setPlanned] = useState<Arrival[]>([])
  const [actual, setActual] = useState<Arrival[]>([])
  const [cancelled, setCancelled] = useState<Arrival[]>([])
  const [employeeChanges, setEmployeeChanges] = useState<EmployeeChangeInfo[]>(
    []
  )
  const [positions, setPositions] = useState<Position[]>([])
  const [loading, setLoading] = useState(true)
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)
  const [loadingPositions, setLoadingPositions] = useState(false)

  const [openNewPlanned, setOpenNewPlanned] = useState(false)
  const [openNewActual, setOpenNewActual] = useState(false)
  const [openEdit, setOpenEdit] = useState(false)
  const [editData, setEditData] = useState<{
    id: number
    initial: Partial<FormValues>
    context: "planned" | "actual"
  } | null>(null)

  const [openStart, setOpenStart] = useState(false)
  const [activeRow, setActiveRow] = useState<Arrival | null>(null)
  const [actualStartInput, setActualStartInput] = useState<string>("")

  const [lockDocumentsDialog, setLockDocumentsDialog] = useState<{
    open: boolean
    message: string
    loading: boolean
    onConfirm: ((lock: boolean) => Promise<void>) | null
  }>({ open: false, message: "", loading: false, onConfirm: null })

  const [revertDialog, setRevertDialog] = useState<{
    open: boolean
    arrival: Arrival | null
    loading: boolean
  }>({ open: false, arrival: null, loading: false })

  const [assignCompanyDataDialog, setAssignCompanyDataDialog] = useState<{
    open: boolean
    arrival: Arrival | null
  }>({ open: false, arrival: null })
  const [assignCompanyDataSaving, setAssignCompanyDataSaving] = useState(false)

  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean
    arrival: Arrival | null
    relatedChanges: EmployeeChangeInfo[]
    loading: boolean
  }>({ open: false, arrival: null, relatedChanges: [], loading: false })

  const [cancelDialog, setCancelDialog] = useState<{
    open: boolean
    arrival: Arrival | null
    loading: boolean
    reason: string
  }>({ open: false, arrival: null, loading: false, reason: "" })

  const [restoreCancelledDialog, setRestoreCancelledDialog] = useState<{
    open: boolean
    arrival: Arrival | null
    loading: boolean
    targetType: "planned" | "actual" | null
  }>({ open: false, arrival: null, loading: false, targetType: null })

  const [bulkPlannedOpen, setBulkPlannedOpen] = useState(false)
  const [bulkPlannedSelected, setBulkPlannedSelected] = useState<number[]>([])
  const [bulkPlannedReason, setBulkPlannedReason] = useState("")
  const [bulkPlannedLoading, setBulkPlannedLoading] = useState(false)

  const [bulkActualOpen, setBulkActualOpen] = useState(false)
  const [bulkActualSelected, setBulkActualSelected] = useState<number[]>([])
  const [bulkActualReason, setBulkActualReason] = useState("")
  const [bulkActualLoading, setBulkActualLoading] = useState(false)

  const [bulkCancelledOpen, setBulkCancelledOpen] = useState(false)
  const [bulkCancelledSelected, setBulkCancelledSelected] = useState<number[]>(
    []
  )
  const [bulkCancelledLoading, setBulkCancelledLoading] = useState(false)

  const [managerNotifyPrompt, setManagerNotifyPrompt] =
    useState<ManagerNotifyPrompt>(null)

  const [successModal, setSuccessModal] = useState({
    open: false,
    title: "",
    message: "",
  })
  const [errorModal, setErrorModal] = useState({
    open: false,
    title: "",
    message: "",
  })

  const [expandedPlannedYears, setExpandedPlannedYears] = useState<string[]>([])
  const [expandedPlannedMonths, setExpandedPlannedMonths] = useState<string[]>(
    []
  )
  const [expandedActualYears, setExpandedActualYears] = useState<string[]>([])
  const [expandedActualMonths, setExpandedActualMonths] = useState<string[]>([])
  const [expandedCancelledYears, setExpandedCancelledYears] = useState<
    string[]
  >([])
  const [expandedCancelledMonths, setExpandedCancelledMonths] = useState<
    string[]
  >([])

  const [personalMeta, setPersonalMeta] = useState<
    PersonalNumberMeta | undefined
  >()

  const qpMode = sp.get("new") as "create-planned" | "create-actual" | null
  const qpDate = sp.get("date") || undefined
  const qpHighlightId = sp.get("highlight")
  const qpHighlightStatus = sp.get("status") as
    | "planned"
    | "actual"
    | "cancelled"
    | null

  const currentMonth = format(new Date(), "yyyy-MM")

  const [arrivalDateFilter, setArrivalDateFilter] = useState("")
  const [probationPresets, setProbationPresets] = useState<string[]>([])
  const [probationDayRange, setProbationDayRange] =
    useState<DayRangeValue>(EMPTY_DAY_RANGE)

  const [highlightedArrivalId, setHighlightedArrivalId] = useState<
    number | null
  >(null)
  const [highlightedArrivalVariant, setHighlightedArrivalVariant] = useState<
    "planned" | "actual" | "cancelled" | null
  >(null)

  const employeeChangesByPersonalNumber = useMemo(
    () => groupChangesByPersonalNumber(employeeChanges),
    [employeeChanges]
  )

  const showSuccess = React.useCallback((title: string, message: string) => {
    setSuccessModal({ open: true, title, message })
  }, [])

  const showError = React.useCallback((title: string, message: string) => {
    setErrorModal({ open: true, title, message })
  }, [])

  const reload = React.useCallback(async () => {
    setLoading(true)
    try {
      const [onbRes, metaRes, changesRes] = await Promise.all([
        fetch("/api/nastupy", { cache: "no-store" }),
        fetch("/api/osobni-cislo/meta", { cache: "no-store" }),
        fetch("/api/zmeny", { cache: "no-store" }),
      ])

      const onbJson = await onbRes.json().catch(() => null)
      const metaJson = await metaRes.json().catch(() => null)
      const changesJson = await changesRes.json().catch(() => null)

      if (onbJson?.status === "success" && Array.isArray(onbJson.data)) {
        const rows = onbJson.data as Arrival[]
        setPlanned(rows.filter((e) => !e.actualStart && !e.cancelledAt))
        setActual(rows.filter((e) => e.actualStart && !e.cancelledAt))
        setCancelled(rows.filter((e) => e.cancelledAt))
      } else {
        setPlanned([])
        setActual([])
        setCancelled([])
      }

      if (metaJson?.status === "success") {
        setPersonalMeta(metaJson.data as PersonalNumberMeta)
      } else {
        setPersonalMeta(undefined)
      }

      if (changesRes.ok) {
        setEmployeeChanges(normalizeEmployeeChanges(changesJson))
      } else {
        setEmployeeChanges([])
      }
    } catch (error) {
      console.error("Error loading data:", error)
      showError("Chyba při načítání", "Nepodařilo se načíst data")
      setPlanned([])
      setActual([])
      setCancelled([])
      setEmployeeChanges([])
    } finally {
      setLoading(false)
      setHasLoadedOnce(true)
    }
  }, [showError])

  const loadPositions = React.useCallback(async () => {
    if (positions.length > 0) return

    setLoadingPositions(true)
    try {
      const res = await fetch("/api/systemizace", { cache: "no-store" })
      const json = await res.json().catch(() => null)
      setPositions(normalizePositions(json))
    } catch (error) {
      console.error("Error loading positions:", error)
      showError("Chyba", "Nepodařilo se načíst pozice")
    } finally {
      setLoadingPositions(false)
    }
  }, [positions.length, showError])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    if (!qpMode || isReadonly) return
    if (qpMode === "create-actual") setOpenNewActual(true)
    else setOpenNewPlanned(true)
  }, [qpMode, isReadonly])

  useEffect(() => {
    const handler = () => void reload()
    window.addEventListener("onboarding:deleted", handler)
    return () => window.removeEventListener("onboarding:deleted", handler)
  }, [reload])

  const getArrivalSearchableText = React.useCallback(
    (arrival: Arrival) => [
      arrival.name,
      arrival.surname,
      arrival.titleBefore,
      arrival.titleAfter,
      arrival.personalNumber,
      arrival.positionName,
      arrival.positionNum,
      arrival.department,
      arrival.unitName,
      arrival.email,
    ],
    []
  )

  const {
    query: searchQuery,
    setQuery: setSearchQuery,
    filterRows,
  } = useTextFilter(getArrivalSearchableText)

  const allArrivals = useMemo(
    () => [...planned, ...actual, ...cancelled],
    [planned, actual, cancelled]
  )

  const isSearching = searchQuery.trim() !== ""

  const dateFilteredArrivals = useMemo(() => {
    const hasProbationFilter =
      probationPresets.length > 0 || isDayRangeActive(probationDayRange)

    // Při aktivním hledání jménem se měsíční filtr ignoruje - vyhledávání
    // musí najít člověka bez ohledu na to, jaký měsíc/rok je zrovna vybraný.
    if ((!arrivalDateFilter || isSearching) && !hasProbationFilter) {
      return allArrivals
    }

    return allArrivals.filter((arrival) => {
      const variant = arrivalStatus(arrival)
      const relevantDate =
        variant === "actual" ? arrival.actualStart : arrival.plannedStart

      if (
        arrivalDateFilter &&
        !isSearching &&
        relevantDate?.slice(0, 7) !== arrivalDateFilter
      ) {
        return false
      }

      if (hasProbationFilter) {
        const tags = arrivalProbationTags(arrival)
        const presetMatch =
          probationPresets.length > 0 &&
          probationPresets.some((preset) => tags.includes(preset))
        const rangeMatch =
          isDayRangeActive(probationDayRange) &&
          matchesDayRange(
            getDaysRemaining(arrival.probationEnd),
            probationDayRange
          )

        if (!presetMatch && !rangeMatch) return false
      }

      return true
    })
  }, [
    allArrivals,
    arrivalDateFilter,
    isSearching,
    probationPresets,
    probationDayRange,
  ])

  const searchedArrivals = useMemo(
    () => filterRows(dateFilteredArrivals),
    [dateFilteredArrivals, filterRows]
  )

  const arrivalFacets = useMemo(
    () => ({
      // "all" rides along on every row so selecting it (or leaving nothing
      // selected) never restricts by status — see useFacetedFilter's rules.
      status: (arrival: Arrival) => [arrivalStatus(arrival), "all"],
      department: (arrival: Arrival) => [arrival.department],
      unitName: (arrival: Arrival) => [arrival.unitName],
      position: (arrival: Arrival) => [arrival.positionName],
      positionType: (arrival: Arrival) => [
        isManagerialPosition(arrival.positionName) ? "MANAGERIAL" : "REGULAR",
      ],
      supervisor: (arrival: Arrival) => [
        arrival.supervisorName?.trim() || FILTER_EMPTY_VALUE,
      ],
      mentor: (arrival: Arrival) => [
        arrival.mentorName?.trim() || FILTER_EMPTY_VALUE,
      ],
    }),
    []
  )

  const {
    filters: facetFilters,
    setFacetValues: setFacetFilter,
    clearAll: clearAllFacetFilters,
    filteredRows: facetedArrivals,
    availableValues,
  } = useFacetedFilter<Arrival, ArrivalFacetKey>(
    searchedArrivals,
    arrivalFacets
  )

  const handleStatusFilterChange = React.useCallback(
    (nextValues: string[]) => {
      const prevSet = new Set(facetFilters.status)
      const addedValue = nextValues.find((value) => !prevSet.has(value))

      if (addedValue === "all") {
        setFacetFilter("status", ["all"])
        return
      }

      setFacetFilter(
        "status",
        nextValues.filter((value) => value !== "all")
      )
    },
    [facetFilters.status, setFacetFilter]
  )

  const filteredPlanned = useMemo(
    () => facetedArrivals.filter((a) => arrivalStatus(a) === "planned"),
    [facetedArrivals]
  )

  const filteredActual = useMemo(
    () => facetedArrivals.filter((a) => arrivalStatus(a) === "actual"),
    [facetedArrivals]
  )

  const filteredCancelled = useMemo(
    () => facetedArrivals.filter((a) => arrivalStatus(a) === "cancelled"),
    [facetedArrivals]
  )

  const bulkPlannedRecords = useMemo(
    () =>
      toBulkSelectableRecords(filteredPlanned, "plannedStart", "plán. nástup"),
    [filteredPlanned]
  )
  const bulkActualRecords = useMemo(
    () =>
      toBulkSelectableRecords(filteredActual, "actualStart", "skut. nástup"),
    [filteredActual]
  )
  const bulkCancelledRecords = useMemo(
    () =>
      toBulkSelectableRecords(
        filteredCancelled,
        "plannedStart",
        "plán. nástup"
      ),
    [filteredCancelled]
  )

  const isAnyNonStatusFilterActive =
    searchQuery.trim() !== "" ||
    arrivalDateFilter !== "" ||
    probationPresets.length > 0 ||
    isDayRangeActive(probationDayRange) ||
    facetFilters.department.length > 0 ||
    facetFilters.unitName.length > 0 ||
    facetFilters.position.length > 0 ||
    facetFilters.positionType.length > 0 ||
    facetFilters.supervisor.length > 0 ||
    facetFilters.mentor.length > 0

  const isAnyFilterActive =
    isAnyNonStatusFilterActive || facetFilters.status.length > 0

  // With no explicit status chosen, an active filter still narrows which
  // tab(s) actually contain matches — so the page can jump straight there
  // (or show them combined) instead of silently sitting on an empty tab.
  const displayStatuses = useMemo(() => {
    if (facetFilters.status.length > 0) {
      return facetFilters.status.includes("all")
        ? (["planned", "actual", "cancelled"] as const)
        : (facetFilters.status as Array<"planned" | "actual" | "cancelled">)
    }

    if (!isAnyNonStatusFilterActive) return []

    const nonEmpty: Array<"planned" | "actual" | "cancelled"> = []
    if (filteredPlanned.length > 0) nonEmpty.push("planned")
    if (filteredActual.length > 0) nonEmpty.push("actual")
    if (filteredCancelled.length > 0) nonEmpty.push("cancelled")

    return nonEmpty
  }, [
    facetFilters.status,
    isAnyNonStatusFilterActive,
    filteredPlanned,
    filteredActual,
    filteredCancelled,
  ])

  const isCombinedStatusMode = displayStatuses.length >= 2

  const [activeTab, setActiveTab] = useState<
    "planned" | "actual" | "cancelled"
  >("planned")

  useEffect(() => {
    if (displayStatuses.length === 1) {
      setActiveTab(displayStatuses[0])
    }
  }, [displayStatuses])

  const departmentOptionsAll = useMemo(
    () => buildDistinctOptions(allArrivals.map((a) => a.department)),
    [allArrivals]
  )
  const departmentOptions = useMemo(
    () =>
      filterAvailableOptions(departmentOptionsAll, availableValues.department),
    [departmentOptionsAll, availableValues.department]
  )

  const unitOptionsAll = useMemo(
    () => buildDistinctOptions(allArrivals.map((a) => a.unitName)),
    [allArrivals]
  )
  const unitOptions = useMemo(
    () => filterAvailableOptions(unitOptionsAll, availableValues.unitName),
    [unitOptionsAll, availableValues.unitName]
  )

  const positionOptionsAll = useMemo(
    () => buildDistinctOptions(allArrivals.map((a) => a.positionName)),
    [allArrivals]
  )
  const positionOptions = useMemo(
    () => filterAvailableOptions(positionOptionsAll, availableValues.position),
    [positionOptionsAll, availableValues.position]
  )

  const positionTypeOptions = useMemo(
    () =>
      filterAvailableOptions(
        POSITION_TYPE_OPTIONS,
        availableValues.positionType
      ),
    [availableValues.positionType]
  )

  const supervisorOptionsAll = useMemo(
    () =>
      buildOptionsWithEmpty(
        allArrivals.map((a) => a.supervisorName),
        "Bez vedoucího"
      ),
    [allArrivals]
  )
  const supervisorOptions = useMemo(
    () =>
      filterAvailableOptions(supervisorOptionsAll, availableValues.supervisor),
    [supervisorOptionsAll, availableValues.supervisor]
  )

  const mentorOptionsAll = useMemo(
    () =>
      buildOptionsWithEmpty(
        allArrivals.map((a) => a.mentorName),
        "Bez mentora"
      ),
    [allArrivals]
  )
  const mentorOptions = useMemo(
    () => filterAvailableOptions(mentorOptionsAll, availableValues.mentor),
    [mentorOptionsAll, availableValues.mentor]
  )

  const statusOptions = useMemo(
    () => filterAvailableOptions(STATUS_OPTIONS, availableValues.status),
    [availableValues.status]
  )

  const plannedGrouped = useMemo(
    () => groupByYearAndMonth(filteredPlanned, "plannedStart"),
    [filteredPlanned]
  )
  const actualGrouped = useMemo(
    () => groupByYearAndMonth(filteredActual, "actualStart"),
    [filteredActual]
  )
  const cancelledGrouped = useMemo(
    () => groupByYearAndMonth(filteredCancelled, "plannedStart"),
    [filteredCancelled]
  )

  const plannedDidInitialExpandRef = React.useRef(false)
  const actualDidInitialExpandRef = React.useRef(false)
  const cancelledDidInitialExpandRef = React.useRef(false)
  const plannedPrevFilterActiveRef = React.useRef(isAnyFilterActive)
  const actualPrevFilterActiveRef = React.useRef(isAnyFilterActive)
  const cancelledPrevFilterActiveRef = React.useRef(isAnyFilterActive)

  useEffect(() => {
    const filterJustTurnedOff =
      !isAnyFilterActive && plannedPrevFilterActiveRef.current
    plannedPrevFilterActiveRef.current = isAnyFilterActive

    if (isAnyFilterActive) {
      const { years, months } = getAllYearsAndMonths(plannedGrouped)
      setExpandedPlannedYears(years)
      setExpandedPlannedMonths(months)
      return
    }

    if (
      !filterJustTurnedOff &&
      (plannedDidInitialExpandRef.current || !hasLoadedOnce)
    ) {
      return
    }

    plannedDidInitialExpandRef.current = true

    const { year, month } = getLatestYearAndMonth(
      filteredPlanned,
      "plannedStart"
    )
    setExpandedPlannedYears(year ? [year] : [])
    setExpandedPlannedMonths(month ? [month] : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filteredPlanned,
    plannedGrouped,
    isAnyFilterActive,
    hasLoadedOnce,
    setExpandedPlannedYears,
    setExpandedPlannedMonths,
  ])

  useEffect(() => {
    const filterJustTurnedOff =
      !isAnyFilterActive && actualPrevFilterActiveRef.current
    actualPrevFilterActiveRef.current = isAnyFilterActive

    if (isAnyFilterActive) {
      const { years, months } = getAllYearsAndMonths(actualGrouped)
      setExpandedActualYears(years)
      setExpandedActualMonths(months)
      return
    }

    if (
      !filterJustTurnedOff &&
      (actualDidInitialExpandRef.current || !hasLoadedOnce)
    ) {
      return
    }

    actualDidInitialExpandRef.current = true

    const { year, month } = getLatestYearAndMonth(filteredActual, "actualStart")
    setExpandedActualYears(year ? [year] : [])
    setExpandedActualMonths(month ? [month] : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filteredActual,
    actualGrouped,
    isAnyFilterActive,
    hasLoadedOnce,
    setExpandedActualYears,
    setExpandedActualMonths,
  ])

  useEffect(() => {
    const filterJustTurnedOff =
      !isAnyFilterActive && cancelledPrevFilterActiveRef.current
    cancelledPrevFilterActiveRef.current = isAnyFilterActive

    if (isAnyFilterActive) {
      const { years, months } = getAllYearsAndMonths(cancelledGrouped)
      setExpandedCancelledYears(years)
      setExpandedCancelledMonths(months)
      return
    }

    if (
      !filterJustTurnedOff &&
      (cancelledDidInitialExpandRef.current || !hasLoadedOnce)
    ) {
      return
    }

    cancelledDidInitialExpandRef.current = true

    const { year, month } = getLatestYearAndMonth(
      filteredCancelled,
      "plannedStart"
    )
    setExpandedCancelledYears(year ? [year] : [])
    setExpandedCancelledMonths(month ? [month] : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filteredCancelled,
    cancelledGrouped,
    isAnyFilterActive,
    hasLoadedOnce,
    setExpandedCancelledYears,
    setExpandedCancelledMonths,
  ])

  const appliedHighlightRef = React.useRef<string | null>(null)
  const previousHighlightIdRef = React.useRef<string | null>(null)
  const selfClearedHighlightRef = React.useRef(false)

  useEffect(() => {
    const previous = previousHighlightIdRef.current
    previousHighlightIdRef.current = qpHighlightId

    if (!previous || qpHighlightId) return

    // Zmizení "?highlight=" z URL může způsobit i naše vlastní
    // router.replace() hned po úspěšném zvýraznění záznamu (viz níže) -
    // v tom případě se zvýraznění nemá rušit, jen se spotřebuje příznak.
    if (selfClearedHighlightRef.current) {
      selfClearedHighlightRef.current = false
      return
    }

    if (!isAnyFilterActive) {
      if (highlightedArrivalVariant === "planned") {
        const { year, month } = getLatestYearAndMonth(planned, "plannedStart")
        setExpandedPlannedYears(year ? [year] : [])
        setExpandedPlannedMonths(month ? [month] : [])
      } else if (highlightedArrivalVariant === "actual") {
        const { year, month } = getLatestYearAndMonth(actual, "actualStart")
        setExpandedActualYears(year ? [year] : [])
        setExpandedActualMonths(month ? [month] : [])
      } else if (highlightedArrivalVariant === "cancelled") {
        const { year, month } = getLatestYearAndMonth(cancelled, "plannedStart")
        setExpandedCancelledYears(year ? [year] : [])
        setExpandedCancelledMonths(month ? [month] : [])
      }
    }

    appliedHighlightRef.current = null
    setHighlightedArrivalId(null)
    setHighlightedArrivalVariant(null)
  }, [
    qpHighlightId,
    isAnyFilterActive,
    highlightedArrivalVariant,
    planned,
    actual,
    cancelled,
    setExpandedPlannedYears,
    setExpandedPlannedMonths,
    setExpandedActualYears,
    setExpandedActualMonths,
    setExpandedCancelledYears,
    setExpandedCancelledMonths,
  ])

  useEffect(() => {
    if (!qpHighlightId) return

    const hasLocalFilters =
      searchQuery.trim() !== "" ||
      arrivalDateFilter !== "" ||
      probationPresets.length > 0 ||
      isDayRangeActive(probationDayRange) ||
      facetFilters.department.length > 0 ||
      facetFilters.unitName.length > 0 ||
      facetFilters.position.length > 0 ||
      facetFilters.positionType.length > 0 ||
      facetFilters.supervisor.length > 0 ||
      facetFilters.mentor.length > 0 ||
      facetFilters.status.length > 0

    if (hasLocalFilters) {
      router.replace("/nastupy")
    }
  }, [
    qpHighlightId,
    searchQuery,
    arrivalDateFilter,
    probationPresets,
    probationDayRange,
    facetFilters,
    router,
  ])

  const expandOnlyArrivalMonth = React.useCallback(
    (variant: "planned" | "actual" | "cancelled", arrival: Arrival) => {
      const dateField = variant === "actual" ? "actualStart" : "plannedStart"
      const dateStr = arrival[dateField] || arrival.plannedStart
      if (!dateStr) return

      const year = dateStr.slice(0, 4)
      const month = dateStr.slice(0, 7)

      if (variant === "planned") {
        setExpandedPlannedYears([year])
        setExpandedPlannedMonths([month])
      } else if (variant === "actual") {
        setExpandedActualYears([year])
        setExpandedActualMonths([month])
      } else {
        setExpandedCancelledYears([year])
        setExpandedCancelledMonths([month])
      }
    },
    [
      setExpandedPlannedYears,
      setExpandedPlannedMonths,
      setExpandedActualYears,
      setExpandedActualMonths,
      setExpandedCancelledYears,
      setExpandedCancelledMonths,
    ]
  )

  useEffect(() => {
    if (!qpHighlightId) return
    if (appliedHighlightRef.current === qpHighlightId) return

    const id = Number(qpHighlightId)
    const arrival = allArrivals.find((a) => a.id === id)
    if (!arrival) return

    appliedHighlightRef.current = qpHighlightId
    selfClearedHighlightRef.current = true

    setSearchQuery("")
    clearAllFacetFilters()
    setArrivalDateFilter("")
    setProbationPresets([])
    setProbationDayRange(EMPTY_DAY_RANGE)

    const variant = qpHighlightStatus ?? arrivalStatus(arrival)
    setActiveTab(variant)
    expandOnlyArrivalMonth(variant, arrival)

    setHighlightedArrivalVariant(variant)
    setHighlightedArrivalId(id)

    const params = new URLSearchParams(sp.toString())
    params.delete("highlight")
    params.delete("status")
    const queryString = params.toString()
    router.replace(queryString ? `/nastupy?${queryString}` : "/nastupy")
  }, [
    qpHighlightId,
    qpHighlightStatus,
    allArrivals,
    expandOnlyArrivalMonth,
    clearAllFacetFilters,
    setSearchQuery,
    setArrivalDateFilter,
    sp,
    router,
  ])

  useEffect(() => {
    if (!highlightedArrivalId) return

    let cancelled = false
    let attempts = 0
    const targetId = `arrival-row-${highlightedArrivalId}`

    const tryScroll = () => {
      if (cancelled) return

      const el = document.getElementById(targetId)
      if (el) {
        if (lenis) {
          const offset = Math.max(
            0,
            window.innerHeight / 2 - el.getBoundingClientRect().height / 2
          )
          lenis.scrollTo(el, { offset: -offset, duration: 1.2 })
        } else {
          el.scrollIntoView({ behavior: "smooth", block: "center" })
        }
        return
      }

      if (highlightedArrivalVariant) {
        setActiveTab(highlightedArrivalVariant)
        const arrival = allArrivals.find((a) => a.id === highlightedArrivalId)
        if (arrival) expandOnlyArrivalMonth(highlightedArrivalVariant, arrival)
      }

      attempts += 1
      if (attempts < 40) {
        setTimeout(() => requestAnimationFrame(tryScroll), 50)
      }
    }

    const initial = setTimeout(() => requestAnimationFrame(tryScroll), 50)

    return () => {
      cancelled = true
      clearTimeout(initial)
    }
  }, [
    highlightedArrivalId,
    isCombinedStatusMode,
    activeTab,
    highlightedArrivalVariant,
    allArrivals,
    expandOnlyArrivalMonth,
    lenis,
  ])

  const clearArrivalRing = React.useCallback(
    () => setHighlightedArrivalId(null),
    []
  )
  useDismissableHighlight(highlightedArrivalId, clearArrivalRing)

  const togglePlannedYear = (year: string) => {
    setExpandedPlannedYears((prev) =>
      prev.includes(year) ? prev.filter((y) => y !== year) : [...prev, year]
    )
  }
  const togglePlannedMonth = (month: string) => {
    setExpandedPlannedMonths((prev) =>
      prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month]
    )
  }

  const toggleActualYear = (year: string) => {
    setExpandedActualYears((prev) =>
      prev.includes(year) ? prev.filter((y) => y !== year) : [...prev, year]
    )
  }
  const toggleActualMonth = (month: string) => {
    setExpandedActualMonths((prev) =>
      prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month]
    )
  }

  const toggleCancelledYear = (year: string) => {
    setExpandedCancelledYears((prev) =>
      prev.includes(year) ? prev.filter((y) => y !== year) : [...prev, year]
    )
  }
  const toggleCancelledMonth = (month: string) => {
    setExpandedCancelledMonths((prev) =>
      prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month]
    )
  }

  async function openStartDialogFromPlanned(row: Arrival) {
    setActiveRow(row)
    setActualStartInput(row.plannedStart.slice(0, 10))
    setOpenStart(true)
  }

  async function confirmStartWithInput(confirmLockChecklist?: boolean) {
    if (!activeRow || !actualStartInput) return

    const row = activeRow

    try {
      const extensions = row.probationExtensions ?? []
      const hasExtensionCalculation = extensions.length > 0

      const nextProbationEnd = computeProbationEndForStart(
        row,
        actualStartInput
      )

      const payload: {
        actualStart: string
        status: "COMPLETED"
        probationEnd?: string
        hasCustomDates: boolean
        probationExtensions: ProbationExtension[]
        probationExtensionSummary?: string | null
        confirmLockChecklist?: boolean
      } = {
        actualStart: actualStartInput,
        status: "COMPLETED",
        hasCustomDates: Boolean(row.hasCustomDates || hasExtensionCalculation),
        probationExtensions: extensions,
        probationExtensionSummary: hasExtensionCalculation
          ? (row.probationExtensionSummary ?? null)
          : null,
      }

      if (nextProbationEnd) {
        payload.probationEnd = nextProbationEnd
      }

      if (confirmLockChecklist !== undefined) {
        payload.confirmLockChecklist = confirmLockChecklist
      }

      const res = await fetch(`/api/nastupy/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Potvrzení se nezdařilo")
      }

      if (
        json?.status === "confirm_required" &&
        json?.confirmKind === "lock_documents_on_actual"
      ) {
        setLockDocumentsDialog({
          open: true,
          message: json.message ?? "Chcete nástupní dokumenty zamknout?",
          loading: false,
          onConfirm: async (lock) => {
            setLockDocumentsDialog((prev) => ({ ...prev, loading: true }))
            await confirmStartWithInput(lock)
            setLockDocumentsDialog({
              open: false,
              message: "",
              loading: false,
              onConfirm: null,
            })
          },
        })
        return
      }

      const name = `${row.name} ${row.surname}`

      setOpenStart(false)
      setActiveRow(null)
      setActualStartInput("")

      showSuccess(
        "Nástup potvrzen",
        `Skutečný nástup pro ${name} byl zaznamenán.`
      )

      await reload()
    } catch (error) {
      showError(
        "Chyba při potvrzování",
        error instanceof Error ? error.message : "Potvrzení se nezdařilo"
      )
    }
  }

  async function handleRevert(confirmUnlockChecklist?: boolean) {
    const arrival = revertDialog.arrival
    if (!arrival) return

    setRevertDialog((prev) => ({ ...prev, loading: true }))

    try {
      const response = await fetch(`/api/nastupy/${arrival.id}/revert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          confirmUnlockChecklist !== undefined ? { confirmUnlockChecklist } : {}
        ),
      })

      const json = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(json?.message ?? "Vrácení se nezdařilo")
      }

      if (
        json?.status === "confirm_required" &&
        json?.confirmKind === "unlock_documents_on_revert"
      ) {
        setRevertDialog((prev) => ({ ...prev, loading: false }))
        setLockDocumentsDialog({
          open: true,
          message: json.message ?? "Chcete nástupní dokumenty odemknout?",
          loading: false,
          onConfirm: async (unlock) => {
            setLockDocumentsDialog((prev) => ({ ...prev, loading: true }))
            await handleRevert(unlock)
            setLockDocumentsDialog({
              open: false,
              message: "",
              loading: false,
              onConfirm: null,
            })
          },
        })
        return
      }

      setRevertDialog({ open: false, arrival: null, loading: false })
      showSuccess(
        "Nástup vrácen",
        `Záznam "${arrival.name} ${arrival.surname}" byl vrácen do plánovaných.`
      )
      if (json?.managerNotifyPrompt) {
        setManagerNotifyPrompt(json.managerNotifyPrompt)
      }
      await reload()
    } catch (error) {
      console.error("Error reverting arrival:", error)
      showError(
        "Chyba při vracení",
        error instanceof Error ? error.message : "Vrácení se nezdařilo"
      )
      setRevertDialog((prev) => ({ ...prev, loading: false }))
    }
  }

  async function handleAssignCompanyData(data: {
    userEmail: string | null
    userName: string | null
  }) {
    const arrival = assignCompanyDataDialog.arrival
    if (!arrival) return

    setAssignCompanyDataSaving(true)

    try {
      const response = await fetch(`/api/nastupy/${arrival.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => null)
        throw new Error(errorData?.message ?? "Uložení se nezdařilo")
      }

      setAssignCompanyDataDialog({ open: false, arrival: null })
      showSuccess(
        "Firemní účty propojeny",
        `Údaje pro "${arrival.name} ${arrival.surname}" byly uloženy.`
      )
      await reload()
    } catch (error) {
      console.error("Error assigning company data:", error)
      showError(
        "Chyba při ukládání",
        error instanceof Error ? error.message : "Uložení se nezdařilo"
      )
    } finally {
      setAssignCompanyDataSaving(false)
    }
  }

  async function handleCancel() {
    const arrival = cancelDialog.arrival
    const reason = cancelDialog.reason.trim()

    if (!arrival) return
    if (!reason) {
      showError("Chybějící údaj", "Vyplňte prosím důvod zrušení.")
      return
    }

    setCancelDialog((prev) => ({ ...prev, loading: true }))

    try {
      const response = await fetch(`/api/nastupy/${arrival.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      })

      const responseJson = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(responseJson?.message ?? "Zrušení se nezdařilo")
      }

      setCancelDialog({
        open: false,
        arrival: null,
        loading: false,
        reason: "",
      })
      showSuccess(
        "Nástup zrušen",
        `Záznam "${arrival.name} ${arrival.surname}" byl přesunut do neuskutečněných.`
      )
      if (responseJson?.managerNotifyPrompt) {
        setManagerNotifyPrompt(responseJson.managerNotifyPrompt)
      }
      await reload()
    } catch (error) {
      console.error("Error cancelling arrival:", error)
      showError(
        "Chyba při rušení",
        error instanceof Error ? error.message : "Zrušení se nezdařilo"
      )
      setCancelDialog((prev) => ({ ...prev, loading: false }))
    }
  }

  async function handleRestoreCancelled() {
    const arrival = restoreCancelledDialog.arrival

    if (!arrival) return

    setRestoreCancelledDialog((prev) => ({ ...prev, loading: true }))

    try {
      const response = await fetch(
        `/api/nastupy/${arrival.id}/restore-cancelled`,
        {
          method: "POST",
        }
      )

      const json = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(json?.message ?? "Obnovení se nezdařilo")
      }

      setRestoreCancelledDialog({
        open: false,
        arrival: null,
        loading: false,
        targetType: null,
      })

      const wasActual = Boolean(arrival.actualStart)
      showSuccess(
        "Nástup obnoven",
        `Záznam "${arrival.name} ${arrival.surname}" byl obnoven do ${wasActual ? "skutečných" : "plánovaných"}.`
      )
      if (json?.managerNotifyPrompt) {
        setManagerNotifyPrompt(json.managerNotifyPrompt)
      }
      await reload()
    } catch (error) {
      console.error("Error restoring cancelled arrival:", error)
      showError(
        "Chyba při obnovování",
        error instanceof Error ? error.message : "Obnovení se nezdařilo"
      )
      setRestoreCancelledDialog((prev) => ({ ...prev, loading: false }))
    }
  }

  function askLockDocuments(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      setLockDocumentsDialog({
        open: true,
        message,
        loading: false,
        onConfirm: async (lock) => {
          setLockDocumentsDialog({
            open: false,
            message: "",
            loading: false,
            onConfirm: null,
          })
          resolve(lock)
        },
      })
    })
  }

  async function handleBulkStartArrivals(rows: Arrival[]) {
    if (isReadonly || rows.length === 0) return

    const confirmLockChecklist = await askLockDocuments(
      "U vybraných nástupů, u kterých ještě nejsou nástupní dokumenty kompletně hotové, chcete po potvrzení dokumenty zamknout? Po uzamčení se k formulářům/dotazníkům mimo aplikaci už nikdo nedostane, ale je to doporučené."
    )

    setBulkPlannedLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const start = row.plannedStart.slice(0, 10)
        const extensions = row.probationExtensions ?? []
        const hasExtensionCalculation = extensions.length > 0
        const nextProbationEnd = computeProbationEndForStart(row, start)

        const payload: {
          actualStart: string
          status: "COMPLETED"
          probationEnd?: string
          hasCustomDates: boolean
          probationExtensions: ProbationExtension[]
          probationExtensionSummary?: string | null
          confirmLockChecklist: boolean
        } = {
          actualStart: start,
          status: "COMPLETED",
          hasCustomDates: Boolean(
            row.hasCustomDates || hasExtensionCalculation
          ),
          probationExtensions: extensions,
          probationExtensionSummary: hasExtensionCalculation
            ? (row.probationExtensionSummary ?? null)
            : null,
          confirmLockChecklist,
        }
        if (nextProbationEnd) payload.probationEnd = nextProbationEnd

        const res = await fetch(`/api/nastupy/${row.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })

        if (!res.ok) throw new Error()
      } catch {
        failed.push(`${row.name} ${row.surname}`)
      }
    }

    setBulkPlannedLoading(false)
    setBulkPlannedSelected([])

    if (failed.length === 0) {
      setBulkPlannedOpen(false)
      showSuccess(
        "Nástupy potvrzeny",
        `Potvrzeno jako skutečný nástup ke dni plánovaného nástupu: ${rows.length}.`
      )
    } else {
      showError("Některé nástupy se nepodařilo potvrdit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkCancelArrivals(rows: Arrival[], reason: string) {
    if (isReadonly || rows.length === 0) return
    if (!reason.trim()) {
      showError("Chybějící údaj", "Vyplňte prosím důvod zrušení.")
      return
    }

    setBulkPlannedLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const res = await fetch(`/api/nastupy/${row.id}/cancel`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: reason.trim() }),
        })

        if (!res.ok) throw new Error()
      } catch {
        failed.push(`${row.name} ${row.surname}`)
      }
    }

    setBulkPlannedLoading(false)
    setBulkPlannedSelected([])

    if (failed.length === 0) {
      setBulkPlannedOpen(false)
      setBulkPlannedReason("")
      showSuccess(
        "Nástupy označeny jako neuskutečněné",
        `Označeno: ${rows.length}.`
      )
    } else {
      showError("Některé nástupy se nepodařilo označit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkRevertArrivals(rows: Arrival[]) {
    if (isReadonly || rows.length === 0) return

    setBulkActualLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const res = await fetch(`/api/nastupy/${row.id}/revert`, {
          method: "POST",
        })

        if (!res.ok) throw new Error()
      } catch {
        failed.push(`${row.name} ${row.surname}`)
      }
    }

    setBulkActualLoading(false)
    setBulkActualSelected([])

    if (failed.length === 0) {
      setBulkActualOpen(false)
      showSuccess("Nástupy vráceny", `Vráceno do plánovaných: ${rows.length}.`)
    } else {
      showError("Některé nástupy se nepodařilo vrátit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkCancelActualArrivals(
    rows: Arrival[],
    reason: string
  ) {
    if (isReadonly || rows.length === 0) return
    if (!reason.trim()) {
      showError("Chybějící údaj", "Vyplňte prosím důvod zrušení.")
      return
    }

    setBulkActualLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const res = await fetch(`/api/nastupy/${row.id}/cancel`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: reason.trim() }),
        })

        if (!res.ok) throw new Error()
      } catch {
        failed.push(`${row.name} ${row.surname}`)
      }
    }

    setBulkActualLoading(false)
    setBulkActualSelected([])

    if (failed.length === 0) {
      setBulkActualOpen(false)
      setBulkActualReason("")
      showSuccess(
        "Nástupy označeny jako neuskutečněné",
        `Označeno: ${rows.length}.`
      )
    } else {
      showError("Některé nástupy se nepodařilo označit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkRestoreArrivals(rows: Arrival[]) {
    if (isReadonly || rows.length === 0) return

    setBulkCancelledLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const res = await fetch(`/api/nastupy/${row.id}/restore-cancelled`, {
          method: "POST",
        })

        if (!res.ok) throw new Error()
      } catch {
        failed.push(`${row.name} ${row.surname}`)
      }
    }

    setBulkCancelledLoading(false)
    setBulkCancelledSelected([])

    if (failed.length === 0) {
      setBulkCancelledOpen(false)
      showSuccess("Nástupy obnoveny", `Obnoveno: ${rows.length}.`)
    } else {
      showError("Některé nástupy se nepodařilo obnovit", failed.join(", "))
    }

    await reload()
  }

  async function handleEdit(arrival: Arrival, context: "planned" | "actual") {
    try {
      const response = await fetch(`/api/nastupy/${arrival.id}`, {
        cache: "no-store",
      })
      if (!response.ok) throw new Error("Nepodařilo se načíst data záznamu")

      const json = await response.json()
      const currentData = json?.data as Arrival
      if (!currentData) throw new Error("Nepodařilo se načíst data záznamu")

      setEditData({
        id: arrival.id,
        initial: arrivalToInitial(currentData),
        context,
      })
      setOpenEdit(true)
    } catch (error) {
      console.error("Error loading edit data:", error)
      showError("Chyba při načítání", "Nepodařilo se načíst data pro editaci")
    }
  }

  async function handleDelete() {
    const arrival = deleteDialog.arrival
    if (!arrival) return

    setDeleteDialog((prev) => ({ ...prev, loading: true }))

    try {
      const response = await fetch(`/api/nastupy/${arrival.id}`, {
        method: "DELETE",
      })

      const responseJson = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(responseJson?.message ?? "Smazání se nezdařilo")
      }

      setDeleteDialog({
        open: false,
        arrival: null,
        relatedChanges: [],
        loading: false,
      })
      showSuccess(
        "Záznam smazán",
        `Záznam "${arrival.name} ${arrival.surname}" byl úspěšně smazán`
      )
      if (responseJson?.managerNotifyPrompt) {
        setManagerNotifyPrompt(responseJson.managerNotifyPrompt)
      }

      window.dispatchEvent(new CustomEvent("onboarding:deleted"))
      await reload()
    } catch (error) {
      console.error("Error deleting arrival:", error)
      showError(
        "Chyba při mazání",
        error instanceof Error ? error.message : "Smazání se nezdařilo"
      )
      setDeleteDialog((prev) => ({ ...prev, loading: false }))
    }
  }

  const ArrivalTableRow = ({
    arrival,
    variant,
  }: {
    arrival: Arrival
    variant: "planned" | "actual" | "cancelled"
  }) => {
    const startLabelDate =
      variant === "planned"
        ? arrival.plannedStart
        : arrival.actualStart || arrival.plannedStart

    const showStartTime =
      Boolean(arrival.startTime) && arrival.startTime!.trim() !== ""

    const hasProbation =
      Boolean(arrival.probationEnd) &&
      Boolean(variant === "actual" ? startLabelDate : arrival.plannedStart)

    const fullName = [
      arrival.titleBefore,
      arrival.name,
      arrival.surname,
      arrival.titleAfter,
    ]
      .filter(Boolean)
      .join(" ")

    const relatedChanges = arrival.personalNumber?.trim()
      ? (employeeChangesByPersonalNumber.get(arrival.personalNumber.trim()) ??
        [])
      : []

    const isHighlighted = arrival.id === highlightedArrivalId

    if (variant === "cancelled") {
      return (
        <TableRow
          id={`arrival-row-${arrival.id}`}
          className={
            isHighlighted
              ? "border-y-2 border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/30"
              : undefined
          }
        >
          <TableCell
            className={`sticky left-0 z-10 w-[220px] min-w-[220px] border-r ${
              isHighlighted
                ? "bg-amber-50 dark:bg-amber-950/30"
                : "bg-background"
            }`}
          >
            <div className="flex items-start gap-2">
              <User className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <div className="truncate py-0.5 text-sm font-medium leading-normal">
                  {fullName}
                </div>
                {arrival.personalNumber && (
                  <div className="font-mono text-xs text-muted-foreground">
                    #{arrival.personalNumber}
                  </div>
                )}
              </div>
            </div>
          </TableCell>

          <TableCell className="w-[220px] min-w-[220px]">
            <div className="flex flex-col">
              <span className="truncate text-sm font-medium">
                {arrival.positionName}
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                {arrival.positionNum}
              </span>
            </div>
          </TableCell>

          <TableCell className="w-[220px] min-w-[220px]">
            <div className="flex flex-col">
              <span className="truncate text-sm font-medium">
                {arrival.department}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {arrival.unitName}
              </span>
            </div>
          </TableCell>

          <TableCell className="w-[200px] min-w-[200px]">
            <span className="text-sm italic text-muted-foreground">
              {arrival.cancelReason || "–"}
            </span>
          </TableCell>

          <TableCell className="w-[160px] min-w-[160px] whitespace-nowrap">
            {arrival.cancelledAt && (
              <div className="flex flex-col">
                <span className="text-sm">
                  {format(new Date(arrival.cancelledAt), "d.M.yyyy")}
                </span>
                {arrival.cancelledBy && (
                  <span
                    className="truncate text-xs text-muted-foreground"
                    title={arrival.cancelledBy}
                  >
                    {arrival.cancelledBy}
                  </span>
                )}
              </div>
            )}
          </TableCell>

          <TableCell className="w-[220px] min-w-[220px] whitespace-nowrap">
            <div className="flex items-center gap-1">
              <Mail className="size-4 text-muted-foreground" />
              <span className="truncate text-sm">{arrival.email}</span>
            </div>
          </TableCell>

          <TableCell className="w-[280px] min-w-[280px] whitespace-nowrap text-right">
            <div className="flex justify-end gap-1">
              <EmployeeChangeInfoButton
                changes={relatedChanges}
                employeeName={fullName}
              />

              <LinkedRecordInfoButton
                employeeName={fullName}
                offboarding={arrival.linkedOffboarding}
                sourceCancelled
              />

              <HistoryDialog
                id={arrival.id}
                kind="onboarding"
                trigger={
                  <Button
                    size="sm"
                    variant="outline"
                    title="Historie změn"
                    className="inline-flex items-center justify-center gap-1"
                  >
                    <HistoryIcon className="size-4" />
                    <span className="sr-only">Historie</span>
                  </Button>
                }
              />

              {!isReadonly && (
                <ManagerSendNoticeDialog
                  kind="ONBOARDING"
                  recordId={arrival.id}
                  employeeName={fullName}
                  hasManager={Boolean(arrival.supervisorEmail)}
                />
              )}

              {!isReadonly && (
                <Button
                  size="sm"
                  variant="default"
                  onClick={() =>
                    setRestoreCancelledDialog({
                      open: true,
                      arrival,
                      loading: false,
                      targetType: arrival.actualStart ? "actual" : "planned",
                    })
                  }
                  className="inline-flex items-center justify-center gap-1 whitespace-nowrap bg-green-600 text-white hover:bg-green-700"
                >
                  <RotateCcw className="size-4" />
                  <span className="hidden sm:inline">
                    Vrátit do{" "}
                    {arrival.actualStart ? "skutečných" : "plánovaných"}
                  </span>
                </Button>
              )}

              {!isReadonly && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDeleteDialog({
                      open: true,
                      arrival,
                      relatedChanges,
                      loading: false,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950 dark:hover:text-red-300"
                >
                  <Trash2 className="size-4" />
                  <span className="sr-only">Smazat</span>
                </Button>
              )}
            </div>
          </TableCell>
        </TableRow>
      )
    }

    return (
      <TableRow
        id={`arrival-row-${arrival.id}`}
        className={
          isHighlighted
            ? "border-y-2 border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/30"
            : undefined
        }
      >
        <TableCell
          className={`sticky left-0 z-10 w-[220px] min-w-[220px] border-r ${
            isHighlighted ? "bg-amber-50 dark:bg-amber-950/30" : "bg-background"
          }`}
        >
          <div className="flex items-start gap-2">
            <User className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <div className="truncate py-0.5 text-sm font-medium leading-normal">
                {fullName}
              </div>
              {arrival.personalNumber && (
                <div className="font-mono text-xs text-muted-foreground">
                  #{arrival.personalNumber}
                </div>
              )}
            </div>
          </div>
        </TableCell>

        <TableCell className="w-[220px] min-w-[220px]">
          <div className="flex flex-col">
            <span
              className="truncate text-sm font-medium"
              title={arrival.positionName}
            >
              {arrival.positionName}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {arrival.positionNum}
            </span>
          </div>
        </TableCell>

        <TableCell className="w-[220px] min-w-[220px]">
          <div className="flex flex-col">
            <span
              className="truncate text-sm font-medium"
              title={arrival.department}
            >
              {arrival.department}
            </span>
            <span
              className="truncate text-xs text-muted-foreground"
              title={arrival.unitName}
            >
              {arrival.unitName}
            </span>
          </div>
        </TableCell>

        <TableCell className="w-[180px] min-w-[180px]">
          <PersonSnapshotCard
            icon={UserCheck}
            iconClassName="text-blue-600 dark:text-blue-400"
            size="sm"
            name={arrival.supervisorName}
            email={arrival.supervisorEmail}
            position={arrival.supervisorPosition}
            department={arrival.supervisorDepartment}
            unitName={arrival.supervisorUnitName}
            footer={
              arrival.supervisorEmail ? (
                <ManagerNoticeStatusRow
                  sentAt={arrival.managerNoticeSentAt}
                  sentBy={arrival.managerNoticeSentBy}
                />
              ) : undefined
            }
          />
        </TableCell>

        <TableCell className="w-[180px] min-w-[180px]">
          <PersonSnapshotCard
            icon={Users}
            iconClassName="text-purple-600 dark:text-purple-400"
            size="sm"
            name={arrival.mentorName}
            email={arrival.mentorEmail}
            position={arrival.mentorPosition}
            department={arrival.mentorDepartment}
            unitName={arrival.mentorUnitName}
          />
        </TableCell>

        <TableCell className="w-[160px] min-w-[160px] whitespace-nowrap">
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-muted-foreground" />
            <div className="flex flex-col">
              <span className="text-sm">
                {format(new Date(startLabelDate), "d.M.yyyy")}
              </span>
              {showStartTime && (
                <span className="font-mono text-xs text-muted-foreground">
                  {arrival.startTime}
                </span>
              )}
            </div>
          </div>
        </TableCell>

        <TableCell className="w-[250px] min-w-[250px]">
          {hasProbation ? (
            <div className="space-y-1.5">
              <ProbationProgressBar
                startDate={
                  variant === "planned"
                    ? arrival.plannedStart
                    : (arrival.actualStart as string)
                }
                probationEndDate={arrival.probationEnd as string}
                variant={variant === "planned" ? "planned" : "actual"}
                size="sm"
                label=""
                frozenAt={
                  arrival.linkedOffboarding?.probationShouldBeStopped
                    ? arrival.linkedOffboarding.exitDate
                    : null
                }
              />
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-foreground">
                  Konec {formatOptionalDate(arrival.probationEnd)}
                </div>
              </div>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">–</span>
          )}
        </TableCell>

        <TableCell className="w-[220px] min-w-[220px] whitespace-nowrap">
          <div className="flex items-center gap-1">
            <Mail className="size-4 text-muted-foreground" />
            <span className="truncate text-sm" title={arrival.email}>
              {arrival.email}
            </span>
          </div>
        </TableCell>

        <TableCell className="w-[190px] min-w-[190px]">
          <DocumentsStatusCell
            summary={arrival.documentsSummary}
            medicalExamRequestSentAt={arrival.medicalExamRequestSentAt}
            onboardingInfoSentAt={arrival.onboardingInfoSentAt}
          />
        </TableCell>

        <TableCell className="w-[300px] min-w-[300px] whitespace-nowrap text-right">
          <div className="flex justify-end gap-1">
            <EmployeeChangeInfoButton
              changes={relatedChanges}
              employeeName={fullName}
            />

            <LinkedRecordInfoButton
              employeeName={fullName}
              offboarding={arrival.linkedOffboarding}
            />

            {!isReadonly && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleEdit(arrival, variant)}
                title="Upravit záznam"
                className="inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Edit className="size-4" />
                <span className="hidden sm:inline">Upravit</span>
              </Button>
            )}

            {!isReadonly &&
              (variant === "planned" ? (
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => openStartDialogFromPlanned(arrival)}
                  title="Potvrdit skutečný nástup"
                  className="inline-flex items-center justify-center gap-1 whitespace-nowrap bg-green-600 text-white hover:bg-green-700"
                >
                  <Check className="size-4" />
                  <span className="hidden sm:inline">Nastoupil</span>
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setRevertDialog({
                      open: true,
                      arrival,
                      loading: false,
                    })
                  }
                  title="Vrátit zpět do plánovaných"
                  className="inline-flex items-center justify-center gap-1 whitespace-nowrap text-blue-600 hover:bg-blue-50 hover:text-blue-700 dark:text-blue-400 dark:hover:bg-blue-950 dark:hover:text-blue-300"
                >
                  <RotateCcw className="size-4" />
                  <span className="hidden sm:inline">
                    Vrátit do plánovaných
                  </span>
                </Button>
              ))}

            {!isReadonly && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setCancelDialog({
                    open: true,
                    arrival,
                    loading: false,
                    reason: "",
                  })
                }
                title="Zaměstnanec nenastoupil"
                className="inline-flex items-center justify-center gap-1 text-orange-600 hover:bg-orange-50 hover:text-orange-700 dark:text-orange-400 dark:hover:bg-orange-950 dark:hover:text-orange-300"
              >
                <XCircle className="size-4" />
                <span className="hidden sm:inline">Nenastoupil</span>
              </Button>
            )}

            {!isReadonly && (
              <EmployeeDocumentsDialog
                onboardingId={arrival.id}
                email={arrival.email}
                employeeName={fullName}
                positionName={arrival.positionName}
                department={arrival.department}
                unitName={arrival.unitName}
                startDate={arrival.actualStart ?? arrival.plannedStart}
                supervisorName={arrival.supervisorName}
                supervisorEmail={arrival.supervisorEmail}
                probationEvaluationSentAt={
                  arrival.probationEvaluationSentAt ?? null
                }
                probationEvaluationSentBy={
                  arrival.probationEvaluationSentBy ?? null
                }
                onSent={() => {
                  showSuccess(
                    "E-mail odeslán",
                    "Odkazy na vybrané dokumenty byly odeslány zaměstnanci."
                  )
                  void reload()
                }}
                onDocumentsChanged={() => void reload()}
                readOnly={isReadonly}
                documentsReadinessStatus={arrival.documentsReadinessStatus}
              />
            )}

            <HistoryDialog
              id={arrival.id}
              kind="onboarding"
              trigger={
                <Button
                  size="sm"
                  variant="outline"
                  title="Historie změn"
                  className="inline-flex items-center justify-center gap-1"
                >
                  <HistoryIcon className="size-4" />
                  <span className="sr-only">Historie</span>
                </Button>
              }
            />

            {!isReadonly && (
              <ManagerSendNoticeDialog
                kind="ONBOARDING"
                recordId={arrival.id}
                employeeName={fullName}
                hasManager={Boolean(arrival.supervisorEmail)}
              />
            )}

            {!isReadonly && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setAssignCompanyDataDialog({ open: true, arrival })
                }
                title="Propojit firemní účty (EOS)"
                className="inline-flex items-center justify-center gap-1"
              >
                <ArrowLeftRight className="size-4" />
                <span className="sr-only">Propojit účty</span>
              </Button>
            )}

            {!isReadonly && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setDeleteDialog({
                    open: true,
                    arrival,
                    relatedChanges,
                    loading: false,
                  })
                }
                title="Smazat záznam"
                className="inline-flex items-center justify-center gap-1 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950 dark:hover:text-red-300"
              >
                <Trash2 className="size-4" />
                <span className="sr-only">Smazat</span>
              </Button>
            )}
          </div>
        </TableCell>
      </TableRow>
    )
  }

  const plannedSectionContent = (
    <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {!isReadonly && (
            <Dialog
              open={openNewPlanned}
              onOpenChange={(open) => {
                setOpenNewPlanned(open)
                if (open && positions.length === 0) {
                  void loadPositions()
                }
              }}
            >
              <DialogTrigger asChild>
                <Button className="inline-flex w-full items-center justify-center gap-2 bg-[#00847C] text-white hover:bg-[#0B6D73] sm:w-auto">
                  Přidat plánovaný nástup
                </Button>
              </DialogTrigger>

              <DialogContent
                className="flex max-h-[90vh] max-w-5xl flex-col gap-0 overflow-hidden p-0"
                onInteractOutside={(event) => event.preventDefault()}
              >
                <DialogTitle className="shrink-0 border-b px-6 py-4">
                  Nový plánovaný nástup
                </DialogTitle>
                <div
                  className="min-h-0 flex-1 overflow-y-auto p-6"
                  data-lenis-prevent=""
                  onWheelCapture={(event) => event.stopPropagation()}
                >
                  {loadingPositions ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
                      <span className="ml-2 text-muted-foreground">
                        Načítám pozice...
                      </span>
                    </div>
                  ) : (
                    <OnboardingFormClient
                      positions={positions}
                      mode="create-planned"
                      prefillDate={qpDate}
                      personalNumberMeta={personalMeta}
                      onSuccess={async () => {
                        setOpenNewPlanned(false)
                        showSuccess(
                          "Záznam vytvořen",
                          "Plánovaný nástup byl úspěšně přidán."
                        )
                        await reload()
                      }}
                    />
                  )}
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isReadonly && filteredPlanned.length > 1 && (
            <Button
              className="gap-2 bg-blue-600 text-white hover:bg-blue-700"
              onClick={() => setBulkPlannedOpen(true)}
              title="Vybrat víc nástupů najednou a hromadně je potvrdit jako nastoupené nebo označit jako neuskutečněné"
            >
              <Users className="size-4" />
              Hromadné akce
            </Button>
          )}

          {!isReadonly && (
            <DeletedRecordsDialog
              kind="onboarding"
              title="Smazané nástupy"
              triggerLabel="Smazané záznamy"
              successEvent="onboarding:deleted"
              onRestore={(prompt) => {
                if (prompt) setManagerNotifyPrompt(prompt)
                void reload()
              }}
            />
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {loading && !hasLoadedOnce ? (
          <div className="flex items-center justify-center py-8">
            <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
            <span className="ml-2 text-muted-foreground">Načítám data...</span>
          </div>
        ) : Object.keys(plannedGrouped).length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <CalendarDays className="mb-4 size-12 text-muted-foreground" />
              <p className="text-lg font-medium text-muted-foreground">
                Žádné plánované nástupy
              </p>
              <p className="text-sm text-muted-foreground">
                Přidejte první záznam pomocí tlačítka výše
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="min-w-0 space-y-4 pb-2">
            {Object.keys(plannedGrouped)
              .sort((a, b) => parseInt(b) - parseInt(a))
              .map((year) => {
                const yearData = plannedGrouped[year]
                const isYearExpanded = expandedPlannedYears.includes(year)
                const yearTotal = Object.values(yearData).reduce(
                  (sum, arr) => sum + arr.length,
                  0
                )
                const yearMonthKeys = Object.keys(yearData)
                const allMonthsExpanded = yearMonthKeys.every((month) =>
                  expandedPlannedMonths.includes(month)
                )

                return (
                  <Collapsible key={year} open={isYearExpanded}>
                    <div className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted">
                      <CollapsibleTrigger
                        onClick={() => togglePlannedYear(year)}
                        className="flex min-w-0 flex-1 items-center gap-2"
                      >
                        {isYearExpanded ? (
                          <ChevronDown className="size-5" />
                        ) : (
                          <ChevronRight className="size-5" />
                        )}
                        <span className="text-lg font-semibold">{year}</span>
                      </CollapsibleTrigger>

                      <Badge variant="secondary">{yearTotal}</Badge>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setExpandedPlannedMonths((prev) =>
                            allMonthsExpanded
                              ? prev.filter(
                                  (month) => !yearMonthKeys.includes(month)
                                )
                              : Array.from(new Set([...prev, ...yearMonthKeys]))
                          )

                          if (!allMonthsExpanded) {
                            setExpandedPlannedYears((prev) =>
                              prev.includes(year) ? prev : [...prev, year]
                            )
                          }
                        }}
                      >
                        {allMonthsExpanded ? "Sbalit vše" : "Zobrazit vše"}
                      </Button>
                    </div>

                    <CollapsibleContent className="mt-2 space-y-3">
                      {Object.keys(yearData)
                        .sort((a, b) => b.localeCompare(a))
                        .map((month) => {
                          const monthData = yearData[month]
                          const isMonthExpanded =
                            expandedPlannedMonths.includes(month)

                          return (
                            <Collapsible key={month} open={isMonthExpanded}>
                              <CollapsibleTrigger
                                onClick={() => togglePlannedMonth(month)}
                                className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-blue-50 p-2 transition-colors hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/30"
                              >
                                {isMonthExpanded ? (
                                  <ChevronDown className="size-4" />
                                ) : (
                                  <ChevronRight className="size-4" />
                                )}
                                <CalendarDays className="size-4 text-blue-600 dark:text-blue-400" />
                                <span className="font-medium">
                                  {format(
                                    new Date(month + "-01"),
                                    "LLLL yyyy",
                                    {
                                      locale: cs,
                                    }
                                  )}
                                </span>
                                <Badge variant="outline" className="ml-auto">
                                  {monthData.length}
                                </Badge>
                              </CollapsibleTrigger>

                              <CollapsibleContent className="mt-2">
                                <Card className="max-w-full">
                                  <CardContent className="p-0">
                                    <ResponsiveTableShell
                                      recordCount={monthData.length}
                                    >
                                      <Table
                                        disableWrapperScroll
                                        className="w-full"
                                      >
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead className="sticky left-0 z-10 w-[220px] min-w-[220px] border-r bg-background">
                                              Zaměstnanec
                                            </TableHead>
                                            <TableHead className="w-[220px] min-w-[220px]">
                                              Pozice
                                            </TableHead>
                                            <TableHead className="w-[220px] min-w-[220px]">
                                              Odbor / Oddělení
                                            </TableHead>
                                            <TableHead className="w-[180px] min-w-[180px]">
                                              Vedoucí
                                            </TableHead>
                                            <TableHead className="w-[180px] min-w-[180px]">
                                              Mentor
                                            </TableHead>
                                            <TableHead className="w-[160px] min-w-[160px]">
                                              Plánovaný nástup
                                            </TableHead>
                                            <TableHead className="w-[250px] min-w-[250px]">
                                              Zkušební doba
                                            </TableHead>
                                            <TableHead className="w-[220px] min-w-[220px]">
                                              Kontakt
                                            </TableHead>
                                            <TableHead className="w-[190px] min-w-[190px]">
                                              Nástupní dokumenty
                                            </TableHead>
                                            <TableHead className="w-[300px] min-w-[300px] text-right">
                                              Akce
                                            </TableHead>
                                          </TableRow>
                                        </TableHeader>

                                        <TableBody>
                                          {monthData.map((e) => (
                                            <ArrivalTableRow
                                              key={e.id}
                                              arrival={e}
                                              variant="planned"
                                            />
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </ResponsiveTableShell>
                                  </CardContent>
                                </Card>
                              </CollapsibleContent>
                            </Collapsible>
                          )
                        })}
                    </CollapsibleContent>
                  </Collapsible>
                )
              })}
          </div>
        )}
      </div>

      {!isReadonly && (
        <div className="mt-2 flex justify-end">
          <CombinedReportLauncher
            defaultAudience="ONBOARDING_GROUP"
            defaultKind="planned"
            context="nastupy"
            defaultMonth={currentMonth}
          />
        </div>
      )}
    </>
  )

  const actualSectionContent = (
    <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {!isReadonly && (
            <Dialog
              open={openNewActual}
              onOpenChange={(open) => {
                setOpenNewActual(open)
                if (open && positions.length === 0) {
                  void loadPositions()
                }
              }}
            >
              <DialogTrigger asChild>
                <Button className="inline-flex w-full items-center justify-center gap-2 bg-[#00847C] text-white hover:bg-[#0B6D73] sm:w-auto">
                  Přidat skutečný nástup
                </Button>
              </DialogTrigger>

              <DialogContent
                className="flex max-h-[90vh] max-w-5xl flex-col gap-0 overflow-hidden p-0"
                onInteractOutside={(event) => event.preventDefault()}
              >
                <DialogTitle className="shrink-0 border-b px-6 py-4">
                  Skutečný nástup
                </DialogTitle>
                <div
                  className="min-h-0 flex-1 overflow-y-auto p-6"
                  data-lenis-prevent=""
                  onWheelCapture={(event) => event.stopPropagation()}
                >
                  {loadingPositions ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
                      <span className="ml-2 text-muted-foreground">
                        Načítám pozice...
                      </span>
                    </div>
                  ) : (
                    <OnboardingFormClient
                      positions={positions}
                      mode="create-actual"
                      prefillDate={qpDate}
                      personalNumberMeta={personalMeta}
                      onSuccess={async () => {
                        setOpenNewActual(false)
                        showSuccess(
                          "Záznam vytvořen",
                          "Skutečný nástup byl úspěšně přidán."
                        )
                        await reload()
                      }}
                    />
                  )}
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isReadonly && filteredActual.length > 1 && (
            <Button
              className="gap-2 bg-green-600 text-white hover:bg-green-700"
              onClick={() => setBulkActualOpen(true)}
              title="Vybrat víc nástupů najednou a hromadně je vrátit zpět do plánovaných"
            >
              <Users className="size-4" />
              Hromadné akce
            </Button>
          )}

          {!isReadonly && (
            <DeletedRecordsDialog
              kind="onboarding"
              title="Smazané nástupy"
              triggerLabel="Smazané záznamy"
              successEvent="onboarding:deleted"
              onRestore={(prompt) => {
                if (prompt) setManagerNotifyPrompt(prompt)
                void reload()
              }}
            />
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {loading && !hasLoadedOnce ? (
          <div className="flex items-center justify-center py-8">
            <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
            <span className="ml-2 text-muted-foreground">Načítám data...</span>
          </div>
        ) : Object.keys(actualGrouped).length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <User className="mb-4 size-12 text-muted-foreground" />
              <p className="text-lg font-medium text-muted-foreground">
                Žádné skutečné nástupy
              </p>
              <p className="text-sm text-muted-foreground">
                Přidejte první záznam pomocí tlačítka výše
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="min-w-0 space-y-4 pb-2">
            {Object.keys(actualGrouped)
              .sort((a, b) => parseInt(b) - parseInt(a))
              .map((year) => {
                const yearData = actualGrouped[year]
                const isYearExpanded = expandedActualYears.includes(year)
                const yearTotal = Object.values(yearData).reduce(
                  (sum, arr) => sum + arr.length,
                  0
                )
                const yearMonthKeys = Object.keys(yearData)
                const allMonthsExpanded = yearMonthKeys.every((month) =>
                  expandedActualMonths.includes(month)
                )

                return (
                  <Collapsible key={year} open={isYearExpanded}>
                    <div className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted">
                      <CollapsibleTrigger
                        onClick={() => toggleActualYear(year)}
                        className="flex min-w-0 flex-1 items-center gap-2"
                      >
                        {isYearExpanded ? (
                          <ChevronDown className="size-5" />
                        ) : (
                          <ChevronRight className="size-5" />
                        )}
                        <span className="text-lg font-semibold">{year}</span>
                      </CollapsibleTrigger>

                      <Badge variant="secondary">{yearTotal}</Badge>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setExpandedActualMonths((prev) =>
                            allMonthsExpanded
                              ? prev.filter(
                                  (month) => !yearMonthKeys.includes(month)
                                )
                              : Array.from(new Set([...prev, ...yearMonthKeys]))
                          )

                          if (!allMonthsExpanded) {
                            setExpandedActualYears((prev) =>
                              prev.includes(year) ? prev : [...prev, year]
                            )
                          }
                        }}
                      >
                        {allMonthsExpanded ? "Sbalit vše" : "Zobrazit vše"}
                      </Button>
                    </div>

                    <CollapsibleContent className="mt-2 space-y-3">
                      {Object.keys(yearData)
                        .sort((a, b) => b.localeCompare(a))
                        .map((month) => {
                          const monthData = yearData[month]
                          const isMonthExpanded =
                            expandedActualMonths.includes(month)

                          return (
                            <Collapsible key={month} open={isMonthExpanded}>
                              <CollapsibleTrigger
                                onClick={() => toggleActualMonth(month)}
                                className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-green-50 p-2 transition-colors hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/30"
                              >
                                {isMonthExpanded ? (
                                  <ChevronDown className="size-4" />
                                ) : (
                                  <ChevronRight className="size-4" />
                                )}
                                <User className="size-4 text-green-600 dark:text-green-400" />
                                <span className="font-medium">
                                  {format(
                                    new Date(month + "-01"),
                                    "LLLL yyyy",
                                    {
                                      locale: cs,
                                    }
                                  )}
                                </span>
                                <Badge variant="outline" className="ml-auto">
                                  {monthData.length}
                                </Badge>
                              </CollapsibleTrigger>

                              <CollapsibleContent className="mt-2">
                                <Card className="max-w-full">
                                  <CardContent className="p-0">
                                    <ResponsiveTableShell
                                      recordCount={monthData.length}
                                    >
                                      <Table
                                        disableWrapperScroll
                                        className="w-full"
                                      >
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead className="sticky left-0 z-10 w-[220px] min-w-[220px] border-r bg-background">
                                              Zaměstnanec
                                            </TableHead>
                                            <TableHead className="w-[220px] min-w-[220px]">
                                              Pozice
                                            </TableHead>
                                            <TableHead className="w-[220px] min-w-[220px]">
                                              Odbor / Oddělení
                                            </TableHead>
                                            <TableHead className="w-[180px] min-w-[180px]">
                                              Vedoucí
                                            </TableHead>
                                            <TableHead className="w-[180px] min-w-[180px]">
                                              Mentor
                                            </TableHead>
                                            <TableHead className="w-[160px] min-w-[160px]">
                                              Skutečný nástup
                                            </TableHead>
                                            <TableHead className="w-[250px] min-w-[250px]">
                                              Zkušební doba
                                            </TableHead>
                                            <TableHead className="w-[220px] min-w-[220px]">
                                              Kontakt
                                            </TableHead>
                                            <TableHead className="w-[190px] min-w-[190px]">
                                              Nástupní dokumenty
                                            </TableHead>
                                            <TableHead className="w-[300px] min-w-[300px] text-right">
                                              Akce
                                            </TableHead>
                                          </TableRow>
                                        </TableHeader>

                                        <TableBody>
                                          {monthData.map((e) => (
                                            <ArrivalTableRow
                                              key={e.id}
                                              arrival={e}
                                              variant="actual"
                                            />
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </ResponsiveTableShell>
                                  </CardContent>
                                </Card>
                              </CollapsibleContent>
                            </Collapsible>
                          )
                        })}
                    </CollapsibleContent>
                  </Collapsible>
                )
              })}
          </div>
        )}
      </div>

      {!isReadonly && (
        <div className="mt-2 flex justify-end">
          <CombinedReportLauncher
            defaultAudience="ALL_EMPLOYEES"
            defaultKind="actual"
            context="nastupy"
            defaultMonth={currentMonth}
          />
        </div>
      )}
    </>
  )

  const cancelledSectionContent = (
    <>
      {!isReadonly && filteredCancelled.length > 1 && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => setBulkCancelledOpen(true)}
            title="Vybrat víc neuskutečněných nástupů najednou a hromadně je obnovit"
          >
            <Users className="size-4" />
            Hromadné akce
          </Button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {loading && !hasLoadedOnce ? (
          <div className="flex items-center justify-center py-8">
            <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
            <span className="ml-2 text-muted-foreground">Načítám data...</span>
          </div>
        ) : Object.keys(cancelledGrouped).length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <XCircle className="mb-4 size-12 text-muted-foreground" />
              <p className="text-lg font-medium text-muted-foreground">
                Žádné neuskutečněné nástupy
              </p>
              <p className="text-sm text-muted-foreground">
                Všichni zaměstnanci nastoupili podle plánu
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="min-w-0 space-y-4 pb-2">
            {Object.keys(cancelledGrouped)
              .sort((a, b) => parseInt(b) - parseInt(a))
              .map((year) => {
                const yearData = cancelledGrouped[year]
                const isYearExpanded = expandedCancelledYears.includes(year)
                const yearTotal = Object.values(yearData).reduce(
                  (sum, arr) => sum + arr.length,
                  0
                )
                const yearMonthKeys = Object.keys(yearData)
                const allMonthsExpanded = yearMonthKeys.every((month) =>
                  expandedCancelledMonths.includes(month)
                )

                return (
                  <Collapsible key={year} open={isYearExpanded}>
                    <div className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted">
                      <CollapsibleTrigger
                        onClick={() => toggleCancelledYear(year)}
                        className="flex min-w-0 flex-1 items-center gap-2"
                      >
                        {isYearExpanded ? (
                          <ChevronDown className="size-5" />
                        ) : (
                          <ChevronRight className="size-5" />
                        )}
                        <span className="text-lg font-semibold">{year}</span>
                      </CollapsibleTrigger>

                      <Badge variant="secondary">{yearTotal}</Badge>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setExpandedCancelledMonths((prev) =>
                            allMonthsExpanded
                              ? prev.filter(
                                  (month) => !yearMonthKeys.includes(month)
                                )
                              : Array.from(new Set([...prev, ...yearMonthKeys]))
                          )

                          if (!allMonthsExpanded) {
                            setExpandedCancelledYears((prev) =>
                              prev.includes(year) ? prev : [...prev, year]
                            )
                          }
                        }}
                      >
                        {allMonthsExpanded ? "Sbalit vše" : "Zobrazit vše"}
                      </Button>
                    </div>

                    <CollapsibleContent className="mt-2 space-y-3">
                      {Object.keys(yearData)
                        .sort((a, b) => b.localeCompare(a))
                        .map((month) => {
                          const monthData = yearData[month]
                          const isMonthExpanded =
                            expandedCancelledMonths.includes(month)

                          return (
                            <Collapsible key={month} open={isMonthExpanded}>
                              <CollapsibleTrigger
                                onClick={() => toggleCancelledMonth(month)}
                                className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-gray-100 p-2 transition-colors hover:bg-gray-200 dark:bg-gray-800/50 dark:hover:bg-gray-800/70"
                              >
                                {isMonthExpanded ? (
                                  <ChevronDown className="size-4" />
                                ) : (
                                  <ChevronRight className="size-4" />
                                )}
                                <XCircle className="size-4 text-gray-600" />
                                <span className="font-medium">
                                  {format(
                                    new Date(month + "-01"),
                                    "LLLL yyyy",
                                    {
                                      locale: cs,
                                    }
                                  )}
                                </span>
                                <Badge variant="outline" className="ml-auto">
                                  {monthData.length}
                                </Badge>
                              </CollapsibleTrigger>

                              <CollapsibleContent className="mt-2">
                                <Card className="max-w-full opacity-60">
                                  <CardContent className="p-0">
                                    <ResponsiveTableShell
                                      recordCount={monthData.length}
                                    >
                                      <Table
                                        disableWrapperScroll
                                        className="w-full"
                                      >
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead className="sticky left-0 z-10 w-[220px] min-w-[220px] border-r bg-background">
                                              Zaměstnanec
                                            </TableHead>
                                            <TableHead className="w-[220px] min-w-[220px]">
                                              Pozice
                                            </TableHead>
                                            <TableHead className="w-[220px] min-w-[220px]">
                                              Odbor / Oddělení
                                            </TableHead>
                                            <TableHead className="w-[200px] min-w-[200px]">
                                              Důvod zrušení
                                            </TableHead>
                                            <TableHead className="w-[160px] min-w-[160px]">
                                              Zrušeno
                                            </TableHead>
                                            <TableHead className="w-[220px] min-w-[220px]">
                                              Kontakt
                                            </TableHead>
                                            <TableHead className="w-[280px] min-w-[280px] text-right">
                                              Akce
                                            </TableHead>
                                          </TableRow>
                                        </TableHeader>

                                        <TableBody>
                                          {monthData.map((e) => (
                                            <ArrivalTableRow
                                              key={e.id}
                                              arrival={e}
                                              variant="cancelled"
                                            />
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </ResponsiveTableShell>
                                  </CardContent>
                                </Card>
                              </CollapsibleContent>
                            </Collapsible>
                          )
                        })}
                    </CollapsibleContent>
                  </Collapsible>
                )
              })}
          </div>
        )}
      </div>
    </>
  )

  return (
    <div className="flex size-full min-h-0 min-w-0 flex-col gap-4 overflow-x-hidden px-3 pb-8 sm:px-4 lg:px-8">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold tracking-tight">
          Nástupy zaměstnanců
        </h1>
        <p className="text-muted-foreground">
          Správa plánovaných a skutečných nástupů zaměstnanců
        </p>
      </div>

      {!hasLoadedOnce ? (
        <ListPageSkeleton />
      ) : (
        <>
          <div className="flex flex-col gap-2 rounded-lg border bg-muted/20 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Hledat podle jména, osobního čísla, pozice, odboru…"
              />

              <MultiSelectFilter
                label="Stav"
                options={statusOptions}
                selected={facetFilters.status}
                onChange={handleStatusFilterChange}
                searchPlaceholder="Hledat stav…"
                emptyText="Žádný stav nenalezen."
              />
              <MultiSelectFilter
                label="Odbor"
                options={departmentOptions}
                selected={facetFilters.department}
                onChange={(values) => setFacetFilter("department", values)}
                searchPlaceholder="Hledat odbor…"
                emptyText="Žádný odbor nenalezen."
              />
              <MultiSelectFilter
                label="Oddělení"
                options={unitOptions}
                selected={facetFilters.unitName}
                onChange={(values) => setFacetFilter("unitName", values)}
                searchPlaceholder="Hledat oddělení…"
                emptyText="Žádné oddělení nenalezeno."
              />
              <MultiSelectFilter
                label="Pozice"
                options={positionOptions}
                selected={facetFilters.position}
                onChange={(values) => setFacetFilter("position", values)}
                searchPlaceholder="Hledat pozici…"
                emptyText="Žádná pozice nenalezena."
              />
              <MultiSelectFilter
                label="Typ pozice"
                options={positionTypeOptions}
                selected={facetFilters.positionType}
                onChange={(values) => setFacetFilter("positionType", values)}
                searchPlaceholder="Hledat typ pozice…"
                emptyText="Žádný typ nenalezen."
              />
              <MultiSelectFilter
                label="Vedoucí"
                options={supervisorOptions}
                selected={facetFilters.supervisor}
                onChange={(values) => setFacetFilter("supervisor", values)}
                searchPlaceholder="Hledat vedoucího…"
                emptyText="Žádný vedoucí nenalezen."
              />
              <MultiSelectFilter
                label="Mentor"
                options={mentorOptions}
                selected={facetFilters.mentor}
                onChange={(values) => setFacetFilter("mentor", values)}
                searchPlaceholder="Hledat mentora…"
                emptyText="Žádný mentor nenalezen."
              />
              <RangeFacetFilter
                label="Zkušební doba"
                options={PROBATION_PROGRESS_OPTIONS}
                selected={probationPresets}
                onSelectedChange={setProbationPresets}
                range={probationDayRange}
                onRangeChange={setProbationDayRange}
              />

              <MonthFilter
                label="Datum nástupu"
                value={arrivalDateFilter}
                onChange={setArrivalDateFilter}
              />
            </div>

            <ActiveFilterChips
              groups={[
                {
                  key: "status",
                  label: "Stav",
                  values: facetFilters.status.map((value) => ({
                    value,
                    label:
                      STATUS_OPTIONS.find((o) => o.value === value)?.label ??
                      value,
                  })),
                  onRemove: (value) =>
                    setFacetFilter(
                      "status",
                      facetFilters.status.filter((v) => v !== value)
                    ),
                },
                {
                  key: "department",
                  label: "Odbor",
                  values: facetFilters.department.map((value) => ({
                    value,
                    label: value,
                  })),
                  onRemove: (value) =>
                    setFacetFilter(
                      "department",
                      facetFilters.department.filter((v) => v !== value)
                    ),
                },
                {
                  key: "unitName",
                  label: "Oddělení",
                  values: facetFilters.unitName.map((value) => ({
                    value,
                    label: value,
                  })),
                  onRemove: (value) =>
                    setFacetFilter(
                      "unitName",
                      facetFilters.unitName.filter((v) => v !== value)
                    ),
                },
                {
                  key: "position",
                  label: "Pozice",
                  values: facetFilters.position.map((value) => ({
                    value,
                    label: value,
                  })),
                  onRemove: (value) =>
                    setFacetFilter(
                      "position",
                      facetFilters.position.filter((v) => v !== value)
                    ),
                },
                {
                  key: "positionType",
                  label: "Typ pozice",
                  values: facetFilters.positionType.map((value) => ({
                    value,
                    label:
                      POSITION_TYPE_OPTIONS.find((o) => o.value === value)
                        ?.label ?? value,
                  })),
                  onRemove: (value) =>
                    setFacetFilter(
                      "positionType",
                      facetFilters.positionType.filter((v) => v !== value)
                    ),
                },
                {
                  key: "supervisor",
                  label: "Vedoucí",
                  values: facetFilters.supervisor.map((value) => ({
                    value,
                    label:
                      supervisorOptions.find((o) => o.value === value)?.label ??
                      value,
                  })),
                  onRemove: (value) =>
                    setFacetFilter(
                      "supervisor",
                      facetFilters.supervisor.filter((v) => v !== value)
                    ),
                },
                {
                  key: "mentor",
                  label: "Mentor",
                  values: facetFilters.mentor.map((value) => ({
                    value,
                    label:
                      mentorOptions.find((o) => o.value === value)?.label ??
                      value,
                  })),
                  onRemove: (value) =>
                    setFacetFilter(
                      "mentor",
                      facetFilters.mentor.filter((v) => v !== value)
                    ),
                },
                {
                  key: "probation",
                  label: "Zkušební doba",
                  values: [
                    ...probationPresets.map((value) => ({
                      value,
                      label:
                        PROBATION_PROGRESS_OPTIONS.find(
                          (o) => o.value === value
                        )?.label ?? value,
                    })),
                    ...(isDayRangeActive(probationDayRange)
                      ? [
                          {
                            value: "range",
                            label:
                              [
                                probationDayRange.min != null
                                  ? `od ${probationDayRange.min}`
                                  : null,
                                probationDayRange.max != null
                                  ? `do ${probationDayRange.max}`
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(" ") + " dní",
                          },
                        ]
                      : []),
                  ],
                  onRemove: (value) => {
                    if (value === "range") {
                      setProbationDayRange(EMPTY_DAY_RANGE)
                      return
                    }
                    setProbationPresets((prev) =>
                      prev.filter((v) => v !== value)
                    )
                  },
                },
              ]}
              onClearAll={() => {
                clearAllFacetFilters()
                setArrivalDateFilter("")
                setProbationPresets([])
                setProbationDayRange(EMPTY_DAY_RANGE)
              }}
            />
          </div>

          {isCombinedStatusMode ? (
            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto">
              {displayStatuses.includes("planned") && (
                <section className="flex min-h-0 flex-col gap-3">
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <CalendarDays className="size-4" />
                    Plánované
                  </h2>
                  {plannedSectionContent}
                </section>
              )}

              {displayStatuses.includes("actual") && (
                <section className="flex min-h-0 flex-col gap-3">
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <User className="size-4" />
                    Skutečné
                  </h2>
                  {actualSectionContent}
                </section>
              )}

              {displayStatuses.includes("cancelled") && (
                <section className="flex min-h-0 flex-col gap-3">
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <XCircle className="size-4" />
                    Neuskutečněné
                  </h2>
                  {cancelledSectionContent}
                </section>
              )}
            </div>
          ) : (
            <Tabs
              value={activeTab}
              onValueChange={(value) =>
                setActiveTab(value as "planned" | "actual" | "cancelled")
              }
              className="flex min-h-0 flex-1 flex-col gap-4"
            >
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger
                  value="planned"
                  className="flex items-center gap-2"
                >
                  <CalendarDays className="size-4" />
                  Plánované
                </TabsTrigger>
                <TabsTrigger value="actual" className="flex items-center gap-2">
                  <User className="size-4" />
                  Skutečné
                </TabsTrigger>
                <TabsTrigger
                  value="cancelled"
                  className="flex items-center gap-2"
                >
                  <XCircle className="size-4" />
                  Neuskutečněné
                </TabsTrigger>
              </TabsList>

              <TabsContent
                value="planned"
                className="min-h-0 flex-1 space-y-4 overflow-hidden"
              >
                {plannedSectionContent}
              </TabsContent>

              <TabsContent
                value="actual"
                className="min-h-0 flex-1 space-y-4 overflow-hidden"
              >
                {actualSectionContent}
              </TabsContent>

              <TabsContent
                value="cancelled"
                className="min-h-0 flex-1 space-y-4 overflow-hidden"
              >
                {cancelledSectionContent}
              </TabsContent>
            </Tabs>
          )}
        </>
      )}

      <Dialog
        open={openStart}
        onOpenChange={(o) => {
          setOpenStart(o)
          if (!o) {
            setActiveRow(null)
            setActualStartInput("")
          }
        }}
      >
        <DialogContent
          className="max-w-3xl p-0"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogTitle className="px-6 pt-6">
            Potvrdit skutečný nástup
          </DialogTitle>
          <div className="max-h-[80vh] space-y-4 overflow-y-auto p-6">
            {activeRow && (
              <>
                <div className="rounded-lg border bg-muted/30 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="flex items-center gap-2 font-medium">
                      <User className="size-4" />
                      Informace o zaměstnanci
                    </h4>
                  </div>

                  <div className="mb-4 grid gap-y-2 text-sm md:grid-cols-2">
                    <div>
                      <span className="font-medium text-muted-foreground">
                        Jméno:
                      </span>{" "}
                      {[
                        activeRow.titleBefore,
                        activeRow.name,
                        activeRow.surname,
                        activeRow.titleAfter,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    </div>
                    <div>
                      <span className="font-medium text-muted-foreground">
                        E-mail:
                      </span>{" "}
                      {activeRow.email}
                    </div>
                    <div>
                      <span className="font-medium text-muted-foreground">
                        Pozice:
                      </span>{" "}
                      {activeRow.positionName}
                    </div>
                    <div>
                      <span className="font-medium text-muted-foreground">
                        Odbor:
                      </span>{" "}
                      {activeRow.department}
                    </div>
                    <div>
                      <span className="font-medium text-muted-foreground">
                        Oddělení:
                      </span>{" "}
                      {activeRow.unitName}
                    </div>
                    <div>
                      <span className="font-medium text-muted-foreground">
                        Plánovaný nástup:
                      </span>{" "}
                      {format(parseISO(activeRow.plannedStart), "d.M.yyyy")}{" "}
                      {activeRow.startTime || ""}
                    </div>
                    {activeRow.personalNumber && (
                      <div>
                        <span className="font-medium text-muted-foreground">
                          Osobní číslo:
                        </span>{" "}
                        <span className="font-mono">
                          {activeRow.personalNumber}
                        </span>
                      </div>
                    )}
                    {activeRow.notes && (
                      <div className="md:col-span-2">
                        <span className="font-medium text-muted-foreground">
                          Poznámka:
                        </span>{" "}
                        {activeRow.notes}
                      </div>
                    )}
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    className="inline-flex items-center justify-center gap-2"
                    title="Otevřít formulář k úpravě"
                    onClick={() => {
                      setOpenStart(false)
                      void handleEdit(activeRow, "planned")
                    }}
                  >
                    <Edit className="size-4" />
                    Upravit údaje
                  </Button>
                </div>

                <Card className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20">
                  <CardContent className="p-4">
                    <h4 className="mb-3 flex items-center gap-2 font-medium">
                      <CalendarDays className="size-4" />
                      Datum skutečného nástupu
                    </h4>
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <Input
                          type="date"
                          value={actualStartInput}
                          onChange={(e) => setActualStartInput(e.target.value)}
                          className="max-w-[200px]"
                        />
                        <Button
                          size="sm"
                          className="inline-flex items-center justify-center gap-2 bg-green-600 text-white hover:bg-green-700"
                          title="Potvrdit skutečný nástup"
                          onClick={() => void confirmStartWithInput()}
                          disabled={!actualStartInput || isReadonly}
                        >
                          <Check className="size-4" />
                          Potvrdit nástup
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={lockDocumentsDialog.open}
        onOpenChange={(open) => {
          if (!open) {
            setLockDocumentsDialog({
              open: false,
              message: "",
              loading: false,
              onConfirm: null,
            })
          }
        }}
      >
        <DialogContent
          className="max-w-md"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Uzamknout nástupní dokumenty?</DialogTitle>
            <DialogDescription>{lockDocumentsDialog.message}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => void lockDocumentsDialog.onConfirm?.(false)}
              disabled={lockDocumentsDialog.loading}
            >
              Nechat otevřené
            </Button>
            <Button
              variant="default"
              onClick={() => void lockDocumentsDialog.onConfirm?.(true)}
              disabled={lockDocumentsDialog.loading}
              className="flex items-center gap-2"
            >
              {lockDocumentsDialog.loading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              Zamknout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={revertDialog.open}
        onOpenChange={(open) => setRevertDialog((prev) => ({ ...prev, open }))}
      >
        <DialogContent
          className="max-w-md"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-900/20">
                <RotateCcw className="size-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <DialogTitle>Vrátit nástup do plánovaných</DialogTitle>
                {revertDialog.arrival && (
                  <DialogDescription className="font-medium">
                    {[
                      revertDialog.arrival.titleBefore,
                      revertDialog.arrival.name,
                      revertDialog.arrival.surname,
                      revertDialog.arrival.titleAfter,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </DialogDescription>
                )}
              </div>
            </div>
          </DialogHeader>

          <div className="py-4">
            <p className="text-sm text-muted-foreground">
              Opravdu chcete vrátit tento nástup zpět do plánovaných? Skutečný
              datum nástupu bude odstraněno a záznam se přesune zpět do
              plánovaných.
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setRevertDialog({
                  open: false,
                  arrival: null,
                  loading: false,
                })
              }
              disabled={revertDialog.loading}
            >
              Zrušit
            </Button>
            <Button
              variant="default"
              onClick={() => void handleRevert()}
              disabled={revertDialog.loading || isReadonly}
              className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700"
            >
              {revertDialog.loading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              Vrátit zpět
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AssignCompanyDataDialog
        open={assignCompanyDataDialog.open}
        onOpenChange={(open) =>
          setAssignCompanyDataDialog((prev) => ({ ...prev, open }))
        }
        personalNumber={assignCompanyDataDialog.arrival?.personalNumber ?? ""}
        firstName={assignCompanyDataDialog.arrival?.name ?? ""}
        lastName={assignCompanyDataDialog.arrival?.surname ?? ""}
        onAssign={handleAssignCompanyData}
        saving={assignCompanyDataSaving}
      />

      <Dialog
        open={cancelDialog.open}
        onOpenChange={(open) => setCancelDialog((prev) => ({ ...prev, open }))}
      >
        <DialogContent
          className="max-w-md"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-900/20">
                <XCircle className="size-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <DialogTitle>Zaměstnanec nenastoupil</DialogTitle>
                {cancelDialog.arrival && (
                  <DialogDescription className="font-medium">
                    {[
                      cancelDialog.arrival.titleBefore,
                      cancelDialog.arrival.name,
                      cancelDialog.arrival.surname,
                      cancelDialog.arrival.titleAfter,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </DialogDescription>
                )}
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label
                htmlFor="cancel-reason"
                className="mb-2 block text-sm font-medium"
              >
                Důvod zrušení nástupu
              </label>
              <Textarea
                id="cancel-reason"
                value={cancelDialog.reason}
                onChange={(e) =>
                  setCancelDialog((prev) => ({
                    ...prev,
                    reason: e.target.value,
                  }))
                }
                placeholder="např. Zaměstnanec odmítl nabídku, Nenastoupil bez omluvy..."
                rows={3}
                className="w-full"
              />
            </div>

            {cancelDialog.arrival?.linkedOffboarding && (
              <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  {cancelDialog.arrival.linkedOffboarding.label}
                </p>
                <p className="mt-0.5">
                  Propojení s tímto odchodem zůstane jen jako informační
                  poznámka, dokud bude nástup mezi neuskutečněnými.
                </p>
              </div>
            )}

            {(() => {
              const count = cancelDialog.arrival?.personalNumber?.trim()
                ? (employeeChangesByPersonalNumber.get(
                    cancelDialog.arrival.personalNumber.trim()
                  )?.length ?? 0)
                : 0

              return count > 0 ? (
                <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">
                    Propojené změny ({count})
                  </p>
                  <p className="mt-0.5">
                    K tomuto osobnímu číslu existují zaměstnanecké změny – jde
                    jen o informační vazbu.
                  </p>
                </div>
              ) : null
            })()}

            <p className="text-sm text-muted-foreground">
              Tento záznam bude přesunut do sekce &quot;Neuskutečněné
              nástupy&quot;.
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setCancelDialog({
                  open: false,
                  arrival: null,
                  loading: false,
                  reason: "",
                })
              }
              disabled={cancelDialog.loading}
            >
              Zrušit
            </Button>
            <Button
              variant="default"
              onClick={handleCancel}
              disabled={
                cancelDialog.loading ||
                !cancelDialog.reason.trim() ||
                isReadonly
              }
              className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700"
            >
              {cancelDialog.loading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              Přesunout do neuskutečněných
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={restoreCancelledDialog.open}
        onOpenChange={(open) =>
          setRestoreCancelledDialog((prev) => ({ ...prev, open }))
        }
      >
        <DialogContent
          className="max-w-md"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/20">
                <RotateCcw className="size-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <DialogTitle>Obnovit nástup</DialogTitle>
                {restoreCancelledDialog.arrival && (
                  <DialogDescription className="font-medium">
                    {[
                      restoreCancelledDialog.arrival.titleBefore,
                      restoreCancelledDialog.arrival.name,
                      restoreCancelledDialog.arrival.surname,
                      restoreCancelledDialog.arrival.titleAfter,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </DialogDescription>
                )}
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-3 py-4">
            <p className="text-sm text-muted-foreground">
              Chcete obnovit tento nástup zpět do{" "}
              {restoreCancelledDialog.targetType === "actual"
                ? "skutečných"
                : "plánovaných"}{" "}
              nástupů?
            </p>

            {restoreCancelledDialog.arrival?.linkedOffboarding && (
              <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  {restoreCancelledDialog.arrival.linkedOffboarding.label}
                </p>
                <p className="mt-0.5">
                  Propojení s tímto odchodem se znovu aktivuje.
                </p>
              </div>
            )}

            {(() => {
              const count =
                restoreCancelledDialog.arrival?.personalNumber?.trim()
                  ? (employeeChangesByPersonalNumber.get(
                      restoreCancelledDialog.arrival.personalNumber.trim()
                    )?.length ?? 0)
                  : 0

              return count > 0 ? (
                <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">
                    Propojené změny ({count})
                  </p>
                  <p className="mt-0.5">
                    K tomuto osobnímu číslu existují zaměstnanecké změny – jde
                    jen o informační vazbu.
                  </p>
                </div>
              ) : null
            })()}
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setRestoreCancelledDialog({
                  open: false,
                  arrival: null,
                  loading: false,
                  targetType: null,
                })
              }
              disabled={restoreCancelledDialog.loading}
            >
              Zrušit
            </Button>
            <Button
              variant="default"
              onClick={handleRestoreCancelled}
              disabled={restoreCancelledDialog.loading || isReadonly}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
            >
              {restoreCancelledDialog.loading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              Obnovit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={bulkPlannedOpen}
        onOpenChange={(open) => {
          setBulkPlannedOpen(open)
          if (!open) {
            setBulkPlannedSelected([])
            setBulkPlannedReason("")
          }
        }}
      >
        <DialogContent
          className="max-w-lg"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Hromadné akce – plánované nástupy</DialogTitle>
            <DialogDescription>
              Vyberte záznamy (třeba podle měsíce) a označte je najednou jako
              skutečně nastoupené ke dni jejich plánovaného nástupu, nebo jako
              neuskutečněné.
            </DialogDescription>
          </DialogHeader>

          <BulkSelectableRecordList
            records={bulkPlannedRecords}
            selected={bulkPlannedSelected}
            onToggle={(id) =>
              setBulkPlannedSelected((prev) =>
                prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
              )
            }
            onToggleMany={(ids, checked) =>
              setBulkPlannedSelected((prev) =>
                checked
                  ? Array.from(new Set([...prev, ...ids]))
                  : prev.filter((id) => !ids.includes(id))
              )
            }
          />

          {bulkPlannedSelected.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Důvod zrušení (jen pro „Nenastoupili“)
              </label>
              <Textarea
                value={bulkPlannedReason}
                onChange={(e) => setBulkPlannedReason(e.target.value)}
                rows={2}
                placeholder="např. nástup zrušen dohodou"
              />
            </div>
          )}

          <DialogFooter className="flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={bulkPlannedLoading}
              onClick={() =>
                setBulkPlannedSelected(
                  bulkPlannedSelected.length === filteredPlanned.length
                    ? []
                    : filteredPlanned.map((a) => a.id)
                )
              }
            >
              {bulkPlannedSelected.length === filteredPlanned.length
                ? "Zrušit výběr"
                : "Vybrat vše"}
            </Button>
            <Button
              variant="outline"
              disabled={bulkPlannedLoading || bulkPlannedSelected.length === 0}
              className="gap-1"
              onClick={() =>
                void handleBulkCancelArrivals(
                  filteredPlanned.filter((a) =>
                    bulkPlannedSelected.includes(a.id)
                  ),
                  bulkPlannedReason
                )
              }
            >
              <XCircle className="size-3.5" />{" "}
              {bulkPlannedSelected.length === 1
                ? "Nenastoupil"
                : "Nenastoupili"}
            </Button>
            <Button
              disabled={bulkPlannedLoading || bulkPlannedSelected.length === 0}
              className="gap-1 bg-green-600 text-white hover:bg-green-700"
              onClick={() =>
                void handleBulkStartArrivals(
                  filteredPlanned.filter((a) =>
                    bulkPlannedSelected.includes(a.id)
                  )
                )
              }
            >
              {bulkPlannedLoading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              <Check className="size-3.5" />{" "}
              {bulkPlannedSelected.length === 1 ? "Nastoupil" : "Nastoupili"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={bulkActualOpen}
        onOpenChange={(open) => {
          setBulkActualOpen(open)
          if (!open) {
            setBulkActualSelected([])
            setBulkActualReason("")
          }
        }}
      >
        <DialogContent
          className="max-w-lg"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Hromadné akce – skutečné nástupy</DialogTitle>
            <DialogDescription>
              Vyberte záznamy a vraťte je najednou zpět mezi plánované nástupy,
              nebo je označte jako neuskutečněné.
            </DialogDescription>
          </DialogHeader>

          <BulkSelectableRecordList
            records={bulkActualRecords}
            selected={bulkActualSelected}
            onToggle={(id) =>
              setBulkActualSelected((prev) =>
                prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
              )
            }
            onToggleMany={(ids, checked) =>
              setBulkActualSelected((prev) =>
                checked
                  ? Array.from(new Set([...prev, ...ids]))
                  : prev.filter((id) => !ids.includes(id))
              )
            }
          />

          {bulkActualSelected.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Důvod zrušení (jen pro „Nenastoupili“)
              </label>
              <Textarea
                value={bulkActualReason}
                onChange={(e) => setBulkActualReason(e.target.value)}
                rows={2}
                placeholder="např. nástup dodatečně zrušen"
              />
            </div>
          )}

          <DialogFooter className="flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={bulkActualLoading}
              onClick={() =>
                setBulkActualSelected(
                  bulkActualSelected.length === filteredActual.length
                    ? []
                    : filteredActual.map((a) => a.id)
                )
              }
            >
              {bulkActualSelected.length === filteredActual.length
                ? "Zrušit výběr"
                : "Vybrat vše"}
            </Button>
            <Button
              variant="outline"
              disabled={bulkActualLoading || bulkActualSelected.length === 0}
              className="gap-1"
              onClick={() =>
                void handleBulkCancelActualArrivals(
                  filteredActual.filter((a) =>
                    bulkActualSelected.includes(a.id)
                  ),
                  bulkActualReason
                )
              }
            >
              <XCircle className="size-3.5" />{" "}
              {bulkActualSelected.length === 1 ? "Nenastoupil" : "Nenastoupili"}
            </Button>
            <Button
              disabled={bulkActualLoading || bulkActualSelected.length === 0}
              className="gap-1 bg-blue-600 text-white hover:bg-blue-700"
              onClick={() =>
                void handleBulkRevertArrivals(
                  filteredActual.filter((a) =>
                    bulkActualSelected.includes(a.id)
                  )
                )
              }
            >
              {bulkActualLoading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              <RotateCcw className="size-3.5" /> Vrátit do plánovaných
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={bulkCancelledOpen}
        onOpenChange={(open) => {
          setBulkCancelledOpen(open)
          if (!open) setBulkCancelledSelected([])
        }}
      >
        <DialogContent
          className="max-w-lg"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Hromadné akce – neuskutečněné nástupy</DialogTitle>
            <DialogDescription>
              Vyberte záznamy a obnovte je najednou zpět do stavu před zrušením
              (plánované, nebo skutečné, pokud už měly vyplněné skutečné datum
              nástupu).
            </DialogDescription>
          </DialogHeader>

          <BulkSelectableRecordList
            records={bulkCancelledRecords}
            selected={bulkCancelledSelected}
            onToggle={(id) =>
              setBulkCancelledSelected((prev) =>
                prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
              )
            }
            onToggleMany={(ids, checked) =>
              setBulkCancelledSelected((prev) =>
                checked
                  ? Array.from(new Set([...prev, ...ids]))
                  : prev.filter((id) => !ids.includes(id))
              )
            }
          />

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={bulkCancelledLoading}
              onClick={() =>
                setBulkCancelledSelected(
                  bulkCancelledSelected.length === filteredCancelled.length
                    ? []
                    : filteredCancelled.map((a) => a.id)
                )
              }
            >
              {bulkCancelledSelected.length === filteredCancelled.length
                ? "Zrušit výběr"
                : "Vybrat vše"}
            </Button>
            <Button
              disabled={
                bulkCancelledLoading || bulkCancelledSelected.length === 0
              }
              className="gap-1 bg-green-600 text-white hover:bg-green-700"
              onClick={() =>
                void handleBulkRestoreArrivals(
                  filteredCancelled.filter((a) =>
                    bulkCancelledSelected.includes(a.id)
                  )
                )
              }
            >
              {bulkCancelledLoading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              <RotateCcw className="size-3.5" /> Obnovit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((prev) => ({ ...prev, open }))}
      >
        <DialogContent
          className="max-w-md"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20">
                <AlertTriangle className="size-5 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <DialogTitle>Smazat záznam</DialogTitle>
                {deleteDialog.arrival && (
                  <DialogDescription className="font-medium">
                    {[
                      deleteDialog.arrival.titleBefore,
                      deleteDialog.arrival.name,
                      deleteDialog.arrival.surname,
                      deleteDialog.arrival.titleAfter,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </DialogDescription>
                )}
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-3 py-4">
            <p className="text-sm text-muted-foreground">
              Opravdu chcete smazat tento záznam?
            </p>

            {deleteDialog.arrival?.linkedOffboarding && (
              <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  {deleteDialog.arrival.linkedOffboarding.label}
                </p>
                <p className="mt-0.5">
                  {deleteDialog.arrival.linkedOffboarding.description}
                </p>
              </div>
            )}

            {deleteDialog.relatedChanges.length > 0 && (
              <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  Propojené změny ({deleteDialog.relatedChanges.length})
                </p>
                <p className="mt-0.5">
                  K tomuto osobnímu číslu existují zaměstnanecké změny – jde jen
                  o informační vazbu, smazáním nástupu se nijak nezmění.
                </p>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Záznam zůstane uložený a půjde ho kdykoliv obnovit v sekci
              „Smazané záznamy“.
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setDeleteDialog({
                  open: false,
                  arrival: null,
                  relatedChanges: [],
                  loading: false,
                })
              }
              disabled={deleteDialog.loading}
            >
              Zrušit
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteDialog.loading || isReadonly}
              className="flex items-center gap-2"
            >
              {deleteDialog.loading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              Smazat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={openEdit}
        onOpenChange={(open) => {
          setOpenEdit(open)
          if (open && positions.length === 0) {
            void loadPositions()
          }
        }}
      >
        <DialogContent
          className="flex max-h-[90vh] max-w-5xl flex-col gap-0 overflow-hidden p-0"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogTitle className="shrink-0 border-b px-6 py-4">
            Upravit záznam
          </DialogTitle>
          <div
            className="min-h-0 flex-1 overflow-y-auto p-6"
            data-lenis-prevent=""
            onWheelCapture={(event) => event.stopPropagation()}
          >
            {loadingPositions ? (
              <div className="flex items-center justify-center py-8">
                <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
                <span className="ml-2 text-muted-foreground">
                  Načítám pozice...
                </span>
              </div>
            ) : editData ? (
              <OnboardingFormClient
                key={`edit-${editData.id}-${editData.context}`}
                positions={positions}
                id={editData.id}
                initial={editData.initial}
                mode="edit"
                editContext={editData.context}
                personalNumberMeta={personalMeta}
                onSuccess={async (_id, managerNotifyPrompt) => {
                  setOpenEdit(false)
                  setEditData(null)
                  showSuccess("Změny uloženy", "Záznam byl úspěšně upraven.")
                  if (managerNotifyPrompt) {
                    setManagerNotifyPrompt(managerNotifyPrompt)
                  }
                  await reload()
                }}
              />
            ) : (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                Načítám data pro editaci...
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <SuccessModal
        open={successModal.open}
        onOpenChange={(open) => setSuccessModal((prev) => ({ ...prev, open }))}
        title={successModal.title}
        message={successModal.message}
      />

      <ErrorModal
        open={errorModal.open}
        onOpenChange={(open) => setErrorModal((prev) => ({ ...prev, open }))}
        title={errorModal.title}
        message={errorModal.message}
      />

      <ManagerNotifyDialog
        prompt={managerNotifyPrompt}
        onClose={() => setManagerNotifyPrompt(null)}
      />
    </div>
  )
}
