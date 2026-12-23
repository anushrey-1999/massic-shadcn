"use client";

import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ImagePlus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureAssemblySection as Section } from "@/types/website-architecture-content-types";
import {
  ArchitectureExportMode, ArchitectureFieldTagContext, ArchitectureSectionImageSlots,
  ArchitectureSectionInstance, IMAGE_CONTROL, IMAGE_CONTROL_HIDDEN, textOf,
} from "./architecture-section-fields";
import { useArchitectureImages } from "./images/architecture-images-context";
import { usePageWidgets } from "./page-widgets";
import type { Layout } from "./layouts/shared";
import hero from "./layouts/hero";
import header from "./layouts/header";
import text from "./layouts/text";
import split from "./layouts/split";
import grid from "./layouts/grid";
import bento from "./layouts/bento";
import list from "./layouts/list";
import people from "./layouts/people";
import process from "./layouts/process";
import data from "./layouts/data";
import proof from "./layouts/proof";
import testimonial from "./layouts/testimonial";
import media from "./layouts/media";
import pricing from "./layouts/pricing";
import interaction from "./layouts/interaction";
import navigation from "./layouts/navigation";
import location from "./layouts/location";
import conversion from "./layouts/conversion";
import careers from "./layouts/careers";
import event from "./layouts/event";

const SECTIONS: Readonly<Record<string, Layout>> = {
  ...hero,
  ...header,
  ...text,
  ...split,
  ...grid,
  ...bento,
  ...list,
  ...people,
  ...process,
  ...data,
  ...proof,
  ...testimonial,
  ...media,
  ...pricing,
  ...interaction,
  ...navigation,
  ...location,
  ...conversion,
  ...careers,
  ...event,
};

export function sectionHasHeading(section: Section) {
  const { fields, registry_id: id } = section;
  return Boolean(textOf(fields, "heading").trim() ||
    (id === "pricing.featured" && (textOf(fields, "plan_name").trim() || textOf(fields, "name").trim())) ||
    (["text.rich", "text.editorial_wide"].includes(id) && /^##\s/m.test(textOf(fields, "body"))));
}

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
  const page = usePageWidgets();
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
  const known = hasSectionRenderer(section);
  useEffect(() => {
    if (!known && !exporting) console.warn("Unknown website layout:", section.registry_id);
  }, [known, exporting, section.registry_id]);
  if (!known) {
    return exporting ? null : (
      <p className={cn("py-6 text-sm text-muted-foreground", gutter)}>
        Layout unavailable in preview: {section.registry_id}
      </p>
    );
  }
  const fallback = page?.state?.sections.find(s => s.sectionId === section.instance_id)?.fallback;
  if (fallback?.skip) return null;
  const ctaFields = page?.state?.widgets[section.instance_id]?.ctaFields;
  let fields: Section["fields"] = ctaFields ? { ...section.fields, ...ctaFields } : section.fields;
  if (fallback) {
    fields = { ...fields };
    delete fields.map_ref;
    if (fallback.hideAddress) fields.address = "Address not public";
    for (const [key, indexes] of Object.entries(fallback.hiddenRows)) {
      const rows = fields[key];
      if (Array.isArray(rows)) fields[key] = rows.map((row, i) =>
        indexes.includes(i) && row && typeof row === "object" && !Array.isArray(row)
          ? { label: row.label, text: "Address not public" } : row);
    }
  }
  const Component = SECTIONS[section.registry_id];
  const change = tags.enabled && !exporting ? tags.sections.get(section.instance_id) : undefined;
  const canAddImages = Boolean(images?.enabled && !exporting && (absentImages.size > 0 || revealed));
  return (
    <section
      data-registry-id={section.registry_id}
      data-instance-id={tags.enabled ? section.instance_id : undefined}
      data-section-change={change}
      className={cn(
        "min-w-0 py-10 leading-relaxed wrap-anywhere @2xl:py-16",
        gutter,
        subtle && !exporting && "bg-muted/40",
        joined && "pt-0",
        closesNext && "pb-7 @2xl:pb-10",
        (change || canAddImages) && "relative",
        "group/section",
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
            IMAGE_CONTROL,
            "top-3 right-4 @2xl:right-8",
            revealed ? "opacity-100" : [IMAGE_CONTROL_HIDDEN, "group-hover/section:pointer-events-auto group-hover/section:opacity-100 group-focus-within/section:pointer-events-auto group-focus-within/section:opacity-100"],
          )}
        >
          <ImagePlus aria-hidden className="size-3" />
          {revealed ? "Hide image slots" : "Add image"}
        </button>
      )}
      <div className="min-w-0">
        <ArchitectureSectionInstance.Provider value={section.instance_id}>
          <ArchitectureSectionImageSlots.Provider value={imageSlots}>
            <Component fields={fields} first={Boolean(title)} />
          </ArchitectureSectionImageSlots.Provider>
        </ArchitectureSectionInstance.Provider>
      </div>
    </section>
  );
}
