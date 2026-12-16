"use client"

import * as React from "react"
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useState,
} from "react"
import { CheckCircle2, Circle, History, Plus, Trash2 } from "lucide-react"

import { ONBOARDING_INFO_DEFAULT_MEAL_VOUCHER_AMOUNT } from "@/config/onboarding-info-items"

import { useToast } from "@/hooks/use-toast"
import {
  EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES,
  onboardingHistoryActionLabel,
} from "@/lib/employment-documents"
import {
  buildDefaultOnboardingInfoItems,
  splitOnboardingInfoItemBoldLead,
} from "@/lib/onboarding-info"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { SavingButtonLabel } from "@/components/common/saving-button-label"
import { DocumentHistoryDialog } from "@/components/history/document-history-dialog"

type OnboardingInfoItem = {
  key: string
  text: string
  checked: boolean
  custom: boolean
}

type OnboardingInfoData = {
  meetingAt: string | null
  items: OnboardingInfoItem[]
  note: string | null
  includeWorkingHoursInfo: boolean
  mealVoucherAmount: number
  isOfficialOverride: boolean
  isOfficial: boolean
  onboardingInfoSentAt: string | null
  onboardingInfoSentBy: string | null
  onboardingInfoLastSavedAt: string | null
  medicalExamVariant: "ULZ" | "OWN_DOCTOR" | null
}

type OnboardingInfoSectionProps = {
  active: boolean
  onboardingId: number
  onDirtyChange?: (dirty: boolean) => void
}

export type OnboardingInfoSectionHandle = {
  openEmailPreview: () => void
}

function toDateTimeLocalValue(value: string | null): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function createTempKey(): string {
  return `custom-${Math.random().toString(36).slice(2)}-${Date.now()}`
}

function OnboardingInfoItemText({ text }: { text: string }) {
  const { bold, rest } = splitOnboardingInfoItemBoldLead(text)
  return (
    <>
      <span className="font-semibold">{bold}</span>
      {rest}
    </>
  )
}

export const OnboardingInfoSection = forwardRef<
  OnboardingInfoSectionHandle,
  OnboardingInfoSectionProps
>(function OnboardingInfoSection({ active, onboardingId, onDirtyChange }, ref) {
  const { toast } = useToast()

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [data, setData] = useState<OnboardingInfoData | null>(null)

  const [meetingAt, setMeetingAt] = useState("")
  const [items, setItems] = useState<OnboardingInfoItem[]>([])
  const [note, setNote] = useState("")
  const [includeWorkingHoursInfo, setIncludeWorkingHoursInfo] = useState(true)
  const [mealVoucherAmount, setMealVoucherAmount] = useState(
    ONBOARDING_INFO_DEFAULT_MEAL_VOUCHER_AMOUNT
  )
  const [isOfficialOverride, setIsOfficialOverride] = useState(true)

  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)

    try {
      const res = await fetch(`/api/nastupy/${onboardingId}/onboarding-info`, {
        credentials: "include",
      })
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Nepodařilo se načíst údaje.")
      }

      const loaded = json.data as OnboardingInfoData
      setData(loaded)
      setMeetingAt(toDateTimeLocalValue(loaded.meetingAt))
      setItems(loaded.items)
      setNote(loaded.note ?? "")
      setIncludeWorkingHoursInfo(loaded.includeWorkingHoursInfo)
      setMealVoucherAmount(
        loaded.mealVoucherAmount || ONBOARDING_INFO_DEFAULT_MEAL_VOUCHER_AMOUNT
      )
      setIsOfficialOverride(loaded.isOfficialOverride)
    } catch (err) {
      toast({
        title: "Chyba při načítání",
        description:
          err instanceof Error ? err.message : "Nepodařilo se načíst údaje.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }, [onboardingId, toast])

  useEffect(() => {
    if (active) void load()
  }, [active, load])

  const dirty = Boolean(
    data &&
      (meetingAt !== toDateTimeLocalValue(data.meetingAt) ||
        JSON.stringify(items) !== JSON.stringify(data.items) ||
        note !== (data.note ?? "") ||
        includeWorkingHoursInfo !== data.includeWorkingHoursInfo ||
        mealVoucherAmount !== data.mealVoucherAmount ||
        isOfficialOverride !== data.isOfficialOverride)
  )

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  function handleChecklistTypeChange(nextIsOfficial: boolean) {
    setIsOfficialOverride(nextIsOfficial)
    setItems((prev) => [
      ...buildDefaultOnboardingInfoItems(
        nextIsOfficial,
        data?.medicalExamVariant
      ),
      ...prev.filter((item) => item.custom),
    ])
  }

  function toggleItem(key: string, checked: boolean) {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, checked } : item))
    )
  }

  function removeItem(key: string) {
    setItems((prev) => prev.filter((item) => item.key !== key))
  }

  function addCustomItem() {
    setItems((prev) => [
      ...prev,
      { key: createTempKey(), text: "", checked: true, custom: true },
    ])
  }

  function updateCustomItemText(key: string, text: string) {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, text } : item))
    )
  }

  async function handleSave() {
    setSaving(true)

    try {
      const res = await fetch(`/api/nastupy/${onboardingId}/onboarding-info`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingAt: meetingAt ? new Date(meetingAt).toISOString() : null,
          items: items.filter((item) => !item.custom || item.text.trim()),
          note: note.trim() || null,
          includeWorkingHoursInfo,
          mealVoucherAmount:
            mealVoucherAmount || ONBOARDING_INFO_DEFAULT_MEAL_VOUCHER_AMOUNT,
          isOfficialOverride,
        }),
      })
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Uložení se nezdařilo.")
      }

      toast({ title: "Uloženo", description: "Nástupní informace uloženy." })
      await load()
    } catch (err) {
      toast({
        title: "Chyba při ukládání",
        description:
          err instanceof Error ? err.message : "Uložení se nezdařilo.",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  async function handlePreview() {
    try {
      const res = await fetch(
        `/api/nastupy/${onboardingId}/onboarding-info/preview`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            meetingAt: meetingAt ? new Date(meetingAt).toISOString() : null,
            items: items.filter((item) => !item.custom || item.text.trim()),
            note: note.trim() || null,
            includeWorkingHoursInfo,
            mealVoucherAmount:
              mealVoucherAmount || ONBOARDING_INFO_DEFAULT_MEAL_VOUCHER_AMOUNT,
          }),
        }
      )
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Náhled se nezdařil.")
      }

      setPreviewHtml(json.html)
      setPreviewOpen(true)
    } catch (err) {
      toast({
        title: "Chyba při zobrazení náhledu",
        description: err instanceof Error ? err.message : "Náhled se nezdařil.",
        variant: "destructive",
      })
    }
  }

  useImperativeHandle(ref, () => ({
    openEmailPreview: () => void handlePreview(),
  }))

  if (loading && !data) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        Načítám…
      </div>
    )
  }

  const statusSteps = [
    {
      key: "saved",
      label: "Uloženo",
      done: Boolean(data?.onboardingInfoLastSavedAt),
      caption: data?.onboardingInfoLastSavedAt
        ? new Date(data.onboardingInfoLastSavedAt).toLocaleString("cs-CZ")
        : "Zatím neuloženo",
    },
    {
      key: "sent",
      label: "Odesláno zaměstnanci",
      done: Boolean(data?.onboardingInfoSentAt),
      caption: data?.onboardingInfoSentAt
        ? [
            new Date(data.onboardingInfoSentAt).toLocaleString("cs-CZ"),
            data.onboardingInfoSentBy ? `(${data.onboardingInfoSentBy})` : null,
          ]
            .filter(Boolean)
            .join(" ")
        : "Odešlete tlačítkem „Odeslat nástupní informace“ níže v této záložce",
    },
  ] as const

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-md border bg-muted/40 p-3 text-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="font-medium">Nástupní informace</div>

          <DocumentHistoryDialog
            title="Historie – nástupní informace"
            fetchUrl={`/api/nastupy/${onboardingId}/history?field=onboarding_info`}
            actionLabel={onboardingHistoryActionLabel}
            trigger={
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 bg-white dark:bg-background"
              >
                <History className="size-4" />
                Historie
              </Button>
            }
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {statusSteps.map((step) => {
            const colors = step.done
              ? EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES.SENT_COMPLETED
              : EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES.NOT_SENT
            const borderClasses = colors.card.replace(/bg-\S+/g, "")

            return (
              <div
                key={step.key}
                className={`rounded-md border-2 bg-background px-3 py-2 ${borderClasses}`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  {step.done ? (
                    <CheckCircle2 className={`size-3.5 ${colors.icon}`} />
                  ) : (
                    <Circle className={`size-3.5 ${colors.icon}`} />
                  )}
                  {step.label}
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {step.caption}
                </p>
              </div>
            )
          })}
        </div>
      </div>

      <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
        <h3 className="mb-3 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
          Kdy se potkáme?
        </h3>
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="meetingAt">Datum a čas podpisu smlouvy</Label>
          <Input
            id="meetingAt"
            type="datetime-local"
            value={meetingAt}
            onChange={(event) => setMeetingAt(event.target.value)}
            className="bg-white dark:bg-background"
          />
          <p className="text-xs text-muted-foreground">
            Předvyplněno podle data a času nástupu – lze změnit.
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
        <div className="mb-3 flex items-center gap-2 rounded-md bg-white/70 p-1 text-sm dark:bg-black/20">
          <Button
            type="button"
            size="sm"
            variant={isOfficialOverride ? "default" : "ghost"}
            className={
              isOfficialOverride
                ? "flex-1 bg-[#00847C] text-white hover:bg-[#0B6D73]"
                : "flex-1 bg-white dark:bg-background"
            }
            onClick={() => handleChecklistTypeChange(true)}
          >
            Úředník
          </Button>
          <Button
            type="button"
            size="sm"
            variant={!isOfficialOverride ? "default" : "ghost"}
            className={
              !isOfficialOverride
                ? "flex-1 bg-[#00847C] text-white hover:bg-[#0B6D73]"
                : "flex-1 bg-white dark:bg-background"
            }
            onClick={() => handleChecklistTypeChange(false)}
          >
            Neúředník
          </Button>
        </div>

        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
            S sebou přineste
          </h3>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1 border-dashed bg-white dark:bg-background"
            onClick={addCustomItem}
          >
            <Plus className="size-4" />
            Přidat řádek
          </Button>
        </div>

        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.key}
              className="flex items-start gap-2 rounded-md bg-white/70 p-2 dark:bg-black/20"
            >
              <Checkbox
                className="mt-0.5 bg-white dark:bg-background"
                checked={item.checked}
                onCheckedChange={(v) => toggleItem(item.key, Boolean(v))}
              />
              {item.custom ? (
                <Input
                  value={item.text}
                  placeholder="Vlastní položka…"
                  onChange={(event) =>
                    updateCustomItemText(item.key, event.target.value)
                  }
                  className="h-8 flex-1 bg-white dark:bg-background"
                />
              ) : (
                <span className="flex-1 text-sm leading-snug">
                  <OnboardingInfoItemText text={item.text} />
                </span>
              )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => removeItem(item.key)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}

          {items.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Žádné položky – přidejte alespoň jednu, pokud má e-mail obsahovat
              seznam věcí k vzetí s sebou.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
        <Label htmlFor="onboardingInfoNote">Poznámka (nepovinná)</Label>
        <Textarea
          id="onboardingInfoNote"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Doplňující text, který se promítne do e-mailu…"
          className="mt-1.5 bg-white dark:bg-background"
        />
      </section>

      <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
        <label className="flex items-start gap-2 rounded-md bg-white/70 px-2.5 py-2 text-sm dark:bg-black/20">
          <Checkbox
            className="mt-0.5 bg-white dark:bg-background"
            checked={includeWorkingHoursInfo}
            onCheckedChange={(v) => setIncludeWorkingHoursInfo(Boolean(v))}
          />
          <span>
            <span className="font-medium">
              Přidat informaci &ldquo;Co by Vás ještě mohlo zajímat?&rdquo;
            </span>
            <span className="block text-xs text-muted-foreground">
              Pružná pracovní doba (všechny kalendáře), přestávky, e-stravenky a
              výplatní páska.
            </span>
          </span>
        </label>

        <div className="mt-3 flex items-center gap-2 rounded-md bg-white/70 px-2.5 py-2 text-sm dark:bg-black/20">
          <Label htmlFor="mealVoucherAmount" className="flex-1">
            Hodnota e-stravenky
          </Label>
          <Input
            id="mealVoucherAmount"
            type="number"
            min={0}
            value={mealVoucherAmount}
            onChange={(event) =>
              setMealVoucherAmount(Number(event.target.value) || 0)
            }
            disabled={!includeWorkingHoursInfo}
            className="h-8 w-24 bg-white dark:bg-background"
          />
          <span className="text-xs text-muted-foreground">Kč/den</span>
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          onClick={handleSave}
          disabled={saving || !dirty}
          className="bg-[#00847C] text-white hover:bg-[#0B6D73]"
        >
          <SavingButtonLabel
            saving={saving}
            savingText="Ukládám…"
            idleText="Uložit"
          />
        </Button>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="flex h-[95svh] w-[calc(100vw-2rem)] max-w-4xl flex-col gap-3">
          <DialogHeader>
            <DialogTitle>Náhled e-mailu</DialogTitle>
          </DialogHeader>
          {previewHtml && (
            <iframe
              title="Náhled e-mailu"
              srcDoc={previewHtml}
              className="min-h-0 flex-1 rounded-md border"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
})
