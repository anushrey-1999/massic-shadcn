"use client";

import { useRef, useState, type ReactNode } from "react";
import { Code2, FileText, Loader2, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useWebsiteElements } from "@/hooks/use-website-elements";
import { apiErrorMessage } from "@/lib/api-error";
import type { WebsiteElement } from "@/types/website-elements";
import type { WebsiteElementChange } from "@/utils/profile-website-element-change";
import { configText, readFormFields } from "./element-config";
import { EmbedEditor } from "./embed-editor";
import { FormEditor } from "./form-editor";
import { MapEditor } from "./map-editor";

type EditTarget = { type: WebsiteElement["type"]; item?: WebsiteElement; originalDefault?: WebsiteElement };

function displayName(item: WebsiteElement) {
  return item.type === "map" ? configText(item.config?.label).trim() || item.name : item.name;
}

function ElementList({
  title, summary, icon, items, itemLabel, blockedReason, subtitle, badges, onAdd, onEdit, onRemove,
}: {
  title: string;
  summary: string;
  icon: ReactNode;
  items: WebsiteElement[];
  itemLabel: string;
  blockedReason?: string;
  subtitle: (item: WebsiteElement) => string;
  badges?: (item: WebsiteElement) => ReactNode;
  onAdd: () => void;
  onEdit: (item: WebsiteElement) => void;
  onRemove: (item: WebsiteElement) => void;
}) {
  return (
    <Card variant="profileCard" className="gap-3 border-none bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h3 className="flex items-center gap-2 text-sm font-medium">{icon}{title}</h3>
          <p className="text-sm text-muted-foreground">{summary}</p>
        </div>
        <Button type="button" size="sm" variant="outline" disabled={Boolean(blockedReason)} onClick={onAdd}><Plus className="size-4" /> Add {itemLabel}</Button>
      </div>
      {items.length ? (
        <ul className="divide-y rounded-lg border">
          {items.map((item) => {
            const title = displayName(item);
            return (
              <li key={item.name} className="flex items-start gap-2 px-3 py-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="wrap-anywhere text-sm font-medium">{title}</p>
                    {badges?.(item)}
                  </div>
                  <p className="wrap-anywhere text-xs text-muted-foreground">{subtitle(item)}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button type="button" size="icon-sm" variant="ghost" disabled={Boolean(blockedReason)} aria-label={`Edit ${title}`} onClick={() => onEdit(item)}><Pencil className="size-4" /></Button>
                  <Button type="button" size="icon-sm" variant="ghost" disabled={Boolean(blockedReason)} aria-label={`Delete ${title}`} onClick={() => onRemove(item)}><Trash2 className="size-4" /></Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="rounded-lg border px-3 py-2 text-sm text-muted-foreground">No {title.toLowerCase()} yet.</p>}
    </Card>
  );
}

export function PageElements({ businessId, hasJob, blockedReason, onWrite }: {
  businessId: string;
  hasJob: boolean;
  blockedReason?: string;
  onWrite: (change: WebsiteElementChange) => Promise<void>;
}) {
  const query = useWebsiteElements(hasJob ? businessId : "");
  const [edit, setEdit] = useState<EditTarget>();
  const [deletion, setDeletion] = useState<{ item: WebsiteElement; open: boolean }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const submitting = useRef(false);
  const { data } = query;
  const disabledReason = blockedReason ?? (query.isError ? "Refresh the website elements before saving." : undefined);

  function closeEditor() {
    setEdit(undefined);
    setError(undefined);
  }

  function openEditor(type: WebsiteElement["type"], item?: WebsiteElement) {
    setError(undefined);
    setEdit({
      type, item,
      originalDefault: type === "map" ? data?.find((row) =>
        row.type === "map" && row.name !== item?.name && row.config?.isDefault === true,
      ) : undefined,
    });
  }

  function closeDeletion() {
    // Radix retains the content during its exit animation.
    setDeletion((target) => target && { ...target, open: false });
    setError(undefined);
  }

  async function submit(change: WebsiteElementChange) {
    if (submitting.current || disabledReason) return false;
    submitting.current = true;
    setPending(true);
    setError(undefined);
    try {
      await onWrite(change);
      const { type } = "remove" in change ? change.original : change.element;
      toast.success(`${type[0].toUpperCase()}${type.slice(1)} ${"remove" in change ? "deleted" : "saved"}.`);
      return true;
    } catch (cause) {
      setError(apiErrorMessage(cause, "Couldn’t save this change. Try again."));
      // Reopening after a conflict should use the current element.
      void query.refetch();
      return false;
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const editorState = { pending, error, blockedReason: disabledReason, onClose: closeEditor };
  const names = data?.map((row) => row.name) ?? [];
  function listActions(type: WebsiteElement["type"]) {
    return {
      items: data?.filter((row) => row.type === type) ?? [],
      blockedReason: disabledReason,
      onAdd: () => openEditor(type),
      onEdit: (item: WebsiteElement) => openEditor(type, item),
      onRemove: (item: WebsiteElement) => { setError(undefined); setDeletion({ item, open: true }); },
    };
  }

  return (
    <div className="space-y-3">
      <h2 className="border-b pb-3 text-base font-medium">Website elements</h2>
      <p className="text-sm text-muted-foreground">
        Manage elements you can reuse across your website. Changes won’t affect already published pages until you republish them.
      </p>
      {blockedReason && <p role="status" className="text-sm text-muted-foreground">{blockedReason}</p>}
      {hasJob && !data && query.isPending && (
        <div role="status" className="flex items-center gap-2 rounded-lg border p-4 text-sm">
          <Loader2 className="size-4 animate-spin" /> Loading website elements…
        </div>
      )}
      {hasJob && query.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border p-4 text-sm">
          Couldn’t load website elements.
          <Button size="sm" variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
            {query.isFetching ? "Retrying…" : "Try again"}
          </Button>
        </div>
      )}
      {hasJob && data && (
        <>
          <ElementList
            title="Forms" itemLabel="form" summary="Build forms to collect inquiries from website visitors."
            icon={<FileText className="size-4" />} subtitle={(form) => form.description ?? ""}
            badges={(form) => {
              const parsed = readFormFields(form.config);
              if (!parsed) return null;
              const n = parsed.steps?.length ?? parsed.fields.length;
              return <Badge variant="secondary">{n} {parsed.steps ? (n === 1 ? "step" : "steps") : (n === 1 ? "field" : "fields")}</Badge>;
            }}
            {...listActions("form")}
          />
          <ElementList
            title="Maps" itemLabel="map" summary="Choose public locations for website maps."
            icon={<MapPin className="size-4" />} subtitle={(map) => [configText(map.config?.address), map.description].filter(Boolean).join(" · ")}
            badges={(map) => map.config?.isDefault === true ? <Badge variant="secondary">Default</Badge> :
              map.config?.visible === false ? <Badge variant="secondary">Hidden</Badge> : undefined}
            {...listActions("map")}
          />
          <ElementList
            title="Embeds" itemLabel="embed" summary="Reuse external content such as booking calendars."
            icon={<Code2 className="size-4" />}
            subtitle={(embed) => embed.description || configText(embed.config?.title)}
            {...listActions("embed")}
          />
        </>
      )}
      {edit?.type === "form" && (
        <FormEditor {...editorState} item={edit.item} names={names} onSubmit={async (element) => {
          if (await submit({ original: edit.item, element })) closeEditor();
        }} />
      )}
      {edit?.type === "map" && (
        <MapEditor {...editorState} businessId={businessId} item={edit.item} names={names} currentDefault={edit.originalDefault} onSubmit={async (element) => {
          if (await submit({ original: edit.item, originalDefault: edit.originalDefault, element })) closeEditor();
        }} />
      )}
      {edit?.type === "embed" && (
        <EmbedEditor {...editorState} item={edit.item} names={names} onSubmit={async (element) => {
          if (await submit({ original: edit.item, element })) closeEditor();
        }} />
      )}
      {deletion && <Dialog open={deletion.open} onOpenChange={(open) => { if (!open && !pending) closeDeletion(); }}>
        <DialogContent showCloseButton={!pending}>
          <DialogHeader>
            <DialogTitle>Delete {deletion.item.type}?</DialogTitle>
            <DialogDescription>
              “{displayName(deletion.item)}” will no longer be available for website pages. Already published pages won’t change.
            </DialogDescription>
          </DialogHeader>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {disabledReason && !pending && <p role="status" className="text-sm text-muted-foreground">{disabledReason}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={closeDeletion}>Cancel</Button>
            <Button type="button" variant="destructive" disabled={pending || Boolean(disabledReason)} onClick={async () => {
              if (deletion.open && await submit({ original: deletion.item, remove: true })) closeDeletion();
            }}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}
    </div>
  );
}
