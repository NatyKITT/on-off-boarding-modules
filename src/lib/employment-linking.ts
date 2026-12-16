export type DateLike = Date | string | null | undefined

export type LinkableWithPersonalNumber = {
  personalNumber?: string | null
}

export type MinimalOffboardingLink = {
  id: number
  personalNumber: string | null
  plannedEnd: DateLike
  actualEnd: DateLike
  probationStopDecision?: "STOP" | "KEEP" | null
  probationStopDecisionAt?: DateLike
  probationStopDecisionBy?: string | null
  probationStopNote?: string | null
}

export type MinimalOnboardingLink = {
  id: number
  personalNumber: string | null
  plannedStart: DateLike
  actualStart: DateLike
  probationEnd: DateLike
  positionName?: string | null
  cancelledAt?: DateLike
}

export type MinimalEmployeeChangeLink = {
  id: number
  personalNumber: string | null
  type: string
  status: string
  effectiveDate: DateLike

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
}

export type LinkedOffboardingInfo = {
  id: number
  plannedEnd: string | null
  actualEnd: string | null
  exitDate: string | null
  isActualExit: boolean
  leftDuringProbation: boolean
  probationStopDecision: "STOP" | "KEEP" | null
  probationStopDecisionAt: string | null
  probationStopDecisionBy: string | null
  probationStopNote: string | null
  probationShouldBeStopped: boolean
  rowMuted: boolean
  label: string
  description: string
}

export type LinkedOnboardingInfo = {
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

export type LinkedEmployeeChangeInfo = {
  id: number
  type: string
  status: string
  effectiveDate: string | null
  affectsName: boolean
  affectsPosition: boolean
  isApplied: boolean
  label: string
  description: string

  changedFields?: string[]
  detail?: string
  effectiveDateLabel?: string
  rowMuted?: boolean
}

export function normalizePersonalNumber(value?: string | null) {
  return (value ?? "").replace(/\s+/g, "").trim()
}

export function collectNormalizedPersonalNumbers<
  T extends LinkableWithPersonalNumber,
>(rows: T[]) {
  return Array.from(
    new Set(
      rows
        .map((row) => normalizePersonalNumber(row.personalNumber))
        .filter((value): value is string => value.length > 0)
    )
  )
}

export function groupByNormalizedPersonalNumber<
  T extends LinkableWithPersonalNumber,
>(rows: T[]) {
  const grouped = new Map<string, T[]>()

  for (const row of rows) {
    const personalNumber = normalizePersonalNumber(row.personalNumber)

    if (!personalNumber) continue

    const current = grouped.get(personalNumber) ?? []
    current.push(row)
    grouped.set(personalNumber, current)
  }

  return grouped
}

function toDate(value: DateLike): Date | null {
  if (!value) return null

  const date = value instanceof Date ? value : new Date(value)

  return Number.isNaN(date.getTime()) ? null : date
}

function toIso(value: DateLike): string | null {
  const date = toDate(value)

  return date ? date.toISOString() : null
}

function formatDateCz(value: DateLike): string {
  const date = toDate(value)

  if (!date) return "—"

  return `${String(date.getDate()).padStart(2, "0")}.${String(
    date.getMonth() + 1
  ).padStart(2, "0")}.${date.getFullYear()}`
}

function isSameOrBefore(a: DateLike, b: DateLike): boolean {
  const dateA = toDate(a)
  const dateB = toDate(b)

  if (!dateA || !dateB) return false

  return dateA.getTime() <= dateB.getTime()
}

function hasValue(value?: string | null) {
  return typeof value === "string" && value.trim().length > 0
}

function displayValue(value?: string | null) {
  return hasValue(value) ? value!.trim() : "—"
}

export function isEmployeeNameChange(type: string) {
  return type === "NAME" || type === "NAME_AND_POSITION"
}

export function isEmployeePositionChange(type: string) {
  return type === "POSITION" || type === "NAME_AND_POSITION"
}

export function getEmployeeChangeTypeLabel(type: string) {
  if (type === "NAME") return "Změna jména/příjmení/titulu"
  if (type === "POSITION") return "Změna pozice/odboru"
  if (type === "NAME_AND_POSITION") {
    return "Změna jména/příjmení/titulu a změna pozice/odboru"
  }
  if (type === "MATERNITY_LEAVE")
    return "Odchod na mateřskou/rodičovskou dovolenou"
  if (type === "RETURN_FROM_MATERNITY_LEAVE")
    return "Návrat z mateřské/rodičovské dovolené"

  return "Změna"
}

function hasChanged(oldValue?: string | null, newValue?: string | null) {
  return (oldValue ?? null) !== (newValue ?? null)
}

export function buildChangedFields(change: MinimalEmployeeChangeLink) {
  const fields: string[] = []

  if (isEmployeeNameChange(change.type)) {
    if (
      hasChanged(change.oldTitleBefore, change.newTitleBefore) &&
      (hasValue(change.oldTitleBefore) || hasValue(change.newTitleBefore))
    ) {
      fields.push("titleBefore")
    }

    if (
      hasChanged(change.oldName, change.newName) &&
      hasValue(change.newName)
    ) {
      fields.push("name")
    }

    if (
      hasChanged(change.oldSurname, change.newSurname) &&
      hasValue(change.newSurname)
    ) {
      fields.push("surname")
    }

    if (
      hasChanged(change.oldTitleAfter, change.newTitleAfter) &&
      (hasValue(change.oldTitleAfter) || hasValue(change.newTitleAfter))
    ) {
      fields.push("titleAfter")
    }
  }

  if (isEmployeePositionChange(change.type)) {
    if (
      hasChanged(change.oldDepartment, change.newDepartment) &&
      (hasValue(change.oldDepartment) || hasValue(change.newDepartment))
    ) {
      fields.push("department")
    }

    if (
      hasChanged(change.oldUnitName, change.newUnitName) &&
      (hasValue(change.oldUnitName) || hasValue(change.newUnitName))
    ) {
      fields.push("unitName")
    }

    if (
      hasChanged(change.oldPositionName, change.newPositionName) &&
      (hasValue(change.oldPositionName) || hasValue(change.newPositionName))
    ) {
      fields.push("positionName")
    }

    if (
      hasChanged(change.oldPositionNum, change.newPositionNum) &&
      (hasValue(change.oldPositionNum) || hasValue(change.newPositionNum))
    ) {
      fields.push("positionNum")
    }
  }

  return fields
}

const CHANGE_FIELD_LABELS_CZ: Record<string, string> = {
  name: "jména",
  surname: "příjmení",
  titleBefore: "titulu",
  titleAfter: "titulu",
  positionName: "pozice",
  positionNum: "pozice",
  department: "odboru",
  unitName: "oddělení",
}

const CHANGE_FIELD_ORDER = [
  "name",
  "surname",
  "titleBefore",
  "titleAfter",
  "positionName",
  "positionNum",
  "department",
  "unitName",
]

function joinCzechList(items: string[]): string {
  if (items.length === 0) return ""
  if (items.length === 1) return items[0]
  return `${items.slice(0, -1).join(", ")} a ${items[items.length - 1]}`
}

function buildFieldsLabel(fields: string[]): string | null {
  const seen = new Set<string>()
  const labels: string[] = []

  for (const field of CHANGE_FIELD_ORDER) {
    if (!fields.includes(field)) continue
    const label = CHANGE_FIELD_LABELS_CZ[field]
    if (!label || seen.has(label)) continue
    seen.add(label)
    labels.push(label)
  }

  if (!labels.length) return null

  return `Změna ${joinCzechList(labels)}`
}

/**
 * Builds a label that reflects which fields actually changed (e.g. "Změna
 * příjmení a titulu", "Změna pozice a odboru") instead of the generic
 * category label. Falls back to `getEmployeeChangeTypeLabel` when no
 * old/new detail is available (e.g. legacy records).
 */
export function getEmployeeChangeDetailLabel(
  change: MinimalEmployeeChangeLink
): string {
  if (change.type === "MATERNITY_LEAVE")
    return "Odchod na mateřskou/rodičovskou dovolenou"
  if (change.type === "RETURN_FROM_MATERNITY_LEAVE")
    return "Návrat z mateřské/rodičovské dovolené"

  return (
    buildFieldsLabel(buildChangedFields(change)) ??
    getEmployeeChangeTypeLabel(change.type)
  )
}

const NAME_DETAIL_FIELDS = ["name", "surname", "titleBefore", "titleAfter"]
const POSITION_DETAIL_FIELDS = [
  "positionName",
  "positionNum",
  "department",
  "unitName",
]

/**
 * Same idea as `getEmployeeChangeDetailLabel`, but scoped to only the
 * name-related fields (jméno/příjmení/titul) - returns null when none of
 * them actually changed.
 */
export function getEmployeeChangeNameDetailLabel(
  change: MinimalEmployeeChangeLink
): string | null {
  const fields = buildChangedFields(change).filter((field) =>
    NAME_DETAIL_FIELDS.includes(field)
  )
  return buildFieldsLabel(fields)
}

/**
 * Same idea as `getEmployeeChangeDetailLabel`, but scoped to only the
 * position-related fields (pozice/odbor/oddělení) - returns null when none
 * of them actually changed.
 */
export function getEmployeeChangePositionDetailLabel(
  change: MinimalEmployeeChangeLink
): string | null {
  const fields = buildChangedFields(change).filter((field) =>
    POSITION_DETAIL_FIELDS.includes(field)
  )
  return buildFieldsLabel(fields)
}

function buildChangeSummary(change: MinimalEmployeeChangeLink) {
  if (change.type === "MATERNITY_LEAVE") {
    return "odchod na mateřskou/rodičovskou dovolenou"
  }
  if (change.type === "RETURN_FROM_MATERNITY_LEAVE") {
    return "návrat z mateřské/rodičovské dovolené"
  }

  const parts: string[] = []

  if (isEmployeeNameChange(change.type)) {
    if (
      hasChanged(change.oldTitleBefore, change.newTitleBefore) &&
      (hasValue(change.oldTitleBefore) || hasValue(change.newTitleBefore))
    ) {
      parts.push(
        `titul před: původně ${displayValue(change.oldTitleBefore)}, nově ${displayValue(
          change.newTitleBefore
        )}`
      )
    }

    if (
      hasChanged(change.oldName, change.newName) &&
      hasValue(change.newName)
    ) {
      parts.push(
        `jméno: původně ${displayValue(change.oldName)}, nově ${displayValue(
          change.newName
        )}`
      )
    }

    if (
      hasChanged(change.oldSurname, change.newSurname) &&
      hasValue(change.newSurname)
    ) {
      parts.push(
        `příjmení: původně ${displayValue(change.oldSurname)}, nově ${displayValue(
          change.newSurname
        )}`
      )
    }

    if (
      hasChanged(change.oldTitleAfter, change.newTitleAfter) &&
      (hasValue(change.oldTitleAfter) || hasValue(change.newTitleAfter))
    ) {
      parts.push(
        `titul za: původně ${displayValue(change.oldTitleAfter)}, nově ${displayValue(
          change.newTitleAfter
        )}`
      )
    }
  }

  if (isEmployeePositionChange(change.type)) {
    if (
      hasChanged(change.oldDepartment, change.newDepartment) &&
      (hasValue(change.oldDepartment) || hasValue(change.newDepartment))
    ) {
      parts.push(
        `odbor: původně ${displayValue(change.oldDepartment)}, nově ${displayValue(
          change.newDepartment
        )}`
      )
    }

    if (
      hasChanged(change.oldUnitName, change.newUnitName) &&
      (hasValue(change.oldUnitName) || hasValue(change.newUnitName))
    ) {
      parts.push(
        `oddělení: původně ${displayValue(change.oldUnitName)}, nově ${displayValue(
          change.newUnitName
        )}`
      )
    }

    if (
      hasChanged(change.oldPositionName, change.newPositionName) &&
      (hasValue(change.oldPositionName) || hasValue(change.newPositionName))
    ) {
      parts.push(
        `pozice: původně ${displayValue(change.oldPositionName)}, nově ${displayValue(
          change.newPositionName
        )}`
      )
    }

    if (
      hasChanged(change.oldPositionNum, change.newPositionNum) &&
      (hasValue(change.oldPositionNum) || hasValue(change.newPositionNum))
    ) {
      parts.push(
        `č. funkce: původně ${displayValue(change.oldPositionNum)}, nově ${displayValue(
          change.newPositionNum
        )}`
      )
    }
  }

  return parts.length > 0 ? parts.join("; ") : "bez detailu změny"
}

export function pickMostRelevantOffboarding<T extends MinimalOffboardingLink>(
  rows: T[]
): T | null {
  if (rows.length === 0) return null

  return [...rows].sort((a, b) => {
    const dateA = toDate(a.actualEnd ?? a.plannedEnd)?.getTime() ?? 0
    const dateB = toDate(b.actualEnd ?? b.plannedEnd)?.getTime() ?? 0

    return dateB - dateA
  })[0]
}

export function pickMostRelevantOnboarding<T extends MinimalOnboardingLink>(
  rows: T[]
): T | null {
  if (rows.length === 0) return null

  return [...rows].sort((a, b) => {
    const dateA = toDate(a.actualStart ?? a.plannedStart)?.getTime() ?? 0
    const dateB = toDate(b.actualStart ?? b.plannedStart)?.getTime() ?? 0

    return dateB - dateA
  })[0]
}

export function pickMostRelevantEmployeeChange<
  T extends MinimalEmployeeChangeLink,
>(rows: T[]): T | null {
  if (rows.length === 0) return null

  return [...rows].sort((a, b) => {
    const dateA = toDate(a.effectiveDate)?.getTime() ?? 0
    const dateB = toDate(b.effectiveDate)?.getTime() ?? 0

    return dateB - dateA
  })[0]
}

export function buildLinkedOffboardingInfo(params: {
  offboarding: MinimalOffboardingLink | null
  probationEnd: DateLike
}): LinkedOffboardingInfo | null {
  const { offboarding, probationEnd } = params

  if (!offboarding) return null

  const exitDate = offboarding.actualEnd ?? offboarding.plannedEnd
  const isActualExit = Boolean(offboarding.actualEnd)
  const leftDuringProbation = Boolean(
    probationEnd && exitDate && isSameOrBefore(exitDate, probationEnd)
  )

  const probationStopDecision = offboarding.probationStopDecision ?? null
  const probationShouldBeStopped =
    leftDuringProbation && probationStopDecision === "STOP"

  if (leftDuringProbation) {
    const exitKind = isActualExit ? "skutečný" : "plánovaný"

    const label =
      probationStopDecision === "STOP"
        ? "Odešel ve zkušební době – hodnocení zastaveno"
        : probationStopDecision === "KEEP"
          ? "Odešel ve zkušební době – hodnocení pokračuje"
          : "Odešel ve zkušební době – čeká na rozhodnutí Personálního oddělení"

    const description =
      probationStopDecision === "STOP"
        ? `Zaměstnanec má ${exitKind} odchod ${formatDateCz(exitDate)} v průběhu zkušební doby. Personální oddělení potvrdilo zastavení vyhodnocení zkušební doby, formulář ani e-maily se dále neposílají.`
        : probationStopDecision === "KEEP"
          ? `Zaměstnanec má ${exitKind} odchod ${formatDateCz(exitDate)} v průběhu zkušební doby. Personální oddělení se při zakládání odchodu rozhodlo vyhodnocení zkušební doby nezastavovat, formulář i e-maily běží dál.`
          : `Zaměstnanec má ${exitKind} odchod ${formatDateCz(exitDate)} v průběhu zkušební doby. Na záznamu odchodu čeká rozhodnutí Personálního oddělení, zda vyhodnocení zkušební doby zastavit.`

    return {
      id: offboarding.id,
      plannedEnd: toIso(offboarding.plannedEnd),
      actualEnd: toIso(offboarding.actualEnd),
      exitDate: toIso(exitDate),
      isActualExit,
      leftDuringProbation,
      probationStopDecision,
      probationStopDecisionAt: toIso(offboarding.probationStopDecisionAt),
      probationStopDecisionBy: offboarding.probationStopDecisionBy ?? null,
      probationStopNote: offboarding.probationStopNote ?? null,
      probationShouldBeStopped,
      rowMuted: true,
      label,
      description,
    }
  }

  return {
    id: offboarding.id,
    plannedEnd: toIso(offboarding.plannedEnd),
    actualEnd: toIso(offboarding.actualEnd),
    exitDate: toIso(exitDate),
    isActualExit,
    leftDuringProbation: false,
    probationStopDecision,
    probationStopDecisionAt: toIso(offboarding.probationStopDecisionAt),
    probationStopDecisionBy: offboarding.probationStopDecisionBy ?? null,
    probationStopNote: offboarding.probationStopNote ?? null,
    probationShouldBeStopped: false,
    rowMuted: isActualExit,
    label: isActualExit ? "Zaměstnanec odešel" : "Má plánovaný odchod",
    description: isActualExit
      ? `Zaměstnanec má skutečný odchod ${formatDateCz(exitDate)}.`
      : `Zaměstnanec má založený plánovaný odchod ${formatDateCz(exitDate)}.`,
  }
}

export function buildLinkedOnboardingInfo(params: {
  onboarding: MinimalOnboardingLink | null
  exitDate: DateLike
}): LinkedOnboardingInfo | null {
  const { onboarding, exitDate } = params

  if (!onboarding) return null

  const isCancelled = Boolean(onboarding.cancelledAt)

  const exitDuringProbation = Boolean(
    !isCancelled &&
      onboarding.probationEnd &&
      exitDate &&
      isSameOrBefore(exitDate, onboarding.probationEnd)
  )

  return {
    id: onboarding.id,
    plannedStart: toIso(onboarding.plannedStart),
    actualStart: toIso(onboarding.actualStart),
    probationEnd: toIso(onboarding.probationEnd),
    positionName: onboarding.positionName ?? null,
    exitDuringProbation,
    isCancelled,
    label: isCancelled
      ? "Neuskutečněný nástup"
      : exitDuringProbation
        ? "Odchod ve zkušební době"
        : "Existuje v nástupech",
    description: isCancelled
      ? "Osobní číslo je evidované u neuskutečněného nástupu (zaměstnanec nenastoupil) – jde jen o informační vazbu."
      : exitDuringProbation
        ? `Osobní číslo je propojené s nástupem. Odchod spadá do zkušební doby ukončené ${formatDateCz(
            onboarding.probationEnd
          )}.`
        : "Osobní číslo je propojené se záznamem v nástupech.",
  }
}

export function buildLinkedEmployeeChangeInfo(
  change: MinimalEmployeeChangeLink | null
): LinkedEmployeeChangeInfo | null {
  if (!change) return null

  const affectsName = isEmployeeNameChange(change.type)
  const affectsPosition = isEmployeePositionChange(change.type)
  const isApplied = change.status === "APPLIED"
  const changedFields = buildChangedFields(change)
  const detail = buildChangeSummary(change)
  const effectiveDateLabel = formatDateCz(change.effectiveDate)

  return {
    id: change.id,
    type: change.type,
    status: change.status,
    effectiveDate: toIso(change.effectiveDate),
    affectsName,
    affectsPosition,
    isApplied,
    label: isApplied
      ? "Aplikovaná změna"
      : getEmployeeChangeTypeLabel(change.type),
    description: `${getEmployeeChangeTypeLabel(
      change.type
    )} s účinností ${effectiveDateLabel}: ${detail}.`,
    changedFields,
    detail,
    effectiveDateLabel,
    rowMuted: change.status === "CANCELLED",
  }
}

export function buildLinkedEmployeeChangeInfos<
  T extends MinimalEmployeeChangeLink,
>(changes: T[], limit = 5): LinkedEmployeeChangeInfo[] {
  return [...changes]
    .sort((a, b) => {
      const dateA = toDate(a.effectiveDate)?.getTime() ?? 0
      const dateB = toDate(b.effectiveDate)?.getTime() ?? 0

      return dateB - dateA
    })
    .slice(0, limit)
    .map((change) => buildLinkedEmployeeChangeInfo(change))
    .filter((change): change is LinkedEmployeeChangeInfo => Boolean(change))
}

export function shouldSkipProbationEvaluation(params: {
  probationEnd: DateLike
  linkedOffboarding: MinimalOffboardingLink | null
}) {
  const { probationEnd, linkedOffboarding } = params

  if (!probationEnd || !linkedOffboarding) return false
  if (linkedOffboarding.probationStopDecision !== "STOP") return false

  const exitDate = linkedOffboarding.actualEnd ?? linkedOffboarding.plannedEnd

  return Boolean(exitDate && isSameOrBefore(exitDate, probationEnd))
}
