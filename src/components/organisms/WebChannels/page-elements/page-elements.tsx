"use client";

import { useState, type ReactNode } from "react";
import { FileText, Loader2, MapPin, MousePointer2, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useWebContentLibrary, useWebElementMutation } from "@/hooks/use-web-content-library";
import type { WebCta, WebElementKind, WebForm, WebMap } from "@/types/web-content-library";
import { CtaEditor } from "./cta-editor";
import { FormEditor } from "./form-editor";
import { MapEditor } from "./map-editor";

type EditTarget =
  | { kind: "forms"; item?: WebForm }
  | { kind: "maps"; item?: WebMap }
  | { kind: "ctas"; item?: WebCta };
type DeleteTarget = { kind: WebElementKind; id: string; label: string };
const ITEM_LABELS = { forms: "form", maps: "map", ctas: "CTA" } as const;

function ElementList<T extends { id: string }>({
  title, summary, icon, items, itemLabel, canEdit, name, subtitle, badges, onAdd, onEdit, onRemove,
}: {
  title: string;
  summary: string;
  icon: ReactNode;
  items: T[];
  itemLabel: string;
  canEdit: boolean;
  name: (item: T) => string;
  subtitle: (item: T) => string;
  badges?: (item: T) => ReactNode;
  onAdd: () => void;
  onEdit: (item: T) => void;
  onRemove: (item: T) => void;
}) {
  return (
    <Card variant="profileCard" className="gap-3 border-none bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h3 className="flex items-center gap-2 text-sm font-medium">{icon}{title}</h3>
          <p className="text-sm text-muted-foreground">{summary}</p>
        </div>
        {canEdit && <Button type="button" size="sm" variant="outline" onClick={onAdd}><Plus className="size-4" /> Add {itemLabel}</Button>}
      </div>
      {items.length ? (
        <ul className="divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-2 px-3 py-2">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="wrap-anywhere text-sm font-medium">{name(item)}</p>
                  {badges?.(item)}
                </div>
                <p className="wrap-anywhere text-xs text-muted-foreground">{subtitle(item)}</p>
              </div>
              {canEdit && (
                <div className="flex shrink-0 gap-1">
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Edit ${name(item)}`} onClick={() => onEdit(item)}><Pencil className="size-4" /></Button>
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Delete ${name(item)}`} onClick={() => onRemove(item)}><Trash2 className="size-4" /></Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="rounded-lg border px-3 py-2 text-sm text-muted-foreground">No {title.toLowerCase()} yet.</p>}
      {!canEdit && <p className="text-xs text-muted-foreground">You don’t have permission to manage {title.toLowerCase()}.</p>}
    </Card>
  );
}

export function PageElements({ businessId }: { businessId: string }) {
  const query = useWebContentLibrary(businessId);
  const mutation = useWebElementMutation(businessId);
  const [edit, setEdit] = useState<EditTarget>();
  const [deletion, setDeletion] = useState<(DeleteTarget & { open: boolean })>();
  const { data } = query;

  function closeEditor() {
    setEdit(undefined);
    mutation.clearError();
  }

  function openDeletion(target: DeleteTarget) {
    setDeletion({ ...target, open: true });
  }

  function closeDeletion() {
    // Radix retains the content during its exit animation.
    setDeletion((target) => target && { ...target, open: false });
    mutation.clearError();
  }

  const editorState = { pending: mutation.pending, error: mutation.error, onClose: closeEditor };
  const editable = !!data && !query.isError && data.permissions.canEdit;
  const mapEditable = !!data && !query.isError && data.permissions.canManageMaps;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Manage elements you can reuse across your website. Changes won’t affect already published pages until you republish them.
      </p>
      {!data && query.isPending && (
        <div role="status" className="flex items-center gap-2 rounded-lg border p-4 text-sm">
          <Loader2 className="size-4 animate-spin" /> Loading page elements…
        </div>
      )}
      {query.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border p-4 text-sm">
          Couldn’t load page elements.
          <Button size="sm" variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
            {query.isFetching ? "Retrying…" : "Try again"}
          </Button>
        </div>
      )}
      {data && !query.isError && (
        <>
          <ElementList
            title="Forms" itemLabel="form" summary="Build forms to collect inquiries from website visitors."
            icon={<FileText className="size-4" />} items={data.forms} canEdit={editable}
            name={(form) => form.name} subtitle={(form) => form.description}
            badges={(form) => <Badge variant="secondary">{form.fields.length} {form.fields.length === 1 ? "field" : "fields"}</Badge>}
            onAdd={() => setEdit({ kind: "forms" })}
            onEdit={(item) => setEdit({ kind: "forms", item })}
            onRemove={(item) => openDeletion({ kind: "forms", id: item.id, label: item.name })}
          />
          <ElementList
            title="Maps" itemLabel="map" summary="Choose public locations for website maps."
            icon={<MapPin className="size-4" />} items={data.maps} canEdit={mapEditable}
            name={(map) => map.name} subtitle={(map) => [map.address, map.description].filter(Boolean).join(" · ")}
            badges={(map) => map.isDefault ? <Badge variant="secondary">Default</Badge> :
              !map.visible ? <Badge variant="secondary">Hidden</Badge> : undefined}
            onAdd={() => setEdit({ kind: "maps" })}
            onEdit={(item) => setEdit({ kind: "maps", item })}
            onRemove={(item) => openDeletion({ kind: "maps", id: item.id, label: item.name })}
          />
          <ElementList
            title="CTAs" itemLabel="CTA" summary="Create buttons that call, email, or open a link."
            icon={<MousePointer2 className="size-4" />} items={data.ctas} canEdit={editable}
            name={(cta) => cta.buttonText} subtitle={(cta) => `${cta.description} · ${cta.destination}`}
            badges={(cta) => <Badge variant="secondary" className="capitalize">{cta.type}</Badge>}
            onAdd={() => setEdit({ kind: "ctas" })}
            onEdit={(item) => setEdit({ kind: "ctas", item })}
            onRemove={(item) => openDeletion({ kind: "ctas", id: item.id, label: item.buttonText })}
          />
        </>
      )}
      {edit?.kind === "forms" && data && (
        <FormEditor {...editorState} item={edit.item} forms={data.forms} onSubmit={async (draft) => {
          if (await mutation.submit({ kind: "forms", id: edit.item?.id, draft })) closeEditor();
        }} />
      )}
      {edit?.kind === "maps" && data && (
        <MapEditor {...editorState} businessId={businessId} item={edit.item} maps={data.maps} onSubmit={async (draft) => {
          if (await mutation.submit({ kind: "maps", id: edit.item?.id, draft })) closeEditor();
        }} />
      )}
      {edit?.kind === "ctas" && data && (
        <CtaEditor {...editorState} item={edit.item} ctas={data.ctas} onSubmit={async (draft) => {
          if (await mutation.submit({ kind: "ctas", id: edit.item?.id, draft })) closeEditor();
        }} />
      )}
      {deletion && <Dialog open={deletion.open} onOpenChange={(open) => { if (!open && !mutation.pending) closeDeletion(); }}>
        <DialogContent showCloseButton={!mutation.pending}>
          <DialogHeader>
            <DialogTitle>Delete {ITEM_LABELS[deletion.kind]}?</DialogTitle>
            <DialogDescription>
              “{deletion.label}” will no longer be available for website pages. Already published pages won’t change.
            </DialogDescription>
          </DialogHeader>
          {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={mutation.pending} onClick={closeDeletion}>Cancel</Button>
            <Button type="button" variant="destructive" disabled={mutation.pending} onClick={async () => {
              if (deletion.open && await mutation.submit({ kind: deletion.kind, id: deletion.id, remove: true })) closeDeletion();
            }}>
              {mutation.pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}
    </div>
  );
}
