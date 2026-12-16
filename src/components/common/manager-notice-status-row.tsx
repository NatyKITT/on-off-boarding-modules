import { Mail } from "lucide-react"

import { cn } from "@/lib/utils"

type ManagerNoticeStatusRowProps = {
  sentAt?: string | null
  sentBy?: string | null
}

export function ManagerNoticeStatusRow({
  sentAt,
  sentBy,
}: ManagerNoticeStatusRowProps) {
  const sent = Boolean(sentAt)
  const automatic = sentBy === "Systémový cron"

  const label = !sent
    ? "Neodesláno"
    : automatic
      ? `Odesláno automaticky ${new Date(sentAt as string).toLocaleDateString("cs-CZ")}`
      : `Odesláno ${new Date(sentAt as string).toLocaleDateString("cs-CZ")}`

  return (
    <div
      className={cn(
        "mt-1 flex items-center gap-1 truncate text-[11px]",
        sent ? "text-green-700 dark:text-green-400" : "text-muted-foreground/70"
      )}
      title={
        sent
          ? `Informační e-mail vedoucímu odboru byl odeslán${sentBy && !automatic ? ` (${sentBy})` : ""}.`
          : "Vedoucímu odboru zatím nebyla odeslána informace o tomto záznamu."
      }
    >
      <Mail className="size-3 shrink-0" />
      <span className="truncate">{label}</span>
    </div>
  )
}
