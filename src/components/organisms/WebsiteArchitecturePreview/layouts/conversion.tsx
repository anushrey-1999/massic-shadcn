"use client";

import { useContext, useState } from "react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import {
  ArchitectureExportMode, Field, ImageSlot, LinkView, Markdown, fieldOf, linkOf, records, textOf,
} from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, MapDetailValue, Overlay, Widget, type Layout } from "./shared";

const split = "grid min-w-0 gap-6 @2xl:grid-cols-2 @2xl:gap-12 [&>*:only-child]:col-span-full";
const column = "@container min-w-0 space-y-5 empty:hidden";
const panel = "w-full space-y-5 rounded-lg border border-border bg-background p-5 @xl:p-8 empty:hidden";
const backdrop = "flex rounded-lg bg-foreground/15 p-4 @xl:p-10";

function SplitCopy({ fields, first, actions }: { fields: Fields; first: boolean; actions?: boolean }) {
  const Heading = first ? "h1" : "h2";
  const body = fieldOf(fields, "body");
  return (
    <div className={cn(split, "items-center")}>
      <div className="space-y-3">
        <p className="text-sm font-medium text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "eyebrow")} /></p>
        <Heading className={cn("font-medium tracking-tight text-balance empty:hidden", first ? "text-4xl @lg:text-5xl" : "text-2xl @lg:text-3xl")}>
          <Field source={fieldOf(fields, "heading")} />
        </Heading>
      </div>
      <div className={column}>
        <Markdown text={body.text} fieldPath={body.path} />
        {actions && <Actions fields={fields} />}
      </div>
    </div>
  );
}

const Booking: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <SplitCopy fields={fields} first={first} />
    <Widget value={fields.embed_ref} />
  </div>
);

const ContactOptions: Layout = ({ fields, first }) => {
  const items = records(fields, "items");
  return (
    <div className="space-y-6">
      <Intro fields={fields} first={first} />
      <div className={cn(
        "grid gap-6 empty:hidden",
        items.length === 3 ? "@2xl:grid-cols-3" : "@xl:grid-cols-2",
        items.length >= 4 && "@4xl:grid-cols-4",
      )}>
        {items.map((item, index) => (
          <article key={index} className="flex min-w-0 flex-col items-start gap-2">
            <SectionIcon value={textOf(item, "icon")} />
            <h3 className="text-lg font-medium empty:hidden"><Field source={fieldOf(item, "title")} /></h3>
            <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
            {textOf(item, "label") && <LinkView link={linkOf(item.link_ref)}><Field source={fieldOf(item, "label")} /></LinkView>}
          </article>
        ))}
      </div>
    </div>
  );
};

function Copy({ fields, first, center }: { fields: Fields; first: boolean; center?: boolean }) {
  return (
    <div className={column}>
      <Intro fields={fields} first={first} center={center} />
      <Actions fields={fields} center={center} />
    </div>
  );
}

const Band: Layout = ({ fields, first }) => (
  <div className="space-y-6 bg-muted p-6 @2xl:p-10">
    <Copy fields={fields} first={first} />
    <ImageSlot fields={fields} name="image_ref" frame="wide" />
  </div>
);

const BannerCard: Layout = ({ fields, first }) => (
  <div className="space-y-6 rounded-lg border border-border p-6 @2xl:p-10">
    <ImageSlot fields={fields} name="image_ref" frame="wide" />
    <div className="flex flex-wrap items-center justify-between gap-6">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
  </div>
);

const Centered: Layout = ({ fields, first }) => (
  <div className="mx-auto w-full max-w-prose space-y-6 py-6">
    <Copy fields={fields} first={first} center />
    <ImageSlot fields={fields} name="image_ref" frame="wide" />
  </div>
);

const CenterOverlay: Layout = ({ fields, first }) => (
  <Overlay fields={fields} name="image_ref">
    <Copy fields={fields} first={first} center />
  </Overlay>
);

const LeftOverlay: Layout = ({ fields, first }) => (
  <div className="[&_.w-fit]:ml-0">
    <Overlay fields={fields} name="image_ref">
      <div className="max-w-lg"><Copy fields={fields} first={first} /></div>
    </Overlay>
  </div>
);

const SplitOverlay: Layout = ({ fields, first }) => (
  <Overlay fields={fields} name="image_ref">
    <SplitCopy fields={fields} first={first} actions />
  </Overlay>
);

const SplitCta: Layout = ({ fields, first }) => (
  <div className={cn(split, "items-center")}>
    <Copy fields={fields} first={first} />
    <ImageSlot fields={fields} name="image_ref" frame="split" />
  </div>
);

const ImageCard: Layout = ({ fields, first }) => (
  <div className="mx-auto w-full max-w-2xl overflow-hidden rounded-lg border border-border">
    <ImageSlot fields={fields} name="image_ref" frame="media" />
    <div className="p-6 empty:hidden"><Copy fields={fields} first={first} /></div>
  </div>
);

const FullBleed: Layout = ({ fields, first }) => (
  <div className="grid overflow-hidden bg-muted @2xl:grid-cols-2 [&>*:only-child]:col-span-full">
    <div className="self-center p-6 @2xl:p-10"><Copy fields={fields} first={first} /></div>
    <ImageSlot fields={fields} name="image_ref" frame="cover" />
  </div>
);

function Form({ fields, full = false }: { fields: Fields; full?: boolean }) {
  if (!fields.form_ref) return null;
  return (
    <div className={full ? "grid min-h-72 content-center rounded-lg border border-border p-6" : "min-w-0"}>
      <Widget value={fields.form_ref} />
    </div>
  );
}

function Modal({ fields, first, side, full }: { fields: Fields; first: boolean; side?: boolean; full?: boolean }) {
  return (
    <div className={side ? "flex justify-end overflow-hidden rounded-lg bg-foreground/15 pl-8" : cn(backdrop, "justify-center")}>
      <div className={cn(panel, full ? "max-w-xl" : "max-w-sm", side && "rounded-none")}>
        <Intro fields={fields} first={first} center={!side} />
        <Form fields={fields} full={full} />
      </div>
    </div>
  );
}

const ShortModal: Layout = ({ fields, first }) => <Modal fields={fields} first={first} />;
const FullModal: Layout = ({ fields, first }) => <Modal fields={fields} first={first} full />;
const FullDrawer: Layout = ({ fields, first }) => <Modal fields={fields} first={first} side full />;
const ShortDrawer: Layout = ({ fields, first }) => <Modal fields={fields} first={first} side />;

function Details({ fields }: { fields: Fields }) {
  return (
    <dl className="space-y-4 empty:hidden">
      {records(fields, "details").map((item, index) => (
        <div key={index}>
          <dt className="font-medium empty:hidden"><Field source={fieldOf(item, "label")} /></dt>
          <dd className="text-muted-foreground empty:hidden">
            <MapDetailValue fields={fields} row={item}><Field source={fieldOf(item, "text")} /></MapDetailValue>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function MapColumn({ fields }: { fields: Fields }) {
  if (!fields.map_ref && !records(fields, "details").length) return null;
  return (
    <div className={column}>
      <Widget value={fields.map_ref} />
      <Details fields={fields} />
    </div>
  );
}

const LeadForm: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className={column}>
      <Intro fields={fields} first={first} />
      <Form fields={fields} />
    </div>
    <MapColumn fields={fields} />
  </div>
);

const MapLeft: Layout = ({ fields, first }) => (
  <div className={split}>
    <MapColumn fields={fields} />
    <div className={column}>
      <Intro fields={fields} first={first} />
      <Form fields={fields} />
    </div>
  </div>
);

function ContactCopy({ fields, first }: { fields: Fields; first: boolean }) {
  return (
    <div className={column}>
      <Intro fields={fields} first={first} />
      <Details fields={fields} />
      <Widget value={fields.map_ref} />
    </div>
  );
}

const DetailsFull: Layout = ({ fields, first }) => (
  <div className={split}>
    <ContactCopy fields={fields} first={first} />
    <Form fields={fields} full />
  </div>
);

const DetailsShort: Layout = ({ fields, first }) => (
  <div className={cn(split, "items-center")}>
    <ContactCopy fields={fields} first={first} />
    <Form fields={fields} />
  </div>
);

const FullDetails: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <div className="grid gap-6 @2xl:grid-cols-[2fr_1fr] [&>*:only-child]:col-span-full">
      <Form fields={fields} full />
      <MapColumn fields={fields} />
    </div>
  </div>
);

const SingleColumn: Layout = ({ fields, first }) => (
  <div className="mx-auto w-full max-w-xl space-y-6">
    <Intro fields={fields} first={first} center />
    <Form fields={fields} full />
    <MapColumn fields={fields} />
  </div>
);

type Indicator = "numbers" | "tabs" | "bar" | "survey";

function Steps({ fields, first, indicator }: { fields: Fields; first: boolean; indicator: Indicator }) {
  const steps = records(fields, "steps");
  const [selected, setSelected] = useState(0);
  const active = Math.min(selected, steps.length - 1);
  const exporting = useContext(ArchitectureExportMode);
  const interactive = !exporting && steps.length > 1;
  return (
    <div className="min-w-0 space-y-5">
      {interactive && (indicator === "bar" ? (
        <progress aria-label="Form progress" value={active + 1} max={steps.length} className="h-2 w-full accent-primary" />
      ) : (
        <div className={cn("flex items-center justify-center", indicator === "tabs" && "flex-wrap bg-foreground p-3 text-background", indicator === "survey" && "gap-2")}>
          {steps.map((step, index) => (
            <div key={index} className={cn("flex items-center", indicator === "numbers" && "grow last:grow-0 not-last:after:h-px not-last:after:grow not-last:after:bg-border")}>
              <button
                type="button"
                aria-label={`Step ${index + 1}`}
                aria-current={active === index ? "step" : undefined}
                onClick={() => setSelected(index)}
                className={cn(
                  "cursor-pointer rounded-full border border-transparent",
                  indicator === "numbers" && "size-9 border-border",
                  indicator === "tabs" && "rounded-md px-3 py-2",
                  indicator === "survey" && "size-3 bg-muted",
                  index === active && (indicator === "tabs" ? "bg-background text-foreground" : "bg-primary text-primary-foreground"),
                )}
              >
                {indicator === "tabs" ? textOf(step, "heading") || index + 1 : indicator === "numbers" ? index + 1 : null}
              </button>
            </div>
          ))}
        </div>
      ))}
      {steps.map((step, index) => (exporting || active === index) && (
        <Intro key={index} fields={step} first={first && (!exporting || index === 0)} center={indicator === "survey"} />
      ))}
      <Widget value={fields.form_ref} />
      {interactive && (
        <div className="flex justify-between gap-3">
          <button type="button" className="cursor-pointer rounded-lg border px-5 py-3 disabled:cursor-default disabled:opacity-50" disabled={!active} onClick={() => setSelected(active - 1)}>Back</button>
          <button type="button" className="cursor-pointer rounded-lg bg-primary px-5 py-3 text-primary-foreground disabled:cursor-default disabled:opacity-50" disabled={active === steps.length - 1} onClick={() => setSelected(active + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

const Numbered: Layout = ({ fields, first }) => (
  <div className="mx-auto w-full max-w-xl space-y-6">
    <ImageSlot fields={fields} name="image_ref" frame="wide" />
    <Steps fields={fields} first={first} indicator="numbers" />
  </div>
);

const Tabbed: Layout = ({ fields, first }) => (
  <div className="mx-auto w-full max-w-2xl space-y-6 overflow-hidden rounded-lg border border-border p-6">
    <Steps fields={fields} first={first} indicator="tabs" />
    <ImageSlot fields={fields} name="image_ref" frame="wide" />
  </div>
);

const NumberedSplit: Layout = ({ fields, first }) => (
  <div className={cn(split, "items-center")}>
    <Steps fields={fields} first={first} indicator="numbers" />
    <ImageSlot fields={fields} name="image_ref" frame="split" />
  </div>
);

const ProgressSplit: Layout = ({ fields, first }) => (
  <div className={cn(split, "items-center")}>
    <Steps fields={fields} first={first} indicator="bar" />
    <ImageSlot fields={fields} name="image_ref" frame="split" />
  </div>
);

const ProgressModal: Layout = ({ fields, first }) => (
  <div className={backdrop}>
    <div className={cn(panel, "mx-auto max-w-xl")}>
      <ImageSlot fields={fields} name="image_ref" frame="wide" />
      <Steps fields={fields} first={first} indicator="bar" />
    </div>
  </div>
);

const SurveyModal: Layout = ({ fields, first }) => (
  <div className={backdrop}>
    <div className={cn(panel, "mx-auto max-w-md")}>
      <ImageSlot fields={fields} name="image_ref" frame="media" />
      <Steps fields={fields} first={first} indicator="survey" />
    </div>
  </div>
);

export default {
  "conversion.booking_embed": Booking,
  "conversion.contact_options": ContactOptions,
  "conversion.cta_band": Band,
  "conversion.cta_banner_card_contact_details": BannerCard,
  "conversion.cta_centered_text_and_buttons": Centered,
  "conversion.cta_centered_text_on_background_image": CenterOverlay,
  "conversion.cta_left_text_on_background_image": LeftOverlay,
  "conversion.cta_split_text_on_background_image": SplitOverlay,
  "conversion.form_modal": ShortModal,
  "conversion.contact_modal_centered_modal_full_form": FullModal,
  "conversion.contact_modal_side_panel_full_form": FullDrawer,
  "conversion.contact_modal_side_panel_short_form": ShortDrawer,
  "conversion.lead_form": LeadForm,
  "conversion.contact_details_left_full_form_right": DetailsFull,
  "conversion.contact_details_left_short_form_right": DetailsShort,
  "conversion.contact_full_form_details_column_right": FullDetails,
  "conversion.contact_full_form_single_column": SingleColumn,
  "conversion.contact_map_left_short_form_right": MapLeft,
  "conversion.multi_step_form": Numbered,
  "conversion.multi_form_dark_header_card_tabbed_form": Tabbed,
  "conversion.multi_form_form_left_image_right_numbered_steps": NumberedSplit,
  "conversion.multi_form_form_left_image_right_progress_bar": ProgressSplit,
  "conversion.multi_form_modal_form_progress_bar": ProgressModal,
  "conversion.multi_form_modal_survey_steps": SurveyModal,
  "conversion.split_cta": SplitCta,
  "conversion.cta_image_and_text_card": ImageCard,
  "conversion.cta_text_left_full_bleed_image_right": FullBleed,
} satisfies Record<string, Layout>;
