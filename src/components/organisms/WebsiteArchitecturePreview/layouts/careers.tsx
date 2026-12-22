import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { CtaView, Field, FieldList, fieldOf, linkOf, records } from "../architecture-section-fields";
import { Intro, type Layout } from "./shared";

function Job({ job, department }: { job: Fields; department?: Fields }) {
  const link = linkOf(job.apply_link_ref);
  return (
    <article className={department
      ? "flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-background p-6"
      : "flex min-w-0 flex-col gap-3 border-t border-border py-5 @xl:flex-row @xl:justify-between"}>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          <h4 className="text-lg leading-snug font-medium empty:hidden"><Field source={fieldOf(job, "title")} /></h4>
          {department && (
            <span className="rounded bg-muted px-2 py-1 text-xs empty:hidden"><Field source={fieldOf(department, "title")} /></span>
          )}
        </div>
        <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(job, "description")} /></p>
        <p className="text-sm empty:hidden">
          <FieldList sources={[fieldOf(job, "location"), fieldOf(job, "contract_type")]} />
        </p>
      </div>
      {link?.url && <div className={department ? "mt-auto" : "shrink-0"}><CtaView cta={{ text: "Apply", url: link.url }} secondary /></div>}
    </article>
  );
}

function Departments({ fields }: { fields: Fields }) {
  return records(fields, "groups").map((group, index) => (
    <details key={index} open={index === 0 || !fieldOf(group, "title").text} className="border-t border-border last:border-b">
      <summary className="cursor-pointer py-4 text-xl font-medium empty:hidden"><Field source={fieldOf(group, "title")} /></summary>
      {records(group, "jobs").map((job, i) => <Job key={i} job={job} />)}
    </details>
  ));
}

const Accordion: Layout = ({ fields, first }) => (
  <div className="mx-auto w-full max-w-prose space-y-8">
    <Intro fields={fields} first={first} center />
    <div><Departments fields={fields} /></div>
  </div>
);

const WideAccordion: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <Intro fields={fields} first={first} center />
    <div><Departments fields={fields} /></div>
  </div>
);

function DepartmentCards({ fields, layout }: { fields: Fields; layout: "split" | "grid" | "stack" }) {
  return records(fields, "groups").map((group, index) => (
    <div key={index} className={layout === "split" ? "grid gap-6 @2xl:grid-cols-[1fr_2fr]" : "space-y-4"}>
      <div className="min-w-0 space-y-2">
        <h3 className="text-xl font-medium empty:hidden"><Field source={fieldOf(group, "title")} /></h3>
        <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(group, "description")} /></p>
      </div>
      <div className={layout === "grid" ? "grid gap-6 @xl:grid-cols-2" : "grid min-w-0 gap-4"}>
        {records(group, "jobs").map((job, i) => <Job key={i} job={job} department={group} />)}
      </div>
    </div>
  ));
}

const JobCards: Layout = ({ fields, first }) => (
  <div className="space-y-10">
    <Intro fields={fields} first={first} />
    <DepartmentCards fields={fields} layout="split" />
  </div>
);

const CardGrid: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <Intro fields={fields} first={first} center />
    <DepartmentCards fields={fields} layout="grid" />
  </div>
);

const StackedCards: Layout = ({ fields, first }) => (
  <div className="grid gap-6 @2xl:grid-cols-[2fr_3fr] @2xl:gap-12">
    <div className="@container min-w-0"><Intro fields={fields} first={first} /></div>
    <div className="min-w-0 space-y-8"><DepartmentCards fields={fields} layout="stack" /></div>
  </div>
);

export default {
  "careers.accordion": Accordion,
  "careers.career_department_accordion_wide_column": WideAccordion,
  "careers.job_cards": JobCards,
  "careers.career_2_column_job_card_grid": CardGrid,
  "careers.career_heading_left_stacked_job_cards": StackedCards,
} satisfies Record<string, Layout>;
