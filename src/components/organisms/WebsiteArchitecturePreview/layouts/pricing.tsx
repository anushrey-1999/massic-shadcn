"use client";

import { useContext, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { ArchitectureExportMode, Field, boolOf, fieldOf, pathOf, records, textOf } from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, type Layout } from "./shared";

function Inclusions({ fields, split = false }: { fields: Fields; split?: boolean }) {
  if (!Array.isArray(fields.inclusions)) return null;
  const { path } = fieldOf(fields, "inclusions");
  return (
    <ul className={cn("grid gap-3 empty:hidden", split && "@3xl:grid-cols-2")}>
      {fields.inclusions.map((text, i) => typeof text === "string" && text && (
        <li key={i} className="flex items-start gap-2">
          <Check aria-hidden className="mt-1 size-4 shrink-0" />
          <Field source={{ path: `${path}.${i}`, text }} />
        </li>
      ))}
    </ul>
  );
}

function Price({ plan, yearly }: { plan: Fields; yearly?: boolean }) {
  const exporting = useContext(ArchitectureExportMode);
  const monthly = fieldOf(plan, "price");
  const annual = fieldOf(plan, "yearly_price");
  const alternate = yearly !== undefined && Boolean(annual.text.trim());
  return (
    <div className="space-y-2">
      <p className="text-3xl font-medium tabular-nums empty:hidden">
        {exporting && alternate && monthly.text && "Monthly: "}
        <Field source={yearly && alternate ? annual : monthly} />
      </p>
      {exporting && alternate && <p>Yearly: <Field source={annual} /></p>}
      <p className="text-sm text-muted-foreground empty:hidden">
        <Field source={fieldOf(plan, "price_note")} />
      </p>
    </div>
  );
}

function Plans({ items, compact = false, yearly }: { items: Fields[]; compact?: boolean; yearly?: boolean }) {
  const billing = yearly !== undefined;
  return (
    <div className={cn("grid gap-4 @xl:grid-cols-2", items.length === 3 && "@3xl:grid-cols-3", items.length >= 4 && "@4xl:grid-cols-4")}>
      {items.map((item, i) => (
        <article key={i} className={cn(
          "flex min-w-0 flex-col gap-5 rounded-lg border p-5",
          boolOf(item, "featured") && "border-foreground bg-muted ring-1 ring-foreground",
        )}>
          <div className={compact ? "flex items-center gap-3" : "space-y-3"}>
            <SectionIcon value={textOf(item, "icon")} />
            <h3 className="text-xl font-medium empty:hidden"><Field source={fieldOf(item, "name")} /></h3>
          </div>
          <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
          <Price plan={item} yearly={yearly} />
          {billing && <Actions fields={item} />}
          <Inclusions fields={item} />
          {!billing && <div className="mt-auto empty:hidden"><Actions fields={item} /></div>}
        </article>
      ))}
    </div>
  );
}

const Cards: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <Plans items={records(fields, "items")} />
  </div>
);

const BillingToggle: Layout = ({ fields, first }) => {
  const [yearly, setYearly] = useState(false);
  const exporting = useContext(ArchitectureExportMode);
  const items = records(fields, "items");
  const toggle = !exporting && items.some(item => textOf(item, "yearly_price").trim());
  return (
    <div className="space-y-6">
      <Intro fields={fields} first={first} center />
      {toggle && (
        <div className="mx-auto flex w-fit rounded-lg bg-muted p-1">
          {["Monthly", "Yearly"].map((label, i) => (
            <button key={label} type="button" aria-pressed={yearly === Boolean(i)} onClick={() => setYearly(Boolean(i))}
              className="cursor-pointer rounded-md px-4 py-2 text-sm text-muted-foreground hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs">
              {label}
            </button>
          ))}
        </div>
      )}
      <Plans items={items} yearly={toggle && yearly} />
    </div>
  );
};

const FourPlans: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <Plans items={records(fields, "items")} compact />
  </div>
);

const Comparison: Layout = ({ fields, first }) => {
  const plans = records(fields, "plans");
  const groups = records(fields, "groups");
  const width = Math.max(plans.length, ...groups.flatMap(group =>
    records(group, "rows").map(row => Array.isArray(row.values) ? row.values.length : 0)));
  return (
    <div className="space-y-6">
      <Intro fields={fields} first={first} center />
      <div className="overflow-x-auto">
        <table className="w-full">
          {plans.length > 0 && (
            <thead><tr>
              <td />
              {plans.map((plan, i) => (
                <th key={i} scope="col" className="min-w-48 space-y-4 p-4 align-bottom font-normal">
                  <h3 className="text-xl font-medium empty:hidden"><Field source={fieldOf(plan, "name")} /></h3>
                  <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(plan, "description")} /></p>
                  <Price plan={plan} />
                  <Actions fields={plan} center />
                </th>
              ))}
            </tr></thead>
          )}
          {groups.map((group, i) => (
            <tbody key={i}>
              {textOf(group, "title") && (
                <tr><th scope="rowgroup" colSpan={width + 1} className="bg-muted p-3 text-left font-medium">
                  <Field source={fieldOf(group, "title")} />
                </th></tr>
              )}
              {records(group, "rows").map(row => (
                <tr key={pathOf(row)} className="border-t">
                  <th scope="row" className="min-w-32 p-3 text-left font-medium"><Field source={fieldOf(row, "label")} /></th>
                  {Array.isArray(row.values) && row.values.map((value, index) => (
                    <td key={index} className="min-w-28 p-3 text-center">
                      <Field literal source={{ path: `${pathOf(row)}.values.${index}`, text: typeof value === "string" ? value : "" }} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
};

const Featured: Layout = ({ fields, first }) => {
  const Title = textOf(fields, "heading") ? "h3" : first ? "h1" : "h2";
  return (
    <div className="grid items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12">
      <div className="@container space-y-6">
        <Intro fields={fields} first={first} />
        {records(fields, "features").map((feature, i) => (
          <div key={i} className="flex items-start gap-4">
            <SectionIcon value={textOf(feature, "icon")} />
            <div className="space-y-1">
              <h3 className="text-lg font-medium empty:hidden"><Field source={fieldOf(feature, "title")} /></h3>
              <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(feature, "description")} /></p>
            </div>
          </div>
        ))}
      </div>
      <article className="space-y-5 rounded-lg border p-6">
        <Title className="text-2xl font-medium empty:hidden"><Field source={fieldOf(fields, "plan_name", "name")} /></Title>
        <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "plan_description")} /></p>
        <p className="text-4xl font-medium empty:hidden"><Field source={fieldOf(fields, "price")} /></p>
        <Inclusions fields={fields} split />
        <Actions fields={fields} />
      </article>
    </div>
  );
};

const SimpleList: Layout = ({ fields, first }) => (
  <div className="mx-auto max-w-3xl space-y-6">
    <Intro fields={fields} first={first} />
    <div className="divide-y">
      {records(fields, "items").map((item, i) => (
        <div key={i} className="flex items-baseline justify-between gap-6 py-4">
          <div className="space-y-1">
            <h3 className="text-lg font-medium empty:hidden"><Field source={fieldOf(item, "name")} /></h3>
            <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
          </div>
          <span className="text-right text-xl font-medium tabular-nums"><Field source={fieldOf(item, "price")} /></span>
        </div>
      ))}
    </div>
  </div>
);

export default {
  "pricing.cards": Cards,
  "pricing.3_plans_monthly_yearly_toggle": BillingToggle,
  "pricing.4_plan_cards": FourPlans,
  "pricing.comparison": Comparison,
  "pricing.featured": Featured,
  "pricing.simple_list": SimpleList,
} satisfies Record<string, Layout>;
