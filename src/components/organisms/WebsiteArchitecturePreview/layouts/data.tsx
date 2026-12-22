import { Check, Minus, X } from "lucide-react";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { Field, fieldOf, pathOf, records, textOf } from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, type Layout } from "./shared";

const tones = ["bg-foreground", "bg-muted-foreground", "bg-border"];

const Chart: Layout = ({ fields, first }) => {
  const labels = Array.isArray(fields.labels) ? fields.labels : [];
  const series = records(fields, "series").map((item, i) => ({
    name: fieldOf(item, "name"),
    tone: tones[i % tones.length],
    values: Array.isArray(item.values) ? item.values.map(v => typeof v === "number" && Number.isFinite(v) ? v : null) : [],
  }));
  const values = series.flatMap(s => s.values).filter((v): v is number => v !== null);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const range = max - min || 1;
  const count = Math.max(labels.length, ...series.map(s => s.values.length));
  return (
    <div className="space-y-6">
      <Intro fields={fields} first={first} />
      {(textOf(fields, "chart_title") || count > 0 || series.length > 0) && (
        <figure className="space-y-4 rounded-lg border p-4 @xl:p-6">
          <figcaption className="text-xl font-medium empty:hidden"><Field source={fieldOf(fields, "chart_title")} /></figcaption>
          <div className="flex flex-wrap gap-4 text-sm empty:hidden">
            {series.map(s => s.name.text && (
              <span key={s.name.path} className="flex items-center gap-2">
                <span className={`size-3 rounded-sm ${s.tone}`} /><Field source={s.name} />
              </span>
            ))}
          </div>
          <div className="flex gap-3 overflow-x-auto text-center text-xs">
            {Array.from({ length: count }, (_, i) => (
              <div key={i} className="min-w-14 flex-1 space-y-2">
                <div className="relative flex h-52 justify-center gap-1">
                  <span className="absolute inset-x-0 border-t" style={{ bottom: `${-min / range * 100}%` }} />
                  {series.map(s => {
                    const v = s.values[i];
                    if (v == null) return <span key={s.name.path} className="max-w-12 flex-1" />;
                    const label = [s.name.text, v].filter(part => part !== "").join(": ");
                    return (
                      <div key={s.name.path} className="relative max-w-12 flex-1" title={label}>
                        <span className="sr-only">{label}</span>
                        <span className={`absolute inset-x-0 ${s.tone}`} style={{
                          bottom: `${(Math.min(v, 0) - min) / range * 100}%`,
                          height: `${Math.abs(v) / range * 100}%`,
                        }} />
                      </div>
                    );
                  })}
                </div>
                <Field source={{ path: `${pathOf(fields)}.labels.${i}`, text: typeof labels[i] === "string" ? labels[i] : "" }} />
              </div>
            ))}
          </div>
        </figure>
      )}
      <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "source")} /></p>
    </div>
  );
};

export function ComparisonRows({ fields }: { fields: Fields }) {
  return records(fields, "rows").map(row => {
    const label = fieldOf(row, "label");
    return (
      <tr key={label.path} className="border-t">
        <th scope="row" className="min-w-32 p-3 text-left font-medium"><Field source={label} /></th>
        {Array.isArray(row.values) && row.values.map((value, i) => {
          const mark = typeof value === "string" ? value.trim().toLowerCase() : "";
          const Icon = ["yes", "true", "✓", "✔"].includes(mark) ? Check : ["no", "false", "✗", "✕", "×"].includes(mark) ? X : null;
          return (
            <td key={i} className="min-w-28 p-3 text-center">
              {Icon && <Icon aria-hidden className="mx-auto size-5" />}
              <span className={Icon ? "sr-only" : undefined}>
                <Field source={{ path: `${pathOf(row)}.values.${i}`, text: typeof value === "string" ? value : "" }} />
              </span>
            </td>
          );
        })}
      </tr>
    );
  });
}

function Option({ item }: { item: Fields }) {
  return (
    <div className="space-y-2 empty:hidden">
      <SectionIcon value={textOf(item, "icon")} />
      <h3 className="text-xl font-medium empty:hidden"><Field source={fieldOf(item, "name")} /></h3>
      <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
    </div>
  );
}

const ComparisonTable: Layout = ({ fields, first }) => {
  const columns = records(fields, "columns");
  return (
    <div className="space-y-6">
      <Intro fields={fields} first={first} center />
      <div className="overflow-x-auto">
        <table className="w-full">
          {columns.length > 0 && (
            <thead><tr>
              <td />
              {columns.map((item, i) => (
                <th key={i} scope="col" className="min-w-40 p-4 align-top font-normal [&_svg]:mx-auto"><Option item={item} /></th>
              ))}
            </tr></thead>
          )}
          <tbody><ComparisonRows fields={fields} /></tbody>
        </table>
      </div>
      <Actions fields={fields} center />
    </div>
  );
};

function ValueRows({ items }: { items: Fields[] }) {
  return (
    <dl className="divide-y empty:hidden">
      {items.map((item, i) => (
        <div key={i} className="grid grid-cols-2 gap-4 py-3">
          <dt className="text-muted-foreground"><Field source={fieldOf(item, "label")} /></dt>
          <dd className="text-right font-medium"><Field source={fieldOf(item, "value")} /></dd>
        </div>
      ))}
    </dl>
  );
}

const OptionCards: Layout = ({ fields, first }) => {
  const items = records(fields, "items");
  return (
    <div className="space-y-6">
      <Intro fields={fields} first={first} center />
      <div className={`grid gap-6 @xl:grid-cols-2 ${items.length === 3 ? "@3xl:grid-cols-3" : ""}`}>
        {items.map((item, i) => (
          <article key={i} className="space-y-4 rounded-lg border p-6">
            <Option item={item} />
            <ValueRows items={records(item, "values")} />
            <ul className="space-y-3 empty:hidden">
              {records(item, "features").map((feature, j) => (
                <li key={j} className="flex items-start gap-2">
                  {typeof feature.included === "boolean" && (feature.included
                    ? <Check aria-label="Included" className="mt-1 size-4 shrink-0" />
                    : <X aria-label="Not included" className="mt-1 size-4 shrink-0 text-muted-foreground" />)}
                  <Field source={fieldOf(feature, "text")} />
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
};

const ProsCons: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <div className="grid gap-6 @xl:grid-cols-2">
      {(["pros", "cons"] as const).map(key => {
        const items = fields[key];
        const Marker = key === "pros" ? Check : Minus;
        const Heading = first && (key === "pros" || !fields.pros_heading) ? "h1" : "h2";
        return (
          <div key={key} className="space-y-4 empty:hidden">
            <Heading className="text-2xl font-medium empty:hidden"><Field source={fieldOf(fields, `${key}_heading`)} /></Heading>
            {Array.isArray(items) && items.map((text, i) => typeof text === "string" && text && (
              <div key={i} className="flex gap-2">
                <Marker aria-hidden className="mt-1 size-4 shrink-0" />
                <Field source={{ path: `${pathOf(fields)}.${key}.${i}`, text }} />
              </div>
            ))}
          </div>
        );
      })}
    </div>
    <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "note")} /></p>
  </div>
);

const Specifications: Layout = ({ fields, first }) => (
  <div className="mx-auto max-w-3xl space-y-6">
    <Intro fields={fields} first={first} />
    <ValueRows items={records(fields, "items")} />
  </div>
);

export default {
  "data.chart": Chart,
  "data.comparison_table": ComparisonTable,
  "data.option_cards": OptionCards,
  "data.pros_cons": ProsCons,
  "data.specifications": Specifications,
} satisfies Record<string, Layout>;
