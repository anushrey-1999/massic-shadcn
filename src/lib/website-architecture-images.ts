import type {
  ArchitectureAssemblySection,
  ArchitectureSectionField,
  ArchitectureSectionFields,
} from "@/types/website-architecture-content-types";

export interface ArchitectureAsset {
  url: string;
  alt: string;
  placeholder: boolean;
  need: string;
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

// The server's asset: a string `url` and no key outside these. A button (`text` + `url`) is not one.
const ASSET_KEYS = new Set(["url", "alt", "placeholder", "need"]);
const URL_WHITESPACE = /\s/;

export const ARCHITECTURE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const ARCHITECTURE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const ARCHITECTURE_ALT_MAX_LENGTH = 500;

/**
 * Image fields each section's layout has, on the section or on its items, as in Infer's section catalog
 * (`devtools/section_catalog/layouts.json`). A field listed here can be added when the page doesn't have it yet;
 * elsewhere the server refuses to create one.
 */
const SECTION_IMAGE_FIELDS: Readonly<Record<string, readonly string[]>> = {
  "hero.split": ["image_ref"],
  "header.editorial": ["media_ref"],
  "hero.full_media": ["media_ref"],
  "hero.media_showcase": ["media_ref"],
  "split.image_text": ["image_ref"],
  "split.video_text": ["video_ref"],
  "conversion.split_cta": ["image_ref"],
  "grid.image_cards": ["image_ref"],
  "grid.scrolling": ["image_ref"],
  "grid.feature_rows": ["image_ref"],
  "bento.media": ["image_ref"],
  "people.profile_grid": ["photo_ref"],
  "people.featured": ["photo_ref"],
  "process.illustrated": ["image_ref"],
  "media.gallery": ["image_ref"],
  "media.carousel": ["image_ref"],
  "media.video": ["video_ref"],
  "media.before_after": ["before_ref", "after_ref"],
};

/**
 * Optional image fields that can be deleted with `op: "image_removal"` without violating the
 * layout schema (`devtools/section_catalog/layouts.json`). Required image fields cannot be removed.
 */
const SECTION_OPTIONAL_IMAGE_FIELDS: Readonly<Record<string, readonly string[]>> = {
  "hero.split": ["image_ref"],
  "header.editorial": ["media_ref"],
  "split.image_text": ["image_ref"],
  "conversion.split_cta": ["image_ref"],
  "grid.feature_rows": ["image_ref"],
  "people.profile_grid": ["photo_ref"],
  "people.featured": ["photo_ref"],
  "process.illustrated": ["image_ref"],
};

export function sectionHasImageField(registryId: string, name: string) {
  return SECTION_IMAGE_FIELDS[registryId]?.includes(name) === true;
}

export function sectionImageRemovable(registryId: string, path: string) {
  const leaf = path.split(".").pop() ?? "";
  return SECTION_OPTIONAL_IMAGE_FIELDS[registryId]?.includes(leaf) === true;
}

function record(value: ArchitectureSectionField | undefined): ArchitectureSectionFields | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}

export function isAssetValue(value: ArchitectureSectionField | undefined): value is ArchitectureSectionFields {
  const item = record(value);
  return item !== null && typeof item.url === "string" && Object.keys(item).every((key) => ASSET_KEYS.has(key));
}

export function toAsset(value: ArchitectureSectionFields): ArchitectureAsset {
  const text = (key: string) => (typeof value[key] === "string" ? value[key] : "");
  return { url: text("url"), alt: text("alt"), placeholder: value.placeholder === true, need: text("need") };
}

export function isImageMissing(asset: ArchitectureAsset | null) {
  // Infer can leave the placeholder flag set after saving an image URL.
  return !asset?.url.trim();
}

export function imageKindOf(path: string): ArchitectureImageKind {
  return path.endsWith("video_ref") ? "video" : "image";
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
      if (isAssetValue(value)) {
        const asset = toAsset(value);
        list.push({
          instanceId: section.instance_id,
          registryId: section.registry_id,
          path,
          kind: imageKindOf(path),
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
