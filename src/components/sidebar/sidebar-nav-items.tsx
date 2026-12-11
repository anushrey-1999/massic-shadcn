'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { normalizeDomainForFavicon } from '@/utils/utils'

const FAVICON_URL = 'https://www.google.com/s2/favicons?domain='

export const SIDEBAR_ITEM_CLASS =
  'h-8 cursor-pointer rounded-sm px-3 text-general-unofficial-foreground-alt hover:bg-general-border hover:text-general-foreground data-[active=true]:bg-general-border data-[active=true]:text-general-foreground focus-visible:ring-inset'

export const SIDEBAR_SUB_ITEM_CLASS =
  'h-8 cursor-pointer rounded-sm text-general-muted-foreground hover:bg-general-border hover:text-general-foreground data-[active=true]:bg-general-border data-[active=true]:font-medium data-[active=true]:text-general-foreground focus-visible:ring-inset'

export const SIDEBAR_GROUP_LABEL_CLASS =
  'h-auto px-0 text-[10px] font-medium uppercase tracking-[1.5px] text-general-muted-foreground'

interface BusinessIconProps {
  website?: string
  name?: string
}

export function BusinessIcon({ website, name }: BusinessIconProps) {
  const [imgError, setImgError] = useState(false)
  const fallbackInitial = name?.charAt(0).toUpperCase() || 'B'

  const normalizedDomain = normalizeDomainForFavicon(website)

  if (!normalizedDomain || imgError) {
    return (
      <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-xs border border-dashed border-sidebar-border text-[9px] font-medium text-sidebar-foreground aspect-square">
        {fallbackInitial}
      </div>
    )
  }

  return (
    <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-xs overflow-hidden bg-sidebar-accent aspect-square">
      <img
        src={`${FAVICON_URL}${normalizedDomain}`}
        alt=""
        width={16}
        height={16}
        className="h-full w-full object-contain"
        onError={() => setImgError(true)}
      />
    </div>
  )
}

interface NavItemProps {
  href: string
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  label: string
  isActive: boolean
  isCollapsed?: boolean
}

export function NavItem({ href, icon: Icon, label, isActive, isCollapsed }: NavItemProps) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={isActive}
        className={cn(SIDEBAR_ITEM_CLASS, isCollapsed && 'justify-center px-0')}
      >
        <Link href={href} aria-current={isActive ? 'page' : undefined} title={isCollapsed ? label : undefined}>
          <Icon className="size-[13.25px]!" strokeWidth={1.5} aria-hidden />
          <span className={cn('min-w-0 truncate', isCollapsed && 'sr-only')}>{label}</span>
          {isActive && !isCollapsed && (
            <ChevronRight className="ml-auto size-[13.25px]!" strokeWidth={1.5} aria-hidden />
          )}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

interface FooterActionProps {
  icon: NavItemProps['icon']
  label: string
  onClick: () => void
  isCollapsed: boolean
}

export function FooterAction({ icon: Icon, label, onClick, isCollapsed }: FooterActionProps) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        type="button"
        onClick={onClick}
        className={cn(SIDEBAR_ITEM_CLASS, 'text-general-muted-foreground', isCollapsed && 'justify-center px-0')}
        title={isCollapsed ? label : undefined}
      >
        <Icon className="size-[13.25px]!" strokeWidth={1.5} aria-hidden />
        <span className={cn(isCollapsed && 'sr-only')}>{label}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}
