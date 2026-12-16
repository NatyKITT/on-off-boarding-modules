"use client"

import * as React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { format, parseISO, subMonths } from "date-fns"
import { cs } from "date-fns/locale"
import { useLenis } from "lenis/react"
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit,
  FileText,
  History as HistoryIcon,
  Info,
  RotateCcw,
  Trash2,
  User,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react"
import { useSession } from "next-auth/react"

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
import { getEmployeeChangeTypeLabel } from "@/lib/employment-linking"
import {
  buildDistinctOptions,
  filterAvailableOptions,
} from "@/lib/filter-options"
import {
  canReadOffboarding as hasOffboardingReadAccess,
  canWriteOffboarding as hasOffboardingWriteAccess,
  isReadonlyRole,
} from "@/lib/rbac"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { DepartureProgressBar } from "@/components/ui/departure-progress-bar"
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
import {
  BulkSelectableRecordList,
  type BulkSelectableRecord,
} from "@/components/common/bulk-selectable-record-list"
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
import {
  FormValues,
  OffboardingFormUnified,
} from "@/components/forms/offboarding-form"
import { DeletedRecordsDialog } from "@/components/history/deleted-records-dialog"
import { HistoryDialog } from "@/components/history/history-dialog"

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

type LinkedOnboardingInfo = {
  id: number
  plannedStart: string | null
  actualStart: string | null
  probationEnd: string | null
  positionName: string | null
  exitDuringProbation: boolean
  isCancelled: boolean
  label: string
  description: string
}

type Departure = {
  id: number
  name: string
  surname: string
  titleBefore?: string | null
  titleAfter?: string | null
  department: string
  unitName: string
  positionName: string
  positionNum?: string | null
  personalNumber?: string | null
  plannedEnd: string
  actualEnd?: string | null
  noticeFiled?: string | null
  noticeEnd?: string | null
  noticeMonths?: number | null
  hasCustomDates?: boolean
  userEmail?: string | null
  userName?: string | null
  notes?: string | null
  supervisorName?: string | null
  supervisorEmail?: string | null
  supervisorPosition?: string | null
  supervisorDepartment?: string | null
  supervisorUnitName?: string | null
  managerNoticeSentAt?: string | null
  managerNoticeSentBy?: string | null
  status?: "NEW" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"
  probationStopDecision?: "STOP" | "KEEP" | null

  cancelledAt?: string | null
  cancelledBy?: string | null
  cancelReason?: string | null

  linkedOnboarding?: LinkedOnboardingInfo | null
  exitChecklistInvitesSentAt?: string | null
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

function computeNoticeStart(
  targetDate?: string | null,
  noticeMonths?: number | null
): Date | null {
  if (!targetDate) return null

  const target = new Date(`${targetDate.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(target.getTime())) return null

  return subMonths(target, noticeMonths ?? 2)
}

type DepartureFacetKey = "status" | "department" | "unitName" | "position"

const DEPARTURE_STATUS_OPTIONS: MultiSelectOption[] = [
  { value: "planned", label: "Plánované" },
  { value: "actual", label: "Skutečné" },
  { value: "cancelled", label: "Neuskutečněné" },
  { value: "all", label: "Vše" },
]

const DEPARTURE_PROGRESS_OPTIONS: MultiSelectOption[] = [
  { value: "ACTIVE", label: "Aktivní / běžící" },
  { value: "OVERDUE", label: "Po termínu, nepotvrzeno" },
  { value: "TODAY", label: "Dnes (0 dní)" },
  { value: "WITHIN_7", label: "Do 7 dnů" },
  { value: "WITHIN_30", label: "Do 30 dnů" },
  { value: "WITHIN_60", label: "Do 2 měsíců" },
  { value: "WITHIN_120", label: "Do 4 měsíců" },
  { value: "LATER", label: "Více než 4 měsíce" },
]

function departureStatus(
  departure: Departure
): "planned" | "actual" | "cancelled" {
  if (departure.cancelledAt) return "cancelled"

  return departure.actualEnd ? "actual" : "planned"
}

function departureTargetDate(departure: Departure): string | null | undefined {
  const status = departureStatus(departure)
  if (status === "cancelled") return departure.plannedEnd

  return status === "planned" ? departure.plannedEnd : departure.actualEnd
}

function departureProgressTags(departure: Departure): string[] {
  if (departureStatus(departure) === "cancelled") return []

  const bucket = getDateProgressBucket(departureTargetDate(departure))
  if (!bucket) return []

  if (bucket === "OVERDUE") {
    return departureStatus(departure) === "planned" ? ["OVERDUE"] : []
  }

  return [bucket, "ACTIVE"]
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

function departureToInitial(d: Departure): Partial<FormValues> {
  return {
    titleBefore: d.titleBefore ?? "",
    name: d.name ?? "",
    surname: d.surname ?? "",
    titleAfter: d.titleAfter ?? "",
    personalNumber: d.personalNumber ?? "",
    positionNum: d.positionNum ?? "",
    positionName: d.positionName ?? "",
    department: d.department ?? "",
    unitName: d.unitName ?? "",
    userEmail: d.userEmail ?? "",
    supervisorName: d.supervisorName ?? "",
    supervisorEmail: d.supervisorEmail ?? "",
    supervisorPosition: d.supervisorPosition ?? "",
    supervisorDepartment: d.supervisorDepartment ?? "",
    supervisorUnitName: d.supervisorUnitName ?? "",
    noticeFiled: d.noticeFiled ? d.noticeFiled.slice(0, 10) : "",
    noticeEnd: d.noticeEnd ? d.noticeEnd.slice(0, 10) : undefined,
    noticeMonths: d.noticeMonths ?? undefined,
    hasCustomDates: d.hasCustomDates ?? false,
    plannedEnd: d.plannedEnd ? d.plannedEnd.slice(0, 10) : "",
    actualEnd: d.actualEnd ? d.actualEnd.slice(0, 10) : "",
    notes: d.notes ?? "",
    status: d.status,
  }
}

type GroupedData = {
  [year: string]: {
    [month: string]: Departure[]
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

const groupByYearAndMonth = (
  data: Departure[],
  dateField: "plannedEnd" | "actualEnd"
): GroupedData => {
  const grouped: GroupedData = {}

  data.forEach((item) => {
    const dateStr = item[dateField] || item.plannedEnd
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
  data: Departure[],
  dateField: "plannedEnd" | "actualEnd",
  dateLabelPrefix: string
): BulkSelectableRecord[] {
  return data
    .map((item) => {
      const dateStr = item[dateField] || item.plannedEnd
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
  data: Departure[],
  dateField: "plannedEnd" | "actualEnd"
): { year?: string; month?: string } {
  if (!data.length) return {}

  const sorted = [...data].sort((a, b) => {
    const aDate = new Date((a[dateField] || a.plannedEnd) ?? "").getTime()
    const bDate = new Date((b[dateField] || b.plannedEnd) ?? "").getTime()
    return bDate - aDate
  })

  const latest = sorted[0]
  const dateStr = (latest[dateField] || latest.plannedEnd) ?? ""
  if (!dateStr) return {}

  const year = dateStr.slice(0, 4)
  const month = dateStr.slice(0, 7)
  return { year, month }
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
  recordCount,
}: {
  children: React.ReactNode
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
        className="w-full max-w-full overflow-x-auto overflow-y-hidden [-webkit-overflow-scrolling:touch] [overscroll-behavior-x:contain] [touch-action:pan-x]"
        onScroll={() => {
          if (isSyncingRef.current === "top") return
          isSyncingRef.current = "body"
          if (bodyScrollRef.current && topScrollRef.current) {
            topScrollRef.current.scrollLeft = bodyScrollRef.current.scrollLeft
          }
          isSyncingRef.current = null
        }}
      >
        {children}
      </div>
    </div>
  )
}

interface DepartureTableRowProps {
  departure: Departure
  variant: "planned" | "actual" | "cancelled"
  canManage: boolean
  canOpenExitChecklist: boolean
  isReadonly: boolean
  onEdit: () => void
  onConfirm?: () => void
  onRevert?: () => void
  onCancel?: () => void
  onRestore?: () => void
  onDelete: () => void
  onOpenExitChecklist: () => void
  relatedChanges: EmployeeChangeInfo[]
  highlighted?: boolean
}

const DepartureTableRow: React.FC<DepartureTableRowProps> = ({
  departure,
  variant,
  canManage,
  canOpenExitChecklist,
  isReadonly,
  onEdit,
  onConfirm,
  onDelete,
  onRevert,
  onCancel,
  onRestore,
  onOpenExitChecklist,
  relatedChanges,
  highlighted,
}) => {
  const fullName = [
    departure.titleBefore,
    departure.name,
    departure.surname,
    departure.titleAfter,
  ]
    .filter(Boolean)
    .join(" ")

  if (variant === "cancelled") {
    return (
      <TableRow
        id={`departure-row-${departure.id}`}
        className={
          highlighted
            ? "border-y-2 border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/30"
            : undefined
        }
      >
        <TableCell
          className={`sticky left-0 z-10 w-[240px] border-r ${
            highlighted ? "bg-amber-50 dark:bg-amber-950/30" : "bg-background"
          }`}
        >
          <div className="flex items-center gap-2">
            <User className="size-4 shrink-0 text-muted-foreground" />
            <div className="flex flex-col">
              <span className="font-medium">{fullName}</span>
              {departure.personalNumber && (
                <span className="font-mono text-xs text-muted-foreground">
                  #{departure.personalNumber}
                </span>
              )}
            </div>
          </div>
        </TableCell>

        <TableCell className="w-[240px]">
          <div className="flex flex-col">
            <span
              className="text-sm font-medium"
              title={departure.positionName}
            >
              {departure.positionName}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {departure.positionNum}
            </span>
          </div>
        </TableCell>

        <TableCell className="w-[240px]">
          <div className="flex flex-col">
            <span className="text-sm font-medium" title={departure.department}>
              {departure.department}
            </span>
            <span
              className="text-xs text-muted-foreground"
              title={departure.unitName}
            >
              {departure.unitName}
            </span>
          </div>
        </TableCell>

        <TableCell className="w-[200px]">
          <span className="text-sm italic text-muted-foreground">
            {departure.cancelReason || "–"}
          </span>
        </TableCell>

        <TableCell className="w-[160px] whitespace-nowrap">
          {departure.cancelledAt && (
            <div className="flex flex-col">
              <span className="text-sm">
                {format(new Date(departure.cancelledAt), "d.M.yyyy")}
              </span>
              {departure.cancelledBy && (
                <span
                  className="truncate text-xs text-muted-foreground"
                  title={departure.cancelledBy}
                >
                  {departure.cancelledBy}
                </span>
              )}
            </div>
          )}
        </TableCell>

        <TableCell className="w-[180px]">
          <div className="flex flex-col">
            <span
              className="truncate text-sm"
              title={departure.userEmail || undefined}
            >
              {departure.userEmail ?? "–"}
            </span>
            {departure.userName && (
              <span className="font-mono text-xs text-muted-foreground">
                {departure.userName}
              </span>
            )}
          </div>
        </TableCell>

        <TableCell className="w-[280px] whitespace-nowrap text-right">
          <div className="flex justify-end gap-1">
            <EmployeeChangeInfoButton
              changes={relatedChanges}
              employeeName={fullName}
            />

            <LinkedRecordInfoButton
              employeeName={fullName}
              onboarding={departure.linkedOnboarding}
              probationStopDecision={departure.probationStopDecision}
              sourceCancelled
            />

            <HistoryDialog
              id={departure.id}
              kind="offboarding"
              trigger={
                <Button size="sm" variant="outline" title="Historie změn">
                  <HistoryIcon className="size-4" />
                </Button>
              }
            />

            {!isReadonly && (
              <ManagerSendNoticeDialog
                kind="OFFBOARDING"
                recordId={departure.id}
                employeeName={fullName}
                hasManager={Boolean(departure.supervisorEmail)}
                disabled={!canManage}
              />
            )}

            {!isReadonly && onRestore && (
              <Button
                size="sm"
                variant="default"
                onClick={onRestore}
                disabled={!canManage}
                title="Obnovit odchod"
                className="inline-flex items-center justify-center gap-1 whitespace-nowrap bg-green-600 text-white hover:bg-green-700"
              >
                <RotateCcw className="size-4" />
                <span className="hidden sm:inline">
                  Vrátit do {departure.actualEnd ? "skutečných" : "plánovaných"}
                </span>
              </Button>
            )}

            {!isReadonly && (
              <Button
                size="sm"
                variant="outline"
                onClick={onDelete}
                disabled={!canManage}
                title="Smazat záznam"
                className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30 dark:hover:text-red-300"
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        </TableCell>
      </TableRow>
    )
  }

  return (
    <TableRow
      id={`departure-row-${departure.id}`}
      className={
        highlighted
          ? "border-y-2 border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/30"
          : undefined
      }
    >
      <TableCell
        className={`sticky left-0 z-10 w-[240px] border-r ${
          highlighted ? "bg-amber-50 dark:bg-amber-950/30" : "bg-background"
        }`}
      >
        <div className="flex items-center gap-2">
          <User className="size-4 shrink-0 text-muted-foreground" />
          <div className="flex flex-col">
            <span className="font-medium">{fullName}</span>
            {departure.personalNumber && (
              <span className="font-mono text-xs text-muted-foreground">
                #{departure.personalNumber}
              </span>
            )}
          </div>
        </div>
      </TableCell>

      <TableCell className="w-[240px]">
        <div className="flex flex-col">
          <span className="text-sm font-medium" title={departure.positionName}>
            {departure.positionName}
          </span>
          <span className="font-mono text-xs text-muted-foreground">
            {departure.positionNum}
          </span>
        </div>
      </TableCell>

      <TableCell className="w-[240px]">
        <div className="flex flex-col">
          <span className="text-sm font-medium" title={departure.department}>
            {departure.department}
          </span>
          <span
            className="text-xs text-muted-foreground"
            title={departure.unitName}
          >
            {departure.unitName}
          </span>
        </div>
      </TableCell>

      <TableCell className="w-[200px] min-w-[200px]">
        <PersonSnapshotCard
          icon={UserCheck}
          iconClassName="text-blue-600 dark:text-blue-400"
          size="sm"
          name={departure.supervisorName}
          email={departure.supervisorEmail}
          position={departure.supervisorPosition}
          department={departure.supervisorDepartment}
          unitName={departure.supervisorUnitName}
          footer={
            departure.supervisorEmail ? (
              <ManagerNoticeStatusRow
                sentAt={departure.managerNoticeSentAt}
                sentBy={departure.managerNoticeSentBy}
              />
            ) : undefined
          }
        />
      </TableCell>

      <TableCell className="w-[160px] whitespace-nowrap">
        <div className="flex items-center gap-2">
          <Clock className="size-4 text-muted-foreground" />
          <span className="text-sm">
            {variant === "planned"
              ? format(parseISO(departure.plannedEnd), "d.M.yyyy")
              : departure.actualEnd
                ? format(parseISO(departure.actualEnd), "d.M.yyyy")
                : "–"}
          </span>
        </div>
      </TableCell>

      <TableCell className="w-[230px]">
        <div className="space-y-1.5">
          {(() => {
            const targetDate =
              variant === "planned"
                ? departure.plannedEnd
                : (departure.actualEnd as string)
            const noticeStart = computeNoticeStart(
              targetDate,
              departure.noticeMonths
            )

            return (
              <>
                <DepartureProgressBar
                  targetDate={targetDate}
                  startDate={
                    noticeStart ? format(noticeStart, "yyyy-MM-dd") : null
                  }
                  variant={variant}
                  label=""
                />
                {noticeStart && (
                  <div className="text-[11px] font-medium text-foreground">
                    Běží od dne {format(noticeStart, "d.M.yyyy")}
                  </div>
                )}
              </>
            )
          })()}
        </div>
      </TableCell>

      <TableCell className="w-[180px]">
        <div className="flex flex-col">
          <span
            className="truncate text-sm"
            title={departure.userEmail || undefined}
          >
            {departure.userEmail ?? "–"}
          </span>
          {departure.userName && (
            <span className="font-mono text-xs text-muted-foreground">
              {departure.userName}
            </span>
          )}
        </div>
      </TableCell>

      <TableCell className="w-[420px] whitespace-nowrap text-right">
        <div className="flex justify-end gap-1">
          <EmployeeChangeInfoButton
            changes={relatedChanges}
            employeeName={fullName}
          />

          <LinkedRecordInfoButton
            employeeName={fullName}
            onboarding={departure.linkedOnboarding}
            probationStopDecision={departure.probationStopDecision}
          />

          {canOpenExitChecklist && (
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenExitChecklist}
              title={
                departure.exitChecklistInvitesSentAt
                  ? "Výstupní list – pozvánky k podpisu odeslány"
                  : "Výstupní list – pozvánky k podpisu ještě nejsou odeslány"
              }
              className={`inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                departure.exitChecklistInvitesSentAt
                  ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100 hover:text-green-800 dark:border-green-900/60 dark:bg-green-950/30 dark:text-green-400 dark:hover:bg-green-900/40"
                  : "border-red-200 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-900/40"
              }`}
            >
              <FileText className="size-4" />
              <span className="hidden sm:inline">Výstupní list</span>
            </Button>
          )}

          {!isReadonly && (
            <Button
              size="sm"
              variant="outline"
              onClick={onEdit}
              title="Upravit záznam"
            >
              <Edit className="size-4" />
              <span className="ml-1 hidden sm:inline">Upravit</span>
            </Button>
          )}

          {!isReadonly && variant === "planned" && onConfirm ? (
            <Button
              size="sm"
              variant="default"
              onClick={onConfirm}
              disabled={!canManage}
              title="Potvrdit skutečný odchod"
              className="bg-orange-500 text-white hover:bg-orange-600"
            >
              <Check className="size-4" />
              <span className="ml-1 hidden sm:inline">Odešel</span>
            </Button>
          ) : !isReadonly && variant === "actual" && onRevert ? (
            <Button
              size="sm"
              variant="outline"
              onClick={onRevert}
              disabled={!canManage}
              title="Vrátit zpět do plánovaných"
              className="text-orange-600 hover:bg-orange-50 hover:text-orange-700 dark:text-orange-400 dark:hover:bg-orange-950 dark:hover:text-orange-300"
            >
              <RotateCcw className="size-4" />
              <span className="ml-1 hidden whitespace-nowrap sm:inline">
                Vrátit zpět
              </span>
            </Button>
          ) : null}

          {!isReadonly && onCancel && (
            <Button
              size="sm"
              variant="outline"
              onClick={onCancel}
              disabled={!canManage}
              title="Odchod se neuskutečnil"
              className="inline-flex items-center justify-center gap-1 text-orange-600 hover:bg-orange-50 hover:text-orange-700 dark:text-orange-400 dark:hover:bg-orange-950 dark:hover:text-orange-300"
            >
              <XCircle className="size-4" />
              <span className="hidden sm:inline">Neuskutečnil se</span>
            </Button>
          )}

          <HistoryDialog
            id={departure.id}
            kind="offboarding"
            trigger={
              <Button size="sm" variant="outline" title="Historie změn">
                <HistoryIcon className="size-4" />
              </Button>
            }
          />

          {!isReadonly && (
            <ManagerSendNoticeDialog
              kind="OFFBOARDING"
              recordId={departure.id}
              employeeName={fullName}
              hasManager={Boolean(departure.supervisorEmail)}
              disabled={!canManage}
            />
          )}

          {!isReadonly && (
            <Button
              size="sm"
              variant="outline"
              onClick={onDelete}
              disabled={!canManage}
              title="Smazat záznam"
              className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30 dark:hover:text-red-300"
            >
              <Trash2 className="size-4" />
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  )
}

export default function OffboardingPage() {
  const sp = useSearchParams()
  const router = useRouter()
  const lenis = useLenis()
  const { data: session, status } = useSession()

  const [planned, setPlanned] = useState<Departure[]>([])
  const [actual, setActual] = useState<Departure[]>([])
  const [cancelled, setCancelled] = useState<Departure[]>([])
  const [employeeChanges, setEmployeeChanges] = useState<EmployeeChangeInfo[]>(
    []
  )
  const [loading, setLoading] = useState(true)
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)

  const overdueUnconfirmed = useMemo(
    () =>
      planned.filter(
        (d) =>
          !d.actualEnd &&
          !d.cancelledAt &&
          departureProgressTags(d).includes("OVERDUE")
      ),
    [planned]
  )
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false)
  const [bulkConfirmSelected, setBulkConfirmSelected] = useState<number[]>([])
  const [bulkConfirmLoading, setBulkConfirmLoading] = useState(false)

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

  const [openNewPlanned, setOpenNewPlanned] = useState(false)
  const [openNewActual, setOpenNewActual] = useState(false)
  const [openActual, setOpenActual] = useState(false)
  const [activeRow, setActiveRow] = useState<Departure | null>(null)
  const [actualEndInput, setActualEndInput] = useState<string>("")
  const [openEdit, setOpenEdit] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [editInitial, setEditInitial] = useState<Partial<FormValues> | null>(
    null
  )
  const [editLoading, setEditLoading] = useState(false)
  const [editContext, setEditContext] = useState<"planned" | "actual">(
    "planned"
  )

  const [revertDialog, setRevertDialog] = useState<{
    open: boolean
    departure: Departure | null
    loading: boolean
  }>({ open: false, departure: null, loading: false })

  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean
    departure: Departure | null
    relatedChanges: EmployeeChangeInfo[]
    loading: boolean
  }>({ open: false, departure: null, relatedChanges: [], loading: false })

  const [cancelDialog, setCancelDialog] = useState<{
    open: boolean
    departure: Departure | null
    loading: boolean
    reason: string
  }>({ open: false, departure: null, loading: false, reason: "" })

  const [restoreCancelledDialog, setRestoreCancelledDialog] = useState<{
    open: boolean
    departure: Departure | null
    loading: boolean
    targetType: "planned" | "actual" | null
  }>({ open: false, departure: null, loading: false, targetType: null })

  const [lockChecklistDialog, setLockChecklistDialog] = useState<{
    open: boolean
    message: string
    loading: boolean
    onConfirm: ((lock: boolean) => Promise<void>) | null
  }>({ open: false, message: "", loading: false, onConfirm: null })

  const [managerNotifyPrompt, setManagerNotifyPrompt] =
    useState<ManagerNotifyPrompt>(null)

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

  const qpMode = sp.get("new") as "create-planned" | "create-actual" | null
  const qpDate = sp.get("date") || undefined
  const qpHighlightId = sp.get("highlight")
  const qpHighlightStatus = sp.get("status") as
    | "planned"
    | "actual"
    | "cancelled"
    | null

  const [highlightedDepartureId, setHighlightedDepartureId] = useState<
    number | null
  >(null)
  const [highlightedDepartureVariant, setHighlightedDepartureVariant] =
    useState<"planned" | "actual" | "cancelled" | null>(null)

  const currentMonth = format(new Date(), "yyyy-MM")

  const role = session?.user?.role ?? "USER"
  const canManageOffboarding = hasOffboardingWriteAccess(role)
  const canReadOffboarding = hasOffboardingReadAccess(role)
  const isReadonly = isReadonlyRole(role)

  const showSuccess = React.useCallback((title: string, message: string) => {
    setSuccessModal({ open: true, title, message })
  }, [])

  const showError = React.useCallback((title: string, message: string) => {
    setErrorModal({ open: true, title, message })
  }, [])

  const allPersonalNumbers = useMemo(
    () =>
      [...planned, ...actual]
        .map((d) => d.personalNumber)
        .filter(Boolean) as string[],
    [planned, actual]
  )

  const [departureDateFilter, setDepartureDateFilter] = useState("")
  const [departurePresets, setDeparturePresets] = useState<string[]>([])
  const [departureDayRange, setDepartureDayRange] =
    useState<DayRangeValue>(EMPTY_DAY_RANGE)

  const allDepartures = useMemo(
    () => [...planned, ...actual, ...cancelled],
    [planned, actual, cancelled]
  )

  const reload = React.useCallback(async () => {
    if (!canReadOffboarding) {
      setLoading(false)
      setHasLoadedOnce(true)
      return
    }

    setLoading(true)
    try {
      const [offRes, changesRes] = await Promise.all([
        fetch("/api/odchody", { cache: "no-store" }),
        fetch("/api/zmeny", { cache: "no-store" }),
      ])
      const offJson = await offRes.json().catch(() => null)
      const changesJson = await changesRes.json().catch(() => null)

      if (offJson?.status === "success" && Array.isArray(offJson.data)) {
        const rows = offJson.data as Departure[]
        setPlanned(rows.filter((e) => !e.actualEnd && !e.cancelledAt))
        setActual(rows.filter((e) => e.actualEnd && !e.cancelledAt))
        setCancelled(rows.filter((e) => e.cancelledAt))
      } else {
        setPlanned([])
        setActual([])
        setCancelled([])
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
  }, [canReadOffboarding, showError])

  useEffect(() => {
    if (status === "loading") return

    if (role === "USER") {
      router.replace("/no-access")
      return
    }

    if (!canReadOffboarding) {
      router.replace("/no-access")
      return
    }

    void reload()
  }, [status, role, canReadOffboarding, reload, router])

  useEffect(() => {
    if (!qpMode || !canManageOffboarding) return
    if (qpMode === "create-actual") setOpenNewActual(true)
    else setOpenNewPlanned(true)
  }, [qpMode, canManageOffboarding])

  useEffect(() => {
    const handler = () => void reload()
    window.addEventListener("offboarding:deleted", handler)
    window.addEventListener("offboarding:updated", handler)
    window.addEventListener("offboarding:created", handler)
    return () => {
      window.removeEventListener("offboarding:deleted", handler)
      window.removeEventListener("offboarding:updated", handler)
      window.removeEventListener("offboarding:created", handler)
    }
  }, [reload])

  const employeeChangesByPersonalNumber = useMemo(
    () => groupChangesByPersonalNumber(employeeChanges),
    [employeeChanges]
  )

  const getDepartureSearchableText = React.useCallback(
    (departure: Departure) => [
      departure.name,
      departure.surname,
      departure.titleBefore,
      departure.titleAfter,
      departure.personalNumber,
      departure.positionName,
      departure.positionNum,
      departure.department,
      departure.unitName,
      departure.userEmail,
      departure.userName,
    ],
    []
  )

  const {
    query: searchQuery,
    setQuery: setSearchQuery,
    filterRows,
  } = useTextFilter(getDepartureSearchableText)

  const isSearching = searchQuery.trim() !== ""

  const dateFilteredDepartures = useMemo(() => {
    const hasProgressFilter =
      departurePresets.length > 0 || isDayRangeActive(departureDayRange)

    if ((!departureDateFilter || isSearching) && !hasProgressFilter) {
      return allDepartures
    }

    return allDepartures.filter((departure) => {
      const targetDate = departureTargetDate(departure)

      if (
        departureDateFilter &&
        !isSearching &&
        targetDate?.slice(0, 7) !== departureDateFilter
      ) {
        return false
      }

      if (hasProgressFilter) {
        const tags = departureProgressTags(departure)
        const presetMatch =
          departurePresets.length > 0 &&
          departurePresets.some((preset) => tags.includes(preset))
        const rangeMatch =
          isDayRangeActive(departureDayRange) &&
          matchesDayRange(getDaysRemaining(targetDate), departureDayRange)

        if (!presetMatch && !rangeMatch) return false
      }

      return true
    })
  }, [
    allDepartures,
    departureDateFilter,
    isSearching,
    departurePresets,
    departureDayRange,
  ])

  const searchedDepartures = useMemo(
    () => filterRows(dateFilteredDepartures),
    [dateFilteredDepartures, filterRows]
  )

  const departureFacets = useMemo(
    () => ({
      status: (departure: Departure) => [departureStatus(departure), "all"],
      department: (departure: Departure) => [departure.department],
      unitName: (departure: Departure) => [departure.unitName],
      position: (departure: Departure) => [departure.positionName],
    }),
    []
  )

  const {
    filters: facetFilters,
    setFacetValues: setFacetFilter,
    clearAll: clearAllFacetFilters,
    filteredRows: facetedDepartures,
    availableValues,
  } = useFacetedFilter<Departure, DepartureFacetKey>(
    searchedDepartures,
    departureFacets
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
    () => facetedDepartures.filter((d) => departureStatus(d) === "planned"),
    [facetedDepartures]
  )

  const filteredActual = useMemo(
    () => facetedDepartures.filter((d) => departureStatus(d) === "actual"),
    [facetedDepartures]
  )

  const filteredCancelled = useMemo(
    () => facetedDepartures.filter((d) => departureStatus(d) === "cancelled"),
    [facetedDepartures]
  )

  const bulkPlannedRecords = useMemo(
    () =>
      toBulkSelectableRecords(filteredPlanned, "plannedEnd", "plán. odchod"),
    [filteredPlanned]
  )
  const bulkActualRecords = useMemo(
    () => toBulkSelectableRecords(filteredActual, "actualEnd", "skut. odchod"),
    [filteredActual]
  )
  const bulkCancelledRecords = useMemo(
    () =>
      toBulkSelectableRecords(filteredCancelled, "plannedEnd", "plán. odchod"),
    [filteredCancelled]
  )

  const isAnyNonStatusFilterActive =
    searchQuery.trim() !== "" ||
    departureDateFilter !== "" ||
    departurePresets.length > 0 ||
    isDayRangeActive(departureDayRange) ||
    facetFilters.department.length > 0 ||
    facetFilters.unitName.length > 0 ||
    facetFilters.position.length > 0

  const isAnyFilterActive =
    isAnyNonStatusFilterActive || facetFilters.status.length > 0

  const displayStatuses = useMemo(() => {
    if (facetFilters.status.length > 0) {
      if (facetFilters.status.includes("all")) {
        return ["planned", "actual", "cancelled"] as Array<
          "planned" | "actual" | "cancelled"
        >
      }
      return facetFilters.status as Array<"planned" | "actual" | "cancelled">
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
    () => buildDistinctOptions(allDepartures.map((d) => d.department)),
    [allDepartures]
  )
  const departmentOptions = useMemo(
    () =>
      filterAvailableOptions(departmentOptionsAll, availableValues.department),
    [departmentOptionsAll, availableValues.department]
  )

  const unitOptionsAll = useMemo(
    () => buildDistinctOptions(allDepartures.map((d) => d.unitName)),
    [allDepartures]
  )
  const unitOptions = useMemo(
    () => filterAvailableOptions(unitOptionsAll, availableValues.unitName),
    [unitOptionsAll, availableValues.unitName]
  )

  const positionOptionsAll = useMemo(
    () => buildDistinctOptions(allDepartures.map((d) => d.positionName)),
    [allDepartures]
  )
  const positionOptions = useMemo(
    () => filterAvailableOptions(positionOptionsAll, availableValues.position),
    [positionOptionsAll, availableValues.position]
  )

  const statusOptions = useMemo(
    () =>
      filterAvailableOptions(DEPARTURE_STATUS_OPTIONS, availableValues.status),
    [availableValues.status]
  )

  const plannedGrouped = useMemo(
    () => groupByYearAndMonth(filteredPlanned, "plannedEnd"),
    [filteredPlanned]
  )

  const actualGrouped = useMemo(
    () => groupByYearAndMonth(filteredActual, "actualEnd"),
    [filteredActual]
  )

  const cancelledGrouped = useMemo(
    () => groupByYearAndMonth(filteredCancelled, "plannedEnd"),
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

    const { year, month } = getLatestYearAndMonth(filteredPlanned, "plannedEnd")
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

    const { year, month } = getLatestYearAndMonth(filteredActual, "actualEnd")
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
      "plannedEnd"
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

    if (selfClearedHighlightRef.current) {
      selfClearedHighlightRef.current = false
      return
    }

    if (!isAnyFilterActive) {
      if (highlightedDepartureVariant === "planned") {
        const { year, month } = getLatestYearAndMonth(planned, "plannedEnd")
        setExpandedPlannedYears(year ? [year] : [])
        setExpandedPlannedMonths(month ? [month] : [])
      } else if (highlightedDepartureVariant === "actual") {
        const { year, month } = getLatestYearAndMonth(actual, "actualEnd")
        setExpandedActualYears(year ? [year] : [])
        setExpandedActualMonths(month ? [month] : [])
      } else if (highlightedDepartureVariant === "cancelled") {
        const { year, month } = getLatestYearAndMonth(cancelled, "plannedEnd")
        setExpandedCancelledYears(year ? [year] : [])
        setExpandedCancelledMonths(month ? [month] : [])
      }
    }

    appliedHighlightRef.current = null
    setHighlightedDepartureId(null)
    setHighlightedDepartureVariant(null)
  }, [
    qpHighlightId,
    isAnyFilterActive,
    highlightedDepartureVariant,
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
      departureDateFilter !== "" ||
      departurePresets.length > 0 ||
      isDayRangeActive(departureDayRange) ||
      facetFilters.department.length > 0 ||
      facetFilters.unitName.length > 0 ||
      facetFilters.position.length > 0 ||
      facetFilters.status.length > 0

    if (hasLocalFilters) {
      router.replace("/odchody")
    }
  }, [
    qpHighlightId,
    searchQuery,
    departureDateFilter,
    departurePresets,
    departureDayRange,
    facetFilters,
    router,
  ])

  const expandOnlyDepartureMonth = React.useCallback(
    (variant: "planned" | "actual" | "cancelled", departure: Departure) => {
      const dateField = variant === "actual" ? "actualEnd" : "plannedEnd"
      const dateStr = departure[dateField] || departure.plannedEnd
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
    const departure = allDepartures.find((d) => d.id === id)
    if (!departure) return

    appliedHighlightRef.current = qpHighlightId
    selfClearedHighlightRef.current = true

    setSearchQuery("")
    clearAllFacetFilters()
    setDepartureDateFilter("")
    setDeparturePresets([])
    setDepartureDayRange(EMPTY_DAY_RANGE)

    const variant = qpHighlightStatus ?? departureStatus(departure)
    setActiveTab(variant)
    expandOnlyDepartureMonth(variant, departure)

    setHighlightedDepartureVariant(variant)
    setHighlightedDepartureId(id)
  }, [
    qpHighlightId,
    qpHighlightStatus,
    allDepartures,
    expandOnlyDepartureMonth,
    clearAllFacetFilters,
    setSearchQuery,
    setDepartureDateFilter,
  ])

  useEffect(() => {
    if (!highlightedDepartureId) return

    let cancelled = false
    let attempts = 0
    const targetId = `departure-row-${highlightedDepartureId}`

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

      if (highlightedDepartureVariant) {
        setActiveTab(highlightedDepartureVariant)
        const departure = allDepartures.find(
          (d) => d.id === highlightedDepartureId
        )
        if (departure) {
          expandOnlyDepartureMonth(highlightedDepartureVariant, departure)
        }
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
    highlightedDepartureId,
    isCombinedStatusMode,
    activeTab,
    highlightedDepartureVariant,
    allDepartures,
    expandOnlyDepartureMonth,
    lenis,
  ])

  const clearDepartureRing = React.useCallback(
    () => setHighlightedDepartureId(null),
    []
  )
  useDismissableHighlight(highlightedDepartureId, clearDepartureRing)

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

  function openActualDialogFromPlanned(row: Departure) {
    if (!canManageOffboarding) return
    setActiveRow(row)
    setActualEndInput(row.plannedEnd.slice(0, 10))
    setOpenActual(true)
  }

  async function confirmDepartureWithInput(confirmLockChecklist?: boolean) {
    if (!activeRow || !actualEndInput || !canManageOffboarding) return

    const row = activeRow

    try {
      const actualDate = new Date(actualEndInput)
      const noticePeriodEnd = new Date(actualDate)
      noticePeriodEnd.setMonth(noticePeriodEnd.getMonth() + 2)

      const res = await fetch(`/api/odchody/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actualEnd: actualEndInput,
          noticePeriodEnd: format(noticePeriodEnd, "yyyy-MM-dd"),
          status: "COMPLETED",
          ...(confirmLockChecklist !== undefined
            ? { confirmLockChecklist }
            : {}),
        }),
      })

      const json = await res.json().catch(() => null)

      if (!res.ok) {
        showError(
          "Chyba při potvrzování",
          json?.message ?? "Potvrzení se nezdařilo."
        )
        return
      }

      if (
        json?.status === "confirm_required" &&
        json?.confirmKind === "lock_exit_checklist_on_actual"
      ) {
        setLockChecklistDialog({
          open: true,
          message: json.message ?? "Chcete výstupní list zamknout?",
          loading: false,
          onConfirm: async (lock) => {
            setLockChecklistDialog((prev) => ({ ...prev, loading: true }))
            await confirmDepartureWithInput(lock)
            setLockChecklistDialog({
              open: false,
              message: "",
              loading: false,
              onConfirm: null,
            })
          },
        })
        return
      }

      setOpenActual(false)
      setActiveRow(null)
      setActualEndInput("")

      showSuccess(
        "Odchod potvrzen",
        `Skutečný odchod pro ${row.name} ${row.surname} byl úspěšně zaznamenán.`
      )

      await reload()
    } catch (error) {
      console.error("Error confirming departure:", error)
      showError(
        "Chyba při potvrzování",
        error instanceof Error ? error.message : "Potvrzení se nezdařilo."
      )
    }
  }

  async function handleRevert(confirmUnlockChecklist?: boolean) {
    const departure = revertDialog.departure
    if (!departure || !canManageOffboarding) return

    setRevertDialog((prev) => ({ ...prev, loading: true }))

    try {
      const response = await fetch(`/api/odchody/${departure.id}/revert`, {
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
        json?.confirmKind === "unlock_exit_checklist_on_revert"
      ) {
        setRevertDialog((prev) => ({ ...prev, loading: false }))
        setLockChecklistDialog({
          open: true,
          message: json.message ?? "Chcete výstupní list odemknout?",
          loading: false,
          onConfirm: async (unlock) => {
            setLockChecklistDialog((prev) => ({ ...prev, loading: true }))
            await handleRevert(unlock)
            setLockChecklistDialog({
              open: false,
              message: "",
              loading: false,
              onConfirm: null,
            })
          },
        })
        return
      }

      setRevertDialog({ open: false, departure: null, loading: false })
      showSuccess(
        "Odchod vrácen",
        `Záznam "${departure.name} ${departure.surname}" byl vrácen do plánovaných.`
      )
      if (json?.managerNotifyPrompt) {
        setManagerNotifyPrompt(json.managerNotifyPrompt)
      }
      await reload()
    } catch (error) {
      console.error("Error reverting departure:", error)
      showError(
        "Chyba při vracení",
        error instanceof Error ? error.message : "Vrácení se nezdařilo"
      )
      setRevertDialog((prev) => ({ ...prev, loading: false }))
    }
  }

  async function handleCancel() {
    const departure = cancelDialog.departure
    const reason = cancelDialog.reason.trim()

    if (!departure) return

    setCancelDialog((prev) => ({ ...prev, loading: true }))

    try {
      const response = await fetch(`/api/odchody/${departure.id}/cancel`, {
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
        departure: null,
        loading: false,
        reason: "",
      })
      showSuccess(
        "Odchod zrušen",
        `Záznam "${departure.name} ${departure.surname}" byl přesunut do neuskutečněných.`
      )
      if (responseJson?.managerNotifyPrompt) {
        setManagerNotifyPrompt(responseJson.managerNotifyPrompt)
      }
      await reload()
    } catch (error) {
      console.error("Error cancelling departure:", error)
      showError(
        "Chyba při rušení",
        error instanceof Error ? error.message : "Zrušení se nezdařilo"
      )
      setCancelDialog((prev) => ({ ...prev, loading: false }))
    }
  }

  function askLockChecklist(message: string): Promise<boolean> {
    return new Promise((resolve) => {
      setLockChecklistDialog({
        open: true,
        message,
        loading: false,
        onConfirm: async (lock) => {
          setLockChecklistDialog({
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

  async function handleBulkConfirmDepartures(rows: Departure[]) {
    if (!canManageOffboarding || rows.length === 0) return

    const confirmLockChecklist = await askLockChecklist(
      "U vybraných odchodů, u kterých ještě není výstupní list kompletně podepsaný, chcete po potvrzení výstupní list zamknout? Po uzamčení se už nikdo nedostane k podpisům, ale je to doporučené."
    )

    setBulkConfirmLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const actualDate = new Date(row.plannedEnd)
        const noticePeriodEnd = new Date(actualDate)
        noticePeriodEnd.setMonth(noticePeriodEnd.getMonth() + 2)

        const res = await fetch(`/api/odchody/${row.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            actualEnd: row.plannedEnd.slice(0, 10),
            noticePeriodEnd: format(noticePeriodEnd, "yyyy-MM-dd"),
            status: "COMPLETED",
            confirmLockChecklist,
          }),
        })

        if (!res.ok) throw new Error()
      } catch {
        failed.push(`${row.name} ${row.surname}`)
      }
    }

    setBulkConfirmLoading(false)
    setBulkConfirmSelected([])

    if (failed.length === 0) {
      setBulkConfirmOpen(false)
      showSuccess(
        "Odchody potvrzeny",
        `Potvrzeno jako skutečný odchod: ${rows.length}.`
      )
    } else {
      showError("Některé odchody se nepodařilo potvrdit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkCancelDepartures(rows: Departure[]) {
    if (!canManageOffboarding || rows.length === 0) return

    setBulkConfirmLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const res = await fetch(`/api/odchody/${row.id}/cancel`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "" }),
        })

        if (!res.ok) throw new Error()
      } catch {
        failed.push(`${row.name} ${row.surname}`)
      }
    }

    setBulkConfirmLoading(false)
    setBulkConfirmSelected([])

    if (failed.length === 0) {
      setBulkConfirmOpen(false)
      showSuccess(
        "Odchody označeny jako neuskutečněné",
        `Označeno: ${rows.length}.`
      )
    } else {
      showError("Některé odchody se nepodařilo označit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkConfirmPlannedDepartures(rows: Departure[]) {
    if (!canManageOffboarding || rows.length === 0) return

    setBulkPlannedLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const actualDate = new Date(row.plannedEnd)
        const noticePeriodEnd = new Date(actualDate)
        noticePeriodEnd.setMonth(noticePeriodEnd.getMonth() + 2)

        const res = await fetch(`/api/odchody/${row.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            actualEnd: row.plannedEnd.slice(0, 10),
            noticePeriodEnd: format(noticePeriodEnd, "yyyy-MM-dd"),
            status: "COMPLETED",
          }),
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
        "Odchody potvrzeny",
        `Potvrzeno jako skutečný odchod ke dni plánovaného konce: ${rows.length}.`
      )
    } else {
      showError("Některé odchody se nepodařilo potvrdit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkCancelPlannedDepartures(
    rows: Departure[],
    reason: string
  ) {
    if (!canManageOffboarding || rows.length === 0) return

    setBulkPlannedLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const res = await fetch(`/api/odchody/${row.id}/cancel`, {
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
        "Odchody označeny jako neuskutečněné",
        `Označeno: ${rows.length}.`
      )
    } else {
      showError("Některé odchody se nepodařilo označit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkRevertDepartures(rows: Departure[]) {
    if (!canManageOffboarding || rows.length === 0) return

    setBulkActualLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const res = await fetch(`/api/odchody/${row.id}/revert`, {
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
      showSuccess("Odchody vráceny", `Vráceno do plánovaných: ${rows.length}.`)
    } else {
      showError("Některé odchody se nepodařilo vrátit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkCancelActualDepartures(
    rows: Departure[],
    reason: string
  ) {
    if (!canManageOffboarding || rows.length === 0) return

    setBulkActualLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const res = await fetch(`/api/odchody/${row.id}/cancel`, {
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
        "Odchody označeny jako neuskutečněné",
        `Označeno: ${rows.length}.`
      )
    } else {
      showError("Některé odchody se nepodařilo označit", failed.join(", "))
    }

    await reload()
  }

  async function handleBulkRestoreDepartures(rows: Departure[]) {
    if (!canManageOffboarding || rows.length === 0) return

    setBulkCancelledLoading(true)
    const failed: string[] = []

    for (const row of rows) {
      try {
        const res = await fetch(`/api/odchody/${row.id}/restore-cancelled`, {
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
      showSuccess("Odchody obnoveny", `Obnoveno: ${rows.length}.`)
    } else {
      showError("Některé odchody se nepodařilo obnovit", failed.join(", "))
    }

    await reload()
  }

  async function handleRestoreCancelled() {
    const departure = restoreCancelledDialog.departure

    if (!departure) return

    setRestoreCancelledDialog((prev) => ({ ...prev, loading: true }))

    try {
      const response = await fetch(
        `/api/odchody/${departure.id}/restore-cancelled`,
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
        departure: null,
        loading: false,
        targetType: null,
      })

      const wasActual = Boolean(departure.actualEnd)
      showSuccess(
        "Odchod obnoven",
        `Záznam "${departure.name} ${departure.surname}" byl obnoven do ${wasActual ? "skutečných" : "plánovaných"}.`
      )
      if (json?.managerNotifyPrompt) {
        setManagerNotifyPrompt(json.managerNotifyPrompt)
      }
      await reload()
    } catch (error) {
      console.error("Error restoring cancelled departure:", error)
      showError(
        "Chyba při obnovování",
        error instanceof Error ? error.message : "Obnovení se nezdařilo"
      )
      setRestoreCancelledDialog((prev) => ({ ...prev, loading: false }))
    }
  }

  async function openEditDialog(row: Departure, context: "planned" | "actual") {
    if (!canManageOffboarding) return

    setEditContext(context)
    setEditId(row.id)
    setEditLoading(true)

    try {
      const res = await fetch(`/api/odchody/${row.id}`, { cache: "no-store" })
      if (res.ok) {
        const json = await res.json()
        const d = json?.data as Departure
        setEditInitial(departureToInitial(d))
        setOpenEdit(true)
      } else {
        showError("Chyba při načítání", "Nepodařilo se načíst data záznamu.")
      }
    } catch (error) {
      console.error("Error loading edit data:", error)
      showError("Chyba při načítání", "Nepodařilo se načíst data záznamu.")
    } finally {
      setEditLoading(false)
    }
  }

  async function handleDelete(departure: Departure) {
    if (!canManageOffboarding) return

    const personalNumber = departure.personalNumber?.trim()

    setDeleteDialog({
      open: true,
      departure,
      relatedChanges: personalNumber
        ? (employeeChangesByPersonalNumber.get(personalNumber) ?? [])
        : [],
      loading: false,
    })
  }

  async function confirmDelete() {
    const departure = deleteDialog.departure
    if (!departure || !canManageOffboarding) return

    setDeleteDialog((prev) => ({ ...prev, loading: true }))

    const willReactivateProbation = Boolean(
      departure.linkedOnboarding?.exitDuringProbation &&
        departure.probationStopDecision === "STOP"
    )

    try {
      let res = await fetch(
        `/api/odchody/${departure.id}${willReactivateProbation ? "?confirmReactivate=true" : ""}`,
        { method: "DELETE" }
      )
      let json = await res.json().catch(() => null)

      if (res.ok && json?.status === "confirm_required") {
        res = await fetch(
          `/api/odchody/${departure.id}?confirmReactivate=true`,
          { method: "DELETE" }
        )
        json = await res.json().catch(() => null)
      }

      if (!res.ok) {
        throw new Error(json?.message ?? "Smazání se nezdařilo.")
      }

      setDeleteDialog({
        open: false,
        departure: null,
        relatedChanges: [],
        loading: false,
      })
      window.dispatchEvent(new Event("offboarding:deleted"))
      showSuccess(
        "Záznam smazán",
        `Odchod pro ${departure.name} ${departure.surname} byl úspěšně smazán.`
      )
      if (json?.managerNotifyPrompt) {
        setManagerNotifyPrompt(json.managerNotifyPrompt)
      }
      await reload()
    } catch (err) {
      showError(
        "Chyba při mazání",
        err instanceof Error ? err.message : "Smazání se nezdařilo."
      )
      setDeleteDialog((prev) => ({ ...prev, loading: false }))
    }
  }

  if (status === "loading") {
    return (
      <div
        className="
        mx-auto
        flex w-full max-w-[1400px] flex-col
        gap-4 px-3 pb-8
        sm:px-4
        lg:px-8
      "
      >
        <p className="text-sm text-muted-foreground">Načítám…</p>
      </div>
    )
  }

  if (role === "USER" || !canReadOffboarding) {
    return null
  }

  const plannedSectionContent = (
    <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {canManageOffboarding ? (
            <Dialog open={openNewPlanned} onOpenChange={setOpenNewPlanned}>
              <DialogTrigger asChild>
                <Button className="w-full justify-center gap-2 bg-[#00847C] text-white hover:bg-[#0B6D73] sm:w-auto">
                  Přidat plánovaný odchod
                </Button>
              </DialogTrigger>
              <DialogContent
                className="flex max-h-[90vh] max-w-5xl flex-col gap-0 overflow-hidden p-0"
                onInteractOutside={(event) => event.preventDefault()}
              >
                <DialogTitle className="shrink-0 border-b px-6 py-4">
                  Nový plánovaný odchod
                </DialogTitle>
                <div
                  className="min-h-0 flex-1 overflow-y-auto p-6"
                  data-lenis-prevent=""
                  onWheelCapture={(event) => event.stopPropagation()}
                >
                  <OffboardingFormUnified
                    mode="create-planned"
                    prefillDate={qpDate}
                    excludePersonalNumbers={allPersonalNumbers}
                    onSuccess={async () => {
                      setOpenNewPlanned(false)
                      showSuccess(
                        "Záznam vytvořen",
                        "Plánovaný odchod byl úspěšně přidán."
                      )
                      await reload()
                    }}
                  />
                </div>
              </DialogContent>
            </Dialog>
          ) : (
            <div />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageOffboarding && filteredPlanned.length > 1 && (
            <Button
              className="gap-2 bg-orange-600 text-white hover:bg-orange-700"
              onClick={() => setBulkPlannedOpen(true)}
              title="Vybrat víc odchodů najednou a hromadně je potvrdit jako odešlé nebo označit jako neuskutečněné"
            >
              <Users className="size-4" />
              Hromadné akce
            </Button>
          )}

          {canManageOffboarding && (
            <div className="w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto">
              <DeletedRecordsDialog
                kind="offboarding"
                title="Smazané odchody"
                triggerLabel="Smazané záznamy"
                successEvent="offboarding:deleted"
                onRestore={(prompt) => {
                  if (prompt) setManagerNotifyPrompt(prompt)
                  void reload()
                }}
              />
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
          <span className="ml-2 text-muted-foreground">Načítám data...</span>
        </div>
      ) : Object.keys(plannedGrouped).length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CalendarDays className="mb-4 size-12 text-muted-foreground" />
            <p className="text-lg font-medium text-muted-foreground">
              Žádné plánované odchody
            </p>
            <p className="text-sm text-muted-foreground">
              {canManageOffboarding
                ? "Přidejte první záznam pomocí tlačítka výše"
                : "Momentálně zde nejsou žádné záznamy"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4 pb-6">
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
                  <div className="flex w-full items-center gap-2 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted">
                    <CollapsibleTrigger
                      onClick={() => togglePlannedYear(year)}
                      className="flex flex-1 items-center gap-2"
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
                              className="flex w-full items-center gap-2 rounded-lg bg-orange-50 p-2 transition-colors hover:bg-orange-100 dark:bg-orange-900/20 dark:hover:bg-orange-900/30"
                            >
                              {isMonthExpanded ? (
                                <ChevronDown className="size-4" />
                              ) : (
                                <ChevronRight className="size-4" />
                              )}
                              <CalendarDays className="size-4 text-orange-600 dark:text-orange-400" />
                              <span className="font-medium">
                                {format(new Date(month + "-01"), "LLLL yyyy", {
                                  locale: cs,
                                })}
                              </span>
                              <Badge variant="outline" className="ml-auto">
                                {monthData.length}
                              </Badge>
                            </CollapsibleTrigger>

                            <CollapsibleContent className="mt-2">
                              <Card className="w-full min-w-0 overflow-hidden">
                                <CardContent className="min-w-0 p-0">
                                  <ResponsiveTableShell
                                    recordCount={monthData.length}
                                  >
                                    <div className="inline-block min-w-full pr-6">
                                      <Table
                                        disableWrapperScroll
                                        className="w-max min-w-[1900px]"
                                      >
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead className="sticky left-0 z-10 w-[240px] border-r bg-background">
                                              Zaměstnanec
                                            </TableHead>
                                            <TableHead className="w-[240px]">
                                              Pozice
                                            </TableHead>
                                            <TableHead className="w-[240px]">
                                              Odbor / Oddělení
                                            </TableHead>
                                            <TableHead className="w-[200px] min-w-[200px]">
                                              Vedoucí
                                            </TableHead>
                                            <TableHead className="w-[160px]">
                                              Plánovaný odchod
                                            </TableHead>
                                            <TableHead className="w-[230px]">
                                              Výpovědní doba
                                            </TableHead>
                                            <TableHead className="w-[180px]">
                                              Kontakt
                                            </TableHead>
                                            <TableHead className="w-[420px] whitespace-nowrap text-right">
                                              Akce
                                            </TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {monthData.map((e) => (
                                            <DepartureTableRow
                                              key={e.id}
                                              departure={e}
                                              variant="planned"
                                              canManage={canManageOffboarding}
                                              canOpenExitChecklist={
                                                canReadOffboarding
                                              }
                                              isReadonly={isReadonly}
                                              onEdit={() =>
                                                void openEditDialog(
                                                  e,
                                                  "planned"
                                                )
                                              }
                                              onConfirm={() =>
                                                openActualDialogFromPlanned(e)
                                              }
                                              onCancel={() =>
                                                setCancelDialog({
                                                  open: true,
                                                  departure: e,
                                                  loading: false,
                                                  reason: "",
                                                })
                                              }
                                              onDelete={() =>
                                                void handleDelete(e)
                                              }
                                              onOpenExitChecklist={() =>
                                                router.push(
                                                  `/odchody/${e.id}/vystupni-list`
                                                )
                                              }
                                              relatedChanges={
                                                e.personalNumber?.trim()
                                                  ? (employeeChangesByPersonalNumber.get(
                                                      e.personalNumber.trim()
                                                    ) ?? [])
                                                  : []
                                              }
                                              highlighted={
                                                e.id === highlightedDepartureId
                                              }
                                            />
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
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

      {canManageOffboarding && (
        <div className="mt-2 flex justify-end">
          <CombinedReportLauncher
            defaultAudience="ONBOARDING_GROUP"
            defaultKind="planned"
            context="odchody"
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
          {canManageOffboarding ? (
            <Dialog open={openNewActual} onOpenChange={setOpenNewActual}>
              <DialogTrigger asChild>
                <Button className="w-full justify-center gap-2 bg-[#00847C] text-white hover:bg-[#0B6D73] sm:w-auto">
                  Přidat skutečný odchod
                </Button>
              </DialogTrigger>
              <DialogContent
                className="flex max-h-[90vh] max-w-5xl flex-col gap-0 overflow-hidden p-0"
                onInteractOutside={(event) => event.preventDefault()}
              >
                <DialogTitle className="shrink-0 border-b px-6 py-4">
                  Skutečný odchod
                </DialogTitle>
                <div
                  className="min-h-0 flex-1 overflow-y-auto p-6"
                  data-lenis-prevent=""
                  onWheelCapture={(event) => event.stopPropagation()}
                >
                  <OffboardingFormUnified
                    mode="create-actual"
                    prefillDate={qpDate}
                    excludePersonalNumbers={allPersonalNumbers}
                    onSuccess={async () => {
                      setOpenNewActual(false)
                      showSuccess(
                        "Záznam vytvořen",
                        "Skutečný odchod byl úspěšně přidán."
                      )
                      await reload()
                    }}
                  />
                </div>
              </DialogContent>
            </Dialog>
          ) : (
            <div />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageOffboarding && filteredActual.length > 1 && (
            <Button
              className="gap-2 bg-red-600 text-white hover:bg-red-700"
              onClick={() => setBulkActualOpen(true)}
              title="Vybrat víc odchodů najednou a hromadně je vrátit zpět do plánovaných"
            >
              <Users className="size-4" />
              Hromadné akce
            </Button>
          )}

          {canManageOffboarding && (
            <div className="w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto">
              <DeletedRecordsDialog
                kind="offboarding"
                title="Smazané odchody"
                triggerLabel="Smazané záznamy"
                successEvent="offboarding:deleted"
                onRestore={(prompt) => {
                  if (prompt) setManagerNotifyPrompt(prompt)
                  void reload()
                }}
              />
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
          <span className="ml-2 text-muted-foreground">Načítám data...</span>
        </div>
      ) : Object.keys(actualGrouped).length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <User className="mb-4 size-12 text-muted-foreground" />
            <p className="text-lg font-medium text-muted-foreground">
              Žádné skutečné odchody
            </p>
            <p className="text-sm text-muted-foreground">
              {canManageOffboarding
                ? "Přidejte první záznam pomocí tlačítka výše"
                : "Momentálně zde nejsou žádné záznamy"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4 pb-6">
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
                  <div className="flex w-full items-center gap-2 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted">
                    <CollapsibleTrigger
                      onClick={() => toggleActualYear(year)}
                      className="flex flex-1 items-center gap-2"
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
                              className="flex w-full items-center gap-2 rounded-lg bg-red-50 p-2 transition-colors hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/30"
                            >
                              {isMonthExpanded ? (
                                <ChevronDown className="size-4" />
                              ) : (
                                <ChevronRight className="size-4" />
                              )}
                              <User className="size-4 text-red-600 dark:text-red-400" />
                              <span className="font-medium">
                                {format(new Date(month + "-01"), "LLLL yyyy", {
                                  locale: cs,
                                })}
                              </span>
                              <Badge variant="outline" className="ml-auto">
                                {monthData.length}
                              </Badge>
                            </CollapsibleTrigger>

                            <CollapsibleContent className="mt-2">
                              <Card className="w-full min-w-0 overflow-hidden">
                                <CardContent className="min-w-0 p-0">
                                  <ResponsiveTableShell
                                    recordCount={monthData.length}
                                  >
                                    <div className="inline-block min-w-full pr-6">
                                      <Table
                                        disableWrapperScroll
                                        className="w-max min-w-[1900px]"
                                      >
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead className="sticky left-0 z-10 w-[240px] border-r bg-background">
                                              Zaměstnanec
                                            </TableHead>
                                            <TableHead className="w-[240px]">
                                              Pozice
                                            </TableHead>
                                            <TableHead className="w-[240px]">
                                              Odbor / Oddělení
                                            </TableHead>
                                            <TableHead className="w-[200px] min-w-[200px]">
                                              Vedoucí
                                            </TableHead>
                                            <TableHead className="w-[160px]">
                                              Skutečný odchod
                                            </TableHead>
                                            <TableHead className="w-[230px]">
                                              Výpovědní doba
                                            </TableHead>
                                            <TableHead className="w-[180px]">
                                              Kontakt
                                            </TableHead>
                                            <TableHead className="w-[420px] whitespace-nowrap text-right">
                                              Akce
                                            </TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {monthData.map((e) => (
                                            <DepartureTableRow
                                              key={e.id}
                                              departure={e}
                                              variant="actual"
                                              canManage={canManageOffboarding}
                                              canOpenExitChecklist={
                                                canReadOffboarding
                                              }
                                              isReadonly={isReadonly}
                                              onEdit={() =>
                                                void openEditDialog(e, "actual")
                                              }
                                              onRevert={() =>
                                                setRevertDialog({
                                                  open: true,
                                                  departure: e,
                                                  loading: false,
                                                })
                                              }
                                              onCancel={() =>
                                                setCancelDialog({
                                                  open: true,
                                                  departure: e,
                                                  loading: false,
                                                  reason: "",
                                                })
                                              }
                                              onDelete={() =>
                                                void handleDelete(e)
                                              }
                                              onOpenExitChecklist={() =>
                                                router.push(
                                                  `/odchody/${e.id}/vystupni-list`
                                                )
                                              }
                                              relatedChanges={
                                                e.personalNumber?.trim()
                                                  ? (employeeChangesByPersonalNumber.get(
                                                      e.personalNumber.trim()
                                                    ) ?? [])
                                                  : []
                                              }
                                              highlighted={
                                                e.id === highlightedDepartureId
                                              }
                                            />
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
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

      {canManageOffboarding && (
        <div className="mt-2 flex justify-end">
          <CombinedReportLauncher
            defaultAudience="ALL_EMPLOYEES"
            defaultKind="actual"
            context="odchody"
            defaultMonth={currentMonth}
          />
        </div>
      )}
    </>
  )

  const cancelledSectionContent = (
    <>
      {canManageOffboarding && filteredCancelled.length > 1 && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => setBulkCancelledOpen(true)}
            title="Vybrat víc neuskutečněných odchodů najednou a hromadně je obnovit"
          >
            <Users className="size-4" />
            Hromadné akce
          </Button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
          <span className="ml-2 text-muted-foreground">Načítám data...</span>
        </div>
      ) : Object.keys(cancelledGrouped).length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <XCircle className="mb-4 size-12 text-muted-foreground" />
            <p className="text-lg font-medium text-muted-foreground">
              Žádné neuskutečněné odchody
            </p>
            <p className="text-sm text-muted-foreground">
              Všichni zaměstnanci odešli podle plánu
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4 pb-6">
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
                  <div className="flex w-full items-center gap-2 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted">
                    <CollapsibleTrigger
                      onClick={() => toggleCancelledYear(year)}
                      className="flex flex-1 items-center gap-2"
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
                              className="flex w-full items-center gap-2 rounded-lg bg-gray-100 p-2 transition-colors hover:bg-gray-200 dark:bg-gray-800/50 dark:hover:bg-gray-800/70"
                            >
                              {isMonthExpanded ? (
                                <ChevronDown className="size-4" />
                              ) : (
                                <ChevronRight className="size-4" />
                              )}
                              <XCircle className="size-4 text-gray-600" />
                              <span className="font-medium">
                                {format(new Date(month + "-01"), "LLLL yyyy", {
                                  locale: cs,
                                })}
                              </span>
                              <Badge variant="outline" className="ml-auto">
                                {monthData.length}
                              </Badge>
                            </CollapsibleTrigger>

                            <CollapsibleContent className="mt-2">
                              <Card className="w-full min-w-0 overflow-hidden opacity-60">
                                <CardContent className="min-w-0 p-0">
                                  <ResponsiveTableShell
                                    recordCount={monthData.length}
                                  >
                                    <div className="inline-block min-w-full pr-6">
                                      <Table
                                        disableWrapperScroll
                                        className="w-max min-w-[1540px]"
                                      >
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead className="sticky left-0 z-10 w-[240px] border-r bg-background">
                                              Zaměstnanec
                                            </TableHead>
                                            <TableHead className="w-[240px]">
                                              Pozice
                                            </TableHead>
                                            <TableHead className="w-[240px]">
                                              Odbor / Oddělení
                                            </TableHead>
                                            <TableHead className="w-[200px]">
                                              Důvod zrušení
                                            </TableHead>
                                            <TableHead className="w-[160px]">
                                              Zrušeno
                                            </TableHead>
                                            <TableHead className="w-[180px]">
                                              Kontakt
                                            </TableHead>
                                            <TableHead className="w-[280px] whitespace-nowrap text-right">
                                              Akce
                                            </TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {monthData.map((e) => (
                                            <DepartureTableRow
                                              key={e.id}
                                              departure={e}
                                              variant="cancelled"
                                              canManage={canManageOffboarding}
                                              canOpenExitChecklist={false}
                                              isReadonly={isReadonly}
                                              onEdit={() => {}}
                                              onRestore={() =>
                                                setRestoreCancelledDialog({
                                                  open: true,
                                                  departure: e,
                                                  loading: false,
                                                  targetType: e.actualEnd
                                                    ? "actual"
                                                    : "planned",
                                                })
                                              }
                                              onDelete={() =>
                                                void handleDelete(e)
                                              }
                                              onOpenExitChecklist={() => {}}
                                              relatedChanges={
                                                e.personalNumber?.trim()
                                                  ? (employeeChangesByPersonalNumber.get(
                                                      e.personalNumber.trim()
                                                    ) ?? [])
                                                  : []
                                              }
                                              highlighted={
                                                e.id === highlightedDepartureId
                                              }
                                            />
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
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
    </>
  )

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-3 pb-8 sm:px-4 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Odchody zaměstnanců
        </h1>
        <p className="text-muted-foreground">
          Správa plánovaných a skutečných odchodů zaměstnanců
        </p>
      </div>

      {hasLoadedOnce && overdueUnconfirmed.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">
                {overdueUnconfirmed.length === 1
                  ? "Plánovaný odchod je po termínu a nebyl potvrzen"
                  : `${overdueUnconfirmed.length} plánovaných odchodů je po termínu a nebyly potvrzeny`}
              </p>
              <p className="mt-0.5 text-xs">
                Potvrďte prosím, jestli k odchodu skutečně došlo, nebo ho
                označte jako neuskutečněný.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {overdueUnconfirmed.slice(0, 3).map((d) => (
              <div
                key={d.id}
                className="flex items-center gap-2 rounded-md border border-red-200 bg-white px-2 py-1 dark:border-red-900/60 dark:bg-background"
              >
                <span className="font-medium">
                  {d.name} {d.surname}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() => openActualDialogFromPlanned(d)}
                >
                  <Check className="size-3" /> Odešel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() =>
                    setCancelDialog({
                      open: true,
                      departure: d,
                      loading: false,
                      reason: "",
                    })
                  }
                >
                  <XCircle className="size-3" /> Neuskutečnil se
                </Button>
              </div>
            ))}

            {overdueUnconfirmed.length > 1 && (
              <Button
                type="button"
                size="sm"
                className="h-7 bg-red-600 px-3 text-xs text-white hover:bg-red-700"
                onClick={() => setBulkConfirmOpen(true)}
              >
                Hromadně vyřešit ({overdueUnconfirmed.length})
              </Button>
            )}
          </div>
        </div>
      )}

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
              <RangeFacetFilter
                label="Výpovědní doba"
                options={DEPARTURE_PROGRESS_OPTIONS}
                selected={departurePresets}
                onSelectedChange={setDeparturePresets}
                range={departureDayRange}
                onRangeChange={setDepartureDayRange}
              />

              <MonthFilter
                label="Datum odchodu"
                value={departureDateFilter}
                onChange={setDepartureDateFilter}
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
                      DEPARTURE_STATUS_OPTIONS.find((o) => o.value === value)
                        ?.label ?? value,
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
                  key: "progress",
                  label: "Výpovědní doba",
                  values: [
                    ...departurePresets.map((value) => ({
                      value,
                      label:
                        DEPARTURE_PROGRESS_OPTIONS.find(
                          (o) => o.value === value
                        )?.label ?? value,
                    })),
                    ...(isDayRangeActive(departureDayRange)
                      ? [
                          {
                            value: "range",
                            label:
                              [
                                departureDayRange.min != null
                                  ? `od ${departureDayRange.min}`
                                  : null,
                                departureDayRange.max != null
                                  ? `do ${departureDayRange.max}`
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
                      setDepartureDayRange(EMPTY_DAY_RANGE)
                      return
                    }
                    setDeparturePresets((prev) =>
                      prev.filter((v) => v !== value)
                    )
                  },
                },
              ]}
              onClearAll={() => {
                clearAllFacetFilters()
                setDepartureDateFilter("")
                setDeparturePresets([])
                setDepartureDayRange(EMPTY_DAY_RANGE)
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

              <TabsContent value="planned" className="mt-4 space-y-4">
                {plannedSectionContent}
              </TabsContent>

              <TabsContent value="actual" className="mt-4 space-y-4">
                {actualSectionContent}
              </TabsContent>

              <TabsContent value="cancelled" className="mt-4 space-y-4">
                {cancelledSectionContent}
              </TabsContent>
            </Tabs>
          )}
        </>
      )}

      <Dialog
        open={openActual}
        onOpenChange={(o) => {
          setOpenActual(o)
          if (!o) {
            setActiveRow(null)
            setActualEndInput("")
          }
        }}
      >
        <DialogContent
          className="max-w-3xl p-0"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogTitle className="px-6 pt-6">
            Potvrdit skutečný odchod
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
                        Plánovaný odchod:
                      </span>{" "}
                      {format(parseISO(activeRow.plannedEnd), "d.M.yyyy")}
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
                  </div>

                  <div className="mb-3 rounded-md border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-900/20">
                    <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                      ✓ Souhlasíte s těmito údaji?
                    </p>
                    <p className="mt-1 text-xs text-blue-700 dark:text-blue-300">
                      Před potvrzením odchodu zkontrolujte, zda jsou všechny
                      informace správné. Pokud ne, klikněte na tlačítko
                      &#34;Upravit údaje&#34;.
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    className="inline-flex items-center justify-center gap-2"
                    title="Otevřít formulář k úpravě"
                    onClick={() => {
                      setOpenActual(false)
                      void openEditDialog(activeRow, "planned")
                    }}
                  >
                    <Edit className="size-4" />
                    Upravit údaje
                  </Button>
                </div>

                <Card className="border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-900/20">
                  <CardContent className="p-4">
                    <h4 className="mb-3 flex items-center gap-2 font-medium">
                      <CalendarDays className="size-4" />
                      Datum skutečného odchodu
                    </h4>
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <Input
                          type="date"
                          value={actualEndInput}
                          onChange={(e) => setActualEndInput(e.target.value)}
                          className="max-w-[200px]"
                        />
                        <Button
                          size="sm"
                          className="inline-flex items-center justify-center gap-2 bg-orange-600 text-white hover:bg-orange-700"
                          title="Potvrdit skutečný odchod"
                          onClick={() => void confirmDepartureWithInput()}
                          disabled={!actualEndInput}
                        >
                          <Check className="size-4" />
                          Potvrdit odchod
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
                <DialogTitle>Vrátit odchod do plánovaných</DialogTitle>
                {revertDialog.departure && (
                  <DialogDescription className="font-medium">
                    {[
                      revertDialog.departure.titleBefore,
                      revertDialog.departure.name,
                      revertDialog.departure.surname,
                      revertDialog.departure.titleAfter,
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
              Opravdu chcete vrátit tento odchod zpět do plánovaných? Skutečné
              datum odchodu bude odstraněno a status se změní na Plánovaný a
              přesune se zpět do plánovaných odchodů.
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setRevertDialog({
                  open: false,
                  departure: null,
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
              disabled={revertDialog.loading}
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
                <DialogTitle>Odchod se neuskutečnil</DialogTitle>
                {cancelDialog.departure && (
                  <DialogDescription className="font-medium">
                    {[
                      cancelDialog.departure.titleBefore,
                      cancelDialog.departure.name,
                      cancelDialog.departure.surname,
                      cancelDialog.departure.titleAfter,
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
                Důvod zrušení odchodu (nepovinné)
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
                placeholder="např. Zaměstnanec zůstal, přešel na jiné oddělení..."
                rows={3}
                className="w-full"
              />
            </div>

            {cancelDialog.departure?.linkedOnboarding && (
              <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  {cancelDialog.departure.linkedOnboarding.label}
                </p>
                <p className="mt-0.5">
                  Propojení s tímto nástupem zůstane jen jako informační
                  poznámka, dokud bude odchod mezi neuskutečněnými.
                </p>
              </div>
            )}

            {(() => {
              const count = cancelDialog.departure?.personalNumber?.trim()
                ? (employeeChangesByPersonalNumber.get(
                    cancelDialog.departure.personalNumber.trim()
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
              odchody&quot;.
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setCancelDialog({
                  open: false,
                  departure: null,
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
              disabled={cancelDialog.loading || isReadonly}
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
        open={lockChecklistDialog.open}
        onOpenChange={(open) => {
          if (!open) {
            setLockChecklistDialog({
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
            <DialogTitle>Uzamknout výstupní list?</DialogTitle>
            <DialogDescription>{lockChecklistDialog.message}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => void lockChecklistDialog.onConfirm?.(false)}
              disabled={lockChecklistDialog.loading}
            >
              Nechat otevřené
            </Button>
            <Button
              variant="default"
              onClick={() => void lockChecklistDialog.onConfirm?.(true)}
              disabled={lockChecklistDialog.loading}
              className="flex items-center gap-2"
            >
              {lockChecklistDialog.loading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              Zamknout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={bulkConfirmOpen}
        onOpenChange={(open) => {
          setBulkConfirmOpen(open)
          if (!open) setBulkConfirmSelected([])
        }}
      >
        <DialogContent
          className="max-w-lg"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Hromadné vyřešení prošlých odchodů</DialogTitle>
            <DialogDescription>
              Vyberte, kterých zaměstnanců se potvrzení týká, a zvolte hromadnou
              akci.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[50vh] space-y-2 overflow-y-auto py-2">
            {overdueUnconfirmed.map((d) => (
              <label
                key={d.id}
                className="flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm"
              >
                <Checkbox
                  checked={bulkConfirmSelected.includes(d.id)}
                  onCheckedChange={(checked) => {
                    setBulkConfirmSelected((prev) =>
                      checked === true
                        ? [...prev, d.id]
                        : prev.filter((id) => id !== d.id)
                    )
                  }}
                />
                <span className="flex-1">
                  <span className="font-medium">
                    {d.name} {d.surname}
                  </span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    plán. odchod {d.plannedEnd.slice(0, 10)}
                  </span>
                </span>
              </label>
            ))}
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={bulkConfirmLoading}
              onClick={() =>
                setBulkConfirmSelected(
                  bulkConfirmSelected.length === overdueUnconfirmed.length
                    ? []
                    : overdueUnconfirmed.map((d) => d.id)
                )
              }
            >
              {bulkConfirmSelected.length === overdueUnconfirmed.length
                ? "Zrušit výběr"
                : "Vybrat vše"}
            </Button>
            <Button
              variant="outline"
              disabled={bulkConfirmLoading || bulkConfirmSelected.length === 0}
              className="gap-1"
              onClick={() =>
                void handleBulkCancelDepartures(
                  overdueUnconfirmed.filter((d) =>
                    bulkConfirmSelected.includes(d.id)
                  )
                )
              }
            >
              <XCircle className="size-3.5" /> Označit jako neuskutečněné
            </Button>
            <Button
              disabled={bulkConfirmLoading || bulkConfirmSelected.length === 0}
              className="gap-1 bg-[#00847C] text-white hover:bg-[#0B6D73]"
              onClick={() =>
                void handleBulkConfirmDepartures(
                  overdueUnconfirmed.filter((d) =>
                    bulkConfirmSelected.includes(d.id)
                  )
                )
              }
            >
              {bulkConfirmLoading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              <Check className="size-3.5" /> Potvrdit jako odešlé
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
            <DialogTitle>Hromadné akce – plánované odchody</DialogTitle>
            <DialogDescription>
              Vyberte záznamy (třeba podle měsíce) a označte je najednou jako
              skutečně odešlé ke dni jejich plánovaného konce, nebo jako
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
                Důvod zrušení (jen pro „Označit jako neuskutečněné“, volitelné)
              </label>
              <Textarea
                value={bulkPlannedReason}
                onChange={(e) => setBulkPlannedReason(e.target.value)}
                rows={2}
                placeholder="např. zaměstnanec vzal výpověď zpět"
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
                    : filteredPlanned.map((d) => d.id)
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
                void handleBulkCancelPlannedDepartures(
                  filteredPlanned.filter((d) =>
                    bulkPlannedSelected.includes(d.id)
                  ),
                  bulkPlannedReason
                )
              }
            >
              <XCircle className="size-3.5" />{" "}
              {bulkPlannedSelected.length === 1
                ? "Neuskutečnil se"
                : "Neuskutečnili se"}
            </Button>
            <Button
              disabled={bulkPlannedLoading || bulkPlannedSelected.length === 0}
              className="gap-1 bg-[#00847C] text-white hover:bg-[#0B6D73]"
              onClick={() =>
                void handleBulkConfirmPlannedDepartures(
                  filteredPlanned.filter((d) =>
                    bulkPlannedSelected.includes(d.id)
                  )
                )
              }
            >
              {bulkPlannedLoading && (
                <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              )}
              <Check className="size-3.5" />{" "}
              {bulkPlannedSelected.length === 1 ? "Odešel" : "Odešli"}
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
            <DialogTitle>Hromadné akce – skutečné odchody</DialogTitle>
            <DialogDescription>
              Vyberte záznamy a vraťte je najednou zpět mezi plánované odchody,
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
                Důvod zrušení (jen pro „Neuskutečnili se“, volitelné)
              </label>
              <Textarea
                value={bulkActualReason}
                onChange={(e) => setBulkActualReason(e.target.value)}
                rows={2}
                placeholder="např. odchod dodatečně zrušen"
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
                    : filteredActual.map((d) => d.id)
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
                void handleBulkCancelActualDepartures(
                  filteredActual.filter((d) =>
                    bulkActualSelected.includes(d.id)
                  ),
                  bulkActualReason
                )
              }
            >
              <XCircle className="size-3.5" />{" "}
              {bulkActualSelected.length === 1
                ? "Neuskutečnil se"
                : "Neuskutečnili se"}
            </Button>
            <Button
              disabled={bulkActualLoading || bulkActualSelected.length === 0}
              className="gap-1 bg-blue-600 text-white hover:bg-blue-700"
              onClick={() =>
                void handleBulkRevertDepartures(
                  filteredActual.filter((d) =>
                    bulkActualSelected.includes(d.id)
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
            <DialogTitle>Hromadné akce – neuskutečněné odchody</DialogTitle>
            <DialogDescription>
              Vyberte záznamy a obnovte je najednou zpět do stavu před zrušením
              (plánované, nebo skutečné, pokud už měly vyplněné skutečné datum
              konce).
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
                    : filteredCancelled.map((d) => d.id)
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
                void handleBulkRestoreDepartures(
                  filteredCancelled.filter((d) =>
                    bulkCancelledSelected.includes(d.id)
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
                <DialogTitle>Obnovit odchod</DialogTitle>
                {restoreCancelledDialog.departure && (
                  <DialogDescription className="font-medium">
                    {[
                      restoreCancelledDialog.departure.titleBefore,
                      restoreCancelledDialog.departure.name,
                      restoreCancelledDialog.departure.surname,
                      restoreCancelledDialog.departure.titleAfter,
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
              Chcete obnovit tento odchod zpět do{" "}
              {restoreCancelledDialog.targetType === "actual"
                ? "skutečných"
                : "plánovaných"}{" "}
              odchodů?
            </p>

            {restoreCancelledDialog.departure?.linkedOnboarding && (
              <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  {restoreCancelledDialog.departure.linkedOnboarding.label}
                </p>
                <p className="mt-0.5">
                  Propojení s tímto nástupem se znovu aktivuje.
                </p>
              </div>
            )}

            {(() => {
              const count =
                restoreCancelledDialog.departure?.personalNumber?.trim()
                  ? (employeeChangesByPersonalNumber.get(
                      restoreCancelledDialog.departure.personalNumber.trim()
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
                  departure: null,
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
                {deleteDialog.departure && (
                  <DialogDescription className="font-medium">
                    {[
                      deleteDialog.departure.titleBefore,
                      deleteDialog.departure.name,
                      deleteDialog.departure.surname,
                      deleteDialog.departure.titleAfter,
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

            {deleteDialog.departure?.linkedOnboarding?.exitDuringProbation &&
              deleteDialog.departure?.probationStopDecision === "STOP" && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                  <p className="font-medium">
                    Tento odchod aktuálně pozastavuje zkušební dobu propojeného
                    nástupu
                    {deleteDialog.departure.linkedOnboarding.positionName
                      ? ` (${deleteDialog.departure.linkedOnboarding.positionName})`
                      : ""}
                    . Smazáním záznamu se zkušební doba znovu aktivuje.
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
                  o informační vazbu, smazáním odchodu se nijak nezmění.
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
                  departure: null,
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
              onClick={confirmDelete}
              disabled={deleteDialog.loading}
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

      <Dialog open={openEdit} onOpenChange={setOpenEdit}>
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
            {editLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
                <span className="ml-2 text-muted-foreground">
                  Načítám data...
                </span>
              </div>
            ) : editId != null && editInitial ? (
              <OffboardingFormUnified
                key={`edit-${editId}-${editContext}`}
                id={editId}
                initial={editInitial}
                mode="edit"
                editContext={editContext}
                excludePersonalNumbers={allPersonalNumbers}
                onSuccess={async (_id, managerNotifyPrompt) => {
                  setOpenEdit(false)
                  setEditId(null)
                  setEditInitial(null)
                  showSuccess("Změny uloženy", "Záznam byl úspěšně upraven.")
                  if (managerNotifyPrompt) {
                    setManagerNotifyPrompt(managerNotifyPrompt)
                  }
                  await reload()
                }}
              />
            ) : (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                Chyba při načítání dat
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
