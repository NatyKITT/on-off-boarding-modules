export type OnboardingInfoItemDefinition = {
  key: string
  text: string
  defaultForOfficial: boolean
  defaultForNonOfficial: boolean
}

export const MEDICAL_EXAM_RESULT_TEXT_ULZ =
  "Výsledek vstupní lékařské prohlídky (2 paré) a doklad o úhradě nákladů za výpis ze zdravotní dokumentace"
export const MEDICAL_EXAM_RESULT_TEXT_OWN_DOCTOR =
  "Výsledek vstupní lékařské prohlídky (2 paré) a doklad o úhradě nákladů za lékařský posudek"
export const EDUCATION_CERTIFICATE_TEXT_NON_OFFICIAL_SUFFIX =
  " – kopii si zajistíme na místě"

export const ONBOARDING_INFO_ITEMS: OnboardingInfoItemDefinition[] = [
  {
    key: "medicalExamResult",
    text: MEDICAL_EXAM_RESULT_TEXT_ULZ,
    defaultForOfficial: true,
    defaultForNonOfficial: true,
  },
  {
    key: "previousEmploymentCertificate",
    text: "Zápočtový list od posledního zaměstnavatele (pokud Vám byl vydán)",
    defaultForOfficial: true,
    defaultForNonOfficial: true,
  },
  {
    key: "educationCertificate",
    text: "Ověřenou kopii dokladu o nejvyšším dosaženém vzdělání (např. maturitní vysvědčení, diplom VOŠ včetně vysvědčení o absolutoriu, vysokoškolský diplom a státní závěrečná zkouška)",
    defaultForOfficial: true,
    defaultForNonOfficial: true,
  },
  {
    key: "diplomaSupplement",
    text: "Dodatek k diplomu (postačí prostá kopie – slouží pro případné posouzení rovnocennosti vzdělání dle požadavků na úředníky územních samosprávných celků)",
    defaultForOfficial: true,
    defaultForNonOfficial: false,
  },
  {
    key: "criminalRecordExtract",
    text: "Originál nebo ověřenou kopii výpisu z evidence Rejstříku trestů (ne starší 3 měsíců, lze jej získat na pracovišti informační kanceláře v přízemí našeho úřadu; cizí státní příslušník musí předložit doklad osvědčující bezúhonnost vydaný domovským státem)",
    defaultForOfficial: true,
    defaultForNonOfficial: true,
  },
  {
    key: "zozCertificate",
    text: "Originál osvědčení o ZOZ, vstupním školení atd. (pokud jimi disponujete)",
    defaultForOfficial: true,
    defaultForNonOfficial: false,
  },
  {
    key: "photo",
    text: "1 aktuální barevnou fotografii (rozměr 35 × 45 mm, tzv. „průkazkové foto“, odpovídající Vaší současné podobě, pro vyhotovení služebního průkazu)",
    defaultForOfficial: true,
    defaultForNonOfficial: false,
  },
]

export const ONBOARDING_INFO_MEETING_ADDRESS =
  "Československé armády 601/23, Praha 6, 160 00"

export const ONBOARDING_INFO_MEETING_PLACE =
  "Personální oddělení 5. patro, kancelář č. 521"

export type WorkScheduleRow = {
  day: string
  cells: string[]
}

export type WorkScheduleTable = {
  title: string
  columns: string[]
  rows: WorkScheduleRow[]
}

export type WorkScheduleCategoryKey =
  | "general"
  | "trafficOffenses"
  | "services"
  | "driver"

export type WorkScheduleCategoryDefinition = {
  key: WorkScheduleCategoryKey
  label: string
  table: WorkScheduleTable
}

export const ONBOARDING_INFO_WORK_SCHEDULE_CATEGORIES: WorkScheduleCategoryDefinition[] =
  [
    {
      key: "general",
      label: "Běžná pružná pracovní doba",
      table: {
        title: "Pružná pracovní doba",
        columns: [
          "Pracovní den",
          "Volitelná pracovní doba",
          "Základní pracovní doba",
          "Volitelná pracovní doba",
        ],
        rows: [
          {
            day: "Pondělí",
            cells: [
              "7:00 – 8:00 hod.",
              "8:00 – 18:00 hod.",
              "18:00 – 19:30 hod.",
            ],
          },
          {
            day: "Úterý",
            cells: [
              "7:00 – 9:00 hod.",
              "9:00 – 14:30 hod.",
              "14:30 – 19:30 hod.",
            ],
          },
          {
            day: "Středa",
            cells: [
              "7:00 – 8:00 hod.",
              "8:00 – 18:00 hod.",
              "18:00 – 19:30 hod.",
            ],
          },
          {
            day: "Čtvrtek",
            cells: [
              "7:00 – 9:00 hod.",
              "9:00 – 14:30 hod.",
              "14:30 – 19:30 hod.",
            ],
          },
          {
            day: "Pátek",
            cells: [
              "7:00 – 9:00 hod.",
              "9:00 – 12:00 hod.",
              "12:00 – 19:30 hod.",
            ],
          },
        ],
      },
    },
    {
      key: "trafficOffenses",
      label: "Odbor dopravních přestupků",
      table: {
        title: "Pružná pracovní doba pro Odbor dopravních přestupků",
        columns: [
          "Pracovní den",
          "Volitelná pracovní doba",
          "Základní pracovní doba",
          "Volitelná pracovní doba",
        ],
        rows: [
          {
            day: "Pondělí",
            cells: [
              "6:30 – 8:00 hod.",
              "8:00 – 18:00 hod.",
              "18:00 – 19:00 hod.",
            ],
          },
          {
            day: "Úterý",
            cells: [
              "6:30 – 9:00 hod.",
              "9:00 – 14:30 hod.",
              "14:30 – 19:00 hod.",
            ],
          },
          {
            day: "Středa",
            cells: [
              "6:30 – 8:00 hod.",
              "8:00 – 18:00 hod.",
              "18:00 – 19:00 hod.",
            ],
          },
          {
            day: "Čtvrtek",
            cells: [
              "6:30 – 9:00 hod.",
              "9:00 – 14:30 hod.",
              "14:30 – 19:00 hod.",
            ],
          },
          {
            day: "Pátek",
            cells: [
              "6:30 – 9:00 hod.",
              "9:00 – 12:00 hod.",
              "12:00 – 16:00 hod.",
            ],
          },
        ],
      },
    },
    {
      key: "services",
      label: "Odbor služeb (určená pracoviště)",
      table: {
        title: "Pracovní doba pro Odbor služeb (určená pracoviště)",
        columns: ["Pracovní den", "Stanovená pracovní doba"],
        rows: [
          { day: "Pondělí", cells: ["8:00 – 18:00 hod."] },
          { day: "Úterý", cells: ["8:00 – 16:00 hod."] },
          { day: "Středa", cells: ["8:00 – 18:00 hod."] },
          { day: "Čtvrtek", cells: ["8:00 – 16:00 hod."] },
          { day: "Pátek", cells: ["8:00 – 14:00 hod."] },
        ],
      },
    },
    {
      key: "driver",
      label: "Řidiči silničních motorových vozidel",
      table: {
        title: "Režim práce pro řidiče silničních motorových vozidel",
        columns: ["Pracovní den", "Varianta I", "Varianta II"],
        rows: [
          {
            day: "Pondělí, středa",
            cells: ["7:30 – 18:00 hod.", "8:00 – 18:00 hod."],
          },
          {
            day: "Úterý, čtvrtek",
            cells: ["7:30 – 15:30 hod.", "8:00 – 16:30 hod."],
          },
          { day: "Pátek", cells: ["7:30 – 12:30 hod.", "8:00 – 13:00 hod."] },
        ],
      },
    },
  ]

export const ONBOARDING_INFO_WORK_SCHEDULE_TABLES: WorkScheduleTable[] =
  ONBOARDING_INFO_WORK_SCHEDULE_CATEGORIES.map((category) => category.table)

export const ONBOARDING_INFO_WORK_SCHEDULE_NOTE =
  "Následující informace platí pro všechny zaměstnance, s výjimkou pracovišť Odboru služeb, které má odlišné podmínky. Pracovní doba je uvedena včetně přestávek v práci na jídlo a oddech."

export const ONBOARDING_INFO_BREAKS_TEXT =
  "Přestávka na jídlo a oddech, která trvá 30 až 60 minut, není zahrnuta do pracovní doby. Podmínky čerpání přestávky jsou uvedeny v Pracovním řádu ÚMČ Praha 6."

export const ONBOARDING_INFO_DEFAULT_MEAL_VOUCHER_AMOUNT = 123

export const ONBOARDING_INFO_PAY_TEXT =
  "Výplatní páska je zasílána elektronicky na pracovní e‑mailovou adresu. Vyúčtování platu za každý kalendářní měsíc bude převáděno na jeden platební účet Vámi určený. Plat je splatný po vykonání práce, a to 10. den následujícího kalendářního měsíce."
