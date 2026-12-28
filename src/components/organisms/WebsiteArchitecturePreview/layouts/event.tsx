"use client";

import { useContext, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import {
  ArchitectureExportMode, CtaView, Field, FieldList, ImageSlot, LinkView, PreviewLink,
  fieldOf, linkOf, pathOf, records, textOf,
} from "../architecture-section-fields";
import { Intro, Widget, type Layout, type LayoutProps } from "./shared";
import { Slider as Carousel } from "./media";

const grid = "grid min-w-0 gap-6 @xl:grid-cols-2 @3xl:grid-cols-3";
const split = "grid min-w-0 items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12 [&>*:only-child]:col-span-full";
const column = "@container min-w-0 space-y-5 empty:hidden";
const tag = "rounded bg-muted px-2 py-1 text-xs font-medium text-foreground empty:hidden";

function strings(fields: Fields, key: string) {
  const values = fields[key];
  if (!Array.isArray(values)) return [];
  return values.flatMap((text, i) =>
    typeof text === "string" && text.trim() ? [{ text, path: `${pathOf(fields)}.${key}.${i}` }] : [],
  );
}

function EventButton({ fields, all = false }: { fields: Fields; all?: boolean }) {
  const url = linkOf(all ? fields.view_all_ref : fields.link_ref)?.url;
  if (!url) return null;
  return <CtaView cta={{ text: all ? "View all" : "View details", url }} secondary />;
}

function DateBox({ item }: { item: Fields }) {
  const date = fieldOf(item, "date");
  if (!date.text) return null;
  return (
    <div className="w-fit max-w-32 rounded-lg border border-border bg-background p-3 text-center font-medium text-foreground">
      <Field source={date} />
    </div>
  );
}

function Info({ item, showDate = false }: { item: Fields; showDate?: boolean }) {
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm empty:hidden">
        <span className={tag}><Field source={fieldOf(item, "category")} /></span>
        {showDate && <Field source={fieldOf(item, "date")} />}
        <Field source={fieldOf(item, "duration")} />
        <Field source={fieldOf(item, "location")} />
      </div>
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        <h3 className="text-xl leading-snug font-medium empty:hidden"><Field source={fieldOf(item, "title")} /></h3>
        <span className={tag}><Field source={fieldOf(item, "status")} /></span>
      </div>
      <p className="opacity-80 empty:hidden"><Field source={fieldOf(item, "description")} /></p>
    </div>
  );
}

function Picture({ item, badge }: { item: Fields; badge?: boolean }) {
  return (
    <div className="relative min-w-0 empty:hidden">
      <ImageSlot fields={item} name="image_ref" frame="media" />
      {badge && textOf(item, "date") && (
        <div className="pointer-events-none not-only:absolute not-only:bottom-3 not-only:left-3">
          <DateBox item={item} />
        </div>
      )}
    </div>
  );
}

function Cards({ fields, badge, dark }: { fields: Fields; badge?: boolean; dark?: boolean }) {
  return records(fields, "items").map((item, index) => {
    const url = linkOf(item.link_ref)?.url;
    return (
      <article key={index} className={cn(
        "flex min-w-0 flex-col gap-4",
        dark && "rounded-lg bg-foreground p-5 text-background",
      )}>
        {(!dark || item.image_ref) && <Picture item={item} badge={badge} />}
        <Info item={item} showDate={!badge} />
        {url && <PreviewLink url={url} className="mt-auto underline underline-offset-4">View details</PreviewLink>}
      </article>
    );
  });
}

const EventCards: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <Intro fields={fields} first={first} center />
    <div className={grid}><Cards fields={fields} /></div>
    <div className="text-center empty:hidden"><EventButton fields={fields} all /></div>
  </div>
);

const CenteredBadges: Layout = ({ fields, first }) => (
  <div className="space-y-8 text-center">
    <Intro fields={fields} first={first} center />
    <div className={cn(grid, "[&_article_.flex]:justify-center")}><Cards fields={fields} badge /></div>
    <EventButton fields={fields} all />
  </div>
);

const BadgeCards: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <Intro fields={fields} first={first} />
      <EventButton fields={fields} all />
    </div>
    <div className={grid}><Cards fields={fields} badge /></div>
  </div>
);

const Slider: Layout = ({ fields, first }) => (
  <div className="min-w-0 space-y-6">
    <Intro fields={fields} first={first} />
    <Carousel slides={Cards({ fields })} thumbnails />
    <EventButton fields={fields} all />
  </div>
);

const DarkCards: Layout = ({ fields, first }) => (
  <div className="grid gap-6 @3xl:grid-cols-[1fr_2fr]">
    <div className={column}>
      <Intro fields={fields} first={first} />
      <EventButton fields={fields} all />
    </div>
    <div className="grid gap-4 @xl:grid-cols-2"><Cards fields={fields} dark /></div>
  </div>
);

function Featured({ fields, side, webinar }: { fields: Fields; side?: boolean; webinar?: boolean }) {
  return records(fields, "featured").map((item, index) => (
    <article key={index} className={side ? "min-w-0 space-y-5" : split}>
      <Picture item={item} badge={!webinar} />
      <div className={column}>
        <Info item={item} showDate={webinar} />
        <EventButton fields={item} />
      </div>
    </article>
  ));
}

type RowStyle = "date" | "bordered" | "webinar" | "side";

function EventRows({ fields, style, images = false }: { fields: Fields; style: RowStyle; images?: boolean }) {
  const filters = strings(fields, "filters");
  const [selected, setSelected] = useState("");
  const exporting = useContext(ArchitectureExportMode);
  const active = !exporting && filters.some(({ text }) => text === selected) ? selected : "";
  const items = records(fields, "items");
  const webinar = style === "webinar";
  const all = (value: string) => !value || /^(view all|all|all events|all webinars)$/i.test(value.trim());
  const shown = items.filter((item) => all(active) || textOf(item, "category").trim().toLowerCase() === active.trim().toLowerCase());
  return (
    <div className="@container min-w-0 space-y-5">
      {filters.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => {
            const pressed = active ? active === filter.text : all(filter.text);
            return (
              <button key={filter.path} type="button" disabled={exporting} aria-pressed={pressed}
                onClick={() => setSelected(pressed ? "" : filter.text)}
                className={cn("cursor-pointer rounded-lg border px-4 py-2 disabled:cursor-default", pressed ? "bg-foreground text-background" : "hover:bg-muted")}>
                <Field source={filter} />
              </button>
            );
          })}
        </div>
      )}
      {items.length > 0 && !shown.length && <p className="text-muted-foreground">No matching events.</p>}
      <div className={style === "bordered" ? "space-y-4" : "divide-y divide-border"}>
        {shown.map((item) => (
          <article key={pathOf(item)} className={cn(
            "flex min-w-0 flex-col items-start gap-4 @xl:flex-row @xl:items-center",
            style === "bordered" ? "rounded-lg border border-border p-5" : "py-5",
          )}>
            {!webinar && <DateBox item={item} />}
            {(images || item.image_ref) && (
              <div className={cn("w-full shrink-0 empty:hidden", webinar ? "@xl:w-1/3" : "@xl:w-24")}>
                <ImageSlot fields={item} name="image_ref" frame={webinar ? "wide" : "split"} />
              </div>
            )}
            <div className="min-w-0 flex-1"><Info item={item} showDate={webinar} /></div>
            <EventButton fields={item} />
          </article>
        ))}
      </div>
    </div>
  );
}

const FeaturedList: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <Intro fields={fields} first={first} />
    <Featured fields={fields} />
    <EventRows fields={fields} style="date" images />
  </div>
);

const SideList: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <Intro fields={fields} first={first} />
    <div className="grid gap-6 @2xl:grid-cols-2">
      <Featured fields={fields} side />
      <EventRows fields={fields} style="side" images />
    </div>
  </div>
);

const FeaturedWebinar: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <Intro fields={fields} first={first} center />
    <Featured fields={fields} webinar />
    <EventRows fields={fields} style="webinar" images />
  </div>
);

const DateList: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <EventRows fields={fields} style="date" />
  </div>
);

const BorderedList: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <EventRows fields={fields} style="bordered" />
  </div>
);

const WebinarList: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <EventRows fields={fields} style="webinar" />
  </div>
);

function Countdown({ fields }: { fields: Fields }) {
  const source = fieldOf(fields, "starts_at");
  const start = Date.parse(source.text);
  const exporting = useContext(ArchitectureExportMode);
  const [now, setNow] = useState<number>();
  useEffect(() => {
    if (!Number.isFinite(start) || exporting) return;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current < start) timer = window.setTimeout(tick, 1000);
    };
    let timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, [start, exporting]);
  if (!source.text) return null;
  if (!Number.isFinite(start)) return <Field source={source} />;
  const seconds = Math.max(0, Math.floor((start - (now ?? start)) / 1000));
  const units = [
    ["Days", Math.floor(seconds / 86400)], ["Hours", Math.floor(seconds / 3600) % 24],
    ["Min", Math.floor(seconds / 60) % 60], ["Secs", seconds % 60],
  ] as const;
  return (
    <div className="space-y-2">
      <time dateTime={source.text} suppressHydrationWarning className="block text-sm text-muted-foreground">
        {new Date(start).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
      </time>
      {!exporting && now !== undefined && (
        <div role="timer" aria-label="Time until event" className="inline-flex max-w-full flex-wrap gap-4 text-center">
          {units.map(([label, value], i) => (
            <div key={label} className="text-xs text-muted-foreground">
              <span className="block text-2xl font-medium text-foreground tabular-nums @xl:text-4xl">
                {i ? String(value).padStart(2, "0") : value}
              </span>
              {label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Details({ fields, first, center }: LayoutProps & { center?: boolean }) {
  const back = linkOf(fields.back_link_ref);
  return (
    <div className="space-y-4">
      {back?.url && <LinkView link={back}>Back to events</LinkView>}
      <Intro fields={fields} first={first} center={center} />
      <p className="font-medium empty:hidden">
        <FieldList sources={["date", "location", "speakers", "spots_note"].map(name => fieldOf(fields, name))} />
      </p>
    </div>
  );
}

const Header: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className={column}>
      <Details fields={fields} first={first} />
      <Countdown fields={fields} />
      <Widget type="form" value={fields.form_ref} />
    </div>
    <ImageSlot fields={fields} name="image_ref" frame="split" />
  </div>
);

const CenteredHeader: Layout = ({ fields, first }) => (
  <div className="mx-auto w-full max-w-prose space-y-6 text-center">
    <Details fields={fields} first={first} center />
    <Countdown fields={fields} />
    <Widget type="form" value={fields.form_ref} />
    {fields.image_ref && <ImageSlot fields={fields} name="image_ref" frame="wide" />}
  </div>
);

const Registration: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className={column}>
      <Details fields={fields} first={first} />
      <Countdown fields={fields} />
      {fields.image_ref && <ImageSlot fields={fields} name="image_ref" frame="wide" />}
    </div>
    <Widget type="form" value={fields.form_ref} />
  </div>
);

const Signup: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className={column}>
      <Details fields={fields} first={first} />
      <Widget type="form" value={fields.form_ref} />
    </div>
    <div className={cn(column, "text-center")}>
      <Countdown fields={fields} />
      {fields.image_ref && <ImageSlot fields={fields} name="image_ref" frame="wide" />}
    </div>
  </div>
);

const Schedule: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <Intro fields={fields} first={first} center />
    <div>
      {records(fields, "days").map((day, index) => (
        <details key={index} open={!index || !textOf(day, "title")} className="border-t border-border last:border-b">
          <summary className="cursor-pointer py-4 text-xl font-medium empty:hidden"><Field source={fieldOf(day, "title")} /></summary>
          {records(day, "sessions").map((session, i) => (
            <article key={i} className="flex flex-col items-start gap-4 border-t border-border py-5 @xl:flex-row">
              <p className="font-medium tabular-nums empty:hidden @xl:w-1/5"><Field source={fieldOf(session, "time")} /></p>
              <div className="min-w-0 flex-1 space-y-2">
                <h3 className="text-lg font-medium empty:hidden"><Field source={fieldOf(session, "title")} /></h3>
                <div className="flex flex-wrap gap-2 empty:hidden">
                  {strings(session, "tags").map((source) => <span key={source.path} className={tag}><Field source={source} /></span>)}
                </div>
                <p className="text-muted-foreground empty:hidden">
                  <FieldList sources={[fieldOf(session, "speaker"), fieldOf(session, "location")]} />
                </p>
              </div>
              <EventButton fields={session} />
            </article>
          ))}
        </details>
      ))}
    </div>
  </div>
);

export default {
  "event.cards": EventCards,
  "event.3_cards_with_date_badge_centered": CenteredBadges,
  "event.3_date_badge_cards_view_all": BadgeCards,
  "event.event_card_slider": Slider,
  "event.text_left_4_dark_cards": DarkCards,
  "event.featured_list": FeaturedList,
  "event.event_header_featured_event_side_list": SideList,
  "event.event_header_featured_webinar_webinar_list": FeaturedWebinar,
  "event.header": Header,
  "event.event_item_header_centered_countdown_and_signup": CenteredHeader,
  "event.event_item_header_details_left_registration_form": Registration,
  "event.event_item_header_signup_left_countdown_right": Signup,
  "event.list": DateList,
  "event.filter_tabs_bordered_date_rows": BorderedList,
  "event.filter_tabs_webinar_list": WebinarList,
  "event.schedule": Schedule,
} satisfies Record<string, Layout>;
