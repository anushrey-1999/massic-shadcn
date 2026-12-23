"use client";

import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { CircleAlert, Loader2, MapPin } from "lucide-react";
import Link from "next/link";
import { useMapResource, type MapSection } from "@/hooks/use-map-resource";
export type { MapSnapshot } from "@/hooks/use-map-resource";
import type { ArchitectureContentArtifact } from "@/types/website-architecture-content-types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ArchitectureSectionInstance } from "./architecture-section-fields";

function useResolution(
  businessId: string,
  pageId: string,
  artifact: ArchitectureContentArtifact,
  enabled: boolean,
  editable: boolean,
) {
  const current = enabled && artifact.page_id === pageId && artifact.resolved_page_id == null;
  const { query, busy, saving, submit, reload } = useMapResource(businessId, {
    id: pageId,
    enabled: current,
    revision: [artifact.initiated_at, artifact.page_version],
  });
  const state = current && !query.isError ? query.data : undefined;
  const maps = artifact.assembly?.sections?.filter((s) => s?.fields?.map_ref === "location_map") ?? [];
  // On map-free pages this read only discovers orphans. A missing widget endpoint
  // must not prevent legacy publishing, but never forget a known orphan on a failed refetch.
  const managed = artifact.assembly?.widget_bindings !== undefined;
  const needsResolution = managed || maps.length > 0 || !!query.data?.staleOverrides.length || !!query.data?.sections.length;
  const mismatch =
    !current ||
    (state &&
      (maps.length !== state.sections.length ||
        maps.some(
          (map, i) =>
            map.instance_id !== state.sections[i].sectionId || map.registry_id !== state.sections[i].registryId,
        )));
  const blocked = mismatch
    ? "Page sections changed. Reload the page to check page elements."
    : !needsResolution && !saving
      ? null
      : saving
        ? "Saving location…"
        : query.isFetching || query.isPending
          ? "Checking page elements…"
          : !state?.fingerprint || !state.version
            ? "Couldn’t check page elements."
            : state.staleOverrides.length
              ? "Reset or replace outdated map selections before publishing."
              : state.issues?.length
                ? "A selected form or CTA is no longer available. Regenerate the page."
              : state.sections.length &&
                  state.sections.length === artifact.assembly?.sections.length &&
                  state.sections.every((s) => s.fallback?.skip)
                ? "Add page content or approve a public location before publishing."
                : state.sections.some((s) =>
                      s.status === "omitted"
                        ? !s.fallback ||
                          s.hasOverride ||
                          !!s.locationId ||
                          !!state.widgets[s.sectionId]?.location_map
                        : !s.locationId ||
                          !["automatic", "override"].includes(s.status) ||
                          !state.widgets[s.sectionId]?.location_map?.address?.trim(),
                    )
                  ? "Choose a public location for each map before publishing."
                  : null;
  const canEdit = editable && !!state?.permissions.canEdit && !mismatch;
  const canApprove = editable && !!state?.permissions.canApprove && !mismatch;
  const change = (
    input: { action: "reset"; sectionId: string } | { action: "select"; sectionId: string; locationId: string },
    done?: () => void,
  ) => {
    if (canEdit) submit(input, done);
  };
  return {
    state: mismatch ? undefined : state,
    busy,
    saving,
    blocked,
    canEdit,
    canApprove,
    change,
    mismatch,
    needsResolution,
    hasMaps: maps.length > 0,
    reload,
  };
}

const Context = createContext<ReturnType<typeof useResolution> | null>(null);
export const usePageWidgets = () => useContext(Context);

export function useSectionWidgets() {
  const id = useContext(ArchitectureSectionInstance);
  const page = usePageWidgets();
  return id ? page?.state?.widgets[id] : undefined;
}

export function PageWidgetsProvider({
  businessId,
  pageId,
  artifact,
  enabled,
  editable,
  children,
}: {
  businessId: string;
  pageId: string;
  artifact: ArchitectureContentArtifact;
  enabled: boolean;
  editable: boolean;
  children: ReactNode;
}) {
  const widgets = useResolution(businessId, pageId, artifact, enabled, editable);
  if (!enabled) return children;
  return <Context.Provider value={widgets}>{children}</Context.Provider>;
}

export function useSectionMap() {
  const id = useContext(ArchitectureSectionInstance);
  const page = usePageWidgets();
  const section = page?.state?.sections.find((s) => s.sectionId === id);
  const snapshot =
    section?.locationId && (section.status === "override" || section.status === "automatic")
      ? page?.state?.widgets[section.sectionId]?.location_map
      : undefined;
  return { page, section, snapshot, managedMap: section ? page?.state?.widgets[section.sectionId]?.managedMap : undefined };
}

function MapSelection({ section, title, onSaved }: { section: MapSection; title: string; onSaved?: () => void }) {
  const page = usePageWidgets();
  const group = useId();
  const [draft, setDraft] = useState<string | null>(null);
  if (!page?.state) return null;
  const { state, canEdit, busy, change } = page;
  const { sectionId } = section;
  const choices = canEdit ? state.locations : state.locations.filter((item) => item.locationId === section.locationId);
  const selected = choices.some((item) => item.locationId === draft) ? draft : section.locationId;
  return (
    <fieldset disabled={busy || !canEdit} className="min-w-0 space-y-3">
      <legend className="mb-2 font-medium wrap-anywhere">{title}</legend>
      {section.conflict && (
        <p className="wrap-anywhere text-muted-foreground">Address in page text: {section.generatedAddress}</p>
      )}
      {choices.map((item) => (
        <label
          key={item.locationId}
          className="flex items-start gap-3 rounded-lg border p-3 has-checked:border-ring has-checked:bg-muted/50 has-enabled:cursor-pointer has-enabled:hover:bg-muted"
        >
          <input
            type="radio"
            name={group}
            checked={selected === item.locationId}
            value={item.locationId}
            onChange={() => setDraft(item.locationId)}
            className="mt-1 shrink-0 accent-primary"
          />
          <span className="min-w-0 wrap-anywhere">
            <span className="block font-medium">{item.name || item.address}</span>
            {item.name && item.address !== item.name && <span className="block text-muted-foreground">{item.address}</span>}
            {item.locationId === state.defaultLocationId && (
              <span className="text-xs text-muted-foreground">Website default</span>
            )}
          </span>
        </label>
      ))}
      {canEdit && (section.hasOverride || selected !== section.locationId) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {section.hasOverride && selected === section.locationId && (
            <Button
              variant="ghost"
              size="sm"
              className="mr-auto"
              onClick={() => change({ action: "reset", sectionId }, onSaved)}
            >
              "Choose automatically"
            </Button>
          )}
          {selected && selected !== section.locationId && (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => change({ action: "select", sectionId, locationId: selected }, onSaved)}
            >
              {page.saving ? "Saving…" : "Save location"}
            </Button>
          )}
        </div>
      )}
    </fieldset>
  );
}

export function PageMapSettings({
  businessId,
  artifact,
}: {
  businessId: string;
  artifact: ArchitectureContentArtifact;
}) {
  const page = usePageWidgets();
  const [open, setOpen] = useState(false);
  if (!page) return null;
  const { state, busy, blocked, change, canEdit, canApprove } = page;
  const orphans = state?.staleOverrides.filter((id) => !state.sections.some((s) => s.sectionId === id)) ?? [];
  if (!open && !state?.sections.length && !orphans.length && !page.hasMaps) return null;
  const omitted = state?.sections.some((s) => s.status === "omitted");
  const attention = !busy && (blocked || omitted || state?.sections.some((s) => s.conflict));
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next || !page.saving) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-8 px-2">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <MapPin className="size-4" />}
          Map location
          {attention && (
            <>
              <CircleAlert className="size-4" />
              <span className="sr-only">Review locations</span>
            </>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={!page.saving}
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogHeader className="border-b p-4 pr-10">
          <DialogTitle className="font-medium">Map location</DialogTitle>
          <DialogDescription>
            {omitted
              ? "This page has no public map location."
              : "Changes apply only to this page. Republish to update the live site."}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 space-y-4 overflow-y-auto p-4 text-sm" aria-busy={busy}>
          {blocked && <p role="status">{blocked}</p>}
          {!blocked && omitted && (
            <p role="status">
              The map will stay hidden.{" "}
              {canApprove
                ? "Add a location in Web settings, then select it here."
                : "Ask an administrator to approve an address."}
            </p>
          )}
          {state && !canEdit && <p className="text-muted-foreground">Map selection is read-only.</p>}
          {state?.sections.map((section, index) => {
            if (!state.locations.length && !section.hasOverride) return null;
            const heading = artifact.assembly?.sections.find((item) => item.instance_id === section.sectionId)?.fields
              .heading;
            const title = typeof heading === "string" && heading.trim() ? heading : `Map ${index + 1}`;
            return (
              <MapSelection
                key={`${section.sectionId}:${section.locationId}:${section.status}`}
                section={section}
                title={title}
                onSaved={state.sections.length === 1 ? () => setOpen(false) : undefined}
              />
            );
          })}
          {!busy && !state && (
            <Button variant="outline" onClick={page.mismatch ? () => window.location.reload() : page.reload}>
              {page.mismatch ? "Reload page" : "Try again"}
            </Button>
          )}
          {orphans.map((sectionId) => (
            <div key={sectionId} className="flex flex-wrap items-center gap-2">
              <span className="wrap-anywhere">Removed map: {sectionId}</span>
              {canEdit ? (
                <Button variant="outline" disabled={busy} onClick={() => change({ action: "reset", sectionId })}>
                  Reset to automatic
                </Button>
              ) : (
                "Ask an editor to reset this selection."
              )}
            </div>
          ))}
        </div>
        {canApprove && (
          <div className="border-t px-4 py-3 text-sm">
            <Link
              href={`/business/${businessId}/web/v2?tab=settings&settings=elements`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Manage locations in Web settings
            </Link>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
