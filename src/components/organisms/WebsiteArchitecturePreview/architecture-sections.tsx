"use client";

import {
  createContext, useCallback, useContext, useMemo, useState, type ComponentProps, type KeyboardEvent, type ReactNode,
} from "react";
import { ImagePlus } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ArchitectureExportMode,
  ArchitectureFieldTagContext,
  ArchitectureSectionImageSlots,
  ArchitectureSectionInstance,
  CtaView,
  Field,
  FieldList,
  ImageSlot,
  LinkView,
  Markdown,
  PreviewLink,
  boolOf,
  ctaIn,
  fieldOf,
  linkOf,
  numberOf,
  records,
  textOf,
  type AssetFrame,
  type FieldSource,
} from "./architecture-section-fields";
import { useArchitectureImages } from "./images/architecture-images-context";
import type { ArchitectureAssemblySection, ArchitectureSectionFields } from "@/types/website-architecture-content-types";

type Section = ArchitectureAssemblySection;
type Fields = ArchitectureSectionFields;
type Cta = ReturnType<typeof ctaIn>;
type LayoutProps = { section: Section; mode: string };

const MainHeading = createContext<string | null>(null);

/*
  Mirrors the published site's sections (@massic/sections: the catalog's layouts and its default theme), so the
  preview looks like the page Massic publishes. Classes are stock Tailwind, because "Copy HTML" pastes this markup
  into sites that only have a stock build. Container queries follow the preview's width: `@xl` is where the site
  shows two columns, `@2xl` its desktop type and splits, `@3xl`/`@4xl` its three and four columns.
*/
const TYPE = {
  h1: "text-4xl @lg:text-5xl",
  h2: "text-2xl @sm:text-3xl @2xl:text-4xl",
  h3: "text-xl",
  item: "text-lg leading-snug",
  stat: "text-2xl @sm:text-3xl @2xl:text-4xl tabular-nums",
};
const HEADING = "font-semibold leading-tight text-balance text-foreground";
const MUTED = "text-muted-foreground";
// Running text stops at a reading measure, as on the site; cards and grid cells fill their column.
const MEASURE = "max-w-prose";
const PROSE = "space-y-3 leading-relaxed [&_p]:max-w-prose [&_li]:max-w-prose [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:leading-tight [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:leading-tight [&_h4]:text-lg [&_h4]:font-semibold [&_blockquote]:border-l-4 [&_blockquote]:border-l-primary [&_a]:text-primary";
const CARD = "flex h-full min-w-0 flex-col gap-4 rounded-lg border border-border bg-background p-6";
const NOTE = "rounded-lg border border-border border-l-4 border-l-primary bg-muted p-6";
const STACK = "flex min-w-0 flex-col gap-4";
const GRID = "grid min-w-0 grid-cols-1 gap-6";
const SCROLL = "flex min-w-0 snap-x snap-mandatory gap-6 overflow-x-auto pb-2";
const SCROLL_ITEM = "w-68 max-w-4/5 shrink-0 snap-start";
const SPLIT = "grid min-w-0 grid-cols-1 items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12";
// Each half is a container, so a heading in it scales with the column, not the page.
const SPLIT_COLUMN = "@container min-w-0";
const CHIP = "inline-flex cursor-pointer items-center justify-center rounded-lg border px-5 py-3 text-base leading-tight font-semibold";
const FIELD = "min-w-0 rounded-lg border border-border bg-background px-3 py-2.5";

function headingOf(section: Section) {
  return section.registry_id === "pricing.featured"
    ? fieldOf(section.fields, "heading", "name")
    : fieldOf(section.fields, "heading");
}

function sectionHeading(section: Section) {
  return headingOf(section).text;
}

/** A section with no heading of its own reads as the end of the one above it. */
export function sectionHasHeading(section: Section) {
  if (sectionHeading(section)) return true;
  return ["text.rich", "text.editorial_wide"].includes(section.registry_id) && /^##\s/m.test(textOf(section.fields, "body"));
}

function columns(section: Section, fallback = 3) {
  const count = section.config?.columns ?? fallback;
  if (count === 4) return "@xl:grid-cols-2 @4xl:grid-cols-4";
  if (count === 2) return "@xl:grid-cols-2";
  return "@xl:grid-cols-2 @3xl:grid-cols-3";
}

function Title({ source, level = 2 }: { source: FieldSource; level?: 2 | 3 }) {
  const main = useContext(MainHeading);
  const text = source.text;
  if (!text.trim()) return null;
  if (level === 3) return <h3 className={cn(TYPE.h3, HEADING)}><Field source={source} /></h3>;
  const Tag = main === text.trim() ? "h1" : "h2";
  return <Tag className={cn(Tag === "h1" ? TYPE.h1 : TYPE.h2, HEADING)}><Field source={source} /></Tag>;
}

function ItemTitle({ children }: { children: ReactNode }) {
  return <h3 className={cn(TYPE.item, HEADING)}>{children}</h3>;
}

function Prose({ source }: { source: FieldSource }) {
  return <Markdown text={source.text} fieldPath={source.path} className={PROSE} />;
}

function Actions({ ctas, pinned = false }: { ctas: Cta[]; pinned?: boolean }) {
  const valid = ctas.filter((cta) => cta?.text.trim());
  if (!valid.length) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-3", pinned && "mt-auto pt-2")}>
      {valid.map((cta, index) => <CtaView key={index} cta={cta} secondary={index > 0} />)}
    </div>
  );
}

function TextLink({ cta }: { cta: Cta }) {
  if (!cta?.text.trim()) return null;
  return (
    <PreviewLink url={cta.url} className="text-primary underline underline-offset-4">
      {cta.source ? <Field source={cta.source} /> : cta.text}
    </PreviewLink>
  );
}

function Checklist({ items, minus = false }: { items: FieldSource[]; minus?: boolean }) {
  return (
    <ul className="grid min-w-0 gap-4">
      {items.map((item, index) => (
        <li key={index} className={cn(MEASURE, "relative pl-6")}>
          <span aria-hidden className="absolute left-0 text-primary">{minus ? "−" : "✓"}</span>
          <Field source={item} />
        </li>
      ))}
    </ul>
  );
}

function Chip({ active, className, ...props }: ComponentProps<"button"> & { active: boolean }) {
  return (
    <button
      type="button"
      className={cn(CHIP, active ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-transparent text-foreground", className)}
      {...props}
    />
  );
}

/** Heading block, then the section's content. `intro` shows the description under the heading. */
function Panel({ section, intro = false, lede, children }: { section: Section; intro?: boolean; lede?: FieldSource; children?: ReactNode }) {
  const heading = headingOf(section);
  const description = intro ? fieldOf(section.fields, "description") : null;
  return (
    <div className="flex min-w-0 flex-col gap-7 @2xl:gap-10">
      {(heading.text || description?.text || lede?.text) && (
        <div className="grid min-w-0 gap-3">
          <Title source={heading} />
          {lede?.text && <p className={cn(MEASURE, "text-lg @2xl:text-xl")}><Field source={lede} /></p>}
          {description?.text && <p className={cn(MEASURE, MUTED)}><Field source={description} /></p>}
        </div>
      )}
      {children}
    </div>
  );
}

function ItemCard({ item, frame, row = false, emphasis = false }: { item: Fields; frame: AssetFrame; row?: boolean; emphasis?: boolean }) {
  const title = fieldOf(item, "title", "name", "label");
  const picture = item.image_ref ?? item.photo_ref;
  const description = fieldOf(item, "description", "biography");
  const role = fieldOf(item, "role");
  const address = fieldOf(item, "address");
  const detail = fieldOf(item, "detail");
  return (
    <article className={cn(CARD, row && picture && "@xl:grid @xl:grid-cols-2 @xl:items-center", emphasis && "bg-muted")}>
      <ImageSlot fields={item} names={["image_ref", "photo_ref"]} frame={frame} />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {textOf(item, "icon") && <span aria-hidden className="text-xl text-primary">{textOf(item, "icon")}</span>}
        {title.text && <ItemTitle><LinkView link={linkOf(item.link_ref ?? item.map_ref)}><Field source={title} /></LinkView></ItemTitle>}
        {role.text && <p className={MUTED}><Field source={role} /></p>}
        {address.text && <p className="whitespace-pre-line"><Field source={address} /></p>}
        {detail.text && <p><Field source={detail} /></p>}
        <Prose source={description} />
        <Actions ctas={[ctaIn(item, "cta_ref")]} pinned />
      </div>
    </article>
  );
}

function Hero({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const media = fields.media_ref ?? fields.image_ref;
  const mediaNames = ["media_ref", "image_ref"] as const;
  const meta = [fieldOf(fields, "author"), fieldOf(fields, "date")];
  const copy = (
    <Panel section={section} lede={fieldOf(fields, "summary", "description")}>
      {meta.some((item) => item.text) && <p className={MUTED}><FieldList sources={meta} /></p>}
      <Actions ctas={[ctaIn(fields, "primary_cta", "cta_ref"), ctaIn(fields, "secondary_cta")]} />
    </Panel>
  );
  if (mode === "overlay") {
    return (
      <div className="grid min-w-0 items-end overflow-hidden rounded-lg">
        <div className="col-start-1 row-start-1 min-w-0"><ImageSlot fields={fields} names={mediaNames} frame="cover" /></div>
        <div className="z-10 col-start-1 row-start-1 min-w-0 bg-black/70 p-10 text-white [&_h1]:text-white [&_h2]:text-white [&_p]:text-white">
          {copy}
        </div>
      </div>
    );
  }
  if (mode === "split" && media) {
    return (
      <div className={SPLIT}>
        <div className={cn(SPLIT_COLUMN, section.config?.image_position === "right" && "@2xl:order-last")}>
          <ImageSlot fields={fields} names={mediaNames} frame="split" />
        </div>
        <div className={SPLIT_COLUMN}>{copy}</div>
      </div>
    );
  }
  const after = mode === "showcase" || mode === "editorial";
  return (
    <div className={STACK}>
      {!after && <ImageSlot fields={fields} names={mediaNames} />}
      {copy}
      {after && <ImageSlot fields={fields} names={mediaNames} />}
    </div>
  );
}

function ProseLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  if (mode === "columns" || mode === "split") {
    return (
      <Panel section={section}>
        <div className={cn(GRID, "@xl:grid-cols-2")}>
          {(["left", "right"] as const).map((side) => (
            <div key={side} className={STACK}>
              <Title level={3} source={fieldOf(fields, `${side}_heading`)} />
              <Prose source={fieldOf(fields, side)} />
            </div>
          ))}
        </div>
      </Panel>
    );
  }
  const body = fieldOf(fields, "statement", "body");
  return (
    <Panel section={section}>
      {mode === "highlight" ? <blockquote className={NOTE}><Prose source={body} /></blockquote> : <Prose source={body} />}
    </Panel>
  );
}

function SplitLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const position = mode === "list" ? "list_position" : mode === "video" ? "video_position" : "image_position";
  return (
    <div className={SPLIT}>
      <div className={cn(SPLIT_COLUMN, section.config?.[position] === "right" && "@2xl:order-last")}>
        {mode === "list" ? <Checklist items={records(fields, "items").map((item) => fieldOf(item, "text"))} />
          : mode === "video" ? <ImageSlot video always fields={fields} names={["video_ref"]} />
            : <ImageSlot always fields={fields} names={["image_ref"]} frame="split" />}
      </div>
      <div className={SPLIT_COLUMN}>
        <Panel section={section} intro>
          <Actions ctas={[ctaIn(fields, "cta_ref")]} />
        </Panel>
      </div>
    </div>
  );
}

function CardsLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const exporting = useContext(ArchitectureExportMode);
  const [selected, setSelected] = useState<string | null>(null);
  const items = section.registry_id === "people.featured" ? [fields] : records(fields, "items");
  const categories = [...new Set(items.map((item) => textOf(item, "category")).filter(Boolean))];
  const filtering = mode === "filter" && !exporting && categories.length > 0;
  const shown = filtering && selected !== null ? items.filter((item) => textOf(item, "category") === selected) : items;
  const people = section.registry_id.startsWith("people.");
  return (
    <Panel section={section} intro>
      <div className={STACK}>
        {filtering && (
          <div className="flex flex-wrap items-center gap-3">
            {[null, ...categories].map((category) => (
              <Chip key={category ?? ""} active={category === selected} aria-pressed={category === selected} onClick={() => setSelected(category)}>
                {category ?? "All categories"}
              </Chip>
            ))}
          </div>
        )}
        <div className={mode === "scroll" ? SCROLL : cn(GRID, mode !== "rows" && columns(section))}>
          {shown.map((item, index) => {
            const span = mode === "bento" && boolOf(item, "emphasis");
            return (
              <div key={index} className={cn("min-w-0", mode === "scroll" && SCROLL_ITEM, span && "@xl:col-span-2")}>
                {mode === "links" ? (
                  <article className={CARD}><LinkView link={linkOf(item.link_ref)}><Field source={fieldOf(item, "title")} /></LinkView></article>
                ) : (
                  <ItemCard item={item} row={mode === "rows"} emphasis={boolOf(item, "emphasis")}
                    frame={people ? "portrait" : span ? "wide" : "media"} />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <Actions ctas={[ctaIn(fields, "cta_ref")]} />
    </Panel>
  );
}

function ListLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const items = records(fields, "items");
  if (mode === "check") {
    return (
      <Panel section={section} intro>
        <Checklist items={items.map((item) => fieldOf(item, "text"))} />
        <Actions ctas={[ctaIn(fields, "cta_ref")]} />
      </Panel>
    );
  }
  const numbered = ["number", "timeline", "horizontal", "illustrated"].includes(mode);
  const Tag = numbered ? "ol" : "ul";
  return (
    <Panel section={section} intro>
      <Tag className={cn(
        "grid min-w-0 gap-6",
        numbered && "list-decimal pl-6 marker:font-semibold marker:text-primary",
        mode === "detail" && "gap-x-9 gap-y-0 @2xl:grid-cols-2",
        mode === "horizontal" && (items.length > 3 ? "@xl:grid-cols-2 @4xl:grid-cols-4" : "@xl:grid-cols-2 @3xl:grid-cols-3"),
        mode === "timeline" && "ml-1 border-l border-border py-3",
        mode === "illustrated" && "@xl:grid-cols-2 @3xl:grid-cols-3",
      )}>
        {items.map((item, index) => {
          const title = fieldOf(item, "title", "name");
          const detail = fieldOf(item, "text", "detail");
          const when = fieldOf(item, "when");
          return (
            <li key={index} className={cn("min-w-0", numbered ? "list-item space-y-2 pl-1" : "grid gap-2", mode === "detail" && "border-t border-border py-5")}>
              <ImageSlot fields={item} names={["image_ref"]} />
              {when.text && <span className={cn("block", MUTED)}><Field source={when} /></span>}
              {title.text && <ItemTitle><Field source={title} /></ItemTitle>}
              {detail.text && <p><Field source={detail} /></p>}
              <Prose source={fieldOf(item, "description")} />
            </li>
          );
        })}
      </Tag>
      <Actions ctas={[ctaIn(fields, "cta_ref")]} />
    </Panel>
  );
}

function TableLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const columnRecords = records(fields, "columns");
  const columnsOf = columnRecords.length ? columnRecords : records(fields, "packages");
  const rows = records(fields, "rows").map((row) => ({
    label: fieldOf(row, "label"),
    value: numberOf(row, "value"),
    cells: records(row, "cells"),
  }));
  // Massic often repeats the row label as the first cell, under its own column heading.
  const labelInCells = mode !== "specifications" && rows.length > 0 &&
    rows.every((row) => row.cells.length === columnsOf.length && row.cells[0] && textOf(row.cells[0], "text") === row.label.text);
  const cell = "border-b border-border px-3.5 py-2.5 text-left align-top";
  const head = cn(cell, "font-semibold text-foreground");
  return (
    <Panel section={section}>
      <div role="region" aria-label={textOf(fields, "heading") || "Data table"} tabIndex={0} className="min-w-0 overflow-x-auto">
        <table className="w-full border-collapse">
          <thead className="bg-muted">
            {mode === "specifications" ? (
              <tr><th scope="col" className={head}>Specification</th><th scope="col" className={head}>Value</th></tr>
            ) : (
              <tr>
                {!labelInCells && <td className={cell} />}
                {columnsOf.map((column, index) => {
                  const price = fieldOf(column, "price");
                  return (
                    <th key={index} scope="col" className={head}>
                      <Field source={fieldOf(column, "label", "name")} />
                      {price.text && <span className="block font-normal"><Field source={price} /></span>}
                    </th>
                  );
                })}
              </tr>
            )}
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <th scope="row" className={head}><Field source={row.label} /></th>
                {mode === "specifications" ? <td className={cell}>{row.value}</td>
                  : (labelInCells ? row.cells.slice(1) : row.cells).map((entry, cellIndex) => (
                    <td key={cellIndex} className={cell}><Field source={fieldOf(entry, "text")} /></td>
                  ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

const PAIRS: Record<string, readonly (readonly [string, string])[]> = {
  included: [["Included", "included"], ["Excluded", "excluded"]],
  pros: [["Pros", "pros"], ["Cons", "cons"]],
  media: [["Before", "before_ref"], ["After", "after_ref"]],
  text: [["Before", "before"], ["After", "after"]],
};

function PairedLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const caption = fieldOf(fields, "caption");
  return (
    <Panel section={section}>
      <div className={cn(GRID, "@xl:grid-cols-2")}>
        {(PAIRS[mode] ?? []).map(([label, field]) => (
          <div key={field} className={CARD}>
            <ItemTitle>{label}</ItemTitle>
            {mode === "included" || mode === "pros" ? (
              <Checklist minus={field === "excluded" || field === "cons"} items={records(fields, field).map((item) => fieldOf(item, "text"))} />
            ) : mode === "media" ? (
              <ImageSlot always fields={fields} names={[field]} frame="media" />
            ) : (
              <Prose source={fieldOf(fields, field)} />
            )}
          </div>
        ))}
      </div>
      {caption.text && <p className={MUTED}><Field source={caption} /></p>}
    </Panel>
  );
}

function MetricsLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const caption = fieldOf(fields, "caption");
  if (mode === "result") {
    const detail = fieldOf(fields, "detail");
    return (
      <Panel section={section}>
        <div className={cn(NOTE, STACK)}>
          <p className={cn(TYPE.stat, HEADING)}><Field source={fieldOf(fields, "result")} /></p>
          {detail.text && <p><Field source={detail} /></p>}
        </div>
      </Panel>
    );
  }
  const values = records(fields, mode === "chart" ? "points" : "items");
  if (mode === "kpi") {
    return (
      <Panel section={section}>
        <dl className={cn(GRID, values.length > 3 ? "@xl:grid-cols-2 @4xl:grid-cols-4" : "@xl:grid-cols-2 @3xl:grid-cols-3")}>
          {values.map((item, index) => (
            <div key={index} className={cn(CARD, "flex-col-reverse justify-end text-center")}>
              <dt><Field source={fieldOf(item, "label")} /></dt>
              <dd className={cn(TYPE.stat, HEADING)}>{numberOf(item, "value")}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    );
  }
  const max = Math.max(1, ...values.map((point) => Math.abs(Number(numberOf(point, "value"))) || 0));
  return (
    <Panel section={section}>
      <figure className={STACK}>
        <ul aria-label="Chart data" className="grid min-w-0 gap-6">
          {values.map((point, index) => {
            const value = Math.abs(Number(numberOf(point, "value"))) || 0;
            return (
              <li key={index} className="grid gap-2">
                <div className="flex justify-between gap-4">
                  <span className="min-w-0"><Field source={fieldOf(point, "label")} /></span>
                  <span>{numberOf(point, "value")}</span>
                </div>
                <span aria-hidden className="block h-2 w-full overflow-hidden rounded-full bg-muted">
                  <span className="block h-2 rounded-full bg-primary" style={{ width: `${(value / max) * 100}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
        {caption.text && <figcaption className={MUTED}><Field source={caption} /></figcaption>}
      </figure>
    </Panel>
  );
}

function TestimonialsLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  if (mode === "case") {
    const attribution = fieldOf(fields, "attribution");
    return (
      <Panel section={section}>
        <div className={CARD}>
          {([["Problem", "problem"], ["Solution", "solution"], ["Result", "result"]] as const).map(([label, field]) => (
            <div key={field} className={STACK}>
              <ItemTitle>{label}</ItemTitle>
              <Prose source={fieldOf(fields, field)} />
            </div>
          ))}
          {attribution.text && <p className={MUTED}><Field source={attribution} /></p>}
        </div>
      </Panel>
    );
  }
  const quotes = mode === "featured" ? [fields] : records(fields, "items");
  return (
    <Panel section={section}>
      <div className={mode === "featured" ? STACK : mode === "scroll" ? SCROLL : cn(GRID, "@xl:grid-cols-2")}>
        {quotes.map((item, index) => {
          const by = [fieldOf(item, "attribution"), fieldOf(item, "role")];
          return (
            <figure key={index} className={cn(CARD, mode === "featured" && "text-lg @2xl:text-xl", mode === "scroll" && SCROLL_ITEM)}>
              <blockquote>“<Field source={fieldOf(item, "quote")} />”</blockquote>
              {by.some((part) => part.text) && <figcaption className={MUTED}><FieldList sources={by} /></figcaption>}
            </figure>
          );
        })}
      </div>
    </Panel>
  );
}

function PricingLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const items = mode === "featured" ? [fields] : records(fields, "items");
  return (
    <Panel section={section}>
      <div className={cn(GRID, mode !== "list" && mode !== "featured" && "@xl:grid-cols-2")}>
        {items.map((item, index) => {
          const inclusions = records(item, "inclusions");
          const points = inclusions.length ? inclusions : records(item, "points");
          const description = fieldOf(item, "description", "detail");
          const price = fieldOf(item, "price");
          return (
            <article key={index} className={cn(
              CARD,
              (boolOf(item, "featured") || mode === "featured") && "bg-muted",
              mode === "list" && "@xl:flex-row @xl:flex-wrap @xl:items-baseline @xl:justify-between",
            )}>
              {mode !== "featured" && <ItemTitle><Field source={fieldOf(item, "name")} /></ItemTitle>}
              {price.text && <p className={cn(TYPE.stat, HEADING)}><Field source={price} /></p>}
              {description.text && <p className={cn(mode === "list" && "@xl:basis-full")}><Field source={description} /></p>}
              {points.length > 0 && <Checklist items={points.map((point) => fieldOf(point, "text"))} />}
              <Actions ctas={[ctaIn(item, "cta_ref")]} pinned />
            </article>
          );
        })}
      </div>
    </Panel>
  );
}

function TabsBody({ section }: { section: Section }) {
  const items = records(section.fields, "items");
  const exporting = useContext(ArchitectureExportMode);
  const [active, setActive] = useState(0);
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (active + step + items.length) % items.length;
    setActive(next);
    event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  };
  return (
    <div className={STACK}>
      {!exporting && items.length > 0 && (
        <div role="tablist" aria-label={textOf(section.fields, "heading") || "Topics"} className="flex flex-wrap items-center gap-3" onKeyDown={move}>
          {items.map((item, index) => (
            <Chip key={index} role="tab" active={index === active} aria-selected={index === active}
              tabIndex={index === active ? 0 : -1} onClick={() => setActive(index)}>
              <Field source={fieldOf(item, "label")} />
            </Chip>
          ))}
        </div>
      )}
      {items.map((item, index) => (exporting || index === active) && (
        <div key={index} role={exporting ? undefined : "tabpanel"} className={CARD}>
          {exporting && <ItemTitle><Field source={fieldOf(item, "label")} /></ItemTitle>}
          <Prose source={fieldOf(item, "body")} />
        </div>
      ))}
    </div>
  );
}

function DisclosureLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  if (mode === "tabs") return <Panel section={section}><TabsBody section={section} /></Panel>;
  const items = mode === "expand"
    ? [{ question: fieldOf(fields, "summary"), answer: fieldOf(fields, "detail") }]
    : records(fields, "items").map((item) => ({ question: fieldOf(item, "question"), answer: fieldOf(item, "answer") }));
  return (
    <Panel section={section}>
      <div className="min-w-0">
        {items.map((item, index) => (
          <details key={index} className="border-t border-border py-4 last:border-b">
            <summary className="cursor-pointer font-semibold text-foreground"><Field source={item.question} /></summary>
            <div className="mt-2"><Prose source={item.answer} /></div>
          </details>
        ))}
      </div>
    </Panel>
  );
}

function GalleryLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const items = mode === "video" ? [fields] : records(fields, "items");
  return (
    <Panel section={section}>
      <div className={mode === "scroll" ? SCROLL : mode === "video" ? STACK : cn(GRID, columns(section))}>
        {items.map((item, index) => {
          const span = mode === "bento" && index === 0;
          const caption = fieldOf(item, "caption");
          return (
            <figure key={index} className={cn(STACK, mode === "scroll" && SCROLL_ITEM, span && "@xl:col-span-2")}>
              {mode === "video" || (item.video_ref && !item.image_ref) ? <ImageSlot video always fields={item} names={["video_ref"]} />
                : <ImageSlot always fields={item} names={["image_ref"]} frame={span ? "wide" : "media"} />}
              {caption.text && <figcaption className={MUTED}><Field source={caption} /></figcaption>}
            </figure>
          );
        })}
      </div>
    </Panel>
  );
}

function ContactLayout({ section, mode }: LayoutProps) {
  const fields = section.fields;
  const destination = linkOf(fields.embed_ref ?? fields.map_ref);
  let body: ReactNode = null;
  if (mode === "location" || mode === "map") {
    const details = ([["Address", "address"], ["Phone", "phone"], ["Hours", "hours"]] as const)
      .filter(([, field]) => textOf(fields, field));
    body = (
      <div className={STACK}>
        {details.length > 0 && (
          <dl className="grid min-w-0 gap-6 @xl:grid-cols-2 @3xl:grid-cols-3">
            {details.map(([label, field]) => (
              <div key={field} className="grid content-start gap-1">
                <dt className={cn(TYPE.item, HEADING)}>{label}</dt>
                <dd className="whitespace-pre-line"><Field source={fieldOf(fields, field)} /></dd>
              </div>
            ))}
          </dl>
        )}
        <Prose source={fieldOf(fields, "directions")} />
        {destination?.url && <TextLink cta={{ text: "Open map", url: destination.url }} />}
      </div>
    );
  } else if (mode === "cta") {
    body = <Actions ctas={[ctaIn(fields, "cta_ref")]} />;
  } else if (mode === "booking") {
    body = destination?.url ? <Actions ctas={[{ text: "Open booking", url: destination.url }]} /> : <p className={MUTED}>Booking link needed</p>;
  } else if (mode === "form") {
    const submit = fieldOf(fields, "submit_label");
    body = (
      <div className="grid min-w-0 gap-3">
        <input className={FIELD} aria-label="Name" placeholder="Name" disabled />
        <input className={FIELD} aria-label="Email" placeholder="Email" disabled />
        <div><CtaView cta={submit.text ? { text: submit.text, url: "", source: submit } : { text: "Send", url: "" }} /></div>
      </div>
    );
  } else if (mode === "categories") {
    body = (
      <div className={cn(GRID, "@xl:grid-cols-2")}>
        {records(fields, "categories").map((category, index) => (
          <div key={index} className={CARD}>
            <ItemTitle><Field source={fieldOf(category, "name")} /></ItemTitle>
            <ul className="grid gap-6">
              {records(category, "links").map((item, linkIndex) => (
                <li key={linkIndex}><LinkView link={linkOf(item.link_ref)}><Field source={fieldOf(item, "title")} /></LinkView></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  } else if (mode === "options") {
    body = (
      <div className={cn(GRID, "@xl:grid-cols-2")}>
        {records(fields, "items").map((item, index) => {
          const detail = fieldOf(item, "detail");
          return (
            <div key={index} className={CARD}>
              <ItemTitle><Field source={fieldOf(item, "label")} /></ItemTitle>
              {detail.text && <p><Field source={detail} /></p>}
              <TextLink cta={ctaIn(item, "cta_ref")} />
            </div>
          );
        })}
      </div>
    );
  }
  const panel = <Panel section={section} intro>{body}</Panel>;
  return mode === "cta" ? <div className="rounded-lg border border-border bg-muted p-10">{panel}</div> : panel;
}

const LAYOUTS = {
  hero: Hero,
  prose: ProseLayout,
  split: SplitLayout,
  cards: CardsLayout,
  list: ListLayout,
  table: TableLayout,
  paired: PairedLayout,
  metrics: MetricsLayout,
  testimonials: TestimonialsLayout,
  pricing: PricingLayout,
  disclosure: DisclosureLayout,
  gallery: GalleryLayout,
  contact: ContactLayout,
} satisfies Record<string, (props: LayoutProps) => ReactNode>;

// Layout and mode for each Infer section, as the @massic/sections catalog renders it on the published site.
const SECTIONS: Record<string, readonly [keyof typeof LAYOUTS, string]> = {
  "hero.centered": ["hero", "centered"],
  "hero.split": ["hero", "split"],
  "header.compact": ["hero", "compact"],
  "header.editorial": ["hero", "editorial"],
  "hero.full_media": ["hero", "overlay"],
  "hero.minimal": ["hero", "minimal"],
  "hero.media_showcase": ["hero", "showcase"],
  "text.rich": ["prose", "rich"],
  "text.highlight": ["prose", "highlight"],
  "text.two_column": ["prose", "columns"],
  "text.editorial_wide": ["prose", "wide"],
  "split.text_text": ["prose", "split"],
  "split.image_text": ["split", "image"],
  "split.video_text": ["split", "video"],
  "split.feature_list": ["split", "list"],
  "conversion.split_cta": ["split", "image"],
  "grid.cards": ["cards", "grid"],
  "grid.image_cards": ["cards", "grid"],
  "grid.icon_cards": ["cards", "grid"],
  "navigation.related_cards": ["cards", "grid"],
  "navigation.featured_links": ["cards", "grid"],
  "location.cards": ["cards", "grid"],
  "people.profile_grid": ["cards", "grid"],
  "proof.credential_grid": ["cards", "grid"],
  "grid.scrolling": ["cards", "scroll"],
  "grid.feature_rows": ["cards", "rows"],
  "people.featured": ["cards", "rows"],
  "people.profile_list": ["cards", "rows"],
  "grid.link_tiles": ["cards", "links"],
  "bento.features": ["cards", "bento"],
  "navigation.filterable_grid": ["cards", "filter"],
  "list.checklist": ["list", "check"],
  "list.detailed": ["list", "detail"],
  "process.steps": ["list", "number"],
  "list.numbered": ["list", "number"],
  "process.vertical_timeline": ["list", "timeline"],
  "process.horizontal": ["list", "horizontal"],
  "process.illustrated": ["list", "illustrated"],
  "location.coverage": ["list", "coverage"],
  "data.comparison_table": ["table", "comparison"],
  "pricing.comparison": ["table", "pricing"],
  "data.specifications": ["table", "specifications"],
  "data.pros_cons": ["paired", "pros"],
  "list.included_excluded": ["paired", "included"],
  "proof.before_after": ["paired", "text"],
  "media.before_after": ["paired", "media"],
  "proof.kpi_strip": ["metrics", "kpi"],
  "proof.results_highlight": ["metrics", "result"],
  "data.chart": ["metrics", "chart"],
  "testimonial.featured": ["testimonials", "featured"],
  "testimonial.cards": ["testimonials", "cards"],
  "testimonial.carousel": ["testimonials", "scroll"],
  "testimonial.case_study": ["testimonials", "case"],
  "pricing.cards": ["pricing", "cards"],
  "pricing.simple_list": ["pricing", "list"],
  "pricing.featured": ["pricing", "featured"],
  "data.option_cards": ["pricing", "options"],
  "interaction.accordion": ["disclosure", "accordion"],
  "interaction.expandable": ["disclosure", "expand"],
  "interaction.tabs": ["disclosure", "tabs"],
  "media.gallery": ["gallery", "grid"],
  "media.carousel": ["gallery", "scroll"],
  "bento.media": ["gallery", "bento"],
  "media.video": ["gallery", "video"],
  "location.map_details": ["contact", "map"],
  "location.contact_details": ["contact", "location"],
  "conversion.cta_band": ["contact", "cta"],
  "conversion.lead_form": ["contact", "form"],
  "conversion.booking_embed": ["contact", "booking"],
  "navigation.category_list": ["contact", "categories"],
  "conversion.contact_options": ["contact", "options"],
};

// Sections the site sets at reading width instead of the full container.
const READING = new Set(["prose:rich", "testimonials:featured", "gallery:video", "disclosure:accordion", "disclosure:expand"]);

const SECTION_CHANGE_LABEL = { add: "New", move: "Moved" } as const;

export function hasSectionRenderer(section: Section) {
  return Object.hasOwn(SECTIONS, section.registry_id);
}

export function SectionBlock({
  section,
  title = null,
  subtle = false,
  joined = false,
  closesNext = false,
}: {
  section: Section;
  title?: string | null;
  /** Alternate band colour, as the site alternates section surfaces. */
  subtle?: boolean;
  /** No heading of its own: continues the section above without a new band. */
  joined?: boolean;
  /** The next section continues this one, so the gap between them is heading-to-content, not a section gap. */
  closesNext?: boolean;
}) {
  const exporting = useContext(ArchitectureExportMode);
  const tags = useContext(ArchitectureFieldTagContext);
  const images = useArchitectureImages();
  const [absentImages, setAbsentImages] = useState<ReadonlySet<string>>(() => new Set());
  const [revealed, setRevealed] = useState(false);
  const report = useCallback((path: string, absent: boolean) => {
    setAbsentImages((current) => {
      if (current.has(path) === absent) return current;
      const next = new Set(current);
      if (absent) next.add(path);
      else next.delete(path);
      return next;
    });
  }, []);
  const imageSlots = useMemo(
    () => ({ registryId: section.registry_id, revealed, report }),
    [report, revealed, section.registry_id],
  );
  const gutter = !exporting && "px-4 @2xl:px-8";
  if (!hasSectionRenderer(section)) {
    return <p className={cn("py-6 text-sm text-muted-foreground", gutter)}>This section is unavailable in the preview.</p>;
  }
  const [layout, mode] = SECTIONS[section.registry_id];
  const Layout = LAYOUTS[layout];
  const change = tags.enabled && !exporting ? tags.sections.get(section.instance_id) : undefined;
  const canAddImages = Boolean(images?.enabled && !exporting && (absentImages.size > 0 || revealed));
  return (
    <section
      data-registry-id={section.registry_id}
      data-instance-id={tags.enabled ? section.instance_id : undefined}
      data-section-change={change}
      className={cn(
        "min-w-0 py-10 leading-relaxed @2xl:py-16",
        gutter,
        subtle && !exporting && "bg-muted/40",
        joined && "pt-0",
        closesNext && "pb-7 @2xl:pb-10",
        (change || canAddImages) && "relative",
        canAddImages && "group/section",
        change && "shadow-[inset_3px_0_0_0_var(--color-amber-400,#fbbf24)]",
      )}
    >
      {change && (
        <span className="absolute top-3 left-4 rounded-sm bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900 @2xl:left-8">
          {SECTION_CHANGE_LABEL[change]}
        </span>
      )}
      {canAddImages && (
        <button
          type="button"
          data-architecture-image=""
          aria-pressed={revealed}
          onClick={() => setRevealed((value) => !value)}
          className={cn(
            "absolute top-3 right-4 z-20 inline-flex items-center gap-1.5 rounded-md border border-general-border bg-background px-2 py-1",
            "text-xs font-medium text-foreground shadow-xs transition-opacity hover:bg-general-secondary @2xl:right-8",
            "focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            revealed ? "opacity-100" : "opacity-0 group-hover/section:opacity-100",
          )}
        >
          <ImagePlus aria-hidden className="size-3" />
          {revealed ? "Hide image slots" : "Add image"}
        </button>
      )}
      <div className={cn("min-w-0", READING.has(`${layout}:${mode}`) && "max-w-3xl")}>
        <ArchitectureSectionInstance.Provider value={section.instance_id}>
          <ArchitectureSectionImageSlots.Provider value={imageSlots}>
            <MainHeading.Provider value={title}>
              <Layout section={section} mode={mode} />
            </MainHeading.Provider>
          </ArchitectureSectionImageSlots.Provider>
        </ArchitectureSectionInstance.Provider>
      </div>
    </section>
  );
}
