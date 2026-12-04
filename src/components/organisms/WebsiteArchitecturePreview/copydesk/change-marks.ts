import type { PageVersion } from "@/components/massic-agent/types";

export type MetaField = "title_tag" | "meta_description";

export interface PageChangeMarks {
  version: PageVersion;
  /** Changed field paths per section `instance_id`. */
  marked: Map<string, Set<string>>;
  sections: Map<string, "add" | "move">;
  meta: MetaField[];
  /** Registry ids of removed sections; nothing is left on the page to mark. */
  removed: string[];
}

const META_LABELS: Record<MetaField, string> = {
  title_tag: "SEO title",
  meta_description: "Meta description",
};

export function changeMarks(version: PageVersion): PageChangeMarks {
  const marked = new Map<string, Set<string>>();
  const sections = new Map<string, "add" | "move">();
  const meta = new Set<MetaField>();
  const removed: string[] = [];
  for (const op of version.ops) {
    if (op.op === "update") {
      const paths = marked.get(op.instance_id) ?? new Set<string>();
      for (const path of op.paths) paths.add(path);
      marked.set(op.instance_id, paths);
    } else if (op.op === "add" || op.op === "move") {
      sections.set(op.instance_id, op.op);
    } else if (op.op === "remove") {
      removed.push(op.registry_id);
    } else {
      for (const field of op.fields) meta.add(field);
    }
  }
  return { version, marked, sections, meta: [...meta], removed };
}

export function metaLabel(field: MetaField) {
  return META_LABELS[field];
}

/** "hero.banner" reads as "Hero banner". */
export function sectionLabel(registryId: string) {
  const words = registryId.replace(/[._]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Section";
}

/** A short, plain description of a version's ops, e.g. "2 sections edited, 1 added". */
export function changeSummary(version: PageVersion) {
  const counts = { update: 0, add: 0, remove: 0, move: 0, meta: 0 };
  for (const op of version.ops) counts[op.op] += 1;
  const parts: string[] = [];
  if (counts.update) parts.push(`${counts.update} ${counts.update === 1 ? "section" : "sections"} edited`);
  if (counts.add) parts.push(`${counts.add} added`);
  if (counts.remove) parts.push(`${counts.remove} removed`);
  if (counts.move) parts.push(`${counts.move} moved`);
  if (counts.meta) parts.push("SEO details updated");
  return parts.join(", ") || "No changes";
}
