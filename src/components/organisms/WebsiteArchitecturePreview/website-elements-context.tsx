"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useWebsiteElements } from "@/hooks/use-website-elements";
import type { WebsiteElement, WebsiteElementType } from "@/types/website-elements";

const WebsiteElementsContext = createContext<{
  elements: ReadonlyMap<string, WebsiteElement>;
  loading: boolean;
  failed: boolean;
} | null>(null);

export function WebsiteElementsProvider({ businessId, children }: { businessId: string; children: ReactNode }) {
  const { data, isPending, isError } = useWebsiteElements(businessId);
  const elements = useMemo(() => new Map(data?.map((element) => [element.name, element])), [data]);
  return (
    <WebsiteElementsContext.Provider value={{ elements, loading: isPending, failed: isError && !data }}>
      {children}
    </WebsiteElementsContext.Provider>
  );
}

export function useWebsiteElement(type: WebsiteElementType, name: unknown) {
  const context = useContext(WebsiteElementsContext);
  const match = typeof name === "string" && name ? context?.elements.get(name) : undefined;
  return { element: match?.type === type ? match : undefined, loading: context?.loading, failed: context?.failed };
}
