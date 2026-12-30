'use client'

import AppSidebar from '@/components/sidebar'
import { useAppSidebarCollapsed } from '@/components/sidebar/use-app-sidebar-collapsed'
import { SidebarInset, SidebarProvider, useSidebar } from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { RequestsPanel } from '@/features/developer-mode/requests-panel'
import { cn } from '@/lib/utils'
import { Menu, X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'

function MobileNavigation({ hidden }: { hidden: boolean }) {
  const pathname = usePathname()
  const { isMobile, openMobile, setOpenMobile } = useSidebar()

  useEffect(() => {
    setOpenMobile(false)
  }, [pathname, isMobile, hidden, setOpenMobile])

  if (hidden) return null

  return (
    <div className="shrink-0 border-b border-sidebar-border px-4 py-2 md:hidden">
      <Sheet open={isMobile && openMobile} onOpenChange={setOpenMobile}>
        <SheetTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Open navigation">
            <Menu strokeWidth={1.5} aria-hidden />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="h-svh w-[216px] max-w-full gap-0 bg-sidebar"
          showClose={false}
          aria-describedby={undefined}
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <AppSidebar
            drawerClose={
              <SheetClose asChild>
                <Button variant="ghost" size="icon" className="size-8 bg-secondary hover:bg-general-border" aria-label="Close navigation">
                  <X strokeWidth={1.5} aria-hidden />
                </Button>
              </SheetClose>
            }
          />
        </SheetContent>
      </Sheet>
    </div>
  )
}

function DesktopNavigation() {
  const { isMobile } = useSidebar()
  return isMobile ? null : <div className="hidden shrink-0 md:block"><AppSidebar /></div>
}

export default function Layout({
  children,
  fill = false,
  hideSidebarOnMobile = false,
}: {
  children: ReactNode
  fill?: boolean
  hideSidebarOnMobile?: boolean
}) {
  const [isSidebarCollapsed, setSidebarCollapsed] = useAppSidebarCollapsed()

  return (
    <SidebarProvider
      open={!isSidebarCollapsed}
      onOpenChange={(open) => setSidebarCollapsed(!open)}
      className="h-screen overflow-hidden flex"
    >
      <DesktopNavigation />
      <SidebarInset className={cn('min-w-0 flex-1 bg-foreground-light', fill ? 'min-h-0 overflow-hidden' : 'overflow-y-auto')}>
        <MobileNavigation hidden={hideSidebarOnMobile} />
        <div className={fill ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'min-h-full'}>
          {children}
        </div>
      </SidebarInset>
      <RequestsPanel />
    </SidebarProvider>
  )
}

