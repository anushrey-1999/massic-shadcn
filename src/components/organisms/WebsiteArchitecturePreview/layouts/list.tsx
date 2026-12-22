import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { Field, fieldOf, Markdown, records, textOf } from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, darkCopy, type Layout } from "./shared";

function Markers({ fields, name }: { fields: Fields; name: "items" | "included" | "excluded" }) {
  const items = fields[name];
  if (!Array.isArray(items)) return null;
  const Marker = name === "excluded" ? X : Check;
  return (
    <ul className={cn("grid gap-x-8 empty:hidden", name === "items" && "@xl:grid-cols-2")}>
      {items.map((text, index) => typeof text === "string" && text.trim() && (
        <li key={index} className="flex items-start gap-3 border-b border-current/20 py-3">
          <Marker aria-hidden className="mt-1 size-4 shrink-0" strokeWidth={1.5} />
          <span><Field source={{ path: `fields.${name}.${index}`, text }} /></span>
        </li>
      ))}
    </ul>
  );
}

const Checklist: Layout = ({ fields, first }) => (
  <div className={cn("space-y-6 rounded-lg bg-foreground p-6 @2xl:p-8", darkCopy)}>
    <div className="[&_*]:text-inherit"><Intro fields={fields} first={first} /></div>
    <Markers fields={fields} name="items" />
    <p className="rounded-lg border border-current/30 bg-background/10 p-4 empty:hidden">
      <Field source={fieldOf(fields, "notice")} />
    </p>
    <Actions fields={fields} />
  </div>
);

const Detailed: Layout = ({ fields, first }) => {
  const { body, ...heading } = fields;
  const source = fieldOf(fields, "body");
  return (
    <div className="space-y-8">
      <div className="grid items-end gap-4 @2xl:grid-cols-2 [&>*:only-child]:col-span-full">
        <Intro fields={heading} first={first} />
        {typeof body === "string" && <Markdown text={body} fieldPath={source.path} />}
      </div>
      <div className="grid gap-6 empty:hidden @xl:grid-cols-2 @3xl:grid-cols-3">
        {records(fields, "items").map((item, index) => (
          <article key={index} className="min-w-0 space-y-3">
            <SectionIcon value={textOf(item, "icon")} />
            <h3 className="text-xl font-medium empty:hidden"><Field source={fieldOf(item, "title")} /></h3>
            <p className="leading-relaxed text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
          </article>
        ))}
      </div>
    </div>
  );
};

const IncludedExcluded: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <div className="grid gap-6 @xl:grid-cols-2">
      {(["included", "excluded"] as const).map(name => {
        const Heading = first && (name === "included" || !textOf(fields, "included_heading")) ? "h1" : "h2";
        return (
          <div key={name} className="min-w-0 space-y-3">
            <Heading className="text-2xl font-medium empty:hidden"><Field source={fieldOf(fields, `${name}_heading`)} /></Heading>
            <Markers fields={fields} name={name} />
          </div>
        );
      })}
    </div>
    <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "note")} /></p>
  </div>
);

function Rows({ fields, feature = false }: { fields: Fields; feature?: boolean }) {
  return (
    <ol className={cn("min-w-0 empty:hidden", feature && "grid gap-x-6 @2xl:grid-cols-2")}>
      {records(fields, "items").map((item, index) => (
        <li key={index} className={cn(
          "flex min-w-0 items-start gap-4 border-b py-4",
          feature && index === 0 && "flex-col justify-end rounded-lg border bg-muted p-6 @2xl:row-span-7",
          feature && index > 0 && "@2xl:col-start-2",
        )}>
          <span className="shrink-0 whitespace-nowrap text-muted-foreground tabular-nums">{String(index + 1).padStart(2, "0")}</span>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className={cn("font-medium empty:hidden", feature && !index ? "text-2xl" : "text-lg")}>
              <Field source={fieldOf(item, "title")} />
            </h3>
            <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const Numbered: Layout = ({ fields, first }) => (
  <div className="mx-auto max-w-3xl space-y-4 rounded-lg border p-6">
    <Intro fields={fields} first={first} center />
    <Rows fields={fields} />
  </div>
);

const FeatureList: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <Rows fields={fields} feature />
  </div>
);

// The project list schema supplies text only.
const ProjectList: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <Rows fields={fields} />
  </div>
);

export default {
  "list.checklist": Checklist,
  "list.detailed": Detailed,
  "list.included_excluded": IncludedExcluded,
  "list.numbered": Numbered,
  "list.features_feature_item_numbered_list": FeatureList,
  "list.portfolio_image_left_numbered_project_list": ProjectList,
} satisfies Record<string, Layout>;
