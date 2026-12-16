"use client"

import { CheckCircle, Circle, UserCheck } from "lucide-react"

import {
  EXIT_CHECKLIST_AGENDA_GROUP_LABELS,
  type ExitChecklistAgendaEntry,
  type ExitChecklistAgendaGroup,
} from "@/lib/exit-checklist-completion"

type Props = {
  agenda: ExitChecklistAgendaEntry[]
}

const GROUP_ORDER: ExitChecklistAgendaGroup[] = [
  "employee",
  "manager",
  "sectionB",
  "sectionC",
  "row",
]

function groupEntries(entries: ExitChecklistAgendaEntry[]) {
  return GROUP_ORDER.map((group) => ({
    group,
    label: EXIT_CHECKLIST_AGENDA_GROUP_LABELS[group],
    entries: entries.filter((entry) => entry.group === group),
  })).filter((section) => section.entries.length > 0)
}

export function ExitChecklistAgendaBanner({ agenda }: Props) {
  const unsigned = agenda.filter((entry) => !entry.signed)
  const signed = agenda.filter((entry) => entry.signed)

  if (unsigned.length === 0 && signed.length === 0) return null

  const unsignedGroups = groupEntries(unsigned)
  const signedGroups = groupEntries(signed)

  return (
    <div className="space-y-3">
      {unsigned.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-start gap-2">
            <UserCheck className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="font-medium">
                Vaše agenda k podpisu – zbývá {unsigned.length}{" "}
                {unsigned.length === 1 ? "položka" : "položky"}
              </p>
              {unsignedGroups.map((section) => (
                <div key={section.group}>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                    {section.label}
                  </p>
                  <ul className="mt-1 space-y-1">
                    {section.entries.map((entry, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-1.5 text-xs leading-snug"
                      >
                        <Circle className="mt-0.5 size-3 shrink-0 text-amber-700 dark:text-amber-400" />
                        <span>
                          <span className="font-medium">{entry.label}</span>
                          {entry.substituteFor && (
                            <span className="text-muted-foreground">
                              {" "}
                              — zástup za {entry.substituteFor}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {signed.length > 0 && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
          <div className="flex items-start gap-2">
            <CheckCircle className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="font-medium">Již vyřízeno</p>
              {signedGroups.map((section) => (
                <div key={section.group}>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    {section.label}
                  </p>
                  <ul className="mt-1 space-y-1">
                    {section.entries.map((entry, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-1.5 text-xs leading-snug"
                      >
                        <CheckCircle className="mt-0.5 size-3 shrink-0 text-emerald-700 dark:text-emerald-400" />
                        <span>
                          <span className="font-medium">{entry.label}</span>
                          {entry.substituteFor && (
                            <span className="text-muted-foreground">
                              {" "}
                              — zástup za {entry.substituteFor}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
