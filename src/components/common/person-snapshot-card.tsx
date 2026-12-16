import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

type PersonSnapshotCardProps = {
  icon: LucideIcon
  iconClassName?: string
  name?: string | null
  email?: string | null
  position?: string | null
  department?: string | null
  unitName?: string | null
  emptyLabel?: string
  size?: "sm" | "md"
  className?: string
  footer?: ReactNode
}

export function PersonSnapshotCard({
  icon: Icon,
  iconClassName = "text-blue-600 dark:text-blue-400",
  name,
  email,
  position,
  department,
  unitName,
  emptyLabel = "–",
  size = "md",
  className,
  footer,
}: PersonSnapshotCardProps) {
  const departmentLine = [department, unitName].filter(Boolean).join(" – ")
  const hasAnything = Boolean(name || email || position || departmentLine)

  if (!hasAnything) {
    return <span className="text-xs text-muted-foreground">{emptyLabel}</span>
  }

  const isSmall = size === "sm"

  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-md border border-border/60 bg-muted/20",
        isSmall ? "p-1.5" : "p-3",
        className
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 shrink-0",
          isSmall ? "size-4" : "size-5",
          iconClassName
        )}
      />
      <div className={cn("min-w-0", !isSmall && "space-y-0.5")}>
        {name && (
          <div
            className={cn(
              "truncate leading-normal",
              isSmall ? "text-sm font-medium" : "text-sm font-semibold"
            )}
            title={name}
          >
            {name}
          </div>
        )}
        {position && (
          <div
            className="truncate text-xs text-muted-foreground"
            title={position}
          >
            {position}
          </div>
        )}
        {departmentLine && (
          <div
            className="truncate text-xs text-muted-foreground"
            title={departmentLine}
          >
            {departmentLine}
          </div>
        )}
        {email && (
          <div
            className={cn(
              "truncate text-xs text-muted-foreground",
              !isSmall && "font-mono"
            )}
            title={email}
          >
            {email}
          </div>
        )}
        {footer}
      </div>
    </div>
  )
}
