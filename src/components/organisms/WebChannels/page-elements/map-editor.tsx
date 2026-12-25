"use client";

import { useId, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import type { WebsiteElement } from "@/types/website-elements";
import { ElementEditor, TextField, type EditState } from "./element-editor";
import { availableElementName, configText, isGoogleMapUrl } from "./element-config";
import { MapPreview } from "./element-previews";
import { PlaceSearch } from "./place-search";

export function MapEditor({
  businessId, item, names, currentDefault, onSubmit, ...state
}: EditState & {
  businessId: string;
  item?: WebsiteElement;
  names: string[];
  currentDefault?: WebsiteElement;
  onSubmit: (element: WebsiteElement) => void;
}) {
  const searchId = useId();
  const [submitted, setSubmitted] = useState(false);
  const [manualAddress, setManualAddress] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [labelEdited, setLabelEdited] = useState(Boolean(item));
  const [draft, setDraft] = useState(() => ({
    label: configText(item?.config?.label).trim() || item?.name || "",
    address: configText(item?.config?.address),
    mapUrl: configText(item?.config?.map_url),
    googlePlaceId: configText(item?.config?.googlePlaceId),
    description: item?.description ?? "",
    visible: item?.config?.visible !== false,
    isDefault: item?.config?.isDefault === true,
  }));
  const label = draft.label.trim();
  const address = draft.address.trim();
  const mapUrl = draft.mapUrl.trim();
  const nameError = submitted && !label ? "Enter a map name." : undefined;
  const urlError = mapUrl && !isGoogleMapUrl(mapUrl) ? "Use a Google Maps embed URL from Share → Embed a map." : undefined;
  const embedUrl = mapUrl && !urlError ? mapUrl : undefined;
  const locationError = submitted && !address && !embedUrl && !urlError
    ? manualAddress ? "Enter an address." : "Select a place or enter an address."
    : undefined;
  return (
    <ElementEditor
      {...state}
      title={item ? "Edit map" : "Add map"}
      summary="Choose a public location for your website."
      onEscapeKeyDown={(event) => {
        // Let the input dismiss its results before Escape is allowed to close the editor.
        if (event.target instanceof HTMLElement && event.target.id === searchId &&
          event.target.getAttribute("aria-expanded") === "true") event.preventDefault();
      }}
      onSave={() => {
        setSubmitted(true);
        if (urlError) setAdvanced(true);
        if (!label || urlError || (!address && !embedUrl)) return;
        const name = item?.name ?? availableElementName(label, names, "map");
        const config: Record<string, unknown> = {
          ...item?.config, kind: "map", label, address,
          map_url: mapUrl, visible: draft.visible, isDefault: draft.visible && draft.isDefault,
        };
        if (draft.googlePlaceId) config.googlePlaceId = draft.googlePlaceId;
        else if (typeof config.googlePlaceId === "string") delete config.googlePlaceId;
        onSubmit({ name, type: "map", description: draft.description.trim(), config });
      }}
    >
      <fieldset className="min-w-0 space-y-2">
        <legend className="mb-2 text-sm font-medium">Location <span aria-hidden="true" className="text-destructive">*</span></legend>
        <PlaceSearch id={searchId} businessId={businessId} disabled={state.pending}
          error={!manualAddress ? locationError : undefined}
          onSelect={(place) => {
            setManualAddress(false);
            setDraft((current) => ({
              ...current,
              label: labelEdited && current.label.trim() ? current.label : place.name,
              address: place.address, googlePlaceId: place.googlePlaceId, mapUrl: "",
            }));
          }} />
        {manualAddress ? (
          <TextField label="Address" value={draft.address} autoFocus multiline required={!embedUrl} error={locationError}
            onChange={(address) => setDraft((current) => ({ ...current, address, googlePlaceId: "" }))} />
        ) : address && (
          <div className="flex items-start gap-2 rounded-lg border p-2 text-sm" role="status">
            <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 wrap-anywhere">{address}</span>
            <Button type="button" variant="ghost" size="sm" className="-my-1 shrink-0" onClick={() => setManualAddress(true)}>Edit address</Button>
          </div>
        )}
        {!manualAddress && !address && (
          <Button type="button" variant="ghost" size="sm" className="px-0" onClick={() => setManualAddress(true)}>Enter address manually</Button>
        )}
      </fieldset>
      <TextField label="Map name" value={draft.label} required error={nameError} placeholder="e.g. Downtown office"
        onChange={(label) => {
          setLabelEdited(true);
          setDraft((current) => ({ ...current, label }));
        }} />
      {(address || embedUrl) && (
        <MapPreview location={{ address, name: label, googlePlaceId: draft.googlePlaceId }}
          purpose="verify-selection" embedUrl={embedUrl} compact />
      )}
      <Collapsible open={advanced} onOpenChange={setAdvanced} className="border-t pt-2">
        <CollapsibleTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="group px-0">
            <ChevronDown aria-hidden="true" className="size-4 group-aria-expanded:rotate-180" /> More options
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="space-y-3 pt-2">
          <TextField label="Google Maps embed URL" value={draft.mapUrl} type="url" error={submitted ? urlError : undefined}
            onChange={(mapUrl) => setDraft((current) => ({ ...current, mapUrl }))} />
          <TextField label="Description" value={draft.description} multiline
            onChange={(description) => setDraft((current) => ({ ...current, description }))} />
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
          {draft.isDefault && currentDefault && <p className="text-xs text-muted-foreground">Replaces {currentDefault.name} as the default.</p>}
        </CollapsibleContent>
      </Collapsible>
    </ElementEditor>
  );
}
