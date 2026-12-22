"use client";

import { useRef, useState, type ReactNode, type Ref } from "react";
import { createPortal, flushSync } from "react-dom";
import { toast } from "sonner";
import { PageCopyMenu } from "@/components/organisms/web-page-actions/page-publish-dialog";
import { copyToClipboard } from "@/utils/clipboard";
import type {
  ArchitectureAssemblySection,
  ArchitectureContentArtifact,
  ArchitecturePackageSection,
} from "@/types/website-architecture-content-types";
import {
  ArchitectureExportMode,
  ArchitectureFieldTagContext,
  ArchitecturePreviewSite,
  Markdown,
  NO_FIELD_TAGS,
  textOf,
  type ArchitectureFieldTags,
} from "./architecture-section-fields";
import { hasSectionRenderer, SectionBlock, sectionHasHeading } from "./architecture-sections";
import { cn } from "@/lib/utils";
import { websiteArchitectureHtml } from "./website-architecture-html";

interface RendererProps {
  artifact: ArchitectureContentArtifact;
  site?: string;
  pageTitle?: string;
}

function isAssemblySection(value: ArchitectureAssemblySection): boolean {
  return Boolean(value && typeof value.registry_id === "string" &&
    value.fields && typeof value.fields === "object" && !Array.isArray(value.fields));
}

function WrittenSection({ section, className }: { section: ArchitecturePackageSection; className?: string }) {
  return (
    <section className={cn("min-w-0 space-y-3 border-b py-6 last:border-b-0", className)}>
      {section.heading?.trim() && <h2 className="text-xl font-medium">{section.heading}</h2>}
      {section.markdown && <Markdown text={section.markdown} />}
    </section>
  );
}

export function WebsiteArchitectureRenderer({
  artifact,
  site,
  pageTitle,
  exportRef,
  previewRef,
  fieldTags = NO_FIELD_TAGS,
  banner,
  docStartActions,
  docEndActions,
  docHeader,
  actions,
  toolbarStart,
  footer,
}: RendererProps & {
  exportRef?: Ref<HTMLElement>;
  previewRef?: Ref<HTMLElement>;
  /** Field tags and change marks for the live preview; never applied to the export copy. */
  fieldTags?: ArchitectureFieldTags;
  /** Shown between the toolbar and the page, e.g. the last edit's changes. */
  banner?: ReactNode;
  /** Left side of the document-attached utility bar inside the preview card. */
  docStartActions?: ReactNode;
  /** Right side of the document-attached utility bar, beside Copy. */
  docEndActions?: ReactNode;
  /** Optional header strip at the top of the scrollable card body (never exported). */
  docHeader?: ReactNode;
  actions?: ReactNode;
  toolbarStart?: ReactNode;
  /** Optional content rendered at the bottom of the scrollable preview pane (never exported). */
  footer?: ReactNode;
}) {
  const assembly = artifact.assembly;
  const sections = Array.isArray(assembly?.sections) ? assembly.sections.filter(isAssemblySection) : [];
  const showAssembly = artifact.schema_version === 2 ? sections.length > 0 : sections.some(hasSectionRenderer);
  const legacyPackage = artifact.schema_version === 2 ? undefined : artifact.package;
  const draft = legacyPackage?.draft?.trim();
  const written = legacyPackage?.sections?.filter((section) => section.heading?.trim() || section.markdown?.trim()) ?? [];
  const writtenById = new Map(written.map((section) => [section.id, section]));
  if (!showAssembly && !draft && !written.length) {
    return (
      <>
        {toolbarStart}
        <section className="space-y-2 border-b pb-5">
          <h1 className="break-words text-2xl font-medium tracking-tight">{pageTitle || "Page preview"}</h1>
          <p role="status" className="text-sm text-muted-foreground">This request completed without page content to preview.</p>
        </section>
      </>
    );
  }

  const firstSection = sections[0];
  const firstHeroHeading =
    showAssembly && firstSection && hasSectionRenderer(firstSection) && /^(hero|header)\./.test(firstSection.registry_id)
      ? textOf(firstSection.fields, "heading").trim()
      : "";
  const title = showAssembly
    ? (assembly?.page?.h1?.trim() || firstHeroHeading || undefined)
    : (legacyPackage?.page?.h1?.trim() || legacyPackage?.page?.title_tag?.trim() || pageTitle);
  const titleInAssembly = Boolean(showAssembly && title && firstHeroHeading === title);
  const titleInDraft = !showAssembly && Boolean(draft && /^#\s/.test(draft));
  const gutter = exportRef ? undefined : "px-4 @2xl:px-8";
  let bands = 0;
  const surfaces = sections.map((section, index) => {
    const joined = index > 0 && !sectionHasHeading(section);
    if (!joined) bands++;
    return { joined, subtle: bands % 2 === 0 };
  });

  return (
    <ArchitecturePreviewSite.Provider value={site}>
    <ArchitectureFieldTagContext.Provider value={exportRef ? NO_FIELD_TAGS : fieldTags}>
      {!exportRef && (
        <div className="flex shrink-0 items-center justify-between gap-4">
          <div className="min-w-0 flex-1">{toolbarStart}</div>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
          </div>
        </div>
      )}
      {!exportRef && banner && <div className="shrink-0">{banner}</div>}
      <div
        className={exportRef
          ? undefined
          : "flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-lg border border-general-border bg-background"}
      >
        {!exportRef && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-general-border bg-general-primary-foreground px-4 py-2">
            <div className="flex items-center gap-1.5">
              {docStartActions}
            </div>
            <div className="ml-auto flex items-center gap-1">
              <CopyArchitectureContent artifact={artifact} site={site} pageTitle={pageTitle} />
              {docEndActions}
            </div>
          </div>
        )}
        <div className={exportRef ? undefined : "@container relative min-h-0 flex-1 overflow-y-auto [overflow-anchor:none]"}>
          {!exportRef && docHeader}
          <article
            ref={exportRef ?? previewRef}
            aria-label="Generated website page"
            className={exportRef
              ? "@container mx-auto w-full max-w-4xl min-w-0 break-words text-neutral-900"
              : "@container w-full min-w-0 break-words text-foreground"}
          >
            {title && !titleInAssembly && !titleInDraft && (
              <h1 className={cn("pt-10 text-4xl leading-tight font-semibold text-balance @lg:text-5xl", gutter)}>{title}</h1>
            )}
            {showAssembly ? sections.map((section, index) => {
              const key = section.instance_id || `${section.registry_id}-${index}`;
              if (!hasSectionRenderer(section) && Array.isArray(section.source_section_refs)) {
                const originals = section.source_section_refs.flatMap((id) => {
                  const original = writtenById.get(id);
                  return original ? [original] : [];
                });
                if (originals.length) {
                  return <div key={key}>{originals.map((original) => <WrittenSection key={original.id} section={original} className={gutter} />)}</div>;
                }
              }
              return (
                <SectionBlock key={key} section={section} title={index === 0 && titleInAssembly ? title : null}
                  subtle={surfaces[index].subtle} joined={surfaces[index].joined || Boolean(exportRef && index > 0)}
                  closesNext={Boolean(surfaces[index + 1]?.joined)} />
              );
            }) : draft ? <div className={cn("py-6", gutter)}><Markdown text={draft} /></div> : written.map((section, index) => (
              <WrittenSection key={section.id || index} section={section} className={gutter} />
            ))}
          </article>
          {!exportRef && footer}
        </div>
      </div>
    </ArchitectureFieldTagContext.Provider>
    </ArchitecturePreviewSite.Provider>
  );
}

function CopyArchitectureContent(props: RendererProps) {
  const [copying, setCopying] = useState(false);
  const [renderExport, setRenderExport] = useState(false);
  const exportRef = useRef<HTMLElement>(null);

  const copy = async (format: "HTML" | "text") => {
    if (copying) return;
    setCopying(true);
    try {
      flushSync(() => setRenderExport(true));
      if (!exportRef.current) throw new Error("No preview content to copy.");
      const content = format === "HTML" ? websiteArchitectureHtml(exportRef.current) : exportRef.current.innerText;

      let wroteClipboard = false;
      if (format === "HTML" && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        try {
          await navigator.clipboard.write([new ClipboardItem({
            "text/html": new Blob([content], { type: "text/html" }),
            "text/plain": new Blob([content], { type: "text/plain" }),
          })]);
          wroteClipboard = true;
        } catch {
          // Editors and browsers with restricted rich clipboard access can use the HTML source.
        }
      }
      if (!wroteClipboard && !await copyToClipboard(content)) throw new Error("Clipboard unavailable");
      toast.success(`${format === "HTML" ? "HTML" : "Text"} copied to clipboard`);
    } catch {
      toast.error(`Couldn’t copy ${format}`);
    } finally {
      setRenderExport(false);
      setCopying(false);
    }
  };

  return (
    <>
      <PageCopyMenu onCopyHtml={() => void copy("HTML")} onCopyText={() => void copy("text")} busy={copying} />
      {renderExport && createPortal(
        <div aria-hidden inert className="pointer-events-none fixed top-0 -left-[10000px] w-[56rem]">
          <ArchitectureExportMode.Provider value>
            <WebsiteArchitectureRenderer {...props} exportRef={exportRef} />
          </ArchitectureExportMode.Provider>
        </div>,
        document.body,
      )}
    </>
  );
}
