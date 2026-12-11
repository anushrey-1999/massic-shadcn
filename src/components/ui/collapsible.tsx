"use client"

import { createContext, useContext } from "react"
import { Collapsible as CollapsiblePrimitive } from "radix-ui"
import { Collapsible as AnimatedCollapsible } from "@animate-ui/react/primitives/radix-ui/collapsible"

const AnimatedCollapsibleContext = createContext(false)

function Collapsible({
  animated = false,
  children,
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.Root> & { animated?: boolean }) {
  const Root = animated ? AnimatedCollapsible.Root : CollapsiblePrimitive.Root

  return (
    <AnimatedCollapsibleContext.Provider value={animated}>
      <Root data-slot="collapsible" {...props}>
        {children}
      </Root>
    </AnimatedCollapsibleContext.Provider>
  )
}

function CollapsibleTrigger({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>) {
  return (
    <CollapsiblePrimitive.CollapsibleTrigger
      data-slot="collapsible-trigger"
      {...props}
    />
  )
}

function CollapsibleContent({
  ...props
}: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
  const Content = useContext(AnimatedCollapsibleContext) ? AnimatedCollapsible.Content : CollapsiblePrimitive.Content

  return (
    <Content
      data-slot="collapsible-content"
      {...props}
    />
  )
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent }
