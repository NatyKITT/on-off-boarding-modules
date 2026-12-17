import fs from "fs/promises"
import path from "path"

import { degrees, PDFDocument, rgb, type PDFFont } from "pdf-lib"

import { prisma } from "@/lib/db"
import { joinNameWithTitles } from "@/lib/format-name"
import {
  buildMedicalExamAddressDisplay,
  buildMedicalExamJobTitleDisplay,
  MEDICAL_EXAM_TYPE_OPTIONS,
  MEDICAL_EXAM_WORK_CATEGORY_OPTIONS,
} from "@/lib/medical-exam-request-shared"
import { loadPdfFonts } from "@/lib/pdf-fonts"

const TEMPLATE_PATH = path.join(
  process.cwd(),
  "public",
  "assets",
  "docs",
  "Žádost-o-pracovnělékařskou-prohlídku.pdf"
)

const PAGE_WIDTH = 595.32
const PAGE_HEIGHT = 841.92

const cv = (yFromTop: number) => PAGE_HEIGHT - yFromTop

const LEFT_X = 71
const RIGHT_X = PAGE_WIDTH - 50
const CONTENT_WIDTH = RIGHT_X - LEFT_X

const LABEL_SIZE = 10
const VALUE_SIZE = 10
const LINE_HEIGHT = 15
const SECTION_GAP = 12
const FIELD_GAP = 7
const FIELD_GAP_SMALL = 4

const TEXT_BLACK = rgb(0.07, 0.07, 0.07)
const LOGO_GREEN = rgb(0.239, 0.741, 0.608)

const PRAHA6_LOGO_PATHS: readonly string[] = [
  "M 194.123,36.135 C 197.835,36.135 200.375,38.673 200.375,42.385 C 200.375,46.000 197.787,48.539 193.977,48.539 C 190.168,48.539 187.580,46.000 187.580,42.385 C 187.580,38.673 190.216,36.135 194.123,36.135 Z M 193.977,53.861 C 201.889,53.861 207.260,48.929 207.260,41.751 C 207.260,35.256 202.865,30.812 196.272,30.812 C 192.121,30.812 188.752,32.423 186.652,35.157 C 187.043,27.735 189.924,24.024 194.368,24.024 C 197.103,24.024 199.155,25.536 200.033,28.320 L 206.772,26.513 C 204.868,21.435 200.325,18.700 194.709,18.700 C 185.333,18.700 179.913,25.439 179.913,37.063 C 179.913,47.708 184.943,53.861 193.977,53.861",
  "M 218.187,219.884 C 218.187,234.832 206.024,246.993 191.076,246.993 L 169.011,246.993 L 169.011,6.895 L 218.187,6.895 Z M 162.111,246.993 L 34.009,246.993 C 19.061,246.993 6.899,234.832 6.899,219.884 L 6.899,6.895 L 162.111,6.895 Z M 0.000,-0.005 L 0.000,219.884 C 0.000,238.636 15.256,253.893 34.009,253.893 L 191.076,253.893 C 209.829,253.893 225.085,238.636 225.085,219.884 L 225.085,-0.005 L 0.000,-0.005",
  "M 26.076,24.853 L 32.279,24.853 C 35.990,24.853 38.188,26.807 38.188,30.176 C 38.188,33.545 35.990,35.499 32.279,35.499 L 26.076,35.499 Z M 26.076,41.164 L 32.475,41.164 C 40.483,41.164 45.268,37.063 45.268,30.176 C 45.268,23.241 40.483,19.188 32.475,19.188 L 19.191,19.188 L 19.191,53.373 L 26.076,53.373 L 26.076,41.164",
  "M 56.552,38.332 C 56.552,32.373 61.142,31.153 65.537,33.253 L 66.808,26.905 C 61.729,25.097 58.066,27.149 56.161,31.104 L 56.161,26.660 L 50.007,26.660 L 50.007,53.373 L 56.552,53.373 L 56.552,38.332",
  "M 85.318,43.264 C 85.318,46.536 82.387,49.124 78.871,49.124 C 76.478,49.124 74.964,47.855 74.964,46.000 C 74.964,44.192 76.185,43.069 78.675,42.679 L 85.318,41.507 Z M 77.113,38.235 C 71.693,39.163 68.421,41.848 68.421,46.145 C 68.421,50.784 72.132,53.861 77.504,53.861 C 81.068,53.861 83.999,52.445 85.903,50.199 C 86.001,51.176 86.196,52.251 86.392,53.373 L 92.447,53.373 C 91.861,49.905 91.519,47.269 91.519,44.975 L 91.519,35.891 C 91.519,29.492 87.515,26.172 80.873,26.172 C 74.916,26.172 70.667,29.200 68.762,34.229 L 74.720,35.548 C 75.696,32.667 77.748,31.300 80.580,31.300 C 83.364,31.300 85.318,32.863 85.318,36.036 L 85.318,36.867 L 77.113,38.235",
  "M 104.560,39.455 C 104.560,34.816 107.002,31.887 110.762,31.887 C 113.693,31.887 115.500,33.839 115.500,37.111 L 115.500,53.373 L 122.043,53.373 L 122.043,36.329 C 122.043,30.079 118.576,26.172 112.862,26.172 C 109.298,26.172 106.416,27.687 104.560,30.372 L 104.560,17.235 L 98.016,17.235 L 98.016,53.373 L 104.560,53.373 L 104.560,39.455",
  "M 143.581,43.264 C 143.581,46.536 140.652,49.124 137.136,49.124 C 134.743,49.124 133.229,47.855 133.229,46.000 C 133.229,44.192 134.449,43.069 136.941,42.679 L 143.581,41.507 Z M 135.377,38.235 C 129.957,39.163 126.685,41.848 126.685,46.145 C 126.685,50.784 130.396,53.861 135.768,53.861 C 139.333,53.861 142.264,52.445 144.168,50.199 C 144.265,51.176 144.461,52.251 144.656,53.373 L 150.712,53.373 C 150.127,49.905 149.784,47.269 149.784,44.975 L 149.784,35.891 C 149.784,29.492 145.780,26.172 139.137,26.172 C 133.180,26.172 128.931,29.200 127.027,34.229 L 132.985,35.548 C 133.961,32.667 136.013,31.300 138.845,31.300 C 141.628,31.300 143.581,32.863 143.581,36.036 L 143.581,36.867 L 135.377,38.235",
]
const PRAHA6_LOGO_VIEWBOX_HEIGHT = 253.89333
const PRAHA6_LOGO_VIEWBOX_WIDTH = 225.08

const WORK_CATEGORY_OPTIONS = MEDICAL_EXAM_WORK_CATEGORY_OPTIONS
const EXAM_TYPE_OPTIONS: readonly string[] = MEDICAL_EXAM_TYPE_OPTIONS

function escapeText(value: string): string {
  return value.replace(/\t/g, " ")
}

export function sanitizeFilename(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export function buildMedicalExamRequestFilenameStem(
  employeeName: string
): string {
  return `Zadost-o-pracovnelekarskou-prohlidku-${sanitizeFilename(employeeName)}`
}

function sanitizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function formatCzDate(value: Date | string | null | undefined): string {
  if (!value) return ""
  const date = typeof value === "string" ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleDateString("cs-CZ")
}

function formatCzDateTime(value: Date | string | null | undefined): string {
  if (!value) return ""
  const date = typeof value === "string" ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ""
  const parts = new Intl.DateTimeFormat("cs-CZ", {
    timeZone: "Europe/Prague",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "shortOffset",
  }).formatToParts(date)
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? ""
  return `${get("day")}.${get("month")}.${get("year")} ${get("hour")}:${get(
    "minute"
  )}:${get("second")} ${get("timeZoneName")}`
}

function splitLongToken(
  font: PDFFont,
  token: string,
  size: number,
  maxWidth: number
): string[] {
  const chunks: string[] = []
  let current = ""

  for (const char of token) {
    const candidate = current + char
    if (current && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      chunks.push(current)
      current = char
    } else {
      current = candidate
    }
  }

  if (current) chunks.push(current)
  return chunks
}

function wrapText(
  font: PDFFont,
  text: string,
  size: number,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ""

  for (const word of words) {
    if (font.widthOfTextAtSize(word, size) > maxWidth) {
      if (current) {
        lines.push(current)
        current = ""
      }
      const pieces = splitLongToken(font, word, size, maxWidth)
      for (let i = 0; i < pieces.length - 1; i++) lines.push(pieces[i])
      current = pieces[pieces.length - 1] ?? ""
      continue
    }

    const candidate = current ? `${current} ${word}` : word
    if (current && font.widthOfTextAtSize(candidate, size) > maxWidth) {
      lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }

  if (current) lines.push(current)
  return lines.length ? lines : [""]
}

export async function buildMedicalExamRequestPdf(
  onboardingId: number
): Promise<{ buffer: Buffer; employeeName: string } | null> {
  const onboarding = await prisma.employeeOnboarding.findFirst({
    where: { id: onboardingId, deletedAt: null },
    select: {
      titleBefore: true,
      name: true,
      surname: true,
      titleAfter: true,
      positionName: true,
      medicalExamJobTitle: true,
      medicalExamJobDescription: true,
      medicalExamWorkRegime: true,
      medicalExamRiskFactors: true,
      medicalExamWorkCategory: true,
      medicalExamProfessionalRisk: true,
      medicalExamType: true,
      medicalExamExamReason: true,
      medicalExamBirthDate: true,
      medicalExamAddress: true,
      medicalExamSignedByName: true,
      medicalExamSignedAt: true,
      documents: {
        where: { type: "PERSONAL_QUESTIONNAIRE" },
        select: { data: true },
        take: 1,
      },
    },
  })

  if (!onboarding) return null

  const employeeName = joinNameWithTitles(onboarding)

  const questionnaireData =
    (onboarding.documents[0]?.data as Record<string, unknown> | null) ?? {}

  const addressParts = [
    [
      sanitizeText(questionnaireData.permanentStreet),
      sanitizeText(questionnaireData.permanentHouseNumber),
    ]
      .filter(Boolean)
      .join(" "),
    [
      sanitizeText(questionnaireData.permanentPostcode),
      sanitizeText(questionnaireData.permanentCity),
    ]
      .filter(Boolean)
      .join(" "),
  ].filter(Boolean)

  const birthDate = formatCzDate(
    onboarding.medicalExamBirthDate || sanitizeText(questionnaireData.birthDate)
  )
  const permanentAddress =
    buildMedicalExamAddressDisplay(onboarding.medicalExamAddress) ||
    addressParts.join(", ")

  const workCategory = sanitizeText(onboarding.medicalExamWorkCategory)
  const examType =
    sanitizeText(onboarding.medicalExamType) || EXAM_TYPE_OPTIONS[0]
  const today = formatCzDate(new Date())
  const signedByName = sanitizeText(onboarding.medicalExamSignedByName)
  const signedAt = onboarding.medicalExamSignedAt

  const templateBytes = await fs.readFile(TEMPLATE_PATH)
  const pdfDoc = await PDFDocument.load(templateBytes)
  const page = pdfDoc.getPage(0)
  const fonts = await loadPdfFonts(pdfDoc)

  pdfDoc.setTitle(buildMedicalExamRequestFilenameStem(employeeName))

  let y = 270

  function drawLabel(text: string) {
    page.drawText(escapeText(text), {
      x: LEFT_X,
      y: cv(y),
      size: LABEL_SIZE,
      font: fonts.bold,
      color: TEXT_BLACK,
    })
    y += LINE_HEIGHT
  }

  function drawLabelValueLine(
    label: string,
    value: string,
    valueFont: PDFFont = fonts.regular
  ) {
    page.drawText(escapeText(label), {
      x: LEFT_X,
      y: cv(y),
      size: LABEL_SIZE,
      font: fonts.bold,
      color: TEXT_BLACK,
    })
    const labelWidth = fonts.bold.widthOfTextAtSize(label, LABEL_SIZE)
    page.drawText(escapeText(value || "—"), {
      x: LEFT_X + labelWidth + 8,
      y: cv(y),
      size: VALUE_SIZE,
      font: valueFont,
      color: TEXT_BLACK,
    })
    y += LINE_HEIGHT
  }

  function drawLabelValueLineAt(
    label: string,
    value: string,
    valueX: number,
    valueFont: PDFFont = fonts.regular,
    labelFont: PDFFont = fonts.bold
  ) {
    page.drawText(escapeText(label), {
      x: LEFT_X,
      y: cv(y),
      size: LABEL_SIZE,
      font: labelFont,
      color: TEXT_BLACK,
    })
    page.drawText(escapeText(value || "—"), {
      x: valueX,
      y: cv(y),
      size: VALUE_SIZE,
      font: valueFont,
      color: TEXT_BLACK,
    })
    y += LINE_HEIGHT
  }

  function drawLabelValueInlineOrWrappedAt(
    label: string,
    value: string,
    valueX: number,
    labelFont: PDFFont = fonts.bold
  ) {
    const safeValue = value || "—"
    const valueWidth = fonts.regular.widthOfTextAtSize(safeValue, VALUE_SIZE)
    const labelWidth = labelFont.widthOfTextAtSize(label, LABEL_SIZE)
    const labelEndX = LEFT_X + labelWidth + 8

    if (valueX >= labelEndX && valueX + valueWidth <= RIGHT_X) {
      drawLabelValueLineAt(label, value, valueX, undefined, labelFont)
      return
    }

    drawLabelThenWrappedValue(label, value, undefined, labelFont)
  }

  function drawLabelThenWrappedValue(
    label: string,
    value: string,
    valueFont: PDFFont = fonts.regular,
    labelFont: PDFFont = fonts.bold
  ) {
    page.drawText(escapeText(label), {
      x: LEFT_X,
      y: cv(y),
      size: LABEL_SIZE,
      font: labelFont,
      color: TEXT_BLACK,
    })
    y += LINE_HEIGHT
    const lines = wrapText(valueFont, value || "—", VALUE_SIZE, CONTENT_WIDTH)
    for (const line of lines) {
      page.drawText(escapeText(line), {
        x: LEFT_X,
        y: cv(y),
        size: VALUE_SIZE,
        font: valueFont,
        color: TEXT_BLACK,
      })
      y += LINE_HEIGHT
    }
  }

  function drawLabelValueInlineOrWrapped(
    label: string,
    value: string,
    valueFont: PDFFont = fonts.regular
  ) {
    const safeValue = value || "—"
    const labelWidth = fonts.bold.widthOfTextAtSize(label, LABEL_SIZE)
    const valueWidth = valueFont.widthOfTextAtSize(safeValue, VALUE_SIZE)

    if (labelWidth + 8 + valueWidth <= CONTENT_WIDTH) {
      drawLabelValueLine(label, value, valueFont)
      return
    }

    drawLabelThenWrappedValue(label, value, valueFont)
  }

  function drawOptionText(
    text: string,
    x: number,
    atY: number,
    isSelected: boolean
  ) {
    const font = isSelected ? fonts.bold : fonts.regular
    page.drawText(escapeText(text), {
      x,
      y: cv(atY),
      size: VALUE_SIZE,
      font,
      color: TEXT_BLACK,
    })

    if (!isSelected) {
      const width = font.widthOfTextAtSize(text, VALUE_SIZE)
      page.drawLine({
        start: { x, y: cv(atY) + 3.3 },
        end: { x: x + width, y: cv(atY) + 3.3 },
        thickness: 0.6,
        color: TEXT_BLACK,
      })
    }
  }

  function drawChoiceRow(label: string, options: string[], selected: string) {
    const labelWidth = fonts.bold.widthOfTextAtSize(label, LABEL_SIZE)
    let optionsWidth = 0
    for (const option of options) {
      optionsWidth += fonts.bold.widthOfTextAtSize(option, VALUE_SIZE) + 22
    }

    if (labelWidth + 8 + optionsWidth > CONTENT_WIDTH) {
      drawLabel(label)
      let x = LEFT_X
      for (const option of options) {
        drawOptionText(option, x, y, option === selected)
        x += fonts.bold.widthOfTextAtSize(option, VALUE_SIZE) + 22
      }
      y += LINE_HEIGHT
      return
    }

    page.drawText(escapeText(label), {
      x: LEFT_X,
      y: cv(y),
      size: LABEL_SIZE,
      font: fonts.bold,
      color: TEXT_BLACK,
    })
    let x = LEFT_X + labelWidth + 8
    for (const option of options) {
      drawOptionText(option, x, y, option === selected)
      x += fonts.bold.widthOfTextAtSize(option, VALUE_SIZE) + 22
    }
    y += LINE_HEIGHT
  }

  function drawChoiceGridTwoPerRow(
    label: string,
    options: string[],
    selected: string
  ) {
    drawLabel(label)
    const col2X = LEFT_X + CONTENT_WIDTH / 2

    for (let i = 0; i < options.length; i += 2) {
      const left = options[i]
      const right = options[i + 1]
      drawOptionText(left, LEFT_X, y, left === selected)
      if (right) drawOptionText(right, col2X, y, right === selected)
      y += LINE_HEIGHT
    }
  }

  const identityLabels = [
    "Jméno, příjmení, titul:",
    "Datum narození:",
    "Adresa místa trvalého pobytu:",
  ]
  const identityValueX = 213

  drawLabel("Zaměstnanec/osoba ucházející se o zaměstnání:")
  y += 4
  drawLabelValueLineAt(
    identityLabels[0],
    employeeName,
    identityValueX,
    fonts.bold,
    fonts.regular
  )
  drawLabelValueLineAt(
    identityLabels[1],
    birthDate,
    identityValueX,
    undefined,
    fonts.regular
  )
  drawLabelValueInlineOrWrappedAt(
    identityLabels[2],
    permanentAddress,
    identityValueX,
    fonts.regular
  )

  y += SECTION_GAP

  drawLabelValueInlineOrWrapped(
    "Pracovní zařazení (nynější/navrhované):",
    buildMedicalExamJobTitleDisplay(onboarding.medicalExamJobTitle) ||
      sanitizeText(onboarding.positionName),
    fonts.bold
  )
  y += FIELD_GAP
  drawLabelValueInlineOrWrapped(
    "Druh práce (stručný popis pracovní činnosti):",
    sanitizeText(onboarding.medicalExamJobDescription)
  )
  y += FIELD_GAP
  drawLabelValueLine(
    "Režim práce:",
    sanitizeText(onboarding.medicalExamWorkRegime),
    fonts.bold
  )
  y += FIELD_GAP
  drawLabelValueInlineOrWrapped(
    "Rizikové faktory pracovních podmínek (část I. příloha 2 vyhlášky č. 79/2013 Sb.):",
    sanitizeText(onboarding.medicalExamRiskFactors) || "Ne"
  )

  y += SECTION_GAP

  drawChoiceRow(
    "Kategorie práce (§ 37 zákona č. 258/2000 Sb.)*):",
    WORK_CATEGORY_OPTIONS,
    workCategory
  )
  y += FIELD_GAP_SMALL
  drawLabelValueInlineOrWrapped(
    "Profesní riziko (vyhláška č. 432/2003 Sb., část II. přílohy 2 vyhlášky č. 79/2013 Sb.):",
    sanitizeText(onboarding.medicalExamProfessionalRisk) || "Ne"
  )

  y += SECTION_GAP

  drawChoiceGridTwoPerRow("Druh prohlídky*):", [...EXAM_TYPE_OPTIONS], examType)

  if (examType === "mimořádná") {
    drawLabelValueInlineOrWrapped(
      "Důvod k provedení mimořádné prohlídky:",
      sanitizeText(onboarding.medicalExamExamReason)
    )
  }

  y += SECTION_GAP

  const noticeLines = wrapText(
    fonts.regular,
    "Zaměstnavatel tímto současně pověřuje shora jmenovaného zaměstnance/osobu ucházející se o zaměstnání k převzetí lékařského posudku vydaného na základě této žádosti.",
    VALUE_SIZE,
    CONTENT_WIDTH
  )
  for (const line of noticeLines) {
    page.drawText(escapeText(line), {
      x: LEFT_X,
      y: cv(y),
      size: VALUE_SIZE,
      font: fonts.regular,
      color: TEXT_BLACK,
    })
    y += LINE_HEIGHT
  }

  y += SECTION_GAP * 2

  drawLabelValueLine("Datum:", today)

  y += SECTION_GAP

  const signatureBoxWidth = 240
  const signatureLeftX = RIGHT_X - signatureBoxWidth
  const signatureCenterX = signatureLeftX + signatureBoxWidth / 2

  function drawCenteredStampLine(
    text: string,
    font: PDFFont,
    size: number,
    atY: number,
    skewDegrees = 0,
    bold = false
  ) {
    const width = font.widthOfTextAtSize(text, size)
    const x = signatureCenterX - width / 2
    const y = cv(atY)
    const offsets = bold
      ? [
          [0, 0],
          [0.3, 0],
          [0, 0.3],
          [0.3, 0.3],
        ]
      : [[0, 0]]

    for (const [dx, dy] of offsets) {
      page.drawText(escapeText(text), {
        x: x + dx,
        y: y + dy,
        size,
        font,
        color: TEXT_BLACK,
        xSkew: degrees(skewDegrees),
      })
    }
  }

  y += 25

  const stampTopY = y
  const nameTopPadding = 22
  const bigNameSize = 20
  const bigNameLineHeight = 22
  const detailFontSize = 9
  const detailLineHeight = 11
  const nameToDetailGap = 3

  let stampBlockHeight = 54
  let bigNameLines: string[] = []
  let detailLines: { text: string; font: PDFFont; size: number }[] = []

  if (signedByName && signedAt) {
    bigNameLines = wrapText(
      fonts.script,
      signedByName,
      bigNameSize,
      signatureBoxWidth
    )
    detailLines = [
      ...wrapText(
        fonts.bold,
        "Digitálně podepsal:",
        detailFontSize,
        signatureBoxWidth
      ).map((text) => ({ text, font: fonts.bold, size: detailFontSize })),
      ...wrapText(
        fonts.regular,
        signedByName,
        detailFontSize,
        signatureBoxWidth
      ).map((text) => ({ text, font: fonts.regular, size: detailFontSize })),
      ...wrapText(
        fonts.regular,
        formatCzDateTime(signedAt),
        detailFontSize,
        signatureBoxWidth
      ).map((text) => ({ text, font: fonts.regular, size: detailFontSize })),
    ]

    stampBlockHeight =
      nameTopPadding +
      bigNameLines.length * bigNameLineHeight +
      nameToDetailGap +
      detailLines.length * detailLineHeight
  }

  if (signedByName && signedAt) {
    let lineY = stampTopY + nameTopPadding
    for (const line of bigNameLines) {
      drawCenteredStampLine(line, fonts.script, bigNameSize, lineY, 0, true)
      lineY += bigNameLineHeight
    }

    lineY += nameToDetailGap
    for (const line of detailLines) {
      drawCenteredStampLine(line.text, line.font, line.size, lineY)
      lineY += detailLineHeight
    }
  }

  const logoHeight = 90
  const logoScale = logoHeight / PRAHA6_LOGO_VIEWBOX_HEIGHT
  const logoWidth = PRAHA6_LOGO_VIEWBOX_WIDTH * logoScale
  const logoTopY =
    stampTopY + stampBlockHeight / 2 - logoHeight / 2 - LINE_HEIGHT * 0.25
  const logoX = signatureCenterX - logoWidth / 2

  for (const svgPath of PRAHA6_LOGO_PATHS) {
    page.drawSvgPath(svgPath, {
      x: logoX,
      y: cv(logoTopY),
      scale: logoScale,
      color: LOGO_GREEN,
      opacity: 0.3,
    })
  }

  y = stampTopY + stampBlockHeight + 4

  const signatureLineY = y
  page.drawLine({
    start: { x: signatureLeftX, y: cv(signatureLineY) },
    end: { x: RIGHT_X, y: cv(signatureLineY) },
    thickness: 0.7,
    color: TEXT_BLACK,
  })

  page.drawText("*) hodící se vyznačte", {
    x: LEFT_X,
    y: cv(signatureLineY),
    size: 8,
    font: fonts.regular,
    color: TEXT_BLACK,
  })

  y += 13
  page.drawText("Za zaměstnavatele:", {
    x: signatureLeftX,
    y: cv(y),
    size: 9,
    font: fonts.regular,
    color: TEXT_BLACK,
  })

  const employerName = signedByName || "—"
  const employerNameLines = wrapText(
    fonts.bold,
    employerName,
    9,
    signatureBoxWidth
  )
  for (const line of employerNameLines) {
    y += 12
    page.drawText(escapeText(line), {
      x: signatureLeftX,
      y: cv(y),
      size: 9,
      font: fonts.bold,
      color: TEXT_BLACK,
    })
  }

  y += 12
  page.drawText("vedoucí Personálního oddělení", {
    x: signatureLeftX,
    y: cv(y),
    size: 8,
    font: fonts.regular,
    color: TEXT_BLACK,
  })

  const pdfBytes = await pdfDoc.save()

  return { buffer: Buffer.from(pdfBytes), employeeName }
}
