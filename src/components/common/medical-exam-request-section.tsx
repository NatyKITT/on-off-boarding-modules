"use client"

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useState,
} from "react"
import { CheckCircle2, Circle, Eye, History } from "lucide-react"

import { useToast } from "@/hooks/use-toast"
import {
  EMPLOYMENT_DOCUMENT_STATUS_COLOR_CLASSES,
  onboardingHistoryActionLabel,
} from "@/lib/employment-documents"
import {
  decodeMedicalExamParts,
  encodeMedicalExamParts,
  MEDICAL_EXAM_TYPE_OPTIONS,
  MEDICAL_EXAM_WORK_CATEGORY_OPTIONS,
  MEDICAL_EXAM_WORK_REGIME_CUSTOM_VALUE,
  MEDICAL_EXAM_WORK_REGIME_OPTIONS,
} from "@/lib/medical-exam-request-shared"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { SavingButtonLabel } from "@/components/common/saving-button-label"
import { DocumentHistoryDialog } from "@/components/history/document-history-dialog"

type MedicalExamVariant = "ULZ" | "OWN_DOCTOR"

type MedicalExamRequestData = {
  positionSuggestion: string | null
  medicalExamJobTitle: string | null
  medicalExamJobDescription: string | null
  medicalExamWorkRegime: string | null
  medicalExamRiskFactors: string | null
  medicalExamWorkCategory: string | null
  medicalExamProfessionalRisk: string | null
  medicalExamType: string | null
  medicalExamExamReason: string | null
  medicalExamVariant: MedicalExamVariant | null
  medicalExamAppointmentAt: string | null
  medicalExamSelfArranged: boolean
  medicalExamBirthDate: string | null
  medicalExamAddress: string | null
  medicalExamRequestGeneratedAt: string | null
  medicalExamRequestSentAt: string | null
  medicalExamRequestSentBy: string | null
  medicalExamSignedByName: string | null
  medicalExamSignedAt: string | null
  medicalExamLastSavedAt: string | null
  personalQuestionnaireCompletedAt: string | null
  questionnaireBirthDate: string | null
  questionnaireStreet: string | null
  questionnaireHouseNumber: string | null
  questionnairePostcode: string | null
  questionnaireCity: string | null
}

type MedicalExamRequestSectionProps = {
  active: boolean
  onboardingId: number
  onDirtyChange?: (dirty: boolean) => void
}

export type MedicalExamRequestSectionHandle = {
  openEmailPreview: () => void
}

function toDateTimeLocalValue(value: string | null): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function downloadPdfResponse(res: Response, fallbackName: string) {
  const disposition = res.headers.get("Content-Disposition") ?? ""
  const filenameMatch = disposition.match(/filename="([^"]+)"/)
  const filename = filenameMatch?.[1] ?? fallbackName

  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function toDateInputValue(value: string | null): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function resolveJobPosition(data: {
  medicalExamJobTitle: string | null
  positionSuggestion: string | null
}): string {
  const [savedPosition] = data.medicalExamJobTitle
    ? decodeMedicalExamParts(data.medicalExamJobTitle, 1)
    : [""]

  return savedPosition || data.positionSuggestion || ""
}

function resolveAddressParts(data: {
  medicalExamAddress: string | null
  questionnaireStreet: string | null
  questionnaireHouseNumber: string | null
  questionnairePostcode: string | null
  questionnaireCity: string | null
}): [string, string, string, string] {
  const [savedStreet, savedHouseNumber, savedPostcode, savedCity] =
    data.medicalExamAddress
      ? decodeMedicalExamParts(data.medicalExamAddress, 4)
      : ["", "", "", ""]

  return [
    savedStreet || data.questionnaireStreet || "",
    savedHouseNumber || data.questionnaireHouseNumber || "",
    savedPostcode || data.questionnairePostcode || "",
    savedCity || data.questionnaireCity || "",
  ]
}

function resolveWorkRegimeOption(value: string | null): {
  option: string
  custom: string
} {
  const trimmed = value?.trim() || ""
  const matched = MEDICAL_EXAM_WORK_REGIME_OPTIONS.find(
    (option) => option.toLowerCase() === trimmed.toLowerCase()
  )

  if (matched) return { option: matched, custom: "" }
  if (trimmed)
    return { option: MEDICAL_EXAM_WORK_REGIME_CUSTOM_VALUE, custom: trimmed }
  return { option: MEDICAL_EXAM_WORK_REGIME_OPTIONS[0], custom: "" }
}

function resolveWorkRegimeValue(value: string | null): string {
  const { option, custom } = resolveWorkRegimeOption(value)
  return option === MEDICAL_EXAM_WORK_REGIME_CUSTOM_VALUE ? custom : option
}

function resolveManualBirthDate(data: {
  medicalExamBirthDate: string | null
  questionnaireBirthDate: string | null
}): string {
  return (
    toDateInputValue(data.medicalExamBirthDate) ||
    toDateInputValue(data.questionnaireBirthDate)
  )
}

export const MedicalExamRequestSection = forwardRef<
  MedicalExamRequestSectionHandle,
  MedicalExamRequestSectionProps
>(function MedicalExamRequestSection(
  { active, onboardingId, onDirtyChange },
  ref
) {
  const { toast } = useToast()

  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<MedicalExamRequestData | null>(null)
  const [jobPosition, setJobPosition] = useState("")
  const [jobDescription, setJobDescription] = useState("")
  const [workRegimeOption, setWorkRegimeOption] = useState<string>(
    MEDICAL_EXAM_WORK_REGIME_OPTIONS[0]
  )
  const [workRegimeCustom, setWorkRegimeCustom] = useState("")
  const [hasRiskFactors, setHasRiskFactors] = useState(false)
  const [riskFactors, setRiskFactors] = useState("")
  const [workCategory, setWorkCategory] = useState<string | null>(
    MEDICAL_EXAM_WORK_CATEGORY_OPTIONS[0]
  )
  const [hasProfessionalRisk, setHasProfessionalRisk] = useState(false)
  const [professionalRisk, setProfessionalRisk] = useState("")
  const [examType, setExamType] = useState<string | null>(
    MEDICAL_EXAM_TYPE_OPTIONS[0]
  )
  const [examReason, setExamReason] = useState("")
  const [variant, setVariant] = useState<MedicalExamVariant | null>(null)
  const [appointmentAt, setAppointmentAt] = useState("")
  const [selfArranged, setSelfArranged] = useState(false)
  const [manualBirthDate, setManualBirthDate] = useState("")
  const [addressStreet, setAddressStreet] = useState("")
  const [addressHouseNumber, setAddressHouseNumber] = useState("")
  const [addressPostcode, setAddressPostcode] = useState("")
  const [addressCity, setAddressCity] = useState("")
  const [saving, setSaving] = useState(false)
  const [signing, setSigning] = useState(false)
  const [editUnlocked, setEditUnlocked] = useState(false)

  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [requestPreviewLoading, setRequestPreviewLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)

    try {
      const res = await fetch(
        `/api/nastupy/${onboardingId}/medical-exam-request`,
        {
          credentials: "include",
        }
      )
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Nepodařilo se načíst údaje.")
      }

      const loaded = json.data as MedicalExamRequestData
      setData(loaded)

      setJobPosition(resolveJobPosition(loaded))

      setJobDescription(loaded.medicalExamJobDescription ?? "")

      const regimeResolved = resolveWorkRegimeOption(
        loaded.medicalExamWorkRegime
      )
      setWorkRegimeOption(regimeResolved.option)
      setWorkRegimeCustom(regimeResolved.custom)

      setHasRiskFactors(Boolean(loaded.medicalExamRiskFactors))
      setRiskFactors(loaded.medicalExamRiskFactors ?? "")
      setWorkCategory(
        loaded.medicalExamWorkCategory ?? MEDICAL_EXAM_WORK_CATEGORY_OPTIONS[0]
      )
      setHasProfessionalRisk(Boolean(loaded.medicalExamProfessionalRisk))
      setProfessionalRisk(loaded.medicalExamProfessionalRisk ?? "")
      setExamType(loaded.medicalExamType ?? MEDICAL_EXAM_TYPE_OPTIONS[0])
      setExamReason(loaded.medicalExamExamReason ?? "")
      setVariant(loaded.medicalExamVariant)
      setAppointmentAt(toDateTimeLocalValue(loaded.medicalExamAppointmentAt))
      setSelfArranged(loaded.medicalExamSelfArranged)
      setManualBirthDate(resolveManualBirthDate(loaded))

      const [
        addressStreetResolved,
        addressHouseNumberResolved,
        addressPostcodeResolved,
        addressCityResolved,
      ] = resolveAddressParts(loaded)
      setAddressStreet(addressStreetResolved)
      setAddressHouseNumber(addressHouseNumberResolved)
      setAddressPostcode(addressPostcodeResolved)
      setAddressCity(addressCityResolved)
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

  const workRegime =
    workRegimeOption === MEDICAL_EXAM_WORK_REGIME_CUSTOM_VALUE
      ? workRegimeCustom
      : workRegimeOption

  const addressEncoded = encodeMedicalExamParts([
    addressStreet,
    addressHouseNumber,
    addressPostcode,
    addressCity,
  ])

  const jobPositionBaseline = data ? resolveJobPosition(data) : ""
  const addressBaseline =
    data && encodeMedicalExamParts(resolveAddressParts(data))
  const workRegimeBaseline = data
    ? resolveWorkRegimeValue(data.medicalExamWorkRegime)
    : ""
  const workCategoryBaseline =
    data?.medicalExamWorkCategory ?? MEDICAL_EXAM_WORK_CATEGORY_OPTIONS[0]
  const manualBirthDateBaseline = data ? resolveManualBirthDate(data) : ""

  const dirty = Boolean(
    data &&
      (jobPosition !== jobPositionBaseline ||
        jobDescription !== (data.medicalExamJobDescription ?? "") ||
        workRegime !== workRegimeBaseline ||
        riskFactors !== (data.medicalExamRiskFactors ?? "") ||
        workCategory !== workCategoryBaseline ||
        professionalRisk !== (data.medicalExamProfessionalRisk ?? "") ||
        examType !== (data.medicalExamType ?? MEDICAL_EXAM_TYPE_OPTIONS[0]) ||
        examReason !== (data.medicalExamExamReason ?? "") ||
        variant !== data.medicalExamVariant ||
        appointmentAt !== toDateTimeLocalValue(data.medicalExamAppointmentAt) ||
        selfArranged !== data.medicalExamSelfArranged ||
        manualBirthDate !== manualBirthDateBaseline ||
        addressEncoded !== addressBaseline)
  )

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  const isVstupni = examType === MEDICAL_EXAM_TYPE_OPTIONS[0]

  async function handleSave(options?: { silent?: boolean }): Promise<boolean> {
    setSaving(true)

    try {
      const res = await fetch(
        `/api/nastupy/${onboardingId}/medical-exam-request`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            medicalExamJobTitle: jobPosition || null,
            medicalExamJobDescription: jobDescription || null,
            medicalExamWorkRegime: workRegime || null,
            medicalExamRiskFactors: hasRiskFactors ? riskFactors || null : null,
            medicalExamWorkCategory: workCategory,
            medicalExamProfessionalRisk: hasProfessionalRisk
              ? professionalRisk || null
              : null,
            medicalExamType: examType,
            medicalExamExamReason: isVstupni ? examReason || null : examReason,
            medicalExamVariant: variant,
            medicalExamAppointmentAt:
              appointmentAt && !selfArranged
                ? new Date(appointmentAt).toISOString()
                : null,
            medicalExamSelfArranged: selfArranged,
            medicalExamBirthDate: manualBirthDate
              ? new Date(manualBirthDate).toISOString()
              : null,
            medicalExamAddress: [
              addressStreet,
              addressHouseNumber,
              addressPostcode,
              addressCity,
            ].some(Boolean)
              ? addressEncoded
              : null,
          }),
        }
      )
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Uložení se nezdařilo.")
      }

      if (!options?.silent) {
        toast({ title: "Uloženo", description: "Údaje byly uloženy." })
      }
      setEditUnlocked(false)
      await load()
      return true
    } catch (err) {
      toast({
        title: "Chyba při ukládání",
        description:
          err instanceof Error ? err.message : "Uložení se nezdařilo.",
        variant: "destructive",
      })
      return false
    } finally {
      setSaving(false)
    }
  }

  async function handleSignAndGenerate() {
    setSigning(true)

    try {
      const saved = await handleSave({ silent: true })
      if (!saved) return

      const signRes = await fetch(
        `/api/nastupy/${onboardingId}/medical-exam-request/sign`,
        { method: "POST", credentials: "include" }
      )
      const signJson = await signRes.json().catch(() => null)

      if (!signRes.ok) {
        throw new Error(signJson?.message ?? "Podpis se nezdařil.")
      }

      const generateRes = await fetch(
        `/api/nastupy/${onboardingId}/medical-exam-request/generate`,
        { method: "POST", credentials: "include" }
      )

      if (!generateRes.ok) {
        const generateJson = await generateRes.json().catch(() => null)
        throw new Error(
          generateJson?.message ?? "Žádost se nepodařilo vygenerovat."
        )
      }

      await downloadPdfResponse(
        generateRes,
        "Zadost-o-pracovnelekarskou-prohlidku.pdf"
      )

      toast({
        title: "Podepsáno a vygenerováno",
        description: "Zkontrolujte si náhled a případně odešlete zaměstnanci.",
      })
      await load()
    } catch (err) {
      toast({
        title: "Chyba při podepisování",
        description: err instanceof Error ? err.message : "Podpis se nezdařil.",
        variant: "destructive",
      })
    } finally {
      setSigning(false)
    }
  }

  async function handleUnsign() {
    setSigning(true)

    try {
      const res = await fetch(
        `/api/nastupy/${onboardingId}/medical-exam-request/sign`,
        { method: "DELETE", credentials: "include" }
      )
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(json?.message ?? "Zrušení podpisu se nezdařilo.")
      }

      toast({
        title: "Podpis odstraněn",
        description: "Údaje žádosti lze znovu upravit.",
      })
      setEditUnlocked(false)
      await load()
    } catch (err) {
      toast({
        title: "Chyba při odstraňování podpisu",
        description:
          err instanceof Error ? err.message : "Zrušení podpisu se nezdařilo.",
        variant: "destructive",
      })
    } finally {
      setSigning(false)
    }
  }

  async function handlePreview() {
    if (!variant) {
      toast({
        title: "Vyberte variantu",
        description:
          "Nejdřív vyberte variantu vstupní prohlídky (ÚLZ nebo vlastní lékař).",
        variant: "destructive",
      })
      return
    }

    try {
      const res = await fetch(
        `/api/nastupy/${onboardingId}/medical-exam-request/preview`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            variant,
            appointmentAt:
              appointmentAt && !selfArranged
                ? new Date(appointmentAt).toISOString()
                : null,
            selfArranged,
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

  async function handlePreviewRequest() {
    setRequestPreviewLoading(true)

    try {
      const res = await fetch(
        `/api/nastupy/${onboardingId}/medical-exam-request/preview-request`,
        { credentials: "include" }
      )

      if (!res.ok) {
        const json = await res.json().catch(() => null)
        throw new Error(json?.message ?? "Náhled žádosti se nezdařil.")
      }

      await downloadPdfResponse(
        res,
        "Zadost-o-pracovnelekarskou-prohlidku.pdf"
      )
    } catch (err) {
      toast({
        title: "Chyba při zobrazení náhledu",
        description:
          err instanceof Error ? err.message : "Náhled žádosti se nezdařil.",
        variant: "destructive",
      })
    } finally {
      setRequestPreviewLoading(false)
    }
  }

  useImperativeHandle(ref, () => ({
    openEmailPreview: () => void handlePreview(),
  }))

  const questionnaireCompleted = Boolean(data?.personalQuestionnaireCompletedAt)
  const birthDateFromQuestionnaire = data?.questionnaireBirthDate ?? null
  const hasBirthDate = Boolean(birthDateFromQuestionnaire || manualBirthDate)
  const hasAddress = Boolean(addressStreet && addressCity)
  const requiredFieldsFilled = Boolean(
    jobPosition &&
      jobDescription &&
      workCategory &&
      examType &&
      variant &&
      (isVstupni || examReason)
  )

  const isSigned = Boolean(data?.medicalExamSignedAt)

  const statusSteps = [
    {
      key: "saved",
      label: "Uloženo",
      done: Boolean(data?.medicalExamLastSavedAt),
      caption: data?.medicalExamLastSavedAt
        ? new Date(data.medicalExamLastSavedAt).toLocaleString("cs-CZ")
        : "Zatím neuloženo",
    },
    {
      key: "generated",
      label: "Vygenerováno",
      done: Boolean(data?.medicalExamRequestGeneratedAt),
      caption: data?.medicalExamRequestGeneratedAt
        ? new Date(data.medicalExamRequestGeneratedAt).toLocaleString("cs-CZ")
        : "Zatím nevygenerováno",
    },
    {
      key: "signed",
      label: "Podepsáno",
      done: isSigned,
      caption:
        isSigned && data?.medicalExamSignedAt
          ? [
              data.medicalExamSignedByName,
              new Date(data.medicalExamSignedAt).toLocaleString("cs-CZ"),
            ]
              .filter(Boolean)
              .join(" – ")
          : "Zatím nepodepsáno",
    },
    {
      key: "sent",
      label: "Odesláno zaměstnanci",
      done: Boolean(data?.medicalExamRequestSentAt),
      caption: data?.medicalExamRequestSentAt
        ? [
            new Date(data.medicalExamRequestSentAt).toLocaleString("cs-CZ"),
            data.medicalExamRequestSentBy
              ? `(${data.medicalExamRequestSentBy})`
              : null,
          ]
            .filter(Boolean)
            .join(" ")
        : "Odešlete tlačítkem „Odeslat žádost“ níže v této záložce",
    },
  ] as const

  const signAndGenerateBlockedReason =
    !hasBirthDate || !hasAddress
      ? "Nejdřív doplňte datum narození a adresu trvalého pobytu (buď ručně níže, nebo počkejte, až zaměstnanec vyplní osobní dotazník)."
      : !requiredFieldsFilled
        ? "Nejdřív vyplňte pracovní zařazení, druh práce, kategorii práce, druh prohlídky (a u jiné než vstupní i důvod) a variantu vstupní prohlídky."
        : undefined

  const editedAfterSent = Boolean(
    data?.medicalExamRequestSentAt &&
      data?.medicalExamLastSavedAt &&
      new Date(data.medicalExamLastSavedAt) >
        new Date(data.medicalExamRequestSentAt)
  )

  if (!active) return null

  return (
    <section className="space-y-4">
      <div className="space-y-3 rounded-md border bg-muted/40 p-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-medium">
            Žádost o pracovnělékařskou prohlídku
          </div>

          <DocumentHistoryDialog
            title="Historie – žádost o pracovnělékařskou prohlídku"
            fetchUrl={`/api/nastupy/${onboardingId}/history?field=medical_exam_request`}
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

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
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

        <div className="space-y-2 rounded-md border bg-background px-3 py-2">
          <p className="text-xs text-muted-foreground">
            {questionnaireCompleted
              ? "Předvyplněno z dotazníku. Uložená ruční hodnota má přednost a lze ji kdykoliv upravit (po podpisu tlačítkem „Upravit žádost“)."
              : "Zaměstnanec ještě nevyplnil dotazník – doplňte ručně. Uloženou hodnotu lze kdykoliv upravit (po podpisu tlačítkem „Upravit žádost“)."}
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="medical-exam-birth-date">Datum narození</Label>
            <Input
              id="medical-exam-birth-date"
              type="date"
              value={manualBirthDate}
              onChange={(e) => setManualBirthDate(e.target.value)}
              disabled={loading || (isSigned && !editUnlocked)}
              className="bg-white dark:bg-background"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Adresa trvalého pobytu</Label>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <Label
                  htmlFor="medical-exam-address-street"
                  className="text-xs"
                >
                  Ulice
                </Label>
                <Input
                  id="medical-exam-address-street"
                  value={addressStreet}
                  onChange={(e) => setAddressStreet(e.target.value)}
                  disabled={loading || (isSigned && !editUnlocked)}
                  className="bg-white dark:bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label
                  htmlFor="medical-exam-address-house-number"
                  className="text-xs"
                >
                  Číslo popisné / orientační
                </Label>
                <Input
                  id="medical-exam-address-house-number"
                  value={addressHouseNumber}
                  onChange={(e) => setAddressHouseNumber(e.target.value)}
                  disabled={loading || (isSigned && !editUnlocked)}
                  className="bg-white dark:bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="medical-exam-address-city" className="text-xs">
                  Město
                </Label>
                <Input
                  id="medical-exam-address-city"
                  value={addressCity}
                  onChange={(e) => setAddressCity(e.target.value)}
                  disabled={loading || (isSigned && !editUnlocked)}
                  className="bg-white dark:bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label
                  htmlFor="medical-exam-address-postcode"
                  className="text-xs"
                >
                  PSČ
                </Label>
                <Input
                  id="medical-exam-address-postcode"
                  value={addressPostcode}
                  onChange={(e) => setAddressPostcode(e.target.value)}
                  disabled={loading || (isSigned && !editUnlocked)}
                  className="bg-white dark:bg-background"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="medical-exam-job-position">
            Pracovní zařazení (nynější/navrhované)
          </Label>
          <Input
            id="medical-exam-job-position"
            value={jobPosition}
            onChange={(e) => setJobPosition(e.target.value)}
            disabled={loading || (isSigned && !editUnlocked)}
            className="bg-white dark:bg-background"
          />
          <p className="text-xs text-muted-foreground">
            Předvyplněno podle pozice u nástupu – zkontrolujte, zda souhlasí.
            Úprava platí jen pro tuto žádost, do nástupu se nepropisuje zpět.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="medical-exam-job-description">
            Druh práce (stručný popis pracovní činnosti)
          </Label>
          <Textarea
            id="medical-exam-job-description"
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            disabled={loading || (isSigned && !editUnlocked)}
            rows={3}
            className="bg-white dark:bg-background"
          />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="medical-exam-work-regime">Režim práce</Label>
            <Select
              value={workRegimeOption}
              onValueChange={(value) => setWorkRegimeOption(value)}
              disabled={loading || (isSigned && !editUnlocked)}
            >
              <SelectTrigger
                id="medical-exam-work-regime"
                className="bg-white dark:bg-background"
              >
                <SelectValue placeholder="Vyberte režim práce" />
              </SelectTrigger>
              <SelectContent>
                {MEDICAL_EXAM_WORK_REGIME_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
                <SelectItem value={MEDICAL_EXAM_WORK_REGIME_CUSTOM_VALUE}>
                  Jiný (uveďte)
                </SelectItem>
              </SelectContent>
            </Select>
            {workRegimeOption === MEDICAL_EXAM_WORK_REGIME_CUSTOM_VALUE && (
              <Input
                value={workRegimeCustom}
                onChange={(e) => setWorkRegimeCustom(e.target.value)}
                placeholder="Zadejte režim práce"
                disabled={loading || (isSigned && !editUnlocked)}
                className="mt-1.5 bg-white dark:bg-background"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Kategorie práce</Label>
            <Select
              value={workCategory ?? undefined}
              onValueChange={(value) => setWorkCategory(value)}
              disabled={loading || (isSigned && !editUnlocked)}
            >
              <SelectTrigger className="bg-white dark:bg-background">
                <SelectValue placeholder="Vyberte kategorii" />
              </SelectTrigger>
              <SelectContent>
                {MEDICAL_EXAM_WORK_CATEGORY_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Rizikové faktory pracovních podmínek</Label>
          <RadioGroup
            value={hasRiskFactors ? "yes" : "no"}
            onValueChange={(value) => setHasRiskFactors(value === "yes")}
            className="flex gap-4"
            disabled={loading || (isSigned && !editUnlocked)}
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem
                id="risk-no"
                value="no"
                className="bg-white dark:bg-background"
              />
              <Label htmlFor="risk-no">Ne</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem
                id="risk-yes"
                value="yes"
                className="bg-white dark:bg-background"
              />
              <Label htmlFor="risk-yes">Ano</Label>
            </div>
          </RadioGroup>
          {hasRiskFactors && (
            <Textarea
              value={riskFactors}
              onChange={(e) => setRiskFactors(e.target.value)}
              disabled={loading || (isSigned && !editUnlocked)}
              rows={2}
              placeholder="Popište rizikové faktory"
              className="bg-white dark:bg-background"
            />
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Profesní riziko</Label>
          <RadioGroup
            value={hasProfessionalRisk ? "yes" : "no"}
            onValueChange={(value) => setHasProfessionalRisk(value === "yes")}
            className="flex gap-4"
            disabled={loading || (isSigned && !editUnlocked)}
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem
                id="prof-risk-no"
                value="no"
                className="bg-white dark:bg-background"
              />
              <Label htmlFor="prof-risk-no">Ne</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem
                id="prof-risk-yes"
                value="yes"
                className="bg-white dark:bg-background"
              />
              <Label htmlFor="prof-risk-yes">Ano</Label>
            </div>
          </RadioGroup>
          {hasProfessionalRisk && (
            <Textarea
              value={professionalRisk}
              onChange={(e) => setProfessionalRisk(e.target.value)}
              disabled={loading || (isSigned && !editUnlocked)}
              rows={2}
              placeholder="Popište profesní riziko"
              className="bg-white dark:bg-background"
            />
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Druh prohlídky</Label>
          <Select
            value={examType ?? undefined}
            onValueChange={(value) => setExamType(value)}
            disabled={loading || (isSigned && !editUnlocked)}
          >
            <SelectTrigger className="bg-white dark:bg-background">
              <SelectValue placeholder="Vyberte druh prohlídky" />
            </SelectTrigger>
            <SelectContent>
              {MEDICAL_EXAM_TYPE_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {!isVstupni && (
          <div className="space-y-1.5">
            <Label htmlFor="medical-exam-exam-reason">
              Důvod k provedení {examType} prohlídky
            </Label>
            <Textarea
              id="medical-exam-exam-reason"
              value={examReason}
              onChange={(e) => setExamReason(e.target.value)}
              disabled={loading || (isSigned && !editUnlocked)}
              rows={2}
              className="bg-white dark:bg-background"
            />
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Varianta vstupní prohlídky</Label>
            <Select
              value={variant ?? undefined}
              onValueChange={(value) => setVariant(value as MedicalExamVariant)}
              disabled={loading || (isSigned && !editUnlocked)}
            >
              <SelectTrigger className="bg-white dark:bg-background">
                <SelectValue placeholder="Vyberte variantu" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ULZ">ÚLZ (partnerský ústav)</SelectItem>
                <SelectItem value="OWN_DOCTOR">
                  Vlastní praktický lékař
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {variant === "ULZ" && (
            <div className="space-y-1.5 md:col-span-2">
              <Label>Termín u ÚLZ</Label>
              <RadioGroup
                value={selfArranged ? "self" : "specific"}
                onValueChange={(value) => setSelfArranged(value === "self")}
                className="flex flex-wrap gap-4"
                disabled={loading || (isSigned && !editUnlocked)}
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem
                    id="appointment-specific"
                    value="specific"
                    className="bg-white dark:bg-background"
                  />
                  <Label htmlFor="appointment-specific">
                    Zadat konkrétní termín
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem
                    id="appointment-self"
                    value="self"
                    className="bg-white dark:bg-background"
                  />
                  <Label htmlFor="appointment-self">
                    Domluví se zaměstnanec sám
                  </Label>
                </div>
              </RadioGroup>

              {!selfArranged && (
                <Input
                  id="medical-exam-appointment"
                  type="datetime-local"
                  value={appointmentAt}
                  onChange={(e) => setAppointmentAt(e.target.value)}
                  disabled={loading || (isSigned && !editUnlocked)}
                  className="bg-white dark:bg-background"
                />
              )}
            </div>
          )}
        </div>

        {editUnlocked && dirty && (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
            Máte rozepsané změny – uložte je tlačítkem „Uložit údaje“, jinak se
            při odchodu ze záložky nebo zavření okna ztratí.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {(!isSigned || editUnlocked) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleSave()}
              disabled={loading || saving}
              className="bg-white dark:bg-background"
            >
              <SavingButtonLabel
                saving={saving}
                savingText="Ukládám…"
                idleText="Uložit údaje"
              />
            </Button>
          )}

          <Button
            size="sm"
            variant="outline"
            onClick={() => void handlePreviewRequest()}
            disabled={loading || requestPreviewLoading}
            className="gap-1.5 bg-white dark:bg-background"
          >
            <Eye className="size-4" />
            {requestPreviewLoading ? "Načítám náhled…" : "Náhled žádosti"}
          </Button>

          {isSigned ? (
            <>
              {!editUnlocked && (
                <Button
                  size="sm"
                  onClick={() => setEditUnlocked(true)}
                  disabled={loading}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Upravit žádost
                </Button>
              )}

              <Button
                size="sm"
                onClick={() => void handleUnsign()}
                disabled={loading || signing}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                <SavingButtonLabel
                  saving={signing}
                  savingText="Odstraňuji…"
                  idleText="Odstranit podpis"
                />
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              onClick={() => void handleSignAndGenerate()}
              disabled={
                loading || signing || Boolean(signAndGenerateBlockedReason)
              }
              title={signAndGenerateBlockedReason}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <SavingButtonLabel
                saving={signing}
                savingText="Podepisuji a generuji…"
                idleText="Podepsat a vygenerovat žádost"
              />
            </Button>
          )}
        </div>

        {editedAfterSent && (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">
            Údaje byly po odeslání zaměstnanci upraveny – aktuální znění žádosti
            mu ještě nebylo zasláno e-mailem.
          </p>
        )}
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
    </section>
  )
})
