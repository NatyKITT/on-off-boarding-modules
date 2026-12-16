"use client"

import * as React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { format } from "date-fns"
import { cs } from "date-fns/locale"
import { useLenis } from "lenis/react"
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Edit,
  History as HistoryIcon,
  Info,
  Mail,
  Trash2,
  User,
  UserCheck,
  XCircle,
} from "lucide-react"

import { type Position } from "@/types/position"

import { useIsReadonly } from "@/hooks/use-current-role"
import { useDismissableHighlight } from "@/hooks/use-dismissable-highlight"
import { useFacetedFilter } from "@/hooks/use-faceted-filter"
import { useTextFilter } from "@/hooks/use-text-filter"
import {
  buildChangedFields,
  getEmployeeChangeDetailLabel,
  getEmployeeChangeNameDetailLabel,
  getEmployeeChangePositionDetailLabel,
  getEmployeeChangeTypeLabel,
} from "@/lib/employment-linking"
import {
  buildDistinctOptions,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ActiveFilterChips } from "@/components/common/active-filter-chips"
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
import { SearchInput } from "@/components/common/search-input"
import { CombinedReportLauncher } from "@/components/emails/combined-report-launcher"
import { EmployeeChangeForm } from "@/components/forms/employee-change-form"
import { DeletedRecordsDialog } from "@/components/history/deleted-records-dialog"
import { HistoryDialog } from "@/components/history/history-dialog"

type ChangeType =
  | "POSITION"
  | "NAME"
  | "NAME_AND_POSITION"
  | "MATERNITY_LEAVE"
  | "RETURN_FROM_MATERNITY_LEAVE"
type ChangeStatus = "DRAFT" | "APPLIED" | "CANCELLED"

type ChangeRow = {
  id: number
  type: ChangeType
  status: ChangeStatus
  audience?: string | null
  effectiveDate: string

  titleBefore?: string | null
  name: string
  surname: string
  titleAfter?: string | null
  personalNumber?: string | null
  userEmail?: string | null

  supervisorName?: string | null
  supervisorEmail?: string | null
  supervisorPosition?: string | null
  supervisorDepartment?: string | null
  supervisorUnitName?: string | null
  managerNoticeSentAt?: string | null
  managerNoticeSentBy?: string | null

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
  emailSentAt?: string | null
  appliedAt?: string | null
  targets?: Array<{ id: number; targetType: string; targetId: number }>

  onboardingMatchesCount?: number
  onboardingCancelledMatchesCount?: number
  offboardingMatchesCount?: number
  linkCandidateCount?: number
}

type RawPosition = {
  id?: unknown
  num?: unknown
  name?: unknown
  dept_name?: unknown
  unit_name?: unknown
  personName?: unknown
  personPersonalNumber?: unknown
  personGid?: unknown
}

function normalizePositions(payload: unknown): Position[] {
  const arr = Array.isArray((payload as { data?: unknown })?.data)
    ? (payload as { data: unknown[] }).data
    : Array.isArray(payload)
      ? (payload as unknown[])
      : []

  const raw = arr.filter(
    (value): value is RawPosition =>
      value != null && typeof value === "object" && "num" in value
  )

  return raw.map((value) => ({
    id: String((value.id as string | number | undefined) ?? value.num),
    num: String(value.num as string | number),
    name: typeof value.name === "string" ? value.name : "",
    dept_name: typeof value.dept_name === "string" ? value.dept_name : "",
    unit_name: typeof value.unit_name === "string" ? value.unit_name : "",
    supervisorName: "",
    supervisorEmail: "",
    personName:
      typeof value.personName === "string" ? value.personName : undefined,
    personPersonalNumber:
      typeof value.personPersonalNumber === "string"
        ? value.personPersonalNumber
        : undefined,
    personGid:
      typeof value.personGid === "string" ? value.personGid : undefined,
  }))
}

function normalizeRows(payload: unknown): ChangeRow[] {
  if (Array.isArray(payload)) return payload as ChangeRow[]

  if (
    payload &&
    typeof payload === "object" &&
    Array.isArray((payload as { data?: unknown }).data)
  ) {
    return (payload as { data: ChangeRow[] }).data
  }

  return []
}

function formatDate(value?: string | null) {
  if (!value) return "–"

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? "–"
    : format(date, "d.M.yyyy", { locale: cs })
}

function formatMonth(month: string) {
  const date = new Date(`${month}-01T00:00:00`)

  return Number.isNaN(date.getTime())
    ? month
    : format(date, "LLLL yyyy", { locale: cs })
}

function toEmployeeChangeLink(row: ChangeRow) {
  return { ...row, personalNumber: row.personalNumber ?? null }
}

function fullName(row: ChangeRow) {
  return [
    row.oldTitleBefore || row.titleBefore,
    row.oldName || row.name,
    row.oldSurname || row.surname,
    row.oldTitleAfter || row.titleAfter,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
}

type ChangeFacetKey =
  | "department"
  | "unitName"
  | "position"
  | "changeType"
  | "emailSent"

const CHANGE_TYPE_OPTIONS: MultiSelectOption[] = [
  { value: "NAME", label: getEmployeeChangeTypeLabel("NAME") },
  { value: "POSITION", label: getEmployeeChangeTypeLabel("POSITION") },
  {
    value: "NAME_AND_POSITION",
    label: getEmployeeChangeTypeLabel("NAME_AND_POSITION"),
  },
  {
    value: "MATERNITY_LEAVE",
    label: getEmployeeChangeTypeLabel("MATERNITY_LEAVE"),
  },
  {
    value: "RETURN_FROM_MATERNITY_LEAVE",
    label: getEmployeeChangeTypeLabel("RETURN_FROM_MATERNITY_LEAVE"),
  },
]

const EMAIL_SENT_OPTIONS: MultiSelectOption[] = [
  { value: "SENT", label: "Odesláno" },
  { value: "NOT_SENT", label: "Neodesláno" },
]

function changed(a?: string | null, b?: string | null) {
  return (a ?? null) !== (b ?? null)
}

function hasMeaningfulValue(value?: string | null) {
  return typeof value === "string" && value.trim().length > 0
}

function displayValue(value?: string | null) {
  return hasMeaningfulValue(value) ? value!.trim() : "–"
}

function firstUseful(...values: Array<string | null | undefined>) {
  for (const value of values) {
    if (hasMeaningfulValue(value)) return value!.trim()
  }

  return ""
}

function finalValue(params: {
  oldValue?: string | null
  newValue?: string | null
  fallback?: string | null
}) {
  const { oldValue, newValue, fallback } = params

  if (changed(oldValue, newValue)) {
    return hasMeaningfulValue(newValue) ? newValue!.trim() : ""
  }

  return firstUseful(newValue, oldValue, fallback)
}

function buildEmployeeName(row: ChangeRow) {
  return fullName(row) || "–"
}

function buildNewEmployeeName(row: ChangeRow) {
  const titleBefore = finalValue({
    oldValue: row.oldTitleBefore,
    newValue: row.newTitleBefore,
    fallback: row.titleBefore,
  })
  const name = finalValue({
    oldValue: row.oldName,
    newValue: row.newName,
    fallback: row.name,
  })
  const surname = finalValue({
    oldValue: row.oldSurname,
    newValue: row.newSurname,
    fallback: row.surname,
  })
  const titleAfter = finalValue({
    oldValue: row.oldTitleAfter,
    newValue: row.newTitleAfter,
    fallback: row.titleAfter,
  })

  return [titleBefore, name, surname, titleAfter]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
}

function relatedRecordsCount(row: ChangeRow) {
  return (
    row.linkCandidateCount ??
    (row.onboardingMatchesCount ?? 0) +
      (row.onboardingCancelledMatchesCount ?? 0) +
      (row.offboardingMatchesCount ?? 0)
  )
}

function hasRelatedRecords(row: ChangeRow) {
  return relatedRecordsCount(row) > 0 || Boolean(row.targets?.length)
}

function hasCancelledOnboardingMatch(row: ChangeRow) {
  return (row.onboardingCancelledMatchesCount ?? 0) > 0
}

function relationLabel(row: ChangeRow) {
  const onboarding = row.onboardingMatchesCount ?? 0
  const offboarding = row.offboardingMatchesCount ?? 0

  if (onboarding > 0 && offboarding > 0) {
    return "Propojené nástupy a odchody"
  }

  if (onboarding > 0) return "Propojené nástupy"
  if (offboarding > 0) return "Propojené odchody"
  if (row.targets?.length) return "Historická vazba"

  return "Bez vazby"
}

function InfoLine({
  label,
  value,
  mono = false,
}: {
  label: string
  value?: string | null
  mono?: boolean
}) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-2 text-xs leading-snug">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={
          mono ? "break-words font-mono font-medium" : "break-words font-medium"
        }
      >
        {displayValue(value)}
      </span>
    </div>
  )
}

function EmployeeInfoCell({ row }: { row: ChangeRow }) {
  return (
    <div className="rounded-xl border bg-background p-4 shadow-sm">
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Aktuální zařazení
      </div>

      <div className="space-y-1.5">
        <InfoLine label="Číslo funkce" value={row.oldPositionNum} mono />
        <InfoLine label="Pozice" value={row.oldPositionName} />
        <InfoLine label="Odbor" value={row.oldDepartment} />
        <InfoLine label="Oddělení" value={row.oldUnitName} />
      </div>
    </div>
  )
}

function NewChangeCell({ row }: { row: ChangeRow }) {
  if (
    row.type === "MATERNITY_LEAVE" ||
    row.type === "RETURN_FROM_MATERNITY_LEAVE"
  ) {
    const label =
      row.type === "MATERNITY_LEAVE"
        ? "Odchod na mateřskou/rodičovskou dovolenou"
        : "Návrat z mateřské/rodičovské dovolené"

    return (
      <div className="rounded-xl border border-[#00847C]/25 bg-[#00847C]/5 p-3 shadow-sm">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#00847C]">
          Nově od {formatDate(row.effectiveDate)}
        </div>

        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Změna
          </div>
          <div className="mt-0.5 break-words text-sm font-semibold text-[#00847C]">
            {label}
          </div>
        </div>
      </div>
    )
  }

  const link = toEmployeeChangeLink(row)
  const nameFieldLabel = getEmployeeChangeNameDetailLabel(link)
  const positionFieldLabel = getEmployeeChangePositionDetailLabel(link)
  const newName = buildNewEmployeeName(row)

  const changedFields = buildChangedFields(link)
  const positionNumChanged = changedFields.includes("positionNum")
  const positionNameChanged = changedFields.includes("positionName")
  const departmentChanged = changedFields.includes("department")
  const unitNameChanged = changedFields.includes("unitName")
  const showPosition =
    positionNumChanged ||
    positionNameChanged ||
    departmentChanged ||
    unitNameChanged

  const newPositionNum = finalValue({
    oldValue: row.oldPositionNum,
    newValue: row.newPositionNum,
  })
  const newPositionName = finalValue({
    oldValue: row.oldPositionName,
    newValue: row.newPositionName,
  })
  const newDepartment = finalValue({
    oldValue: row.oldDepartment,
    newValue: row.newDepartment,
  })
  const newUnitName = finalValue({
    oldValue: row.oldUnitName,
    newValue: row.newUnitName,
  })

  return (
    <div className="rounded-xl border border-[#00847C]/25 bg-[#00847C]/5 p-4 shadow-sm">
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#00847C]">
        Nově od {formatDate(row.effectiveDate)}
      </div>

      <div className="space-y-3">
        {nameFieldLabel && (
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {nameFieldLabel}
            </div>
            <div className="mt-0.5 break-words text-sm font-semibold text-[#00847C]">
              {newName || "–"}
            </div>
          </div>
        )}

        {showPosition && (
          <div className="space-y-1.5">
            {nameFieldLabel && <div className="h-px bg-[#00847C]/15" />}
            {positionFieldLabel && (
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {positionFieldLabel}
              </div>
            )}
            {positionNumChanged && (
              <InfoLine label="Číslo funkce" value={newPositionNum} mono />
            )}
            {positionNameChanged && (
              <InfoLine label="Pozice" value={newPositionName} />
            )}
            {departmentChanged && (
              <InfoLine label="Odbor" value={newDepartment} />
            )}
            {unitNameChanged && (
              <InfoLine label="Oddělení" value={newUnitName} />
            )}
          </div>
        )}

        {!nameFieldLabel && !showPosition && (
          <div className="text-xs text-muted-foreground">Beze změny údajů</div>
        )}
      </div>
    </div>
  )
}

function groupByYearAndMonth(rows: ChangeRow[]) {
  const grouped: Record<string, Record<string, ChangeRow[]>> = {}

  for (const row of rows) {
    const year = row.effectiveDate?.slice(0, 4) || "bez-roku"
    const month = row.effectiveDate?.slice(0, 7) || "bez-data"

    grouped[year] ??= {}
    grouped[year][month] ??= []
    grouped[year][month].push(row)
  }

  return grouped
}

function getLatestYearAndMonth(rows: ChangeRow[]) {
  if (!rows.length) return null

  const latest = [...rows].sort(
    (a, b) =>
      new Date(b.effectiveDate).getTime() - new Date(a.effectiveDate).getTime()
  )[0]

  if (!latest?.effectiveDate) return null

  return {
    year: latest.effectiveDate.slice(0, 4),
    month: latest.effectiveDate.slice(0, 7),
  }
}

function getAllYearsAndMonths(
  grouped: Record<string, Record<string, ChangeRow[]>>
): { years: string[]; months: string[] } {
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
        <div className="min-w-[1790px]">{children}</div>
      </div>
    </div>
  )
}

export default function EmployeeChangesPage() {
  const sp = useSearchParams()
  const router = useRouter()
  const lenis = useLenis()
  const qpHighlightId = sp.get("highlight")
  const isReadonly = useIsReadonly()

  const [highlightedRowId, setHighlightedRowId] = useState<number | null>(null)

  const [rows, setRows] = useState<ChangeRow[]>([])
  const [positions, setPositions] = useState<Position[]>([])
  const [loading, setLoading] = useState(true)
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)
  const [loadingPositions, setLoadingPositions] = useState(false)

  const [openNew, setOpenNew] = useState(false)
  const [openEdit, setOpenEdit] = useState(false)
  const [editRow, setEditRow] = useState<ChangeRow | null>(null)

  const [monthFilter, setMonthFilter] = useState("")

  const [expandedYears, setExpandedYears] = useState<string[]>([])
  const [expandedMonths, setExpandedMonths] = useState<string[]>([])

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

  const [deleteDialog, setDeleteDialog] = useState<{
    open: boolean
    row: ChangeRow | null
    loading: boolean
  }>({ open: false, row: null, loading: false })

  const [managerNotifyPrompt, setManagerNotifyPrompt] =
    useState<ManagerNotifyPrompt>(null)

  const [linkDialog, setLinkDialog] = useState<{
    open: boolean
    row: ChangeRow | null
    loading: boolean
    linking: boolean
    matches: Array<{
      id: number
      name: string
      surname: string
      positionName?: string | null
      department?: string | null
      date?: string | null
      kind: "onboarding" | "offboarding"
      isActual: boolean
      isCancelled: boolean
    }>
  }>({ open: false, row: null, loading: false, linking: false, matches: [] })

  const showSuccess = React.useCallback((title: string, message: string) => {
    setSuccessModal({ open: true, title, message })
  }, [])

  const showError = React.useCallback((title: string, message: string) => {
    setErrorModal({ open: true, title, message })
  }, [])

  const reload = React.useCallback(async () => {
    setLoading(true)

    try {
      const res = await fetch("/api/zmeny", { cache: "no-store" })
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Nepodařilo se načíst změny.")
      }

      setRows(normalizeRows(json))
    } catch (err) {
      showError(
        "Chyba při načítání",
        err instanceof Error ? err.message : "Nepodařilo se načíst změny."
      )
      setRows([])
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
    } catch {
      showError("Chyba", "Nepodařilo se načíst pozice.")
    } finally {
      setLoadingPositions(false)
    }
  }, [positions.length, showError])

  useEffect(() => {
    void reload()
  }, [reload])

  const activeRows = useMemo(
    () => rows.filter((row) => row.status !== "CANCELLED"),
    [rows]
  )

  const getSearchableText = React.useCallback(
    (row: ChangeRow) => [
      fullName(row),
      row.personalNumber,
      row.oldTitleBefore,
      row.newTitleBefore,
      row.oldName,
      row.newName,
      row.oldSurname,
      row.newSurname,
      row.oldTitleAfter,
      row.newTitleAfter,
      row.oldDepartment,
      row.newDepartment,
      row.oldUnitName,
      row.newUnitName,
      row.oldPositionName,
      row.newPositionName,
      row.oldPositionNum,
      row.newPositionNum,
      row.notes,
    ],
    []
  )

  const { query, setQuery, filterRows } = useTextFilter(getSearchableText)
  const isSearching = query.trim() !== ""

  const dateFilteredRows = useMemo(() => {
    // Při aktivním hledání jménem se měsíční filtr ignoruje - vyhledávání
    // musí najít člověka bez ohledu na to, jaký měsíc/rok je zrovna vybraný.
    if (!monthFilter || isSearching) return activeRows

    return activeRows.filter(
      (row) => row.effectiveDate?.slice(0, 7) === monthFilter
    )
  }, [activeRows, monthFilter, isSearching])

  const searchedRows = useMemo(
    () => filterRows(dateFilteredRows),
    [dateFilteredRows, filterRows]
  )

  const changeFacets = useMemo(
    () => ({
      department: (row: ChangeRow) => [row.oldDepartment, row.newDepartment],
      unitName: (row: ChangeRow) => [row.oldUnitName, row.newUnitName],
      position: (row: ChangeRow) => [row.oldPositionName, row.newPositionName],
      changeType: (row: ChangeRow) => [row.type],
      emailSent: (row: ChangeRow) => [row.emailSentAt ? "SENT" : "NOT_SENT"],
    }),
    []
  )

  const {
    filters: facetFilters,
    setFacetValues: setFacetFilter,
    clearAll: clearAllFacetFilters,
    filteredRows,
    availableValues,
  } = useFacetedFilter<ChangeRow, ChangeFacetKey>(searchedRows, changeFacets)

  const departmentOptionsAll = useMemo(
    () =>
      buildDistinctOptions(
        activeRows.flatMap((row) => [row.oldDepartment, row.newDepartment])
      ),
    [activeRows]
  )
  const departmentOptions = useMemo(
    () =>
      filterAvailableOptions(departmentOptionsAll, availableValues.department),
    [departmentOptionsAll, availableValues.department]
  )

  const unitOptionsAll = useMemo(
    () =>
      buildDistinctOptions(
        activeRows.flatMap((row) => [row.oldUnitName, row.newUnitName])
      ),
    [activeRows]
  )
  const unitOptions = useMemo(
    () => filterAvailableOptions(unitOptionsAll, availableValues.unitName),
    [unitOptionsAll, availableValues.unitName]
  )

  const positionOptionsAll = useMemo(
    () =>
      buildDistinctOptions(
        activeRows.flatMap((row) => [row.oldPositionName, row.newPositionName])
      ),
    [activeRows]
  )
  const positionOptions = useMemo(
    () => filterAvailableOptions(positionOptionsAll, availableValues.position),
    [positionOptionsAll, availableValues.position]
  )

  const changeTypeOptions = useMemo(
    () =>
      filterAvailableOptions(CHANGE_TYPE_OPTIONS, availableValues.changeType),
    [availableValues.changeType]
  )

  const emailSentOptions = useMemo(
    () => filterAvailableOptions(EMAIL_SENT_OPTIONS, availableValues.emailSent),
    [availableValues.emailSent]
  )

  const grouped = useMemo(
    () => groupByYearAndMonth(filteredRows),
    [filteredRows]
  )

  const isAnyFilterActive =
    query.trim() !== "" ||
    monthFilter !== "" ||
    facetFilters.department.length > 0 ||
    facetFilters.unitName.length > 0 ||
    facetFilters.position.length > 0 ||
    facetFilters.changeType.length > 0 ||
    facetFilters.emailSent.length > 0

  const expandInitRef = React.useRef(false)

  useEffect(() => {
    if (!expandInitRef.current) {
      expandInitRef.current = true
      if (expandedYears.length > 0 || expandedMonths.length > 0) {
        return
      }
    }

    if (isAnyFilterActive) {
      const { years, months } = getAllYearsAndMonths(grouped)
      setExpandedYears(years)
      setExpandedMonths(months)
      return
    }

    const latest = getLatestYearAndMonth(filteredRows)

    setExpandedYears(latest?.year ? [latest.year] : [])
    setExpandedMonths(latest?.month ? [latest.month] : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filteredRows,
    grouped,
    isAnyFilterActive,
    setExpandedYears,
    setExpandedMonths,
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
      const latest = getLatestYearAndMonth(activeRows)
      setExpandedYears(latest?.year ? [latest.year] : [])
      setExpandedMonths(latest?.month ? [latest.month] : [])
    }

    appliedHighlightRef.current = null
    setHighlightedRowId(null)
  }, [
    qpHighlightId,
    isAnyFilterActive,
    activeRows,
    setExpandedYears,
    setExpandedMonths,
  ])

  useEffect(() => {
    if (!qpHighlightId) return

    const hasLocalFilters =
      query.trim() !== "" ||
      monthFilter !== "" ||
      facetFilters.department.length > 0 ||
      facetFilters.unitName.length > 0 ||
      facetFilters.position.length > 0 ||
      facetFilters.changeType.length > 0 ||
      facetFilters.emailSent.length > 0

    if (hasLocalFilters) {
      router.replace("/zmeny")
    }
  }, [qpHighlightId, query, monthFilter, facetFilters, router])

  const expandOnlyChangeMonth = React.useCallback((row: ChangeRow) => {
    if (!row.effectiveDate) return

    const year = row.effectiveDate.slice(0, 4)
    const month = row.effectiveDate.slice(0, 7)

    setExpandedYears([year])
    setExpandedMonths([month])
  }, [])

  useEffect(() => {
    if (!qpHighlightId) return
    if (appliedHighlightRef.current === qpHighlightId) return

    const id = Number(qpHighlightId)
    const row = rows.find((r) => r.id === id)
    if (!row) return

    appliedHighlightRef.current = qpHighlightId
    selfClearedHighlightRef.current = true

    setQuery("")
    clearAllFacetFilters()
    setMonthFilter("")
    expandOnlyChangeMonth(row)

    setHighlightedRowId(id)
  }, [
    qpHighlightId,
    rows,
    expandOnlyChangeMonth,
    clearAllFacetFilters,
    setQuery,
    setMonthFilter,
  ])

  useEffect(() => {
    if (!highlightedRowId) return

    let cancelled = false
    let attempts = 0
    const targetId = `change-row-${highlightedRowId}`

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

      const row = rows.find((r) => r.id === highlightedRowId)
      if (row) expandOnlyChangeMonth(row)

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
  }, [highlightedRowId, rows, expandOnlyChangeMonth, lenis])

  const clearRowRing = React.useCallback(() => setHighlightedRowId(null), [])
  useDismissableHighlight(highlightedRowId, clearRowRing)

  function toggleYear(year: string) {
    setExpandedYears((prev) =>
      prev.includes(year)
        ? prev.filter((item) => item !== year)
        : [...prev, year]
    )
  }

  function toggleMonth(month: string) {
    setExpandedMonths((prev) =>
      prev.includes(month)
        ? prev.filter((item) => item !== month)
        : [...prev, month]
    )
  }

  function openEditDialog(row: ChangeRow) {
    setEditRow(row)
    setOpenEdit(true)

    if (positions.length === 0) void loadPositions()
  }

  async function openLinkDialog(row: ChangeRow) {
    setLinkDialog({
      open: true,
      row,
      loading: true,
      linking: false,
      matches: [],
    })

    try {
      const res = await fetch(`/api/zmeny/${row.id}/dopad`, {
        cache: "no-store",
      })
      const json = await res.json().catch(() => null)

      if (!res.ok || json?.status !== "success") {
        setLinkDialog((prev) => ({ ...prev, loading: false, matches: [] }))
        return
      }

      const data = json.data as {
        onboardingMatches: Array<{
          id: number
          name: string
          surname: string
          positionName?: string
          department?: string
          actualStart?: string
          plannedStart?: string
          cancelledAt?: string | null
        }>
        offboardingMatches: Array<{
          id: number
          name: string
          surname: string
          positionName?: string
          department?: string
          actualEnd?: string
          plannedEnd?: string
        }>
      }

      const matches = [
        ...data.onboardingMatches.map((match) => ({
          ...match,
          date: match.actualStart ?? match.plannedStart ?? null,
          kind: "onboarding" as const,
          isActual: Boolean(match.actualStart),
          isCancelled: Boolean(match.cancelledAt),
        })),
        ...data.offboardingMatches.map((match) => ({
          ...match,
          date: match.actualEnd ?? match.plannedEnd ?? null,
          kind: "offboarding" as const,
          isActual: Boolean(match.actualEnd),
          isCancelled: false,
        })),
      ]

      setLinkDialog((prev) => ({ ...prev, loading: false, matches }))
    } catch {
      setLinkDialog((prev) => ({ ...prev, loading: false, matches: [] }))
    }
  }

  async function handleDelete() {
    const row = deleteDialog.row
    if (!row) return

    setDeleteDialog((prev) => ({ ...prev, loading: true }))

    try {
      const res = await fetch(`/api/zmeny/${row.id}`, { method: "DELETE" })
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Smazání se nezdařilo.")
      }

      setDeleteDialog({ open: false, row: null, loading: false })
      showSuccess("Změna smazána", "Záznam byl přesunut mezi smazané.")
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

  const ChangeTableRow = ({ row }: { row: ChangeRow }) => {
    const hasRelated = hasRelatedRecords(row)
    const isHighlighted = row.id === highlightedRowId

    return (
      <TableRow
        id={`change-row-${row.id}`}
        className={
          isHighlighted
            ? "border-y-2 border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/30"
            : undefined
        }
      >
        <TableCell
          className={`sticky left-0 z-10 w-[210px] min-w-[210px] border-r align-top ${
            isHighlighted ? "bg-amber-50 dark:bg-amber-950/30" : "bg-background"
          }`}
        >
          <div className="flex items-start gap-2">
            <User className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <div
                className="truncate py-0.5 text-sm font-semibold leading-normal"
                title={buildEmployeeName(row)}
              >
                {buildEmployeeName(row)}
              </div>
              {row.personalNumber && (
                <div className="font-mono text-xs text-muted-foreground">
                  #{row.personalNumber}
                </div>
              )}
            </div>
          </div>
        </TableCell>

        <TableCell className="w-[320px] min-w-[320px] align-top">
          <EmployeeInfoCell row={row} />
        </TableCell>

        <TableCell className="w-[190px] min-w-[190px] align-top">
          <div className="flex flex-col items-start gap-1.5">
            <Badge
              variant="outline"
              className="whitespace-normal rounded-md px-3 py-1.5 text-xs leading-snug"
            >
              {getEmployeeChangeDetailLabel(toEmployeeChangeLink(row))}
            </Badge>

            {((row.onboardingMatchesCount ?? 0) > 0 ||
              (row.offboardingMatchesCount ?? 0) > 0 ||
              Boolean(row.targets?.length)) && (
              <button
                type="button"
                onClick={() => void openLinkDialog(row)}
                className="inline-flex max-w-full items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 transition hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300 dark:hover:bg-amber-900/30"
                title="Zobrazit související záznamy"
              >
                <span className="truncate">{relationLabel(row)}</span>
              </button>
            )}

            {hasCancelledOnboardingMatch(row) && (
              <button
                type="button"
                onClick={() => void openLinkDialog(row)}
                className="inline-flex max-w-full items-center rounded-full border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/20 dark:text-slate-300 dark:hover:bg-slate-900/30"
                title="Zobrazit související záznamy"
              >
                <span className="truncate">Neuskutečněné nástupy</span>
              </button>
            )}
          </div>
        </TableCell>

        <TableCell className="w-[130px] min-w-[130px] whitespace-nowrap align-top text-sm">
          {formatDate(row.effectiveDate)}
        </TableCell>

        <TableCell className="w-[360px] min-w-[360px] align-top">
          <NewChangeCell row={row} />
        </TableCell>

        <TableCell className="w-[180px] min-w-[180px] align-top">
          {row.userEmail ? (
            <div className="flex items-center gap-1.5 text-sm">
              <Mail className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate" title={row.userEmail}>
                {row.userEmail}
              </span>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">–</span>
          )}
        </TableCell>

        <TableCell className="w-[200px] min-w-[200px] align-top">
          <PersonSnapshotCard
            icon={UserCheck}
            iconClassName="text-blue-600"
            size="sm"
            name={row.supervisorName}
            email={row.supervisorEmail}
            position={row.supervisorPosition}
            department={row.supervisorDepartment}
            unitName={row.supervisorUnitName}
            footer={
              row.supervisorEmail ? (
                <ManagerNoticeStatusRow
                  sentAt={row.managerNoticeSentAt}
                  sentBy={row.managerNoticeSentBy}
                />
              ) : undefined
            }
          />
        </TableCell>

        <TableCell className="w-[135px] min-w-[135px] align-top">
          {row.emailSentAt ? (
            <div className="flex flex-col gap-0.5 text-xs text-green-700">
              <span className="inline-flex items-center gap-1 font-medium">
                <CheckCircle className="size-3" />
                Odesláno
              </span>
              <span className="pl-4 text-[10px] text-muted-foreground">
                {formatDate(row.emailSentAt)}
              </span>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">–</span>
          )}
        </TableCell>

        <TableCell className="w-[230px] min-w-[230px] whitespace-nowrap text-right align-top">
          <div className="flex justify-end gap-1">
            {hasRelated && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void openLinkDialog(row)}
                title="Související evidence"
                className="text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:hover:bg-amber-950"
              >
                <Info className="size-4" />
                <span className="ml-1 hidden sm:inline">Propojené změny</span>
              </Button>
            )}

            {!isReadonly && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => openEditDialog(row)}
                title="Upravit záznam"
              >
                <Edit className="size-4" />
                <span className="ml-1 hidden sm:inline">Upravit</span>
              </Button>
            )}

            <HistoryDialog
              id={row.id}
              kind="employee-change"
              trigger={
                <Button size="sm" variant="outline" title="Historie změn">
                  <HistoryIcon className="size-4" />
                </Button>
              }
            />

            {!isReadonly && (
              <ManagerSendNoticeDialog
                kind="EMPLOYEE_CHANGE"
                recordId={row.id}
                employeeName={fullName(row)}
                hasManager={Boolean(row.supervisorEmail)}
              />
            )}

            {!isReadonly && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setDeleteDialog({ open: true, row, loading: false })
                }
                title="Smazat záznam"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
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
    <div className="flex size-full min-h-0 min-w-0 flex-col gap-4 overflow-x-hidden px-3 pb-8 sm:px-4 lg:px-8">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold tracking-tight">
          Zaměstnanecké změny
        </h1>
        <p className="text-muted-foreground">
          Správa změn jména, titulů, pozic a odborů
        </p>
      </div>

      {!hasLoadedOnce ? (
        <ListPageSkeleton />
      ) : (
        <>
          <div className="flex flex-col gap-2 rounded-lg border bg-muted/20 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Hledat podle jména, osobního čísla, odboru, pozice…"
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
                label="Typ změny"
                options={changeTypeOptions}
                selected={facetFilters.changeType}
                onChange={(values) => setFacetFilter("changeType", values)}
                searchPlaceholder="Hledat typ změny…"
                emptyText="Žádný typ nenalezen."
              />
              <MultiSelectFilter
                label="Odeslání reportu"
                options={emailSentOptions}
                selected={facetFilters.emailSent}
                onChange={(values) => setFacetFilter("emailSent", values)}
                searchPlaceholder="Hledat stav odeslání…"
                emptyText="Žádný stav nenalezen."
              />

              <MonthFilter
                label="Datum účinnosti změny"
                value={monthFilter}
                onChange={setMonthFilter}
              />
            </div>

            <ActiveFilterChips
              groups={[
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
                  key: "changeType",
                  label: "Typ změny",
                  values: facetFilters.changeType.map((value) => ({
                    value,
                    label:
                      CHANGE_TYPE_OPTIONS.find((o) => o.value === value)
                        ?.label ?? value,
                  })),
                  onRemove: (value) =>
                    setFacetFilter(
                      "changeType",
                      facetFilters.changeType.filter((v) => v !== value)
                    ),
                },
                {
                  key: "emailSent",
                  label: "Odeslání reportu",
                  values: facetFilters.emailSent.map((value) => ({
                    value,
                    label:
                      EMAIL_SENT_OPTIONS.find((o) => o.value === value)
                        ?.label ?? value,
                  })),
                  onRemove: (value) =>
                    setFacetFilter(
                      "emailSent",
                      facetFilters.emailSent.filter((v) => v !== value)
                    ),
                },
              ]}
              onClearAll={clearAllFacetFilters}
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            {!isReadonly && (
              <Dialog
                open={openNew}
                onOpenChange={(open) => {
                  setOpenNew(open)
                  if (open && positions.length === 0) void loadPositions()
                }}
              >
                <DialogTrigger asChild>
                  <Button className="inline-flex w-full items-center justify-center gap-2 bg-[#00847C] text-white hover:bg-[#0B6D73] sm:w-auto">
                    Přidat novou změnu
                  </Button>
                </DialogTrigger>

                <DialogContent
                  className="flex max-h-[90vh] max-w-5xl flex-col gap-0 overflow-hidden p-0"
                  onInteractOutside={(event) => event.preventDefault()}
                >
                  <DialogTitle className="shrink-0 border-b px-6 py-4">
                    Přidat novou změnu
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
                      <EmployeeChangeForm
                        positions={positions}
                        mode="create"
                        onSuccess={async () => {
                          setOpenNew(false)
                          await reload()
                        }}
                      />
                    )}
                  </div>
                </DialogContent>
              </Dialog>
            )}

            {!isReadonly && (
              <div className="w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto">
                <DeletedRecordsDialog
                  kind="employee-change"
                  title="Smazané změny"
                  triggerLabel="Smazané záznamy"
                  successEvent="employee-change:deleted"
                  onRestore={(prompt) => {
                    if (prompt) setManagerNotifyPrompt(prompt)
                    void reload()
                  }}
                />
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="size-8 animate-spin rounded-full border-b-2 border-current" />
                <span className="ml-2 text-muted-foreground">
                  Načítám změny...
                </span>
              </div>
            ) : Object.keys(grouped).length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <CalendarDays className="mb-4 size-12 text-muted-foreground" />
                  <p className="text-lg font-medium text-muted-foreground">
                    Žádné změny k zobrazení
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Přidejte první záznam pomocí tlačítka výše
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="min-w-0 space-y-5 pb-2">
                {Object.keys(grouped)
                  .sort((a, b) => b.localeCompare(a))
                  .map((year) => {
                    const yearData = grouped[year]
                    const yearCount = Object.values(yearData).reduce(
                      (sum, monthRows) => sum + monthRows.length,
                      0
                    )
                    const isYearExpanded = expandedYears.includes(year)
                    const yearMonthKeys = Object.keys(yearData)
                    const allMonthsExpanded = yearMonthKeys.every((month) =>
                      expandedMonths.includes(month)
                    )

                    return (
                      <Collapsible key={year} open={isYearExpanded}>
                        <div className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-slate-100 p-3 transition-colors hover:bg-slate-200 dark:bg-slate-900/40 dark:hover:bg-slate-900/60">
                          <CollapsibleTrigger
                            onClick={() => toggleYear(year)}
                            className="flex min-w-0 flex-1 items-center gap-2"
                          >
                            {isYearExpanded ? (
                              <ChevronDown className="size-4" />
                            ) : (
                              <ChevronRight className="size-4" />
                            )}
                            <CalendarDays className="size-4 text-slate-700 dark:text-slate-300" />
                            <span className="text-lg font-semibold">
                              {year}
                            </span>
                          </CollapsibleTrigger>

                          <Badge variant="outline">{yearCount}</Badge>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setExpandedMonths((prev) =>
                                allMonthsExpanded
                                  ? prev.filter(
                                      (month) => !yearMonthKeys.includes(month)
                                    )
                                  : Array.from(
                                      new Set([...prev, ...yearMonthKeys])
                                    )
                              )

                              if (!allMonthsExpanded) {
                                setExpandedYears((prev) =>
                                  prev.includes(year) ? prev : [...prev, year]
                                )
                              }
                            }}
                          >
                            {allMonthsExpanded ? "Sbalit vše" : "Zobrazit vše"}
                          </Button>
                        </div>

                        <CollapsibleContent className="mt-3 space-y-4">
                          {Object.keys(yearData)
                            .sort((a, b) => b.localeCompare(a))
                            .map((month) => {
                              const monthData = yearData[month]
                              const isMonthExpanded =
                                expandedMonths.includes(month)

                              return (
                                <Collapsible key={month} open={isMonthExpanded}>
                                  <CollapsibleTrigger
                                    onClick={() => toggleMonth(month)}
                                    className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-violet-50 p-2 transition-colors hover:bg-violet-100 dark:bg-violet-900/20 dark:hover:bg-violet-900/30"
                                  >
                                    {isMonthExpanded ? (
                                      <ChevronDown className="size-4" />
                                    ) : (
                                      <ChevronRight className="size-4" />
                                    )}
                                    <CalendarDays className="size-4 text-violet-600" />
                                    <span className="font-medium">
                                      {formatMonth(month)}
                                    </span>
                                    <Badge
                                      variant="outline"
                                      className="ml-auto"
                                    >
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
                                                <TableHead className="sticky left-0 z-10 w-[210px] min-w-[210px] border-r bg-background">
                                                  Zaměstnanec
                                                </TableHead>
                                                <TableHead className="w-[320px] min-w-[320px]">
                                                  Další info
                                                </TableHead>
                                                <TableHead className="w-[190px] min-w-[190px]">
                                                  Typ změny
                                                </TableHead>
                                                <TableHead className="w-[130px] min-w-[130px] whitespace-nowrap">
                                                  Účinnost změny
                                                </TableHead>
                                                <TableHead className="w-[360px] min-w-[360px]">
                                                  Nová změna
                                                </TableHead>
                                                <TableHead className="w-[180px] min-w-[180px]">
                                                  Kontakt
                                                </TableHead>
                                                <TableHead className="w-[200px] min-w-[200px]">
                                                  Vedoucí
                                                </TableHead>
                                                <TableHead className="w-[135px] min-w-[135px] whitespace-nowrap">
                                                  Odeslání reportu
                                                </TableHead>
                                                <TableHead className="w-[230px] min-w-[230px] text-right">
                                                  Akce
                                                </TableHead>
                                              </TableRow>
                                            </TableHeader>

                                            <TableBody>
                                              {monthData.map((row) => (
                                                <ChangeTableRow
                                                  key={row.id}
                                                  row={row}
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
            {!isReadonly && (
              <div className="flex justify-end pt-4">
                <div className="flex items-center gap-2">
                  <CombinedReportLauncher
                    defaultAudience="ONBOARDING_GROUP"
                    defaultKind="actual"
                    context="zmeny"
                  />
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <Dialog
        open={openEdit}
        onOpenChange={(open) => {
          setOpenEdit(open)
          if (!open) setEditRow(null)
          if (open && positions.length === 0) void loadPositions()
        }}
      >
        <DialogContent
          className="flex max-h-[90vh] max-w-5xl flex-col gap-0 overflow-hidden p-0"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogTitle className="shrink-0 border-b px-6 py-4">
            Upravit změnu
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
            ) : editRow ? (
              <EmployeeChangeForm
                key={`edit-${editRow.id}`}
                positions={positions}
                id={editRow.id}
                mode="edit"
                initial={editRow as unknown as Record<string, unknown>}
                onSuccess={async (_id, managerNotifyPrompt) => {
                  setOpenEdit(false)
                  setEditRow(null)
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

      <Dialog
        open={linkDialog.open}
        onOpenChange={(open) => setLinkDialog((prev) => ({ ...prev, open }))}
      >
        <DialogContent
          className="max-w-lg"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/20">
                <Info className="size-5 text-amber-700 dark:text-amber-400" />
              </div>
              <div>
                <DialogTitle>Související evidence</DialogTitle>
                <DialogDescription>
                  {linkDialog.row && (
                    <>
                      {fullName(linkDialog.row)}
                      {linkDialog.row.personalNumber && (
                        <span className="ml-2 font-mono text-xs">
                          #{linkDialog.row.personalNumber}
                        </span>
                      )}
                    </>
                  )}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {linkDialog.loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="size-6 animate-spin rounded-full border-2 border-current border-t-transparent" />
              <span className="ml-2 text-sm text-muted-foreground">
                Hledám záznamy…
              </span>
            </div>
          ) : linkDialog.matches.length === 0 ? (
            <div className="rounded-lg border bg-muted/40 p-4 text-sm text-muted-foreground">
              Nebyl nalezen žádný nástup ani odchod pro toto osobní číslo.
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Záznamy se dohledaly automaticky podle osobního čísla. Změna se
                do nástupů ani odchodů nepropisuje; jde pouze o informační
                evidenci.
              </p>
              <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border p-2">
                {linkDialog.matches.map((match) => (
                  <div
                    key={`${match.kind}-${match.id}`}
                    className="flex items-start justify-between gap-2 rounded-md border bg-muted/30 p-2 text-sm"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        {match.kind === "onboarding" ? "Nástup" : "Odchod"}
                      </Badge>
                      <div className="min-w-0">
                        <div className="font-medium">
                          {match.name} {match.surname}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {[
                            match.positionName,
                            match.department,
                            match.date ? formatDate(match.date) : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                        {match.isCancelled && (
                          <div className="mt-0.5 text-xs italic text-muted-foreground">
                            Neuskutečněný nástup
                          </div>
                        )}
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() =>
                        router.push(
                          match.kind === "onboarding"
                            ? `/nastupy?highlight=${match.id}&status=${
                                match.isCancelled
                                  ? "cancelled"
                                  : match.isActual
                                    ? "actual"
                                    : "planned"
                              }`
                            : `/odchody?highlight=${match.id}&status=${match.isActual ? "actual" : "planned"}`
                        )
                      }
                    >
                      Otevřít
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setLinkDialog({
                  open: false,
                  row: null,
                  loading: false,
                  linking: false,
                  matches: [],
                })
              }
            >
              Zavřít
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
                <DialogTitle>Smazat změnu?</DialogTitle>
                {deleteDialog.row && (
                  <DialogDescription className="font-medium">
                    {fullName(deleteDialog.row)}
                  </DialogDescription>
                )}
              </div>
            </div>
          </DialogHeader>
          <div className="space-y-3">
            {deleteDialog.row && hasRelatedRecords(deleteDialog.row) && (
              <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  {(deleteDialog.row.onboardingMatchesCount ?? 0) > 0 ||
                  (deleteDialog.row.offboardingMatchesCount ?? 0) > 0
                    ? relationLabel(deleteDialog.row)
                    : hasCancelledOnboardingMatch(deleteDialog.row)
                      ? "Neuskutečněné nástupy"
                      : relationLabel(deleteDialog.row)}
                </p>
                <p className="mt-0.5">
                  Ke stejnému osobnímu číslu existuje záznam v nástupech nebo
                  odchodech – jde jen o informační vazbu, smazáním změny se
                  nijak nezmění.
                </p>
              </div>
            )}

            <p className="text-sm text-muted-foreground">
              Záznam bude přesunut mezi smazané. Lze obnovit přes &#34;Smazané
              záznamy&#34;.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() =>
                setDeleteDialog({ open: false, row: null, loading: false })
              }
              disabled={deleteDialog.loading}
            >
              Zrušit
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleDelete()}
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
        open={successModal.open}
        onOpenChange={(open) => setSuccessModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="sm:max-w-md">
          <div className="flex items-center gap-4">
            <CheckCircle className="size-12 text-green-500" />
            <div className="space-y-2">
              <DialogTitle className="text-lg font-semibold">
                {successModal.title}
              </DialogTitle>
              <p className="text-sm text-muted-foreground">
                {successModal.message}
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              onClick={() =>
                setSuccessModal((prev) => ({ ...prev, open: false }))
              }
            >
              OK
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={errorModal.open}
        onOpenChange={(open) => setErrorModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="sm:max-w-md">
          <div className="flex items-center gap-4">
            <XCircle className="size-12 text-red-500" />
            <div className="space-y-2">
              <DialogTitle className="text-lg font-semibold">
                {errorModal.title}
              </DialogTitle>
              <p className="text-sm text-muted-foreground">
                {errorModal.message}
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              variant="outline"
              onClick={() =>
                setErrorModal((prev) => ({ ...prev, open: false }))
              }
            >
              Zavřít
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ManagerNotifyDialog
        prompt={managerNotifyPrompt}
        onClose={() => setManagerNotifyPrompt(null)}
      />
    </div>
  )
}
