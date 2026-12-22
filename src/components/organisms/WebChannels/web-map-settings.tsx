"use client";

import { useState } from "react";
import { ChevronDown, Info, Loader2, MapPin, MoreHorizontal, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useBusinessProfileById } from "@/hooks/use-business-profiles";
import { useMapResource } from "@/hooks/use-map-resource";
import { hasGbpLink } from "@/lib/business-locations";

export function WebMapSettings({ businessId }: { businessId: string }) {
  const { profileData } = useBusinessProfileById(businessId);
  const { query, busy, saving, reload, submit } = useMapResource(businessId);
  const [pending, setPending] = useState<{ locationId: string; approved: boolean; version: string } | null>(null);
  const state = query.isError ? undefined : query.data;
  const manager = state?.permissions.canApprove;
  const candidate =
    pending && pending.version === state?.version
      ? (pending.approved ? state.approvalCandidates : state.locations).find(
          (item) => item.locationId === pending.locationId,
        )
      : undefined;

  return (
    <Card variant="profileCard" className="gap-3 border-none bg-background p-4 text-sm" aria-busy={busy}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-medium">
          <MapPin className="size-4" /> Website maps
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="How website map visibility works">
                <Info className="size-4 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" collisionPadding={12} aria-label="Website map visibility"
              className="w-80 max-w-[calc(100vw-1.5rem)] space-y-2 text-sm">
              <p>Showing a location makes it available for maps on any page of this website.</p>
              <p>Hiding it removes it from map choices and clears it as the default. It stays in your business profile and doesn’t change Google Maps.</p>
              <p>Republish affected pages to update live maps. Addresses in page text are separate.</p>
            </PopoverContent>
          </Popover>
          {busy && <Loader2 className="size-4 animate-spin" aria-label={saving ? "Saving" : "Loading"} />}
        </h2>
        {manager && hasGbpLink(profileData?.Locations) && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => submit({ action: "refresh" })}>
            <RefreshCw className="size-4" /> Refresh locations
          </Button>
        )}
      </div>
      {query.isError && (
        <div role="alert" className="flex items-center gap-2">
          Couldn’t load map locations.
          <Button size="sm" variant="outline" disabled={busy} onClick={reload}>
            Try again
          </Button>
        </div>
      )}
      {state && (
        <>
          <p className="text-muted-foreground">
            {!state.locations.length
              ? "Maps stay hidden until you choose a location to show. Other page content still appears."
              : state.defaultLocationId
                ? "New maps use your default location. You can change it for a single page in preview."
                : state.locations.length === 1
                  ? "Massic uses this public address automatically when it matches the page."
                  : "Choose a default for new maps, or pick a location on each page."}
            {!!state.locations.length && " Republish to update live pages."}
          </p>
          {!manager && !state.locations.length && <p>Ask an administrator to enable a location for website maps.</p>}
          {manager && !state.locations.length && !state.approvalCandidates.length && (
            <p>Add a physical address to your business profile or link a Google Business Profile.</p>
          )}
          {!!state.locations.length && (
            <ul className="divide-y rounded-lg border px-3">
              {state.locations.map((location) => {
                const { locationId, address } = location;
                const isDefault = locationId === state.defaultLocationId;
                return (
                  <li key={locationId} className="flex flex-wrap items-center gap-2 py-3">
                    <span className="min-w-0 flex-1 basis-56 wrap-anywhere">{address}</span>
                    {isDefault ? (
                      <span className="rounded bg-muted px-2 py-1 text-xs font-medium">Default</span>
                    ) : (
                      manager && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => submit({ action: "default", locationId })}
                        >
                          Set as default
                        </Button>
                      )
                    )}
                    {manager && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" disabled={busy} aria-label={`Options for ${address}`}>
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {isDefault && (
                            <DropdownMenuItem onSelect={() => submit({ action: "default", locationId: null })}>
                              Clear default
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onSelect={() => setPending({ locationId, approved: false, version: state.version })}
                          >
                            Hide from website maps
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {manager && !!state.approvalCandidates.length && (
            <details className="group" open={!state.locations.length || undefined}>
              <summary className="flex cursor-pointer list-none items-center gap-1 font-medium">
                <ChevronDown className="size-4 -rotate-90 group-open:rotate-0" /> Hidden locations
              </summary>
              {state.approvalCandidates.map(({ locationId, address }) => (
                <div key={locationId} className="flex flex-wrap items-center gap-2 pt-3">
                  <span className="min-w-0 flex-1 basis-56 wrap-anywhere">{address}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setPending({ locationId, approved: true, version: state.version })}
                  >
                    Show on website maps
                  </Button>
                </div>
              ))}
            </details>
          )}
        </>
      )}
      <Dialog
        open={!!candidate && !!manager}
        onOpenChange={(open) => {
          if (!open && !saving) setPending(null);
        }}
      >
        <DialogContent showCloseButton={!saving}>
          <DialogHeader>
            <DialogTitle>
              {pending?.approved ? "Show this location on website maps?" : "Hide this location from website maps?"}
            </DialogTitle>
            <DialogDescription>
              {pending?.approved
                ? "Visitors may see this address on any page with a map."
                : "This removes the address from map choices and clears it if it’s the default. Pages using it may need a new location."}{" "}
              Live pages won’t change until you republish them.
            </DialogDescription>
          </DialogHeader>
          <p className="wrap-anywhere text-sm">{candidate?.address}</p>
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              disabled={busy || !candidate}
              onClick={() =>
                pending &&
                candidate &&
                submit(
                  {
                    action: "approval",
                    locationId: candidate.locationId,
                    approved: pending.approved,
                  },
                  () => setPending(null),
                )
              }
            >
              {saving ? "Saving…" : pending?.approved ? "Show on website maps" : "Hide from website maps"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
