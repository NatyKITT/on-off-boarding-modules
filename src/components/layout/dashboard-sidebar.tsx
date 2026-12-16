"use client"

import { Fragment, useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useNavigationGuardContext } from "@/contexts/navigation-guard-context"
import { SidebarNavItem } from "@/types"
import {
  AlertTriangle,
  Menu,
  PanelLeftClose,
  PanelRightClose,
} from "lucide-react"

import { useMediaQuery } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { BuildVersionBadge } from "@/components/shared/build-version-badge"
import { Icons } from "@/components/shared/icons"

interface DashboardSidebarProps {
  links: SidebarNavItem[]
  isProduction?: boolean
}

function navigateGuarded(
  router: ReturnType<typeof useRouter>,
  navigationGuard: ReturnType<typeof useNavigationGuardContext>,
  href: string
) {
  const action = () => router.push(href)
  if (navigationGuard) {
    navigationGuard.guardedNavigate(action)
  } else {
    action()
  }
}

function guardedLinkClickHandler(
  event: React.MouseEvent<HTMLAnchorElement>,
  router: ReturnType<typeof useRouter>,
  navigationGuard: ReturnType<typeof useNavigationGuardContext>,
  href: string,
  currentPath: string | null
) {
  if (
    href === currentPath ||
    event.defaultPrevented ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  )
    return

  event.preventDefault()
  navigateGuarded(router, navigationGuard, href)
}

export function DashboardSidebar({
  links,
  isProduction = true,
}: DashboardSidebarProps) {
  const path = usePathname()
  const router = useRouter()
  const navigationGuard = useNavigationGuardContext()
  const { isTablet } = useMediaQuery()
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(!isTablet)

  const toggleSidebar = () => {
    setIsSidebarExpanded((prev) => !prev)
  }

  useEffect(() => {
    setIsSidebarExpanded(!isTablet)
  }, [isTablet])

  return (
    <TooltipProvider delayDuration={0}>
      <div className="relative min-h-screen border-r">
        <div className="sticky top-0 h-screen">
          <div className="h-screen overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <aside
              className={cn(
                isSidebarExpanded ? "w-[220px] xl:w-[260px]" : "w-[68px]",
                "hidden h-screen md:block"
              )}
            >
              <div className="flex h-full max-h-screen flex-1 flex-col gap-2">
                <div className="flex h-14 items-center gap-2 p-4 lg:h-[60px]">
                  <Link
                    href="/prehled"
                    prefetch={false}
                    onClick={(e) =>
                      guardedLinkClickHandler(
                        e,
                        router,
                        navigationGuard,
                        "/prehled",
                        path
                      )
                    }
                    className="flex items-center gap-2"
                  >
                    {isSidebarExpanded && (
                      <Image
                        src="/assets/icons/onboarding.svg"
                        alt="On-Off-Boarding-modul"
                        width={140}
                        height={36}
                        priority
                        className="h-8 w-auto"
                      />
                    )}
                  </Link>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto size-9 lg:size-8"
                    onClick={toggleSidebar}
                  >
                    {isSidebarExpanded ? (
                      <PanelLeftClose
                        size={18}
                        className="stroke-muted-foreground"
                      />
                    ) : (
                      <PanelRightClose
                        size={18}
                        className="stroke-muted-foreground"
                      />
                    )}
                    <span className="sr-only">Přepnout postranní panel</span>
                  </Button>
                </div>

                <nav
                  role="navigation"
                  aria-label="Postranní navigace"
                  className={cn(
                    "flex flex-1 flex-col gap-8 pt-4",
                    isSidebarExpanded ? "px-4" : "px-2"
                  )}
                >
                  {links.map((section) => (
                    <section
                      key={section.title}
                      className="flex flex-col gap-0.5"
                    >
                      {isSidebarExpanded ? (
                        <p className="text-xs text-muted-foreground">
                          {section.title}
                        </p>
                      ) : (
                        <div className="h-4" />
                      )}

                      {section.items.map((item) => {
                        const Icon = Icons[item.icon || "arrowRight"]
                        const isActive = path === item.href
                        if (!item.href) return null

                        return (
                          <Fragment key={`link-fragment-${item.title}`}>
                            {isSidebarExpanded ? (
                              <Link
                                href={item.disabled ? "#" : item.href}
                                prefetch={false}
                                onClick={(e) =>
                                  !item.disabled &&
                                  guardedLinkClickHandler(
                                    e,
                                    router,
                                    navigationGuard,
                                    item.href,
                                    path
                                  )
                                }
                                aria-current={isActive ? "page" : undefined}
                                className={cn(
                                  "flex items-center gap-3 rounded-md p-2 text-sm font-medium hover:bg-muted",
                                  isActive
                                    ? "bg-muted text-foreground"
                                    : "text-muted-foreground hover:text-accent-foreground",
                                  item.disabled &&
                                    "cursor-not-allowed opacity-80 hover:bg-transparent hover:text-muted-foreground"
                                )}
                              >
                                <Icon className="size-5" />
                                {item.title}
                                {item.badge && (
                                  <Badge className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-full">
                                    {item.badge}
                                  </Badge>
                                )}
                              </Link>
                            ) : (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Link
                                    href={item.disabled ? "#" : item.href}
                                    prefetch={false}
                                    onClick={(e) =>
                                      !item.disabled &&
                                      guardedLinkClickHandler(
                                        e,
                                        router,
                                        navigationGuard,
                                        item.href,
                                        path
                                      )
                                    }
                                    aria-current={isActive ? "page" : undefined}
                                    className={cn(
                                      "flex items-center gap-3 rounded-md py-2 text-sm font-medium hover:bg-muted",
                                      isActive
                                        ? "bg-muted text-foreground"
                                        : "text-muted-foreground hover:text-accent-foreground",
                                      item.disabled &&
                                        "cursor-not-allowed opacity-80 hover:bg-transparent hover:text-muted-foreground"
                                    )}
                                  >
                                    <span className="flex size-full items-center justify-center">
                                      <Icon className="size-5" />
                                    </span>
                                  </Link>
                                </TooltipTrigger>
                                <TooltipContent side="right">
                                  {item.title}
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </Fragment>
                        )
                      })}
                    </section>
                  ))}

                  <BuildVersionBadge compact={!isSidebarExpanded} />

                  {!isProduction && isSidebarExpanded && (
                    <p className="flex items-start gap-1.5 rounded-md border border-[#00847C]/20 bg-[#00847C]/10 px-2 py-1.5 text-[11px] leading-snug text-[#00847C] dark:border-[#00847C]/30 dark:bg-[#00847C]/15 dark:text-[#4fd1c5]">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                      <span>
                        Jste v testovacím prostředí. Data ze systemizace a EOS
                        se dohledávají podle skutečnosti.
                      </span>
                    </p>
                  )}
                </nav>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}

export function MobileSheetSidebar({
  links,
  isProduction = true,
}: DashboardSidebarProps) {
  const path = usePathname()
  const router = useRouter()
  const navigationGuard = useNavigationGuardContext()
  const [open, setOpen] = useState(false)
  const { isSm, isMobile } = useMediaQuery()

  if (isSm || isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="size-9 shrink-0 md:hidden"
          >
            <Menu className="size-5" />
            <span className="sr-only">Zobrazit navigační menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="flex flex-col p-0">
          <ScrollArea className="h-full overflow-y-auto">
            <div className="flex h-screen flex-col">
              <nav className="flex flex-1 flex-col gap-y-8 p-6 text-lg font-medium">
                <div className="flex items-center gap-2 text-lg font-semibold">
                  <Image
                    src="/assets/icons/onboarding.svg"
                    alt="On-Off-Boarding modul"
                    width={140}
                    height={6}
                    className="h-8 w-auto"
                    priority
                  />
                </div>

                {links.map((section) => (
                  <section
                    key={section.title}
                    className="flex flex-col gap-0.5"
                  >
                    <p className="text-xs text-muted-foreground">
                      {section.title}
                    </p>

                    {section.items.map((item) => {
                      const Icon = Icons[item.icon || "arrowRight"]
                      return (
                        item.href && (
                          <Fragment key={`link-fragment-${item.title}`}>
                            <Link
                              onClick={(e) => {
                                if (item.disabled) return
                                setOpen(false)
                                guardedLinkClickHandler(
                                  e,
                                  router,
                                  navigationGuard,
                                  item.href,
                                  path
                                )
                              }}
                              href={item.disabled ? "#" : item.href}
                              prefetch={false}
                              aria-current={
                                path === item.href ? "page" : undefined
                              }
                              className={cn(
                                "flex items-center gap-3 rounded-md p-2 text-sm font-medium hover:bg-muted",
                                path === item.href
                                  ? "bg-muted"
                                  : "text-muted-foreground hover:text-accent-foreground",
                                item.disabled &&
                                  "cursor-not-allowed opacity-80 hover:bg-transparent hover:text-muted-foreground"
                              )}
                            >
                              <Icon className="size-5" />
                              {item.title}
                              {item.badge && (
                                <Badge className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-full">
                                  {item.badge}
                                </Badge>
                              )}
                            </Link>
                          </Fragment>
                        )
                      )
                    })}
                  </section>
                ))}

                <BuildVersionBadge />

                {!isProduction && (
                  <p className="flex items-start gap-1.5 rounded-md border border-[#00847C]/20 bg-[#00847C]/10 px-2 py-1.5 text-xs leading-snug text-[#00847C] dark:border-[#00847C]/30 dark:bg-[#00847C]/15 dark:text-[#4fd1c5]">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>
                      Jste v testovacím prostředí. Data ze systemizace a EOS se
                      dohledávají podle skutečnosti.
                    </span>
                  </p>
                )}
              </nav>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <div className="flex size-9 animate-pulse rounded-lg bg-muted md:hidden" />
  )
}
