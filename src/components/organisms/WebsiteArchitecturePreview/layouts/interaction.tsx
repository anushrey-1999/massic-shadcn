"use client";

import { useContext, useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { ArchitectureExportMode, Field, fieldOf, ImageSlot, linkOf, Markdown, PreviewLink, records, textOf } from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, type Layout } from "./shared";

function Rows({ fields, expandable = false }: { fields: Fields; expandable?: boolean }) {
  return (
    <div className={cn("min-w-0 empty:hidden", expandable && "grid items-start @xl:grid-cols-2 @xl:gap-x-8")}>
      {records(fields, "items").map((item, index) => {
        const title = fieldOf(item, expandable ? "title" : "question");
        const body = fieldOf(item, expandable ? "body" : "answer");
        const content = <Markdown text={body.text} fieldPath={body.path} className="mt-3" />;
        if (!title.text) return body.text ? <div key={index}>{content}</div> : null;
        return (
          <details key={index} className="group min-w-0 border-b border-border py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-foreground hover:underline [&::-webkit-details-marker]:hidden">
              <Field source={title} />
              <Plus aria-hidden className="size-5 shrink-0 group-open:rotate-45" strokeWidth={1.5} />
            </summary>
            {body.text && content}
          </details>
        );
      })}
    </div>
  );
}

function Footer({ fields, center = false }: { fields: Fields; center?: boolean }) {
  const body = fieldOf(fields, "footer_body");
  return (
    <div className={cn("flex flex-col gap-3 empty:hidden", center && "text-center")}>
      {textOf(fields, "footer_heading") && <h3 className="text-xl font-medium text-foreground"><Field source={fieldOf(fields, "footer_heading")} /></h3>}
      {body.text && <Markdown text={body.text} fieldPath={body.path} />}
      <Actions fields={fields} center={center} />
    </div>
  );
}

const Accordion: Layout = (props) => (
  <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
    <Intro {...props} center />
    <Rows fields={props.fields} />
    <Footer fields={props.fields} center />
  </div>
);

const SplitFaq: Layout = (props) => (
  <div className="grid items-start gap-6 @2xl:grid-cols-[2fr_3fr] @2xl:gap-12">
    <div className="flex min-w-0 flex-col gap-6">
      <Intro {...props} />
      <Footer fields={props.fields} />
    </div>
    <Rows fields={props.fields} />
  </div>
);

const LeftFaq: Layout = (props) => (
  <div className="flex flex-col gap-6">
    <Intro {...props} />
    <Rows fields={props.fields} />
    <Footer fields={props.fields} />
  </div>
);

const Expandable: Layout = (props) => (
  <div className="flex flex-col gap-6">
    <Intro {...props} />
    <Rows fields={props.fields} expandable />
    <PreviewLink url={linkOf(props.fields.view_all_ref)?.url} fallback={null} className="w-fit font-medium underline underline-offset-4">
      View all
    </PreviewLink>
    <Actions fields={props.fields} />
  </div>
);

function Topic({ item, timeline = false }: { item: Fields; timeline?: boolean }) {
  return (
    <span className="flex items-start gap-3">
      <SectionIcon value={textOf(item, "icon")} />
      <span className="min-w-0">
        <span className="block font-medium text-foreground"><Field source={timeline ? fieldOf(item, "date", "title") : fieldOf(item, "title")} /></span>
        {!timeline && <span className="mt-1 block empty:hidden"><Field source={fieldOf(item, "description")} /></span>}
      </span>
    </span>
  );
}

function TimelinePanel({ item }: { item: Fields }) {
  const description = fieldOf(item, "description");
  return (
    <div className="grid items-center gap-6 @2xl:grid-cols-2">
      <div className="space-y-3">
        <Topic item={item} timeline />
        {textOf(item, "date") && textOf(item, "title") && (
          <h3 className="text-xl font-medium"><Field source={fieldOf(item, "title")} /></h3>
        )}
        <Markdown text={description.text} fieldPath={description.path} />
      </div>
      <ImageSlot fields={item} name="image_ref" frame="portrait" />
    </div>
  );
}

function Topics({ fields, timeline = false }: { fields: Fields; timeline?: boolean }) {
  const items = records(fields, "items");
  const exporting = useContext(ArchitectureExportMode);
  const [selected, setSelected] = useState(0);
  const active = items[selected] ? selected : 0;
  if (!items.length) return null;
  if (exporting) return items.map((item, index) => timeline ? <TimelinePanel key={index} item={item} /> : (
    <div key={index} className="grid items-center gap-6 @2xl:grid-cols-2">
      <Topic item={item} />
      <ImageSlot fields={item} name="image_ref" frame="split" />
    </div>
  ));
  const current = items[active];
  const controls = (
    <div className={cn("flex min-w-0", timeline ? "flex-wrap gap-2 border-b" : "flex-col gap-2")}>
      {items.map((item, index) => (
        <button key={index} type="button" aria-pressed={index === active} onClick={() => setSelected(index)}
          className={cn("min-w-0 cursor-pointer p-4 text-left hover:bg-muted aria-pressed:bg-muted",
            timeline ? "border-b-2 border-transparent aria-pressed:border-primary" : "rounded-lg border-l-2 border-transparent aria-pressed:border-primary")}>
          <Topic item={item} timeline={timeline} />
        </button>
      ))}
    </div>
  );
  const image = <ImageSlot fields={current} name="image_ref" frame="split" />;
  if (timeline) return (
    <>
      {controls}
      <TimelinePanel item={current} />
    </>
  );
  return (
    <>
      {controls}
      <div className="min-w-0 self-center empty:hidden @2xl:col-start-2 @2xl:row-span-2 @2xl:row-start-1">{image}</div>
    </>
  );
}

const Tabs: Layout = (props) => {
  const exporting = useContext(ArchitectureExportMode);
  return (
    <div className={cn("grid gap-6", !exporting && "@2xl:grid-cols-2 @2xl:gap-x-12")}>
      <Intro {...props} />
      <Topics fields={props.fields} />
      <Actions fields={props.fields} />
    </div>
  );
};

const Timeline: Layout = (props) => (
  <div className="flex flex-col gap-6">
    <Intro {...props} center />
    <Topics fields={props.fields} timeline />
    <Actions fields={props.fields} />
  </div>
);

export default {
  "interaction.accordion": Accordion,
  "interaction.faq_heading_left_accordion_right": SplitFaq,
  "interaction.faq_left_heading_accordion_below": LeftFaq,
  "interaction.expandable": Expandable,
  "interaction.tabs": Tabs,
  "interaction.timeline_date_tabs_content_and_image": Timeline,
} satisfies Record<string, Layout>;
