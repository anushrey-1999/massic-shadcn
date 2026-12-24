"use client";

import { useContext } from "react";
import {
  EmbedPreview, FormPreview, MapPreview, type FormPreviewProgress,
} from "@/components/organisms/WebChannels/page-elements/element-previews";
import { configRecord, configText, isGoogleMapUrl, isHttpUrl, isHttpsEmbedUrl, readFormFields } from "@/components/organisms/WebChannels/page-elements/element-config";
import type { WebsiteElementType } from "@/types/website-elements";
import { ArchitectureExportMode, CtaView, linkOf } from "./architecture-section-fields";
import type { ArchitectureSectionField } from "@/types/website-architecture-content-types";
import { useWebsiteElement } from "./website-elements-context";

const LEGACY_LABELS = new Map<string, string>([
  ["contact_form", "Contact form"], ["quote_form", "Quote form"], ["booking_form", "Booking form"],
  ["newsletter_form", "Newsletter form"], ["event_registration_form", "Event registration form"],
  ["service_area_map", "Service area map"], ["booking_tool", "Booking tool"],
  ["location_map", "Map unavailable. Select a saved map in Copydesk."],
]);

function publicMapUrl(value: unknown) {
  const raw = configText(value).trim();
  return isGoogleMapUrl(raw) ? new URL(raw).href : undefined;
}

function Placeholder({ children }: { children: string }) {
  return <div role="status" className="grid min-h-32 place-items-center rounded-lg border border-dashed bg-muted p-4 text-sm text-muted-foreground">{children}</div>;
}

function directionsUrl(address: string, placeId: string) {
  const search = new URLSearchParams({ api: "1", destination: address });
  if (/^[A-Za-z0-9_-]+$/.test(placeId)) search.set("destination_place_id", placeId);
  return `https://www.google.com/maps/dir/?${search}`;
}

export function WebsiteElementView({ type, value, progress }: {
  type: WebsiteElementType;
  value: ArchitectureSectionField | undefined;
  progress?: FormPreviewProgress;
}) {
  const { element, loading, failed } = useWebsiteElement(type, value);
  const exporting = useContext(ArchitectureExportMode);
  if (value == null) return null;
  const name = configText(value).trim();
  const legacy = configRecord(value);
  const config = element?.config ?? (legacy?.kind === type ? legacy : undefined);
  const label = { form: "Form", map: "Map", embed: "Embed" }[type];
  if (config && (config.kind == null || config.kind === type)) {
    if (type === "form") {
      const form = readFormFields(config);
      const fields = form?.steps?.flatMap((step) => step.fields) ?? form?.fields ?? [];
      if (fields.length && form?.steps?.every((step) => step.fields.length) !== false) return (
        <FormPreview
          key={element?.name}
          form={{ fields, buttonText: configText(config.submit_label), thankYouMessage: configText(config.thankYouMessage) }}
          heading={configText(config.heading)} text={configText(config.text)}
          steps={form?.steps?.map(({ heading, text, fields }) => ({ heading, text, fieldIds: fields.map(({ id }) => id) }))}
          progress={progress} staticView={exporting}
        />
      );
    } else if (type === "map" && config.visible !== false) {
      const address = configText(config.address).trim();
      const mapName = configText(config.label).trim() || name || label;
      const embedUrl = publicMapUrl(config.map_url);
      const googlePlaceId = configText(config.googlePlaceId).trim();
      if (address || embedUrl) return (
        <div className="space-y-2">
          {!exporting && <MapPreview purpose="page" embedUrl={embedUrl} location={{ name: mapName, address, googlePlaceId }} />}
          <p className="text-sm font-medium">{mapName}</p>
          {address && <p className="text-sm text-muted-foreground">{address}</p>}
          {address && <CtaView cta={{ text: "Get directions", url: directionsUrl(address, googlePlaceId) }} />}
        </div>
      );
    } else if (type === "embed") {
      const url = configText(config.url).trim();
      const title = configText(config.title).trim() || name || label;
      if (isHttpsEmbedUrl(url)) return exporting ? <a href={url}>{title}</a> : <EmbedPreview url={url} title={title} />;
    }
  }
  if (legacy && !legacy.kind && (type === "map" || type === "embed")) {
    const url = linkOf(value)?.url?.trim();
    if (url && isHttpUrl(url)) return <CtaView cta={{ text: type === "map" ? "Open map" : "Open embed", url }} />;
  }
  const legacyLabel = LEGACY_LABELS.get(name);
  return <Placeholder>{legacyLabel ?? (name && loading ? `Loading ${label.toLowerCase()}…` :
    name && failed ? `Couldn’t load ${label.toLowerCase()}.` :
    name || legacy ? `${label} unavailable.` : `No ${label.toLowerCase()} selected.`)}</Placeholder>;
}
