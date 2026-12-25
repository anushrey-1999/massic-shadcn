import type { JobWebsiteElement } from "@/types/profile-v2";
import type { WebsiteElement } from "@/types/website-elements";
import { stableStringify } from "@/utils/stable-stringify";

export type WebsiteElementChange =
  | { original?: WebsiteElement; element: WebsiteElement; originalDefault?: WebsiteElement }
  | { original: WebsiteElement; remove: true };

function comparable(row: JobWebsiteElement | WebsiteElement | undefined) {
  return row && {
    name: row.name,
    type: row.type,
    description: row.description ?? "",
    config: row.config ?? null,
  };
}

function sameElement(a: JobWebsiteElement | undefined, b: WebsiteElement | undefined) {
  return stableStringify(comparable(a)) === stableStringify(comparable(b));
}

export function applyWebsiteElementChange(
  latest: JobWebsiteElement[],
  change: WebsiteElementChange,
): JobWebsiteElement[] {
  const { original } = change;
  const next = "remove" in change ? undefined : change.element;
  const name = "remove" in change ? change.original.name : change.element.name;
  if (original && next && (next.name !== original.name || next.type !== original.type)) {
    throw new Error("The name and type of a saved element cannot be changed.");
  }
  const index = latest.findIndex((row) => row.name === name);
  if (!sameElement(latest[index], original)) {
    throw new Error(original
      ? "This element changed since you opened it. Copy your changes, then reopen the element to review the latest version and retry."
      : "This name is now in use. Choose a different name and try again.");
  }
  if (!next) return latest.filter((_, i) => i !== index);
  let updated = index < 0
    ? [...latest, next]
    : latest.map((row, i) => i === index ? { ...row, ...next } : row);
  if (next.type === "map" && next.config?.isDefault === true && !("remove" in change)) {
    const currentDefault = latest.find((row) =>
      row.name !== name && row.type === "map" && row.config?.isDefault === true,
    );
    if (!sameElement(currentDefault, change.originalDefault)) {
      throw new Error("The default map changed while you were editing. Copy your changes, then reopen the map to review the new default.");
    }
    if (currentDefault) {
      updated = updated.map((row) => row === currentDefault
        ? { ...row, config: { ...row.config, isDefault: false } }
        : row);
    }
  }
  return updated;
}
