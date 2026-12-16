import { NavigationGuardProvider } from "@/contexts/navigation-guard-context"

import { sidebarLinks } from "@/config/dashboard"

import { canReadMonthlyReports, canSendMonthlyReports } from "@/lib/rbac"
import { getSentryEnvironment } from "@/lib/sentry-environment"
import { requireInternalUser } from "@/lib/session"

import { SearchCommand } from "@/components/dashboard/search-command"
import {
  DashboardSidebar,
  MobileSheetSidebar,
} from "@/components/layout/dashboard-sidebar"
import { ModeToggle } from "@/components/layout/mode-toggle"
import { UserAccountNav } from "@/components/layout/user-account-nav"
import { PdfReportLauncher } from "@/components/reports/pdf-report-launcher"
import MaxWidthWrapper from "@/components/shared/max-width-wrapper"

import "react-big-calendar/lib/css/react-big-calendar.css"
import "react-calendar/dist/Calendar.css"
import "@/styles/calendar.css"

interface ProtectedLayoutProps {
  children: React.ReactNode
}

export default async function Dashboard({ children }: ProtectedLayoutProps) {
  const user = await requireInternalUser()
  const isProduction = getSentryEnvironment() === "production"

  const filteredLinks = sidebarLinks
    .map((section) => ({
      ...section,
      items: section.items.filter(({ authorizeOnly }) => {
        if (!authorizeOnly) return true

        return Array.isArray(authorizeOnly)
          ? authorizeOnly.includes(user.role)
          : authorizeOnly === user.role
      }),
    }))
    .filter((section) => section.items.length > 0)

  return (
    <NavigationGuardProvider>
      <div className="relative flex min-h-screen w-full overflow-x-hidden">
        <DashboardSidebar links={filteredLinks} isProduction={isProduction} />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-50 flex h-14 bg-background px-4 lg:h-16 xl:px-8">
            <MaxWidthWrapper className="flex max-w-7xl items-center gap-x-3 px-0">
              <MobileSheetSidebar
                links={filteredLinks}
                isProduction={isProduction}
              />

              <div className="w-full min-w-0 flex-1">
                <SearchCommand />
              </div>

              {canReadMonthlyReports(user.role) && (
                <PdfReportLauncher canSend={canSendMonthlyReports(user.role)} />
              )}

              <ModeToggle />
              <UserAccountNav />
            </MaxWidthWrapper>
          </header>

          <main className="flex min-h-0 min-w-0 flex-1 p-4 pt-6 xl:px-8 xl:pt-8">
            <MaxWidthWrapper className="flex h-full min-h-0 max-w-7xl flex-col gap-4 px-0 lg:gap-6">
              {children}
            </MaxWidthWrapper>
          </main>
        </div>
      </div>
    </NavigationGuardProvider>
  )
}
