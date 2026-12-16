export type ExitChecklistSignatory = {
  name: string
  emails: string[]
  rowKeys: string[]
  defaultSubstitutes?: {
    name: string
    email: string
    position?: string
    department?: string
  }[]
}

export const EXIT_CHECKLIST_SIGNATORIES: ExitChecklistSignatory[] = [
  {
    name: "Marek Tolde (SNEO a.s.)",
    emails: ["mtolde@praha6.cz"],
    rowKeys: ["sneoChip", "sneoRemote"],
    defaultSubstitutes: [
      {
        name: "Karel Forejtek",
        email: "kforejtek@praha6.cz",
        department: "SNEO a.s.",
      },
    ],
  },
  {
    name: "Ing. Martina Krýzová (vedoucí Odd. vnitřní správy, Odbor služeb)",
    emails: ["mkryzova@praha6.cz"],
    rowKeys: ["serviceTools"],
    defaultSubstitutes: [
      { name: "Romana Vacková", email: "rvackova@praha6.cz" },
      { name: "Dušan Opava", email: "dopava@praha6.cz" },
    ],
  },
  {
    name: "Vedoucí odboru",
    emails: [],
    rowKeys: ["handoverProtocol"],
  },
  {
    name: "Bc. Martin Rokos (vedoucí Odd. spisové služby, Kancelář tajemníka)",
    emails: ["mrokos@praha6.cz"],
    rowKeys: ["centralRegistry", "espisRokos"],
    defaultSubstitutes: [{ name: "Eva Málková", email: "emalkova@praha6.cz" }],
  },
  {
    name: "Mgr. Petr Duben (vedoucí Odd. krizového řízení a bezpečnosti, Kancelář tajemníka)",
    emails: ["pduben@praha6.cz"],
    rowKeys: ["classifiedDocs"],
  },
  {
    name: "Mgr. Lenka Kratochvílová (vedoucí Odboru služeb)",
    emails: ["lkratochvilova@praha6.cz"],
    rowKeys: ["electronicTicket", "carChip", "cashAdvance"],
  },
  {
    name: "Mgr. Michaela Aronová (vedoucí Personální oddělení, Kancelář tajemníka)",
    emails: ["maronova@praha6.cz"],
    rowKeys: ["serviceId"],
  },
  {
    name: "Miroslava Neugebauerová (mzdová a platová účtárna)",
    emails: ["mneugebauerova@praha6.cz"],
    rowKeys: ["socialFundLoan"],
    defaultSubstitutes: [
      { name: "Petr Štola", email: "pstola@praha6.cz" },
      { name: "Gabriela Krupařová", email: "gkruparova@praha6.cz" },
    ],
  },
  {
    name: "Vladimír Šuvarina (ředitel KITT6)",
    emails: ["vsuvarina@praha6.cz"],
    rowKeys: ["phoneCosts", "itEquipment", "espis"],
  },
  {
    name: "Ing. Blanka Zavřelová (vedoucí Odd. místních příjmů, Ekonomický odbor)",
    emails: ["bzavrelova@praha6.cz"],
    rowKeys: ["fineBlocks"],
  },
]

export const LAW_SIGNATORY: ExitChecklistSignatory = {
  name: "Ing. Miroslava Bečičková (referent veřejných zakázek, Právní odbor)",
  emails: ["mbecickova@praha6.cz"],
  rowKeys: ["lawInfo"],
}
