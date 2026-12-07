'use client'

import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react'
import { Home, LineChart, Settings, LogOut, Plus, Search, ChevronRight, X, ChevronLeft, ListFilter } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useLogout } from '@/hooks/use-auth'
import { useBusinessProfileById, useBusinessProfiles } from '@/hooks/use-business-profiles'
import { useDashboardTags } from '@/hooks/use-dashboard-tags'
import { useDashboardTagVisibility } from '@/hooks/use-dashboard-tag-visibility'
import { useAuthStore } from '@/store/auth-store'
import { useBusinessStore } from '@/store/business-store'
import { useScrollBlurEffect } from '@/hooks/use-scroll-blur-effect'
import { toast } from 'sonner'
import {
  businessWebHref,
  isBusinessAnalyticsRoute,
} from '@/lib/business-navigation'
import { cn } from '@/lib/utils'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@/components/ui/sidebar'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useCan } from '@/hooks/use-permissions'
import { useAppSidebarCollapsed } from './use-app-sidebar-collapsed'
import { BusinessIcon, FooterAction, NavItem, SIDEBAR_GROUP_LABEL_CLASS, SIDEBAR_ITEM_CLASS, SIDEBAR_SUB_ITEM_CLASS } from './sidebar-nav-items'
import { DashboardTagFilterMenu } from '@/components/molecules/home/DashboardTagFilterMenu'
import { AccountNotifications } from '@/components/molecules/monitoring/NotificationsSheet'

export default function AppSidebar({ drawerClose }: { drawerClose?: React.ReactNode }) {
  const inDrawer = Boolean(drawerClose)
  const pathname = usePathname()
  const router = useRouter()
  const logout = useLogout()
  const { user } = useAuthStore()
  const canManageLinkedBusinesses = useCan('canManageLinkedBusinesses')

  const sidebarToggleRef = useRef<HTMLButtonElement>(null)
  const searchButtonRef = useRef<HTMLButtonElement>(null)
  const restoreSearchFocus = useRef(false)
  const businessesScrollRef = useRef<HTMLDivElement>(null)

  const [desktopCollapsed, setIsCollapsed] = useAppSidebarCollapsed()
  const isCollapsed = !inDrawer && desktopCollapsed
  const [openBusinessMenu, setOpenBusinessMenu] = useState<string | null>(null)

  const {
    profiles,
    sidebarDataLoading,
    expandedBusinessId,
  } = useBusinessProfiles()
  const dashboardTags = useDashboardTags()
  const tagVisibility = useDashboardTagVisibility(dashboardTags, profiles, sidebarDataLoading)
  const {
    matchesTagVisibility,
    hasTagVisibilityFilter,
    isTagVisibilityLoading,
  } = tagVisibility

  const setExpandedBusinessId = useBusinessStore((state) => state.setExpandedBusinessId)
  useEffect(() => {
    if (!expandedBusinessId || sidebarDataLoading) return;
    const timeout = setTimeout(() => {
      const container = businessesScrollRef.current;
      if (!container) return;
      const target = container.querySelector<HTMLElement>(`[data-business-id="${expandedBusinessId}"]`);
      if (!target) return;
      if (!isFullyVisible(container, target)) {
        smoothScrollToCenter(container, target);
      }
    }, 0);
    return () => clearTimeout(timeout);
  }, [expandedBusinessId, sidebarDataLoading]);

  const [isSearchMode, setIsSearchMode] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const { handleScroll, blurEffectClassName, blurEffectStyle } = useScrollBlurEffect({ fadeZone: 60 })

  const navItems = [
    {
      href: '/',
      icon: Home,
      label: 'Home',
    },
    {
      href: '/pitches',
      icon: LineChart,
      label: 'Pitches',
    },
  ]

  const isNavItemActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  const userName = user?.username || user?.email || 'User'

  const businessSubItems = [
    { label: 'Analytics', slug: 'analytics' },
    { label: 'Strategy', slug: 'strategy' },
    { label: 'Actions', slug: 'actions' },
    { label: 'Web', slug: 'web' },
    { label: 'Technical Audit', slug: 'technical-audit' },
    { label: 'Social', slug: 'social' },
    { label: 'Ads', slug: 'ads' },
    { label: 'Reviews', slug: 'reviews' },
  ]

  const filteredProfiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return profiles.filter(business => {
      if (business.IsPitch === true) return false
      if (business.IsActive === false) return false
      if (!matchesTagVisibility(business.UniqueId)) return false
      if (!query) return true

      return (
        business.Name?.toLowerCase().includes(query) ||
        business.DisplayName?.toLowerCase().includes(query)
      )
    })
  }, [matchesTagVisibility, profiles, searchQuery])

  const isBusinessRoute = pathname.startsWith('/business/')
  const pitchBusinessId = useMemo(() => {
    const parts = pathname.split('/').filter(Boolean)
    if (parts[0] !== 'pitches') return null
    if (!parts[1] || parts[1] === 'create-pitch') return null
    return parts[1]
  }, [pathname])
  const isPitchBusinessRoute = pitchBusinessId !== null

  const { profileData: pitchProfileById, profileDataLoading: pitchProfileByIdLoading } =
    useBusinessProfileById(pitchBusinessId)

  const pitchBusinessSubItems = [
    { label: 'Reports', slug: 'reports' },
    { label: 'Profile', slug: 'profile' },
  ] as const

  const pitchBusinessProfile = useMemo(() => {
    if (!pitchBusinessId) return null
    return profiles.find((p) => p.UniqueId === pitchBusinessId) ?? pitchProfileById ?? null
  }, [pitchBusinessId, profiles, pitchProfileById])

  const getPitchSubItemHref = (slug: (typeof pitchBusinessSubItems)[number]['slug']) => {
    if (!pitchBusinessId) return '/pitches'
    if (slug === 'reports') {
      return `/pitches/${pitchBusinessId}/reports?view=cards`
    }
    return `/pitches/${pitchBusinessId}/${slug}`
  }

  const isPitchSubItemActive = (slug: (typeof pitchBusinessSubItems)[number]['slug']) => {
    if (!pitchBusinessId) return false
    if (slug === 'reports') {
      return (
        pathname.startsWith(`/pitches/${pitchBusinessId}/reports`) ||
        pathname.startsWith(`/pitches/${pitchBusinessId}/summary`)
      )
    }
    return pathname.startsWith(`/pitches/${pitchBusinessId}/${slug}`)
  }

  useEffect(() => {

  }, [])

  useEffect(() => {
    if (!isBusinessRoute) {
      if (expandedBusinessId !== null) {
        setExpandedBusinessId(null)
      }
    } else {
      const businessIdMatch = pathname.match(/^\/business\/([^/]+)/)
      if (businessIdMatch) {
        const businessUniqueId = businessIdMatch[1]
        const matchingBusiness = profiles.find(
          (p) => p.UniqueId === businessUniqueId
        )
        if (matchingBusiness && expandedBusinessId !== matchingBusiness.UniqueId) {
          setExpandedBusinessId(matchingBusiness.UniqueId)
        }
      }
    }
  }, [pathname, isBusinessRoute, profiles, expandedBusinessId])

  const isFullyVisible = (container: HTMLElement, target: HTMLElement) => {
    const cTop = container.scrollTop
    const cBottom = cTop + container.clientHeight
    const tTop = target.offsetTop
    const tBottom = tTop + target.offsetHeight
    return tTop >= cTop && tBottom <= cBottom
  }

  const smoothScrollToCenter = (container: HTMLElement, target: HTMLElement, duration = 650) => {
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const offset = 16;
    const targetTopY = targetRect.top - containerRect.top + container.scrollTop - offset;
    const desiredScrollTop = Math.max(0, targetTopY);
    const maxScrollTop = container.scrollHeight - container.clientHeight;
    const nextScrollTop = Math.max(0, Math.min(maxScrollTop, desiredScrollTop));
    const start = container.scrollTop;
    const change = nextScrollTop - start;
    const startTime = performance.now();
    function easeInOutQuad(t: number) {
      return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    }
    function animate(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeInOutQuad(progress);
      container.scrollTop = start + change * eased;
      if (progress < 1) requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }

  const handleBusinessAccordionOpen = useCallback((uniqueId: string, open: boolean) => {
    setExpandedBusinessId(open ? uniqueId : null)
    if (open) {
      setTimeout(() => {
        const container = businessesScrollRef.current
        if (!container) return
        const target = container.querySelector<HTMLElement>(`[data-business-id="${uniqueId}"]`)
        if (!target) return
        if (!isFullyVisible(container, target)) {
          smoothScrollToCenter(container, target)
        }
      }, 0)
    }
  }, [setExpandedBusinessId])

  const toggleBusiness = (uniqueId: string, open: boolean) => {
    handleBusinessAccordionOpen(uniqueId, open)
    if (open) {
      router.push(`/business/${uniqueId}/analytics`)
    }
  }

  const handleSearchClick = () => {
    setIsSearchMode(true)
  }

  const handleSearchClose = () => {
    restoreSearchFocus.current = true
    setIsSearchMode(false)
    setSearchQuery('')
  }


  useEffect(() => {
    if (!isSearchMode && restoreSearchFocus.current) {
      searchButtonRef.current?.focus()
      restoreSearchFocus.current = false
    }
  }, [isSearchMode])

  const [showLogoutDialog, setShowLogoutDialog] = useState(false)

  const confirmLogout = async () => {
    try {
      await logout.mutateAsync()
      toast.success('Logged out successfully')
      router.push('/login')
    } catch (error) {
      toast.success('Logged out successfully')
      router.push('/login')
    }
    setShowLogoutDialog(false)
  }

  const handleLogout = () => {
    setShowLogoutDialog(true)
  }

  return (
    <>
      <div className={cn('relative shrink-0', inDrawer ? 'h-full min-h-0' : 'h-svh')}>
        {!inDrawer && (
          <button
            type="button"
            ref={sidebarToggleRef}
            onClick={() => {
              setOpenBusinessMenu(null)
              setIsCollapsed(!isCollapsed)
            }}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute top-4 -right-3 z-30 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground-light border border-sidebar-border hover:bg-general-border focus-visible:ring-2 focus-visible:ring-sidebar-ring transition-colors cursor-pointer shadow-xs"
          >
            {isCollapsed
              ? <ChevronRight className="h-4 w-4" />
              : <ChevronLeft className="h-4 w-4" />
            }
          </button>
        )}
        <Sidebar
          collapsible="none"
          className="h-full border-sidebar-border bg-sidebar py-3 overflow-x-hidden transition-[width] duration-200 motion-reduce:transition-none"
          style={{ width: inDrawer ? '100%' : isCollapsed ? '3.5rem' : undefined }}
        >
          <SidebarHeader className={cn('shrink-0 pb-3', isCollapsed ? 'px-0' : 'px-4')}>
            <div className={cn('flex items-center', isCollapsed ? 'flex-col justify-center gap-2' : 'justify-between gap-2')}>
              {isCollapsed ? (
                <img src="/massic-logo-green.svg" alt="Massic" className="h-6 w-6 opacity-60" style={{ filter: 'brightness(0)' }} />
              ) : (
                <h1 className="text-lg font-medium text-foreground">Massic</h1>
              )}
              <div className="flex items-center gap-2">
                <AccountNotifications />
                {drawerClose}
              </div>
            </div>
          </SidebarHeader>
        <SidebarContent className="flex-1 flex flex-col overflow-hidden gap-0">
          <SidebarGroup className={cn('shrink-0 py-0 pb-3', isCollapsed ? 'px-1' : 'px-4')}>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {navItems.map((item) => {
                  if (item.href !== '/pitches') {
                    return (
                      <NavItem
                        key={item.href}
                        href={item.href}
                        icon={item.icon}
                        label={item.label}
                        isActive={isNavItemActive(item.href)}
                        isCollapsed={isCollapsed}
                      />
                    )
                  }

                  const businessLabel =
                    pitchBusinessProfile?.Name ||
                    pitchBusinessProfile?.DisplayName ||
                    (pitchProfileByIdLoading ? 'Loading…' : 'Business')

                  return (
                    <React.Fragment key={item.href}>
                      <NavItem
                        href={item.href}
                        icon={item.icon}
                        label={item.label}
                        isActive={isPitchBusinessRoute ? false : isNavItemActive(item.href)}
                        isCollapsed={isCollapsed}
                      />

                      {isPitchBusinessRoute ? (
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            asChild
                            isActive={false}
                            className={cn(
                              SIDEBAR_ITEM_CLASS,
                              isCollapsed ? 'justify-center px-0' : 'px-3'
                            )}
                          >
                            <Link href={getPitchSubItemHref('reports')} aria-label={businessLabel}>
                              <div className={cn('flex items-center gap-2', !isCollapsed && 'min-w-0 flex-1')}>
                                <BusinessIcon
                                  website={pitchBusinessProfile?.Website}
                                  name={pitchBusinessProfile?.Name || pitchBusinessProfile?.DisplayName}
                                />
                                {!isCollapsed && (
                                  <span
                                    className="truncate"
                                    title={businessLabel}
                                  >
                                    {businessLabel}
                                  </span>
                                )}
                              </div>
                            </Link>
                          </SidebarMenuButton>

                          {!isCollapsed && (
                            <SidebarMenuSub className="ml-5 mt-0.5">
                              {pitchBusinessSubItems.map((subItem) => (
                                <SidebarMenuSubItem key={subItem.slug}>
                                  <SidebarMenuSubButton
                                    asChild
                                    isActive={isPitchSubItemActive(subItem.slug)}
                                    className={SIDEBAR_SUB_ITEM_CLASS}
                                  >
                                    <Link href={getPitchSubItemHref(subItem.slug)} aria-current={isPitchSubItemActive(subItem.slug) ? 'page' : undefined}>
                                      <span>{subItem.label}</span>
                                    </Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              ))}
                            </SidebarMenuSub>
                          )}
                        </SidebarMenuItem>
                      ) : null}
                    </React.Fragment>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <div className={cn(isCollapsed ? 'px-1' : 'px-4')}>
            <Separator className="bg-sidebar-border" />
          </div>

          <SidebarGroup className="flex-1 flex flex-col overflow-hidden py-3 p-0">
            {!isCollapsed && (
              <div className="relative flex items-center justify-between shrink-0 py-3 px-4">
                {isSearchMode ? (
                  <div className="flex items-center gap-2 flex-1">
                    <Input
                      placeholder="Search businesses…"
                      aria-label="Search businesses"
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') handleSearchClose()
                      }}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="flex-1 h-8 text-sm"
                      autoFocus
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Close business search"
                      onClick={handleSearchClose}
                      className="size-6 rounded-sm bg-secondary hover:bg-general-border"
                    >
                      <X className="size-4" strokeWidth={1.5} aria-hidden />
                    </Button>
                  </div>
                ) : (
                  <>
                    <SidebarGroupLabel className={cn(SIDEBAR_GROUP_LABEL_CLASS, 'flex-1')}>
                      Businesses
                    </SidebarGroupLabel>
                    <div className="flex items-center gap-2 ml-auto">
                      {canManageLinkedBusinesses && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Add business"
                              onClick={() => router.push('/create-business')}
                              className="size-6 rounded-sm bg-secondary hover:bg-general-border"
                            >
                              <Plus className="size-4" strokeWidth={1.5} aria-hidden />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Add business</TooltipContent>
                        </Tooltip>
                      )}
                      <DashboardTagFilterMenu
                        tagVisibility={tagVisibility}
                        profiles={profiles}
                        dashboardTags={dashboardTags}
                        variant="sidebar"
                      />
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            ref={searchButtonRef}
                            aria-label="Search businesses"
                            onClick={handleSearchClick}
                            className="size-6 rounded-sm bg-secondary hover:bg-general-border"
                          >
                            <Search className="size-4" strokeWidth={1.5} aria-hidden />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Search businesses</TooltipContent>
                      </Tooltip>
                    </div>
                  </>
                )}
              </div>
            )}
            <div className="relative flex-1 overflow-hidden">
              <SidebarGroupContent
                ref={businessesScrollRef}
                className="flex-1 overflow-y-auto py-0 h-full px-0"
                onScroll={handleScroll}
              >
                <SidebarMenu className={cn('gap-1 pb-3', isCollapsed ? 'px-1' : 'px-4')}>
                  {isCollapsed && canManageLinkedBusinesses && (
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        onClick={() => router.push('/create-business')}
                        aria-label="Add business"
                        title="Add business"
                        className={cn(SIDEBAR_ITEM_CLASS, 'justify-center px-0')}
                      >
                        <Plus className="size-4" strokeWidth={1.5} aria-hidden />
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )}
                  {sidebarDataLoading || isTagVisibilityLoading ? (
                    <>
                      {[1, 2, 3].map((i) => (
                        <SidebarMenuItem key={i}>
                          <div className={cn('flex h-8 items-center gap-2', isCollapsed ? 'justify-center' : 'px-3')}>
                            <Skeleton className="h-4 w-4 rounded-xs shrink-0" />
                            {!isCollapsed && <Skeleton className="h-4 w-24" />}
                          </div>
                        </SidebarMenuItem>
                      ))}
                    </>
                  ) : filteredProfiles.length === 0 ? (
                    !isCollapsed ? (
                      <SidebarMenuItem>
                        <div className="text-sm text-muted-foreground">
                          {searchQuery
                            ? 'No matching businesses found'
                            : hasTagVisibilityFilter
                              ? 'No businesses match selected tags'
                              : 'No active businesses found'}
                        </div>
                      </SidebarMenuItem>
                    ) : (
                      <SidebarMenuItem>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <SidebarMenuButton
                              type="button"
                              aria-label="Show business search and filters"
                              className={cn(SIDEBAR_ITEM_CLASS, 'justify-center px-0')}
                              onClick={() => {
                                setIsCollapsed(false)
                                if (!isSearchMode) sidebarToggleRef.current?.focus()
                              }}
                            >
                              <ListFilter aria-hidden />
                            </SidebarMenuButton>
                          </TooltipTrigger>
                          <TooltipContent>No businesses to show. Open search and filters.</TooltipContent>
                        </Tooltip>
                      </SidebarMenuItem>
                    )
                  ) : (
                    <>
                      {filteredProfiles.map((business) => {
                        const isOpen = expandedBusinessId === business.UniqueId
                        const isCurrentBusiness = pathname.startsWith(`/business/${business.UniqueId}/`)
                        const businessName = business.Name || business.DisplayName
                        const closeBusinessMenu = isCollapsed ? () => setOpenBusinessMenu(null) : undefined
                        const settingsLinks = [
                          { label: 'Profile', slug: 'profile' },
                          { label: 'Agents', slug: 'customer-agent' },
                        ].map(({ label, slug }) => {
                          const href = `/business/${business.UniqueId}/${slug}`
                          return { label, href, isCurrent: pathname === href || pathname.startsWith(`${href}/`) }
                        })
                        const businessLinks = (
                          <SidebarMenuSub className={isCollapsed ? 'm-0 translate-x-0 border-0 p-0' : 'ml-5 mt-0.5'}>
                            {businessSubItems.map((subItem) => {
                              const subItemHref = subItem.slug === 'web'
                                ? businessWebHref(business.UniqueId)
                                : `/business/${business.UniqueId}/${subItem.slug}`
                              const itemBasePath = `/business/${business.UniqueId}/${subItem.slug}`
                              let isActive = false
                              if (subItem.slug === 'analytics') {
                                isActive = isBusinessAnalyticsRoute(pathname, business.UniqueId)
                              } else {
                                isActive = pathname.startsWith(itemBasePath)
                              }

                              return (
                                <SidebarMenuSubItem key={subItem.slug}>
                                  <SidebarMenuSubButton
                                    asChild
                                    isActive={isActive}
                                    className={SIDEBAR_SUB_ITEM_CLASS}
                                  >
                                    <Link onClick={closeBusinessMenu} href={subItemHref} aria-current={isActive ? 'page' : undefined}>
                                      <span>{subItem.label}</span>
                                    </Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              )
                            })}
                            <SidebarMenuSubItem>
                              <SidebarMenuSubButton
                                asChild
                                className={SIDEBAR_SUB_ITEM_CLASS}
                              >
                                <Link onClick={closeBusinessMenu} href={`/business/${business.UniqueId}/profile`}>
                                  <span>Settings</span>
                                </Link>
                              </SidebarMenuSubButton>
                              {settingsLinks.some(({ isCurrent }) => isCurrent) && (
                                <SidebarMenuSub className="ml-3 mt-0.5">
                                  {settingsLinks.map(({ label, href, isCurrent }) => (
                                    <SidebarMenuSubItem key={href}>
                                      <SidebarMenuSubButton
                                        asChild
                                        isActive={isCurrent}
                                        className={SIDEBAR_SUB_ITEM_CLASS}
                                      >
                                        <Link onClick={closeBusinessMenu} href={href} aria-current={isCurrent ? 'page' : undefined}>
                                          {label}
                                        </Link>
                                      </SidebarMenuSubButton>
                                    </SidebarMenuSubItem>
                                  ))}
                                </SidebarMenuSub>
                              )}
                            </SidebarMenuSubItem>
                          </SidebarMenuSub>
                        )

                        if (isCollapsed) {
                          return (
                            <SidebarMenuItem key={business.UniqueId}>
                              <Popover
                                open={openBusinessMenu === business.UniqueId}
                                onOpenChange={(open) => setOpenBusinessMenu(open ? business.UniqueId : null)}
                              >
                                <PopoverTrigger asChild>
                                  <SidebarMenuButton
                                    isActive={isCurrentBusiness || openBusinessMenu === business.UniqueId}
                                    aria-label={businessName}
                                    className={cn(SIDEBAR_ITEM_CLASS, 'justify-center px-0')}
                                  >
                                    <BusinessIcon website={business.Website} name={businessName} />
                                  </SidebarMenuButton>
                                </PopoverTrigger>
                                <PopoverContent
                                  side="right"
                                  align="start"
                                  aria-label={businessName}
                                  className="max-h-[var(--radix-popover-content-available-height)] w-52 overflow-y-auto p-2"
                                >
                                  <p className="truncate px-2 py-1.5 text-sm font-medium">{businessName}</p>
                                  {businessLinks}
                                </PopoverContent>
                              </Popover>
                            </SidebarMenuItem>
                          )
                        }

                        return (
                          <Collapsible
                            key={business.UniqueId}
                            open={isOpen}
                            onOpenChange={(open) => toggleBusiness(business.UniqueId, open)}
                          >
                            <SidebarMenuItem>
                              <CollapsibleTrigger asChild>
                                <SidebarMenuButton
                                  data-business-id={business.UniqueId}
                                  aria-label={businessName}
                                  className={cn(SIDEBAR_ITEM_CLASS, 'group/business justify-between')}
                                >
                                  <div className="flex min-w-0 flex-1 items-center gap-2">
                                    <BusinessIcon website={business.Website} name={businessName} />
                                    <span className="truncate" title={businessName}>{businessName}</span>
                                  </div>
                                  <ChevronRight
                                    className={cn(
                                      'ml-auto size-[13.25px]! text-general-muted-foreground transition-transform motion-reduce:transition-none',
                                      !isOpen && !isCurrentBusiness && 'opacity-0 group-hover/business:opacity-100',
                                      isOpen && 'rotate-90'
                                    )}
                                    strokeWidth={1.5}
                                    aria-hidden
                                  />
                                </SidebarMenuButton>
                              </CollapsibleTrigger>
                              <CollapsibleContent>{businessLinks}</CollapsibleContent>
                            </SidebarMenuItem>
                          </Collapsible>
                        )
                      })}
                    </>
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
              <div
                className={blurEffectClassName}
                style={blurEffectStyle}
              />
            </div>
          </SidebarGroup>
        </SidebarContent>
        <div className={cn(isCollapsed ? 'px-1' : 'px-4')}>
          <Separator className="bg-sidebar-border" />
        </div>

        <SidebarFooter className={cn('pt-3 pb-0 shrink-0', isCollapsed ? 'px-1' : 'px-4')}>
          {!isCollapsed && (
            <div className="mb-1">
              <p className="truncate text-sm text-general-muted-foreground" title={userName}>{userName}</p>
            </div>
          )}
          <SidebarMenu>
            <NavItem
              href="/settings"
              icon={Settings}
              label="Settings"
              isActive={pathname === '/settings'}
              isCollapsed={isCollapsed}
            />
            <FooterAction icon={LogOut} label="Logout" onClick={handleLogout} isCollapsed={isCollapsed} />
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <Dialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Logout</DialogTitle>
            <DialogDescription>
              Are you sure you want to log out of your account?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={logout.isPending} onClick={() => setShowLogoutDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={logout.isPending} onClick={confirmLogout}>
              {logout.isPending ? 'Logging out…' : 'Logout'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </>
  )
}
