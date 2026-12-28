"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import {
  ArchitectureExportMode, Field, FieldList, fieldOf, ImageSlot, linkOf, Markdown, pathOf, PreviewLink, records, textOf,
} from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, Overlay, type Layout, type LayoutProps } from "./shared";

const grid = "grid min-w-0 grid-cols-1 gap-6 empty:hidden @xl:grid-cols-2";
const three = `${grid} @3xl:grid-cols-3`;
const four = `${grid} @4xl:grid-cols-4`;
const split = "grid min-w-0 items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12 [&>*:only-child]:col-span-full";
const button = "inline-flex w-fit items-center gap-2 rounded-lg border px-4 py-2 font-medium hover:bg-muted";

function Copy({ item }: { item: Fields }) {
  return (
    <>
      <h3 className="text-xl leading-tight font-medium empty:hidden"><Field source={fieldOf(item, "title")} /></h3>
      <p className="leading-relaxed text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
    </>
  );
}

function More({ item, outlined, label = "Learn more" }: { item: Fields; outlined?: boolean; label?: string }) {
  return (
    <PreviewLink url={linkOf(item.link_ref)?.url} fallback={null}
      className={outlined ? button : "inline-flex w-fit items-center gap-1 underline underline-offset-4"}>
      {label}<span className="sr-only"> about {textOf(item, "title")}</span>
      <ArrowUpRight aria-hidden className="size-4" strokeWidth={1.5} />
    </PreviewLink>
  );
}

function ViewAll({ fields }: { fields: Fields }) {
  return <PreviewLink url={linkOf(fields.view_all_ref)?.url} fallback={null} className={button}>View all</PreviewLink>;
}

function TextCards({ fields, columns }: { fields: Fields; columns: string }) {
  return (
    <>
      <div className={columns}>
        {records(fields, "items").map((item, index) => (
          <article key={index} className="flex min-w-0 flex-col gap-3 rounded-lg border p-5">
            <Copy item={item} />
            <More item={item} />
          </article>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 empty:hidden">
        {textOf(fields, "chips_title") && <p className="font-medium"><Field source={fieldOf(fields, "chips_title")} /></p>}
        {records(fields, "chips").map((chip, index) => textOf(chip, "label") && (
          <PreviewLink key={index} url={linkOf(chip.link_ref)?.url} className="rounded-full border px-4 py-2 text-sm hover:bg-muted">
            <Field source={fieldOf(chip, "label")} />
          </PreviewLink>
        ))}
      </div>
    </>
  );
}

const Cards: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <TextCards fields={fields} columns={three} />
    <ViewAll fields={fields} />
  </div>
);

const FiveCards: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <TextCards fields={fields} columns={cn(three, "@5xl:grid-cols-5")} />
    <ViewAll fields={fields} />
  </div>
);

const EightCards: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4 empty:hidden">
      <Intro fields={fields} first={first} />
      <ViewAll fields={fields} />
    </div>
    <TextCards fields={fields} columns={four} />
  </div>
);

function Thumbnail({ item, className }: { item: Fields; className?: string }) {
  return (
    <div className={cn("w-16 shrink-0 empty:hidden", className)}>
      <ImageSlot fields={item} name="image_ref" frame="thumbnail" />
    </div>
  );
}

function LinkedRows({ fields }: { fields: Fields }) {
  return (
    <div className="min-w-0 divide-y empty:hidden">
      {records(fields, "items").map((item, index) => (
        <article key={index} className="flex items-center gap-4 py-4">
          <Thumbnail item={item} />
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-lg font-medium empty:hidden">
              <PreviewLink url={linkOf(item.link_ref)?.url} className="flex items-center justify-between gap-3 hover:underline">
                <Field source={fieldOf(item, "title")} />
                <ArrowRight aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
              </PreviewLink>
            </h3>
            <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
          </div>
        </article>
      ))}
    </div>
  );
}

const FeatureRows: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className="@container min-w-0 space-y-4 empty:hidden">
      <Intro fields={fields} first={first} />
      <LinkedRows fields={fields} />
      <Actions fields={fields} />
    </div>
    <ImageSlot fields={fields} name="media_ref" frame="split" />
  </div>
);

const Projects = ({ fields, first, right }: LayoutProps & { right?: boolean }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    {right && <Actions fields={fields} />}
    <div className={fields.media_ref ? split : undefined}>
      {!right && fields.media_ref != null && <ImageSlot fields={fields} name="media_ref" frame="portrait" />}
      <div className="divide-y border-y empty:hidden">
        {records(fields, "items").map((item, index) => {
          const image = <ImageSlot fields={item} name="image_ref" frame="split" />;
          return (
            <article key={index} className={cn(split, "py-6")}>
              {!right && image}
              <div className="min-w-0 space-y-3">
                <Copy item={item} />
                <div className="flex flex-wrap gap-2 empty:hidden">
                  {Array.isArray(item.tags) && item.tags.map((text, i) => typeof text === "string" && text.trim() && (
                    <span key={i} className="rounded-full border px-3 py-1 text-sm">
                      <Field source={{ path: `${pathOf(item)}.tags.${i}`, text }} />
                    </span>
                  ))}
                </div>
                <More item={item} label="View project" />
              </div>
              {right && image}
            </article>
          );
        })}
      </div>
      {right && fields.media_ref != null && <ImageSlot fields={fields} name="media_ref" frame="portrait" />}
    </div>
    {!right && <Actions fields={fields} />}
    <ViewAll fields={fields} />
  </div>
);

const ProjectsLeft: Layout = props => <Projects {...props} />;
const ProjectsRight: Layout = props => <Projects {...props} right />;

function IconItems({ fields, columns }: { fields: Fields; columns: string }) {
  return (
    <div className={columns}>
      {records(fields, "items").map((item, index) => (
        <article key={index} className="flex min-w-0 flex-col gap-3">
          <SectionIcon value={textOf(item, "icon")} />
          <Copy item={item} />
          <Actions fields={item} compact className="mt-auto" />
        </article>
      ))}
    </div>
  );
}

const IconCards: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <IconItems fields={fields} columns={four} />
  </div>
);

const SixIcons: Layout = ({ fields, first }) => (
  <div className={split}>
    <figure className="space-y-2 empty:hidden">
      <ImageSlot fields={fields} name="image_ref" frame="portrait" />
      {textOf(fields, "caption") && <figcaption className="text-sm text-muted-foreground"><Field source={fieldOf(fields, "caption")} /></figcaption>}
    </figure>
    <div className="@container min-w-0 space-y-6">
      <Intro fields={fields} first={first} />
      <IconItems fields={fields} columns="grid gap-4 @sm:grid-cols-2 [&>article]:border-t [&>article]:pt-4" />
    </div>
  </div>
);

const SplitIcons: Layout = ({ fields, first }) => (
  <div className="grid items-start gap-6 @2xl:grid-cols-[1fr_2fr] [&>*:only-child]:col-span-full">
    <Intro fields={{ ...fields, body: null }} first={first} />
    <div className="min-w-0 space-y-6">
      <Markdown text={textOf(fields, "body")} fieldPath={fieldOf(fields, "body").path} />
      <IconItems fields={fields} columns={cn(grid, "[&>article]:border-t [&>article]:pt-4")} />
      <Actions fields={fields} />
    </div>
  </div>
);

const TextIcons: Layout = ({ fields, first }) => (
  <div className="grid min-w-0 items-start gap-6 @3xl:grid-cols-[1fr_2fr] @3xl:gap-10 [&>*:only-child]:col-span-full">
    <div className="min-w-0 space-y-4 empty:hidden">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
    <div className="@container min-w-0">
      <IconItems fields={fields} columns="grid min-w-0 gap-6 empty:hidden @sm:grid-cols-2" />
    </div>
  </div>
);

function Pictures({ fields, columns, outlined, gallery }: { fields: Fields; columns: string; outlined?: boolean; gallery?: boolean }) {
  return (
    <div className={columns}>
      {records(fields, "items").map((item, index) => (
        <article key={index} className={cn("flex min-w-0 flex-col gap-4", (gallery || outlined) && "rounded-lg border p-4")}>
          <ImageSlot fields={item} name="image_ref" frame={gallery ? "split" : "media"} />
          {outlined && <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "eyebrow")} /></p>}
          <Copy item={item} />
          {outlined && <Actions fields={item} className="mt-auto" />}
          <More item={item} outlined={outlined} label={outlined || gallery ? "Learn more" : "Read more"} />
        </article>
      ))}
    </div>
  );
}

const ImageCards: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <Pictures fields={fields} columns={three} />
  </div>
);

const ImageButtons: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <Pictures fields={fields} columns={grid} outlined />
  </div>
);

const ImageColumns: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <Pictures fields={fields} columns={grid} />
  </div>
);

const Gallery: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <Pictures fields={fields} columns={grid} gallery />
  </div>
);

function Tiles({ fields, columns, tile, compact }: { fields: Fields; columns: string; tile: string; compact?: boolean }) {
  const linkClass = cn(
    "flex min-w-0 flex-1 items-center justify-between gap-2",
    compact ? "min-h-12 self-stretch rounded-lg px-3 py-2.5 text-sm font-medium" : "py-4",
  );
  return (
    <div className={columns}>
      {records(fields, "items").map((item, index) => (
        <div key={index} className={cn("flex min-w-0 items-center", !compact && "gap-3", tile)}>
          {item.image_ref != null && <Thumbnail item={item} className={compact ? "my-2 ml-3" : undefined} />}
          <div className="min-w-0 flex-1">
            <PreviewLink url={linkOf(item.link_ref)?.url}
              className={cn(linkClass, "hover:underline focus-visible:outline-2 focus-visible:outline-ring", compact && "hover:bg-muted/50")}
              fallback={<span className={linkClass}><Field source={fieldOf(item, "label")} /></span>}>
              <Field source={fieldOf(item, "label")} />
              <ArrowUpRight aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
            </PreviewLink>
            <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
          </div>
        </div>
      ))}
    </div>
  );
}

const LinkTiles: Layout = ({ fields, first }) => {
  const { body, ...heading } = fields;
  return (
    <div className="space-y-6">
      <Intro fields={heading} first={first} />
      <Tiles fields={fields} columns={cn(four, "gap-3")} tile="rounded-lg border" compact />
      {typeof body === "string" && <Markdown text={body} fieldPath={fieldOf(fields, "body").path} />}
      <Actions fields={fields} />
    </div>
  );
};

const Directory: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <Tiles fields={fields} columns={cn(grid, "gap-y-0")} tile="border-b py-2" />
    <Actions fields={fields} />
  </div>
);

const DarkTiles: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4 empty:hidden">
      <Intro fields={fields} first={first} />
      <ViewAll fields={fields} />
    </div>
    <div className={three}>
      {records(fields, "items").map((item, index) => (
        <article key={index} className="min-h-48 overflow-hidden rounded-lg bg-foreground text-background">
          <Overlay fields={item} name="image_ref" scrim short>
            <div className="space-y-2 p-4">
              <p className="text-sm uppercase empty:hidden"><Field source={fieldOf(item, "category")} /></p>
              <h3 className="font-medium">
                <PreviewLink url={linkOf(item.link_ref)?.url} className="hover:underline">
                  <Field source={fieldOf(item, "label")} />
                </PreviewLink>
              </h3>
              <p className="text-sm empty:hidden"><Field source={fieldOf(item, "description")} /></p>
            </div>
          </Overlay>
        </article>
      ))}
    </div>
    <Actions fields={fields} center />
  </div>
);

function Products({ fields, columns }: { fields: Fields; columns: string }) {
  const exporting = useContext(ArchitectureExportMode);
  const [selection, setSelection] = useState("");
  const tabs = Array.isArray(fields.filter_tabs) ? fields.filter_tabs : [];
  const items = records(fields, "items");
  const active = !exporting && tabs.includes(selection) ? selection : "";
  const matches = (item: Fields) => textOf(item, "category").trim().toLowerCase() === active.trim().toLowerCase();
  const filtering = Boolean(active.trim() && !/^all(?: products)?$/i.test(active.trim()));
  return (
    <>
      <div className="flex flex-wrap gap-2 empty:hidden">
        {tabs.map((text, index) => {
          if (typeof text !== "string" || !text.trim()) return null;
          const label = <Field source={{ path: `fields.filter_tabs.${index}`, text }} />;
          return exporting ? <span key={index} className="rounded-lg border px-4 py-2">{label}</span> : (
            <button key={index} type="button" aria-pressed={active === text} onClick={() => setSelection(active === text ? "" : text)}
              className="cursor-pointer rounded-lg border px-4 py-2 hover:bg-muted aria-pressed:bg-foreground aria-pressed:text-background">
              {label}
            </button>
          );
        })}
      </div>
      {filtering && !items.some(matches) && <p role="status" className="text-sm text-muted-foreground">No products in this category.</p>}
      <div className={columns}>
        {items.map((item, index) => (
          <article key={index} hidden={filtering && !matches(item)} className="min-w-0 space-y-3">
            <ImageSlot fields={item} name="image_ref" frame="split" />
            <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "category")} /></p>
            <div className="flex flex-wrap justify-between gap-2 font-medium">
              <h3 className="text-lg empty:hidden">
                <PreviewLink url={linkOf(item.link_ref)?.url} className="hover:underline">
                  <Field source={fieldOf(item, "name")} />
                </PreviewLink>
              </h3>
              <Field source={fieldOf(item, "price")} />
            </div>
            <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
          </article>
        ))}
      </div>
    </>
  );
}

const ProductCards: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <Products fields={fields} columns={four} />
    <Actions fields={fields} center />
  </div>
);

const FilterProducts: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <Products fields={fields} columns={three} />
    <Actions fields={fields} center />
  </div>
);

const Scrolling: Layout = ({ fields, first }) => {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [stops, setStops] = useState<number[]>([]);
  const items = records(fields, "items");
  useEffect(() => {
    const row = track.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const end = Math.max(0, row.scrollWidth - row.clientWidth);
      const offsets = Array.from(row.children, (child) => (child as HTMLElement).offsetLeft);
      setStops([...offsets.filter(offset => offset < end), end]);
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [items.length]);
  const go = (index: number) => track.current?.scrollTo({ left: stops[index] });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 empty:hidden">
        <Intro fields={fields} first={first} />
        <ViewAll fields={fields} />
      </div>
      <div ref={track} tabIndex={stops.length > 1 ? 0 : undefined} aria-label="Scrollable cards" role="region"
        className="relative flex min-w-0 snap-x snap-mandatory gap-6 overflow-x-auto pb-2 empty:hidden"
        onScroll={event => {
          const left = event.currentTarget.scrollLeft;
          setCurrent(stops.reduce((best, stop, index) => Math.abs(stop - left) < Math.abs(stops[best] - left) ? index : best, 0));
        }}>
        {items.map((item, index) => (
          <article key={index} className="w-68 max-w-4/5 shrink-0 snap-start space-y-3">
            <ImageSlot fields={item} name="image_ref" frame="media" />
            <p className="text-sm text-muted-foreground empty:hidden">
              <FieldList sources={[fieldOf(item, "category"), fieldOf(item, "meta")]} />
            </p>
            <Copy item={item} />
            <More item={item} />
          </article>
        ))}
      </div>
      {stops.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-1">
          <button type="button" aria-label="Previous card" disabled={!current} onClick={() => go(current - 1)}
            className="rounded-lg border p-2 hover:bg-muted disabled:opacity-40"><ArrowLeft className="size-4" /></button>
          {stops.map((stop, index) => (
            <button key={stop} type="button" aria-label={`Scroll to position ${index + 1}`} aria-current={current === index}
              className="group p-2" onClick={() => go(index)}>
              <span className={cn("block size-2 rounded-full", current === index ? "bg-foreground" : "bg-border group-hover:bg-muted-foreground")} />
            </button>
          ))}
          <button type="button" aria-label="Next card" disabled={current >= stops.length - 1} onClick={() => go(current + 1)}
            className="rounded-lg border p-2 hover:bg-muted disabled:opacity-40"><ArrowRight className="size-4" /></button>
        </div>
      )}
    </div>
  );
};

export default {
  "grid.cards": Cards,
  "grid.features_5_text_cards_row": FiveCards,
  "grid.features_8_text_cards_view_all": EightCards,
  "grid.feature_rows": FeatureRows,
  "grid.portfolio_project_rows_image_left": ProjectsLeft,
  "grid.portfolio_project_rows_image_right": ProjectsRight,
  "grid.icon_cards": IconCards,
  "grid.features_image_left_6_icon_items": SixIcons,
  "grid.features_split_heading_2_icon_features": SplitIcons,
  "grid.features_text_left_2x2_icon_features": TextIcons,
  "grid.image_cards": ImageCards,
  "grid.features_2_image_cards_with_buttons": ImageButtons,
  "grid.features_2_image_columns_no_heading": ImageColumns,
  "grid.gallery_2_column_image_cards": Gallery,
  "grid.link_tiles": LinkTiles,
  "grid.directory_2_column_linked_item_list": Directory,
  "grid.features_6_dark_tiles_view_all": DarkTiles,
  "grid.product_cards": ProductCards,
  "grid.features_filter_tabs_6_product_cards": FilterProducts,
  "grid.scrolling": Scrolling,
} satisfies Record<string, Layout>;
