import type {
  ExitChecklistData,
  ExitChecklistSignatureRecipient,
} from "@/types/exit-checklist"
import {
  EXIT_CHECKLIST_SIGNATORIES,
  LAW_SIGNATORY,
} from "@/config/exit-checklist-signatories"

import {
  entryIdentityKey,
  recipientIdentityKey,
  roleSubstituteKey,
} from "@/lib/exit-checklist-recipient-key"

function normalizeEmail(value?: string | null) {
  return value?.trim().toLowerCase() ?? ""
}

export function getExitChecklistCompletionState(data: ExitChecklistData) {
  const requiredItems = data.items.filter((item) => {
    if (item.key === "lawInfo" && !data.conflictOfInterest) return false
    return true
  })

  const resolvedSignedCount = requiredItems.filter(
    (item) => item.resolved !== null && Boolean(item.signedAt)
  ).length

  const rowsComplete = requiredItems.every(
    (item) => item.resolved !== null && Boolean(item.signedAt)
  )
  const rowsFraction =
    requiredItems.length > 0 ? resolvedSignedCount / requiredItems.length : 1

  const headerComplete = Boolean(
    data.signatures?.employee?.signedAt &&
      data.signatures?.manager?.signedAt &&
      data.signatures?.issuer?.signedAt
  )

  const option1bComplete =
    !data.handover?.option1b ||
    Boolean(
      data.handover.option1bTarget?.trim() ||
        data.handover.option1bTargetPositionNum?.trim()
    )

  const option2Complete =
    !data.handover?.option2 ||
    Boolean(
      data.handover.option2Target?.trim() ||
        data.handover.option2TargetPositionNum?.trim()
    )

  const option3Complete =
    !data.handover?.option3 || Boolean(data.handover.option3Reason?.trim())

  const handoverChoiceMade = Boolean(
    data.handover?.option1 ||
      (data.handover?.option1b && option1bComplete) ||
      (data.handover?.option2 && option2Complete) ||
      (data.handover?.option3 && option3Complete)
  )

  const handoverComplete =
    handoverChoiceMade && Boolean(data.handoverManagerSignature?.signedAt)

  const assetsComplete =
    Boolean(data.noAssets) || (data.assets?.length ?? 0) > 0

  const conflictDecided = data.conflictOfInterest !== null

  const checks: { label: string; done: boolean }[] = [
    { label: "Rozhodnutí o střetu zájmů", done: conflictDecided },
    { label: "Sekce B – majetek", done: assetsComplete },
    { label: "Sekce C – způsob předání agendy", done: handoverChoiceMade },
    ...(handoverChoiceMade
      ? [
          {
            label: "Podpis předání agendy vedoucím",
            done: Boolean(data.handoverManagerSignature?.signedAt),
          },
        ]
      : []),
    {
      label: "Podpis zaměstnance",
      done: Boolean(data.signatures?.employee?.signedAt),
    },
    {
      label: "Podpis vedoucího odboru",
      done: Boolean(data.signatures?.manager?.signedAt),
    },
    {
      label: "Potvrzení Odboru služeb (správnost výpisu majetku)",
      done: Boolean(data.signatures?.issuer?.signedAt),
    },
  ]

  const missingSections: string[] = []
  const doneSections: string[] = []
  if (rowsFraction < 1) {
    const remaining = requiredItems.length - resolvedSignedCount
    missingSections.push(
      `Sekce A – zbývá ${remaining} ${remaining === 1 ? "řádek" : "řádků"}`
    )
  } else if (requiredItems.length > 0) {
    doneSections.push("Sekce A – všechny řádky podepsány")
  }
  checks.forEach((check) => {
    if (check.done) doneSections.push(check.label)
    else missingSections.push(check.label)
  })

  const doneWeight = checks.filter((c) => c.done).length + rowsFraction
  const totalWeight = checks.length + 1
  const percent = Math.round((doneWeight / totalWeight) * 100)

  const isComplete = missingSections.length === 0

  return {
    isComplete,
    rowsComplete,
    headerComplete,
    handoverComplete,
    option1bComplete,
    option2Complete,
    option3Complete,
    percent,
    missingSections,
    doneSections,
  }
}

export type ExitChecklistAgendaGroup =
  | "employee"
  | "manager"
  | "sectionB"
  | "sectionC"
  | "row"

export const EXIT_CHECKLIST_AGENDA_GROUP_LABELS: Record<
  ExitChecklistAgendaGroup,
  string
> = {
  employee: "Jako zaměstnanec",
  manager: "Jako vedoucí odboru",
  sectionB: "Jako odpovědná osoba za sekci B",
  sectionC: "Jako odpovědná osoba za sekci C",
  row: "Běžná agenda (sekce A)",
}

export type ExitChecklistAgendaEntry = {
  label: string
  signed: boolean
  substituteFor: string | null
  group: ExitChecklistAgendaGroup
}

export function getCurrentUserExitChecklistAgenda(
  data: ExitChecklistData,
  currentUserEmail: string | null | undefined
): ExitChecklistAgendaEntry[] {
  const currentUserEmailNormalized = normalizeEmail(currentUserEmail)
  if (!currentUserEmailNormalized) return []

  const recipients: ExitChecklistSignatureRecipient[] =
    data.signatureRecipients ?? []

  function isDirectMatch(targetEmail: string | null | undefined): boolean {
    return (
      Boolean(targetEmail) &&
      normalizeEmail(targetEmail) === currentUserEmailNormalized
    )
  }

  function substituteLabelFor(
    targetEmail: string | null | undefined,
    roleKey?: "manager" | "sectionB" | "sectionC"
  ): string | null {
    const targetEmailNormalized = normalizeEmail(targetEmail)
    const keys = new Set<string>()

    if (targetEmailNormalized) {
      keys.add(
        recipientIdentityKey({
          email: targetEmailNormalized,
          behalfLabel: null,
        })
      )
      const targetRecipient = recipients.find(
        (r) =>
          !r.revokedAt &&
          !r.behalfLabel &&
          normalizeEmail(r.email) === targetEmailNormalized
      )
      if (targetRecipient) keys.add(entryIdentityKey(targetRecipient))
    }
    if (roleKey) keys.add(roleSubstituteKey(roleKey))
    if (keys.size === 0) return null

    const match = recipients.find(
      (r) =>
        !r.revokedAt &&
        Boolean(r.substituteForKey) &&
        keys.has(r.substituteForKey as string) &&
        normalizeEmail(r.email) === currentUserEmailNormalized
    )
    return match?.behalfLabel ?? null
  }

  const entries: ExitChecklistAgendaEntry[] = []

  if (isDirectMatch(data.employeeEmail)) {
    entries.push({
      label: "Podpis zaměstnance",
      signed: Boolean(data.signatures?.employee?.signedAt),
      substituteFor: null,
      group: "employee",
    })
  }

  const managerSubstituteFor = substituteLabelFor(data.managerEmail, "manager")
  if (isDirectMatch(data.managerEmail) || managerSubstituteFor) {
    const handoverProtocolItem = data.items.find(
      (item) => item.key === "handoverProtocol"
    )
    entries.push({
      label: "Sekce A – Předávací protokol (v písemné formě)",
      signed: Boolean(handoverProtocolItem?.signedAt),
      substituteFor: managerSubstituteFor,
      group: "manager",
    })
    entries.push({
      label: "Podpis vedoucího odboru",
      signed: Boolean(data.signatures?.manager?.signedAt),
      substituteFor: managerSubstituteFor,
      group: "manager",
    })
  }

  const sectionBEmail = data.sectionBResponsible?.email
  const sectionBSubstituteFor = substituteLabelFor(sectionBEmail, "sectionB")
  if (isDirectMatch(sectionBEmail) || sectionBSubstituteFor) {
    entries.push({
      label: "Sekce B – potvrzení majetku (za Odbor služeb)",
      signed: Boolean(data.signatures?.issuer?.signedAt),
      substituteFor: sectionBSubstituteFor,
      group: "sectionB",
    })
  }

  const sectionCEmail = data.sectionCResponsible?.email
  const sectionCDivergedFromManager =
    Boolean(data.managerEmail) &&
    Boolean(sectionCEmail) &&
    normalizeEmail(sectionCEmail) !== normalizeEmail(data.managerEmail)
  const sectionCSubstituteFor =
    (!sectionCDivergedFromManager ? managerSubstituteFor : null) ||
    substituteLabelFor(sectionCEmail, "sectionC")
  const sectionCDirect =
    (!sectionCDivergedFromManager && isDirectMatch(data.managerEmail)) ||
    isDirectMatch(sectionCEmail)

  if (sectionCDirect || sectionCSubstituteFor) {
    entries.push({
      label: "Sekce C – způsob předání agendy (podpis vedoucího)",
      signed: Boolean(data.handoverManagerSignature?.signedAt),
      substituteFor: sectionCSubstituteFor,
      group: "sectionC",
    })
  }

  const ownRowKeys = new Set<string>()
  const rowSubstituteFor = new Map<string, string>()

  EXIT_CHECKLIST_SIGNATORIES.forEach((signatory) => {
    if (
      signatory.emails.some(
        (email) => normalizeEmail(email) === currentUserEmailNormalized
      )
    ) {
      signatory.rowKeys.forEach((key) => ownRowKeys.add(key))
    }
  })
  if (
    LAW_SIGNATORY.emails.some(
      (email) => normalizeEmail(email) === currentUserEmailNormalized
    )
  ) {
    LAW_SIGNATORY.rowKeys.forEach((key) => ownRowKeys.add(key))
  }
  recipients.forEach((recipient) => {
    if (
      recipient.revokedAt ||
      normalizeEmail(recipient.email) !== currentUserEmailNormalized
    )
      return
    ;(recipient.rowKeys ?? []).forEach((key) => {
      ownRowKeys.add(key)
      if (recipient.behalfLabel && !rowSubstituteFor.has(key)) {
        rowSubstituteFor.set(key, recipient.behalfLabel as string)
      }
    })
  })

  data.items.forEach((item) => {
    if (item.key === "lawInfo" && !data.conflictOfInterest) return
    if (item.key === "handoverProtocol") return
    if (!ownRowKeys.has(item.key)) return

    entries.push({
      label: item.obligation,
      signed: Boolean(item.signedAt),
      substituteFor: rowSubstituteFor.get(item.key) ?? null,
      group: "row",
    })
  })

  return entries
}
