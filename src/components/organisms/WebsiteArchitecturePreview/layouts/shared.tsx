import { useContext, type ComponentType, type ReactNode } from "react";
import type { ArchitectureSectionField, ArchitectureSectionFields } from "@/types/website-architecture-content-types";
import { cn } from "@/lib/utils";
import { LocationMap } from "../location-map";
import { useSectionMap, useSectionWidgets } from "../page-widgets";
import { FormPreview } from "@/components/organisms/WebChannels/page-elements/element-previews";
import {
  ArchitectureExportMode, CtaView, Field, ImageSlot, Markdown, assetOf, ctaIn, fieldOf, records, textOf,
} from "../architecture-section-fields";

export type LayoutProps = { fields: ArchitectureSectionFields; first: boolean };
export type Layout = ComponentType<LayoutProps>;

export const darkCopy = cn(
  "text-background [&_.text-muted-foreground]:text-background/80 [&_.preview-section-icon]:text-background [&_.preview-inline-link]:text-background",
  "[&_.preview-cta-primary]:bg-background [&_.preview-cta-primary]:text-foreground [&_.preview-cta-primary:hover]:bg-background/90",
  "[&_.preview-cta-secondary]:text-background [&_.preview-cta-secondary:hover]:bg-background/10",
);

type CopyProps = { fields: ArchitectureSectionFields; center?: boolean };

export function Intro({ fields, first, center }: CopyProps & { first?: boolean }) {
  const Heading = first ? "h1" : "h2";
  const eyebrow = fieldOf(fields, "eyebrow");
  const heading = fieldOf(fields, "heading");
  const subheading = fieldOf(fields, "subheading");
  const body = fieldOf(fields, "body");
  if (!eyebrow.text && !heading.text && !subheading.text && !body.text) return null;
  return (
    <div className={cn("min-w-0 max-w-3xl space-y-3", center && "mx-auto text-center")}>
      {eyebrow.text && <p className="text-sm font-medium text-muted-foreground"><Field source={eyebrow} /></p>}
      {heading.text && (
        <Heading className={cn("font-medium tracking-tight text-balance", first ? "text-4xl @lg:text-5xl" : "text-2xl @lg:text-3xl")}>
          <Field source={heading} />
        </Heading>
      )}
      {subheading.text && <p className="text-lg font-medium"><Field source={subheading} /></p>}
      <Markdown text={body.text} fieldPath={body.path} />
    </div>
  );
}

export function Actions({ fields, center, className, compact }: CopyProps & { className?: string; compact?: boolean }) {
  const buttons = Array.isArray(fields.cta_refs)
    ? records(fields, "cta_refs").map((button) => {
      const source = fieldOf(button, "text");
      return { source, text: source.text, url: textOf(button, "url") };
    })
    : [ctaIn(fields, "primary_cta", "cta_ref"), ctaIn(fields, "secondary_cta")];
  if (!buttons.some((button) => button?.text.trim())) return null;
  return (
    <div className={cn("flex flex-wrap gap-3 empty:hidden", center && "justify-center", className)}>
      {buttons.map((button, index) => button && <CtaView key={button.source?.path ?? index} compact={compact} secondary={index > 0} cta={button} />)}
    </div>
  );
}

const formWidgets = {
  contact_form: "Contact form",
  quote_form: "Quote form",
  booking_form: "Booking form",
  newsletter_form: "Newsletter form",
  event_registration_form: "Event registration form",
};
const widgetNames: Record<string, string> = {
  ...formWidgets,
  service_area_map: "Service area map",
  booking_tool: "Booking tool",
};

export function MapDetailValue({ fields, row, children }: {
  fields: ArchitectureSectionFields; row: ArchitectureSectionFields; children: ReactNode;
}) {
  const { snapshot, managedMap } = useSectionMap();
  if (managedMap || fields.map_ref !== "location_map" || !snapshot?.address) return children;
  const label = textOf(row, "label").trim();
  const text = textOf(row, "text").trim();
  // Replace the whole value, including any link to the generated address. "Office hours" is not an address.
  const addressLabel = /^(?:(?:(?:office|business|street|physical|postal|mailing)\s+)?(?:address|location)|office|visit\s+us)\s*:?$/i;
  return addressLabel.test(label) || (text && text === textOf(fields, "address").trim())
    ? snapshot.address : children;
}

export function Widget({ value }: { value: ArchitectureSectionField | undefined }) {
  const form = useSectionWidgets()?.form;
  const exporting = useContext(ArchitectureExportMode);
  if (value === "location_map") return <LocationMap />;
  if (typeof value !== "string" || !Object.hasOwn(widgetNames, value)) return null;
  if (form && !exporting && Object.hasOwn(formWidgets, value)) return <FormPreview key={form.id} form={form} />;
  return (
    <div className="grid min-h-32 place-items-center rounded-lg border border-dashed bg-muted p-4 text-sm text-muted-foreground">
      {widgetNames[value]}
    </div>
  );
}

export function Overlay({ fields, name, children, scrim = false, short = false }: CopyProps & {
  name: string; children: ReactNode; scrim?: boolean; short?: boolean;
}) {
  const asset = assetOf(fields[name]);
  const exporting = useContext(ArchitectureExportMode);
  const picture = Boolean(asset?.url.trim());
  // Keep a brief in normal flow so the text panel cannot hide it or its Add control.
  return (
    <div className={cn("relative isolate", picture ? "grid items-center" : "space-y-4")}>
      <div className={cn(picture ? "absolute inset-0" : "empty:hidden", short && "[&_img]:min-h-0")}>
        <ImageSlot fields={fields} name={name} frame={picture ? "cover" : undefined} />
      </div>
      <div className={cn(
        picture && "pointer-events-none relative content-center rounded-lg px-4 @xl:px-10",
        picture && (short ? "min-h-64 py-8" : "min-h-88 py-14"),
        picture && (scrim ? cn("bg-neutral-950/75", darkCopy) : "bg-foreground/50"),
      )}>
        <div className={cn(
          picture && "pointer-events-auto mx-auto w-full max-w-3xl",
          picture && !scrim && "rounded-lg bg-background/95 p-5 @xl:p-8",
          exporting && "p-0",
        )}>
          {children}
        </div>
      </div>
    </div>
  );
}
