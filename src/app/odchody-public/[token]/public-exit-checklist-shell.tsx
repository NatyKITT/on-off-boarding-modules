"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  CheckCircle,
  Loader2,
  Lock,
  XCircle,
} from "lucide-react"

import type { ExitChecklistData } from "@/types/exit-checklist"

import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { getCurrentUserExitChecklistAgenda } from "@/lib/exit-checklist-completion"

import { UnsavedChangesDialog } from "@/components/common/unsaved-changes-dialog"
import { ExitChecklistForm } from "@/components/forms/exit-checklist-form"

type Props = {
  token: string
  currentUserEmail: string
}

export function PublicExitChecklistShell({ token, currentUserEmail }: Props) {
  const searchParams = useSearchParams()

  const loginSuccess = searchParams.get("login") === "success"

  const [data, setData] = useState<ExitChecklistData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [saveTrigger, setSaveTrigger] = useState(0)
  const [formSaving, setFormSaving] = useState(false)
  const [showLoginSuccess, setShowLoginSuccess] = useState(loginSuccess)
  const saveAndLeaveRef = useRef(false)

  const isLockedForPublic = Boolean(data?.lockedAt)

  const agenda = data
    ? getCurrentUserExitChecklistAgenda(data, currentUserEmail)
    : []
  const hasUnsignedOwnAgenda =
    !isLockedForPublic && agenda.some((entry) => !entry.signed)

  const { isDialogOpen, closeDialog, proceed } = useUnsavedChangesGuard(
    dirty || hasUnsignedOwnAgenda
  )

  const handleSaved = useCallback(
    (newData: ExitChecklistData) => {
      setData(newData)
      setSaved(true)
      setDirty(false)

      if (saveAndLeaveRef.current) {
        saveAndLeaveRef.current = false
        proceed()
      }
    },
    [proceed]
  )

  function discardAndLeave() {
    setDirty(false)
    proceed()
  }

  function saveAndLeave() {
    saveAndLeaveRef.current = true
    closeDialog()
    setSaveTrigger((t) => t + 1)
  }

  useEffect(() => {
    let cancelled = false

    void (async () => {
      try {
        setLoading(true)
        setError(null)

        const res = await fetch(`/api/odchody/public/${token}`, {
          cache: "no-store",
          credentials: "include",
        })

        const json = await res.json().catch(() => null)

        if (!res.ok) {
          throw new Error(
            json?.message ??
              json?.error ??
              "Nepodařilo se načíst výstupní list."
          )
        }

        if (!json?.data) {
          throw new Error("Chybí data výstupního listu.")
        }

        if (!cancelled) {
          setData(json.data as ExitChecklistData)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Nepodařilo se načíst data."
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [token])

  const refreshData = useCallback(async () => {
    try {
      const res = await fetch(`/api/odchody/public/${token}`, {
        cache: "no-store",
        credentials: "include",
      })
      const json = await res.json().catch(() => null)
      if (res.ok && json?.data) {
        setData(json.data as ExitChecklistData)
      }
    } catch {}
  }, [token])

  useEffect(() => {
    if (!showLoginSuccess) return

    const timeout = window.setTimeout(() => {
      setShowLoginSuccess(false)
    }, 5000)

    return () => window.clearTimeout(timeout)
  }, [showLoginSuccess])

  return (
    <div className="min-h-screen bg-neutral-50 px-4 py-6 dark:bg-neutral-950">
      <div className="mx-auto max-w-5xl space-y-4">
        {showLoginSuccess && !loading && !error && (
          <div className="flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-medium">Přihlášení proběhlo úspěšně.</p>
              <p className="mt-0.5 text-emerald-700">
                Byli jste přesměrováni zpět na výstupní list.
              </p>
            </div>
          </div>
        )}

        {saved && (
          <div className="flex items-start gap-3 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            <CheckCircle className="mt-0.5 size-5 shrink-0 text-green-600" />
            <div>
              <p className="font-medium">Výstupní list byl úspěšně uložen.</p>
              <p className="mt-0.5 text-green-700">
                Vaše změny a podpisy byly zaznamenány. Tuto stránku můžete
                zavřít nebo se kdykoliv vrátit přes odkaz z e-mailu.
              </p>
            </div>
          </div>
        )}

        {!loading && !isLockedForPublic && dirty && (
          <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
            <AlertTriangle className="size-4 shrink-0" />
            Formulář má neuložené změny. Pokud nekliknete na tlačítko „Uložit“,
            všechny vaše změny budou ztracené a vaše podpisy se neuloží.
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span className="text-sm">Načítám výstupní list…</span>
          </div>
        )}

        {error && !loading && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <XCircle className="size-10 text-red-400" />
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        {data && !loading && isLockedForPublic && (
          <div className="flex flex-col items-center gap-3 rounded-md border border-neutral-200 bg-white px-6 py-12 text-center">
            <Lock className="size-10 text-neutral-400" />
            <p className="text-base font-medium text-neutral-800">
              Výstupní list byl uzamčen pro úpravy.
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              Zobrazení, stažení PDF, odeslání nebo odemknutí už je dostupné
              pouze v interní aplikaci pro Personální oddělení (HR/PO), IT a
              administrátory. V případě potřeby je kontaktujte.
            </p>
          </div>
        )}

        {data && !loading && !isLockedForPublic && (
          <ExitChecklistForm
            mode="public"
            publicToken={token}
            currentUserEmail={currentUserEmail}
            initialData={data}
            onDirtyChange={setDirty}
            onSavingChange={setFormSaving}
            externalSaveTrigger={saveTrigger}
            onRequestSave={() => setSaveTrigger((t) => t + 1)}
            onSaved={handleSaved}
            onRequestDataRefresh={refreshData}
          />
        )}
      </div>

      <UnsavedChangesDialog
        open={isDialogOpen}
        onStay={closeDialog}
        onDiscard={discardAndLeave}
        onSaveAndLeave={dirty ? saveAndLeave : undefined}
        saving={formSaving}
        title={dirty ? undefined : "Nedokončená agenda"}
        description={
          dirty
            ? undefined
            : "Ve výstupním listu vám ještě zbývá nevyplněná nebo nepodepsaná agenda. Opravdu chcete odejít?"
        }
        discardLabel={dirty ? undefined : "Odejít"}
      />
    </div>
  )
}
