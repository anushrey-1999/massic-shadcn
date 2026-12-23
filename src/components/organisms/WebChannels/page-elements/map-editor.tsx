"use client";

import { useId, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { WebElementDrafts, WebMap } from "@/types/web-content-library";
import { ElementEditor, FieldError, TextField, type EditState } from "./element-editor";
import { MapPreview } from "./element-previews";
import { PlaceSearch } from "./place-search";

export function MapEditor({
  businessId, item, maps, onSubmit, ...state
}: EditState & {
  businessId: string;
  item?: WebMap;
  maps: WebMap[];
  onSubmit: (draft: WebElementDrafts["maps"]) => void;
}) {
  const searchId = useId();
  const [submitted, setSubmitted] = useState(false);
  const [draft, setDraft] = useState<WebElementDrafts["maps"]>(() => ({
    name: item?.name ?? "",
    address: item?.address ?? "",
    googlePlaceId: item?.googlePlaceId ?? undefined,
    description: item?.description ?? "",
    visible: item?.visible ?? true,
    isDefault: item?.isDefault ?? false,
  }));
  const currentDefault = maps.find(({ isDefault, id }) => isDefault && id !== item?.id);
  const duplicate = maps.some(({ description, id }) => id !== item?.id &&
    description.trim().toLowerCase() === draft.description.trim().toLowerCase());
  const descriptionError = (submitted && (
    !draft.description.trim() ? "Enter a description." : duplicate ? "Use a different description for each map." : undefined
  )) || (state.error?.field === "description" ? state.error.message : undefined);
  const locationError = submitted && !draft.address.trim()
    ? "Choose a location from the search results."
    : ["name", "address", "googlePlaceId"].includes(state.error?.field ?? "") ? state.error?.message : undefined;
  const visibilityError = ["visible", "isDefault"].includes(state.error?.field ?? "") ? state.error?.message : undefined;
  return (
    <ElementEditor
      {...state}
      error={state.error && !descriptionError && !locationError && !visibilityError ? state.error : undefined}
      title={item ? "Edit map" : "Add map"}
      summary="Choose a public location for website maps. It won’t change contact details on pages."
      onEscapeKeyDown={(event) => {
        // Let the input dismiss its results before Escape is allowed to close the editor.
        if (event.target instanceof HTMLElement && event.target.id === searchId &&
          event.target.getAttribute("aria-expanded") === "true") event.preventDefault();
      }}
      onSave={() => {
        setSubmitted(true);
        if (!draft.address.trim() || !draft.description.trim() || duplicate) return;
        onSubmit({ ...draft, description: draft.description.trim(), isDefault: draft.visible && draft.isDefault });
      }}
    >
      <PlaceSearch id={searchId} businessId={businessId} disabled={state.pending} error={locationError}
        onSelect={(place) => setDraft((current) => ({ ...current, ...place }))} />
      {draft.address && (
        <section className="space-y-2 rounded-lg border p-3" aria-label="Selected location">
          <div className="text-sm" role="status">
            <p className="font-medium">{draft.name}</p>
            <p className="text-muted-foreground">{draft.address}</p>
          </div>
          <MapPreview location={draft} purpose="verify-selection" />
          <p className="text-xs text-muted-foreground">Is this the right place? If not, change the location.</p>
        </section>
      )}
      <TextField
        label="Description"
        value={draft.description}
        onChange={(description) => setDraft((current) => ({ ...current, description }))}
        error={descriptionError || undefined}
        hint="Describe which pages should use this location, such as a downtown storefront or a service area."
        multiline
      />
      <div className="space-y-3">
        <Label className="gap-2">
          <Checkbox checked={draft.visible} onCheckedChange={(checked) => {
            setDraft((current) => ({ ...current, visible: checked === true, isDefault: checked === true && current.isDefault }));
          }} />
          Show on website maps
        </Label>
        <Label className="gap-2">
          <Checkbox disabled={!draft.visible} checked={draft.isDefault} onCheckedChange={(checked) =>
            setDraft((current) => ({ ...current, isDefault: checked === true }))} />
          Use as default
        </Label>
        <p className="text-xs text-muted-foreground">
          {draft.isDefault && currentDefault
            ? `Saving replaces ${currentDefault.name} as the default.`
            : "The default is used only when a page calls for a map without a specific location."}
        </p>
        <FieldError>{visibilityError}</FieldError>
      </div>
    </ElementEditor>
  );
}
