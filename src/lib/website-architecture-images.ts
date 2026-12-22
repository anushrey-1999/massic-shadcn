import type {
  ArchitectureAssemblySection,
  ArchitectureSectionField,
  ArchitectureSectionFields,
} from "@/types/website-architecture-content-types";

export interface ArchitectureAsset {
  url: string;
  alt: string;
}

export type ArchitectureImageKind = "image" | "video";

export interface ArchitectureImageSlot {
  instanceId: string;
  registryId: string;
  /** Dotted from the section, list indexes from 0: `fields.items.0.image_ref`. */
  path: string;
  kind: ArchitectureImageKind;
  /** Null when the field is not on the page yet and this slot would add it. */
  asset: ArchitectureAsset | null;
}

export interface ArchitectureImageEntry extends ArchitectureImageSlot {
  asset: ArchitectureAsset;
  missing: boolean;
  /** Plain name of the section, for lists outside the preview. */
  sectionLabel: string;
}

export interface ArchitectureImageIndex {
  list: ArchitectureImageEntry[];
  byKey: ReadonlyMap<string, ArchitectureImageEntry>;
  /** Placeholders the generator left; each needs an image before publishing. */
  placeholders: ArchitectureImageEntry[];
}

const URL_WHITESPACE = /\s/;

export const ARCHITECTURE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const ARCHITECTURE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const ARCHITECTURE_ALT_MAX_LENGTH = 500;

function record(value: ArchitectureSectionField | undefined): ArchitectureSectionFields | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}

export function isAssetValue(value: ArchitectureSectionField | undefined): value is ArchitectureSectionFields {
  const item = record(value);
  return item !== null && typeof item.url === "string" &&
    (typeof item.alt === "string" || typeof item.need === "string");
}

export function toAsset(value: ArchitectureSectionFields): ArchitectureAsset {
  const text = (key: string) => (typeof value[key] === "string" ? value[key] : "");
  return { url: text("url"), alt: text("alt") || text("need") };
}

export function isImageMissing(asset: ArchitectureAsset | null) {
  return !asset?.url.trim();
}

export function imageKindOf(path: string, url = ""): ArchitectureImageKind {
  return path.endsWith("video_ref") || /\.(mp4|webm|mov)(?:[?#]|$)/i.test(url) ? "video" : "image";
}

export function imageSlotKey(instanceId: string, path: string) {
  return `${instanceId}\u0000${path}`;
}

/** "hero.split" reads as "Hero split". */
export function sectionLabelOf(registryId: string) {
  const words = registryId.replace(/[._]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Section";
}

function sectionTitle(section: ArchitectureAssemblySection) {
  const heading = section.fields.heading;
  return typeof heading === "string" && heading.trim() ? heading.trim() : sectionLabelOf(section.registry_id);
}

/** Every image and video on the page, found by shape so sections the preview doesn't draw are included. */
export function buildArchitectureImageIndex(sections: readonly ArchitectureAssemblySection[]): ArchitectureImageIndex {
  const list: ArchitectureImageEntry[] = [];
  for (const section of sections) {
    if (!section?.instance_id || !record(section.fields)) continue;
    const sectionLabel = sectionTitle(section);
    const visit = (value: ArchitectureSectionField, path: string) => {
      if (path.endsWith(".author_image_ref")) return;
      if (isAssetValue(value)) {
        const asset = toAsset(value);
        if (isImageMissing(asset) && !asset.alt.trim()) return;
        list.push({
          instanceId: section.instance_id,
          registryId: section.registry_id,
          path,
          kind: imageKindOf(path, asset.url),
          asset,
          missing: isImageMissing(asset),
          sectionLabel,
        });
        return;
      }
      if (Array.isArray(value)) {
        value.forEach((item, index) => visit(item, `${path}.${index}`));
        return;
      }
      const fields = record(value);
      if (fields) for (const [key, item] of Object.entries(fields)) visit(item, `${path}.${key}`);
    };
    visit(section.fields, "fields");
  }
  return {
    list,
    byKey: new Map(list.map((entry) => [imageSlotKey(entry.instanceId, entry.path), entry])),
    placeholders: list.filter((entry) => entry.missing),
  };
}

/** Mirrors the server: http or https with a host, and no whitespace anywhere. Returns an error, or null. */
export function imageUrlError(value: string): string | null {
  const url = value.trim();
  if (!url) return "Enter an image URL.";
  if (URL_WHITESPACE.test(url)) return "The URL can’t contain spaces.";
  try {
    const parsed = new URL(url);
    if ((parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.hostname) return null;
  } catch {
    // Falls through to the shared message.
  }
  return "Use a full link that starts with https://.";
}

export function imageFileError(file: File): string | null {
  if (!(ARCHITECTURE_IMAGE_TYPES as readonly string[]).includes(file.type)) return "Upload a JPG, PNG, or WebP image.";
  if (file.size > ARCHITECTURE_IMAGE_MAX_BYTES) return "Images can be up to 10 MB.";
  return null;
}
