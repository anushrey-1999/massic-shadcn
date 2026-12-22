import { useContext } from "react";
import { icons } from "@iconify-json/lucide";
import { getIconData } from "@iconify/utils/lib/icon-set/get-icon";
import { iconToSVG } from "@iconify/utils/lib/svg/build";
import { iconToHTML } from "@iconify/utils/lib/svg/html";
import { svgToData } from "@iconify/utils/lib/svg/url";
import { ArchitectureExportMode } from "./architecture-section-fields";

export function SectionIcon({ value }: { value: string }) {
  const exporting = useContext(ArchitectureExportMode);
  const name = value.trim().toLowerCase().replace(/^lucide[:-]/, "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) return null;
  const icon = getIconData(icons, name);
  if (!icon?.body) return null;

  const { attributes, body } = iconToSVG(icon, { width: "1em", height: "1em" });
  if (exporting) {
    // The HTML export strips inline SVG, so include the same icon as a decorative image.
    // eslint-disable-next-line @next/next/no-img-element -- self-contained exported icon
    return <img src={svgToData(iconToHTML(body, attributes))} alt="" className="size-5" />;
  }
  return (
    <svg
      {...attributes}
      className="preview-section-icon text-xl text-primary"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: body }}
    />
  );
}
