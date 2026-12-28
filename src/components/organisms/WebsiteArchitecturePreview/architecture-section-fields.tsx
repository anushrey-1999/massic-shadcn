"use client";

import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from "react";
import type { Element, ElementContent, Root } from "hast";
import { ImageOff, ImagePlus, Pencil } from "lucide-react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";
import {
  imageKindOf,
  imageSlotKey,
  isImageMissing,
  toAsset,
  type ArchitectureAsset,
} from "@/lib/website-architecture-images";
import type {
  ArchitectureSectionField,
  ArchitectureSectionFields,
} from "@/types/website-architecture-content-types";
import { useArchitectureImages } from "./images/architecture-images-context";

export const ArchitecturePreviewSite = createContext<string | undefined>(undefined);
export const ArchitectureExportMode = createContext(false);

export interface ArchitectureFieldTags {
  enabled: boolean;
  /** Changed field paths per section `instance_id`, from a saved version's `update` ops. */
  marked: ReadonlyMap<string, ReadonlySet<string>>;
  /** Sections a saved version added or moved. */
  sections: ReadonlyMap<string, "add" | "move">;
}

export const NO_FIELD_TAGS: ArchitectureFieldTags = { enabled: false, marked: new Map(), sections: new Map() };
/** On only in the live preview: tagged fields carry `data-field-path` so copydesk can map a text selection to its field. */
export const ArchitectureFieldTagContext = createContext<ArchitectureFieldTags>(NO_FIELD_TAGS);
export const ArchitectureSectionInstance = createContext<string | null>(null);

export const FIELD_CHANGE_CLASS = "rounded-sm bg-amber-100 [box-decoration-break:clone] transition-colors";

function record(value: ArchitectureSectionField | undefined): ArchitectureSectionFields | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}

// Paths match the server's version ops (`fields.items.0.title`), so a nested record remembers where it came from.
const fieldPaths = new WeakMap<object, string>();

function remember(value: ArchitectureSectionFields, path: string) {
  fieldPaths.set(value, path);
  return value;
}

export function pathOf(fields: ArchitectureSectionFields) {
  return fieldPaths.get(fields) ?? "fields";
}

export function objectOf(fields: ArchitectureSectionFields, key: string) {
  const item = record(fields[key]);
  return item ? remember(item, `${pathOf(fields)}.${key}`) : null;
}

export function textOf(fields: ArchitectureSectionFields, key: string) {
  const value = fields[key];
  return typeof value === "string" ? value : "";
}

export interface FieldSource {
  path: string;
  text: string;
}

/** The first of `names` with text, with the path of the field that supplied it. */
export function fieldOf(fields: ArchitectureSectionFields, ...names: string[]): FieldSource {
  const base = pathOf(fields);
  for (const name of names) {
    const text = textOf(fields, name);
    if (text) return { path: `${base}.${name}`, text };
  }
  return { path: `${base}.${names[0]}`, text: "" };
}

function useFieldTag(path: string | undefined) {
  const tags = useContext(ArchitectureFieldTagContext);
  const instance = useContext(ArchitectureSectionInstance);
  const slots = useContext(ArchitectureSectionImageSlots);
  if (!tags.enabled || !path) return null;
  // Event dates are authored copy. Only article and collection dates come from the site.
  if (/\.(breadcrumb|author_name|author_image_ref|read_time)(\.|$)/.test(path) ||
    (path.endsWith(".date") && !slots?.registryId.startsWith("event."))) return null;
  return { path, marked: instance !== null && tags.marked.get(instance)?.has(path) === true };
}

/** A string field, with its inline Markdown. Outside the live preview it carries no field tags. */
export function Field({ source, literal = false }: { source: FieldSource | null | undefined; literal?: boolean }) {
  const tag = useFieldTag(source?.path);
  if (!source?.text) return null;
  const content = literal ? source.text : <InlineText text={source.text} />;
  if (!tag) return content;
  return (
    <span
      data-field-path={tag.path}
      data-field-change={tag.marked ? "" : undefined}
      className={tag.marked ? FIELD_CHANGE_CLASS : undefined}
    >
      {content}
    </span>
  );
}

/** True under a rendered link, where an inline Markdown link would nest one anchor inside another. */
const InsideLink = createContext(false);

const INLINE_MARKDOWN_ELEMENTS = ["a", "br", "code", "em", "strong"];
const INLINE_MARKDOWN_ELEMENTS_IN_LINK = ["br", "code", "em", "strong"];
const INLINE_MARKDOWN_SYNTAX = /[*_`[\\<&]|\n/;
const INLINE_MARKDOWN_COMPONENTS: Components = {
  a: ({ href, children }) => <PreviewLink url={href} className="underline underline-offset-2">{children}</PreviewLink>,
};

/**
 * Short fields store inline Markdown only: bold, italic, code, links, and breaks. Other syntax keeps just its text,
 * matching how the lab and the published page read these fields.
 */
function InlineText({ text }: { text: string }) {
  const site = useContext(ArchitecturePreviewSite);
  const insideLink = useContext(InsideLink);
  if (!INLINE_MARKDOWN_SYNTAX.test(text)) return text;
  return (
    <ReactMarkdown
      allowedElements={insideLink ? INLINE_MARKDOWN_ELEMENTS_IN_LINK : INLINE_MARKDOWN_ELEMENTS}
      unwrapDisallowed
      skipHtml
      urlTransform={(url) => resolveUrl(url, site) ?? ""}
      components={INLINE_MARKDOWN_COMPONENTS}
    >
      {text}
    </ReactMarkdown>
  );
}

/** Fields joined with a separator, skipping empty ones. */
export function FieldList({ sources, separator = " · " }: { sources: FieldSource[]; separator?: string }) {
  const shown = sources.filter((source) => source.text);
  return shown.map((source, index) => (
    <Fragment key={source.path}>
      {index > 0 && separator}
      <Field source={source} />
    </Fragment>
  ));
}

export function boolOf(fields: ArchitectureSectionFields, key: string) {
  return fields[key] === true;
}

export function numberOf(fields: ArchitectureSectionFields, key: string) {
  const value = fields[key];
  return typeof value === "number" || typeof value === "string" ? String(value) : "";
}

export function records(fields: ArchitectureSectionFields, key: string) {
  const value = fields[key];
  if (!Array.isArray(value)) return [];
  const base = pathOf(fields);
  return value.flatMap((item, index) => {
    const entry = record(item);
    return entry ? [remember(entry, `${base}.${key}.${index}`)] : [];
  });
}

interface Cta {
  text: string;
  url: string;
  source?: FieldSource;
}

interface LinkRef {
  url: string;
}

export type Asset = ArchitectureAsset;

export function ctaOf(value: ArchitectureSectionField | undefined): Cta | null {
  const item = record(value);
  return item && typeof item.text === "string" ? { text: item.text, url: textOf(item, "url") } : null;
}

/** The CTA in the first of `names` that holds one, with the path of its text. */
export function ctaIn(fields: ArchitectureSectionFields, ...names: string[]): Cta | null {
  for (const name of names) {
    const cta = ctaOf(fields[name]);
    if (cta) return { ...cta, source: { path: `${pathOf(fields)}.${name}.text`, text: cta.text } };
  }
  return null;
}

export function linkOf(value: ArchitectureSectionField | undefined): LinkRef | null {
  const item = record(value);
  return item ? { url: textOf(item, "final_url") } : null;
}

export function assetOf(value: ArchitectureSectionField | undefined): Asset | null {
  const item = record(value);
  return item ? toAsset(item) : null;
}

function resolveUrl(value: string, site: string | undefined, media = false) {
  const url = value.trim();
  if (!url) return undefined;
  if (!media && url.startsWith("#")) return url;
  try {
    const parsed = new URL(url, site);
    const protocols = media ? ["https:", "http:"] : ["https:", "http:", "mailto:", "tel:"];
    if (protocols.includes(parsed.protocol) && !parsed.username && !parsed.password) {
      return parsed.href;
    }
  } catch {
    return undefined;
  }
}

/**
 * Frames match the published site's sections: every item in a row gets the same shape, whatever the upload's shape.
 * `wide` spans two grid columns at the same height; `portrait` is for people.
 */
export type AssetFrame = "media" | "split" | "portrait" | "wide" | "cover" | "thumbnail";

const FRAMES: Record<AssetFrame, string> = {
  media: "aspect-3/2",
  split: "aspect-4/3",
  portrait: "aspect-4/5",
  wide: "aspect-3/2 @xl:aspect-3/1",
  cover: "h-full min-h-88",
  thumbnail: "aspect-square",
};

// Logos, badges and icons are vector or small uploads: frames show them whole, never enlarged past their own size.
function isGraphic(url: string, image: HTMLImageElement) {
  const extension = new URL(url).pathname.split(".").pop()?.toLowerCase();
  const size = Math.max(image.naturalWidth, image.naturalHeight);
  return extension === "svg" || size < 640 || (extension === "png" && size <= 1200);
}

export function AssetView({
  asset,
  video = false,
  inline = false,
  frame,
}: {
  asset: Asset | null;
  video?: boolean;
  inline?: boolean;
  frame?: AssetFrame;
}) {
  const site = useContext(ArchitecturePreviewSite);
  const [failedUrl, setFailedUrl] = useState<string>();
  const [graphicUrl, setGraphicUrl] = useState<string>();
  const url = asset?.url ? resolveUrl(asset.url, site, true) : undefined;
  const exporting = useContext(ArchitectureExportMode);
  if (!asset?.url.trim() && (exporting || !asset?.alt.trim())) return null;
  const unavailable = !asset?.url.trim()
    ? `${video ? "Video" : "Image"} needed: ${asset?.alt}`
    : asset?.alt || (video ? "Video unavailable" : "Image unavailable");
  if (!url || failedUrl === url) {
    if (frame === "thumbnail") {
      return (
        <span role="img" aria-label={unavailable} title={unavailable} className="grid aspect-square place-items-center rounded-lg bg-muted text-muted-foreground">
          <ImageOff aria-hidden className="size-5" strokeWidth={1.5} />
        </span>
      );
    }
    return (
      <span className={cn(
        "rounded-lg bg-muted text-sm text-muted-foreground",
        inline
          ? "inline-block max-w-full break-words px-2 py-1 align-middle"
          : cn("flex w-full items-center justify-center px-4 py-3 text-center", frame ? FRAMES[frame] : "min-h-40"),
      )}>
        {unavailable}
      </span>
    );
  }
  if (video) {
    return (
      <video
        src={url}
        controls
        preload="none"
        aria-label={asset?.alt || undefined}
        onError={() => setFailedUrl(url)}
        className="block h-auto max-h-128 w-full rounded-lg bg-foreground object-contain"
      />
    );
  }
  const graphic = graphicUrl === url;
  return (
    /* eslint-disable-next-line @next/next/no-img-element -- generated assets can be hosted on any business's site */
    <img
      src={url}
      alt={asset?.alt ?? ""}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(url)}
      onLoad={(event) => {
        if (frame && frame !== "cover" && isGraphic(url, event.currentTarget)) setGraphicUrl(url);
      }}
      className={inline
        ? "inline-block h-auto max-h-16 w-auto max-w-full rounded-md object-contain align-middle"
        : frame
          ? cn("block w-full rounded-lg", FRAMES[frame], graphic ? cn("object-scale-down", frame !== "thumbnail" && "p-6") : frame === "portrait" ? "object-cover object-top" : "object-cover")
          : "block h-auto max-h-128 w-full rounded-lg object-contain"}
    />
  );
}

export interface SectionImageSlots {
  registryId: string;
  /** Shows slots for images the section could have but doesn't, so they can be added. */
  revealed: boolean;
  report: (path: string, absent: boolean) => void;
}

/** Set by each section in the live preview; slots report the image fields they would draw. */
export const ArchitectureSectionImageSlots = createContext<SectionImageSlots | null>(null);

function changedUnder(paths: ReadonlySet<string> | undefined, path: string) {
  if (!paths) return false;
  const prefix = `${path}.`;
  for (const changed of paths) if (changed === path || changed.startsWith(prefix)) return true;
  return false;
}

/** The small floating button over an image or section; callers set its position and when it shows. */
export const IMAGE_CONTROL = cn(
  "absolute z-20 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-general-border bg-background px-2 py-1",
  "text-xs font-medium text-foreground shadow-xs transition-[opacity,background-color] hover:bg-general-secondary motion-reduce:transition-none",
  "focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
);
/** Hidden until hover or focus; an invisible control must not take clicks meant for the page. */
export const IMAGE_CONTROL_HIDDEN = "pointer-events-none opacity-0";

export function ImageSlot({
  fields, name, video = false, frame,
}: {
  fields: ArchitectureSectionFields;
  name: string;
  video?: boolean;
  frame?: AssetFrame;
}) {
  const images = useArchitectureImages();
  const exporting = useContext(ArchitectureExportMode);
  const instance = useContext(ArchitectureSectionInstance);
  const tags = useContext(ArchitectureFieldTagContext);
  const slots = useContext(ArchitectureSectionImageSlots);
  const registryId = slots?.registryId ?? "";
  const value = name.split(".").reduce<ArchitectureSectionField | undefined>(
    (parent, key) => Array.isArray(parent) ? parent[Number(key)] : record(parent)?.[key], fields,
  );
  const path = `${pathOf(fields)}.${name}`;
  const key = instance ? imageSlotKey(instance, path) : "";
  const entry = images?.index.byKey.get(key);
  const asset = entry?.asset ?? assetOf(value);
  const absent = !asset?.url.trim() && !asset?.alt.trim();
  const editing = Boolean(images?.enabled && instance && !exporting && !path.endsWith(".author_image_ref"));
  const report = slots?.report;

  useEffect(() => {
    if (!editing || !absent || !report) return;
    report(path, true);
    return () => report(path, false);
  }, [absent, editing, path, report]);

  if (absent && !(editing && slots?.revealed)) return null;

  const marked = Boolean(instance && tags.enabled && !exporting && changedUnder(tags.marked.get(instance), path));
  const kind = video ? "video" : imageKindOf(path, asset?.url);
  const view = <AssetView asset={asset} video={kind === "video"} frame={frame} />;
  if (!editing || !images || !instance) {
    return marked ? <div data-field-change="" className="rounded-lg ring-2 ring-amber-400 ring-offset-2">{view}</div> : view;
  }

  const missing = entry ? entry.missing : isImageMissing(asset);
  const staged = images.drafts.has(key);
  const noun = kind === "video" ? "video" : "image";
  const open = () => images.open({
    instanceId: instance, registryId: entry?.registryId ?? registryId, path, kind, asset: absent ? null : asset,
  });
  const cornerLabel = staged ? "Unsaved · Edit" : missing ? `Add ${noun}` : `Replace ${noun}`;
  const compact = frame === "thumbnail";
  const imageLabel = asset?.alt ? `${cornerLabel}: ${asset.alt}` : cornerLabel;
  const wholeImage = !missing && kind === "image";
  return (
    <div
      data-architecture-image=""
      data-field-change={marked ? "" : undefined}
      className={cn("relative min-w-0 rounded-lg", frame === "cover" && "h-full", marked && "ring-2 ring-amber-400 ring-offset-2")}
    >
      {missing ? (
        <button
          type="button"
          onClick={open}
          aria-label={compact ? imageLabel : undefined}
          title={compact ? imageLabel : undefined}
          className={cn(
            "group/add flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-general-border-three",
            "bg-muted text-center text-sm text-muted-foreground transition-colors",
            !compact && "px-4 py-3",
            "hover:border-general-muted-foreground hover:bg-general-secondary hover:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            frame ? FRAMES[frame] : "min-h-40",
          )}
        >
          <ImagePlus aria-hidden className="size-5 transition-transform group-hover/add:scale-110 motion-reduce:transition-none" strokeWidth={1.5} />
          {!compact && (
            <>
              {asset?.alt && <span className="max-w-sm">{video ? "Video needed" : "Image needed"}: {asset.alt}</span>}
              <span className="text-xs font-medium text-foreground underline-offset-2 group-hover/add:underline">
                {staged ? `Unsaved ${noun} · Edit` : `Add ${noun}`}
              </span>
            </>
          )}
        </button>
      ) : view}
      {wholeImage && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={open}
          className="absolute inset-0 cursor-pointer rounded-[inherit] transition-colors hover:bg-foreground/10 motion-reduce:transition-none"
        />
      )}
      {(!missing || frame === "cover") && (
        <button
          type="button"
          onClick={open}
          aria-label={compact ? imageLabel : undefined}
          title={compact ? imageLabel : undefined}
          className={cn(IMAGE_CONTROL, "top-2 right-2", compact && "p-1.5", !staged && IMAGE_CONTROL_HIDDEN,
            "group-hover/section:pointer-events-auto group-hover/section:opacity-100 group-focus-within/section:pointer-events-auto group-focus-within/section:opacity-100")}
        >
          {missing ? <ImagePlus aria-hidden className="size-3" /> : <Pencil aria-hidden className="size-3" />}
          {!compact && cornerLabel}
        </button>
      )}
    </div>
  );
}

export function PreviewLink({
  url, children, className, fallback = children,
}: {
  url?: string;
  children: ReactNode;
  className?: string;
  fallback?: ReactNode;
}) {
  const site = useContext(ArchitecturePreviewSite);
  const href = url ? resolveUrl(url, site) : undefined;
  if (!href) return fallback;
  const external = /^https?:/.test(href);
  return (
    <a href={href} className={className} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
      <InsideLink.Provider value>{children}</InsideLink.Provider>
    </a>
  );
}

export function CtaView({ cta, secondary = false, compact = false }: { cta: Cta | null; secondary?: boolean; compact?: boolean }) {
  if (!cta?.text.trim()) return null;
  const className = cn(
    "inline-flex max-w-full items-center justify-center rounded-lg border text-center leading-tight",
    compact ? "min-h-9 px-3 py-2 text-sm font-medium" : "px-5 py-3 text-base font-semibold",
  );
  return (
    <PreviewLink
      url={cta.url}
      className={cn(className, secondary
        ? "preview-cta-secondary border-current bg-transparent text-primary hover:bg-muted"
        : "preview-cta-primary border-transparent bg-primary text-primary-foreground hover:bg-primary/90")}
      fallback={<span className={cn(className, "border-transparent bg-muted text-muted-foreground")}>{cta.source ? <Field source={cta.source} /> : cta.text}</span>}
    >
      {cta.source ? <Field source={cta.source} /> : cta.text}
    </PreviewLink>
  );
}

export function LinkView({ link, children }: { link: LinkRef | null; children: ReactNode }) {
  return <PreviewLink url={link?.url} className="preview-inline-link text-primary underline underline-offset-4">{children}</PreviewLink>;
}

function isWhitespace(node: Root["children"][number]) {
  return node.type === "text" && !node.value.trim();
}

function isLinkedImage(node: ElementContent) {
  if (node.type !== "element" || node.tagName !== "a") return false;
  const content = node.children.filter((child) => !isWhitespace(child));
  return content.length === 1 && content[0].type === "element" && content[0].tagName === "img";
}

function layoutMarkdownImages() {
  return (tree: Root) => {
    const visit = (parent: Root | Element) => {
      let previousLinkedImages: Element | undefined;
      for (let index = 0; index < parent.children.length; index++) {
        const node = parent.children[index];
        if (isWhitespace(node)) continue;
        if (node.type !== "element") {
          previousLinkedImages = undefined;
          continue;
        }
        const content = node.children.filter((child) => !isWhitespace(child));
        const imagesOnly = node.tagName === "p" && content.length > 0 &&
          content.every((child) => (child.type === "element" && child.tagName === "img") || isLinkedImage(child));
        if (!imagesOnly) {
          previousLinkedImages = undefined;
          visit(node);
          continue;
        }

        const linkedImagesOnly = content.every(isLinkedImage);
        if (linkedImagesOnly && previousLinkedImages) {
          // Markdown exports often put each linked logo in its own adjacent paragraph.
          previousLinkedImages.children.push(...node.children);
          previousLinkedImages.properties["data-markdown-media"] = "group";
          parent.children.splice(index, 1);
          index--;
        } else {
          node.properties["data-markdown-media"] = content.length > 1 ? "group" : "standalone";
          previousLinkedImages = linkedImagesOnly ? node : undefined;
        }
      }
    };

    visit(tree);
  };
}

// Kept outside the component: a fresh map each render gives react-markdown new element types, which remounts the
// DOM and drops anything bound to its text nodes (copydesk's selection highlight).
const MARKDOWN_REMARK_PLUGINS = [remarkGfm];
const MARKDOWN_REHYPE_PLUGINS = [layoutMarkdownImages];
const MARKDOWN_COMPONENTS: Components = {
  a: ({ href, children }) => (
    <PreviewLink url={href} className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
      {children}
    </PreviewLink>
  ),
  p: ({ node, children }) => {
    const media = node?.properties["data-markdown-media"];
    return (
      <p
        data-markdown-media={media === "group" || media === "standalone" ? media : undefined}
        className={cn(
          media === "group" && "flex flex-wrap items-center gap-2 [&_img]:block [&_img]:h-12 [&_img]:w-24 [&_img]:object-scale-down sm:gap-3 sm:[&_img]:h-14 sm:[&_img]:w-28",
          media === "standalone" && "[&_img]:block [&_img]:max-h-96",
        )}
      >
        {children}
      </p>
    );
  },
  img: ({ src, alt }) => (
    <AssetView inline asset={{ url: typeof src === "string" ? src : "", alt: alt ?? "" }} />
  ),
  table: ({ children }) => <div className="overflow-x-auto"><table>{children}</table></div>,
};

export function Markdown({ text, className, fieldPath }: { text: string; className?: string; fieldPath?: string }) {
  const site = useContext(ArchitecturePreviewSite);
  const tag = useFieldTag(fieldPath);
  if (!text.trim()) return null;
  return (
    <div
      data-field-path={tag?.path}
      data-field-change={tag?.marked ? "" : undefined}
      className={cn(
      tag?.marked && FIELD_CHANGE_CLASS,
      "min-w-0 space-y-4 text-base leading-7 [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-l-2 [&_blockquote]:pl-4 [&_h1]:text-2xl [&_h2]:text-xl [&_h3]:text-lg [&_h4]:font-medium [&_h1]:font-medium [&_h2]:font-medium [&_h3]:font-medium [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_table]:w-full [&_td]:border [&_td]:p-2 [&_th]:border [&_th]:bg-muted [&_th]:p-2 [&_ul]:list-disc [&_ul]:pl-6",
      className,
    )}>
      <ReactMarkdown
        remarkPlugins={MARKDOWN_REMARK_PLUGINS}
        rehypePlugins={MARKDOWN_REHYPE_PLUGINS}
        skipHtml
        urlTransform={(url, key) => resolveUrl(url, site, key === "src") ?? ""}
        components={MARKDOWN_COMPONENTS}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
