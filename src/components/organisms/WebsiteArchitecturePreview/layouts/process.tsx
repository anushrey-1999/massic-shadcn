import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { Field, fieldOf, ImageSlot, records, textOf } from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, type Layout } from "./shared";

const split = "grid min-w-0 items-start gap-6 @2xl:grid-cols-2 @2xl:gap-12 [&>*:only-child]:col-span-full";

function Step({ item }: { item: Fields }) {
  return (
    <div className="min-w-0 space-y-2">
      <h3 className="text-xl font-medium leading-tight empty:hidden"><Field source={fieldOf(item, "title")} /></h3>
      <p className="leading-relaxed text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
    </div>
  );
}

const Horizontal: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <Actions fields={fields} center />
    <ol className="grid auto-cols-[minmax(9rem,1fr)] grid-flow-col grid-rows-[auto_1rem_auto] overflow-x-auto empty:hidden">
      {records(fields, "items").map((item, index) => (
        <li key={index} className="row-span-3 grid grid-rows-subgrid text-center">
          <div className={cn("space-y-2 px-3 py-4", index % 2 ? "row-start-3" : "row-start-1 self-end")}>
            <h3 className="text-xl font-medium empty:hidden"><Field source={fieldOf(item, "label")} /></h3>
            <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
          </div>
          <div aria-hidden className="relative row-start-2 flex items-center justify-center">
            <span className="absolute inset-x-0 h-px bg-border" />
            <span className="relative size-3 rounded-full bg-foreground" />
          </div>
        </li>
      ))}
    </ol>
  </div>
);

const Illustrated: Layout = ({ fields, first }) => {
  const items = records(fields, "items");
  return (
    <div className="space-y-6">
      <Intro fields={fields} first={first} />
      <ol className={cn("grid gap-6 empty:hidden @xl:grid-cols-2", items.length === 3 ? "@3xl:grid-cols-3" : "@4xl:grid-cols-4")}>
        {items.map((item, index) => (
          <li key={index} className="min-w-0 space-y-4">
            <ImageSlot fields={item} name="image_ref" frame="media" />
            <div className="text-2xl font-medium tabular-nums">{String(index + 1).padStart(2, "0")}</div>
            <Step item={item} />
          </li>
        ))}
      </ol>
    </div>
  );
};

function NumberedSteps({ fields }: { fields: Fields }) {
  return (
    <>
      <ol className="divide-y empty:hidden">
        {records(fields, "items").map((item, index) => (
          <li key={index} className="flex gap-4 py-5">
            <span className="shrink-0 text-2xl font-medium leading-none whitespace-nowrap text-muted-foreground tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <Step item={item} />
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "note")} /></p>
      <Actions fields={fields} />
    </>
  );
}

const Steps: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className="@container min-w-0 space-y-4">
      <Intro fields={fields} first={first} />
      <NumberedSteps fields={fields} />
    </div>
    <ImageSlot fields={fields} name="image_ref" frame="split" />
  </div>
);

const HeadingImageLeft: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className="@container min-w-0 space-y-6 empty:hidden">
      <Intro fields={fields} first={first} />
      <ImageSlot fields={fields} name="image_ref" frame="split" />
    </div>
    <div className="min-w-0 space-y-4"><NumberedSteps fields={fields} /></div>
  </div>
);

function Milestones({ fields, alternating, icons }: { fields: Fields; alternating?: boolean; icons?: boolean }) {
  return (
    <ol className="min-w-0 empty:hidden">
      {records(fields, "items").map((item, index) => {
        const icon = textOf(item, "icon");
        return (
          <li key={index} className={cn(
            "relative grid grid-cols-[2.5rem_1fr] gap-x-4 pb-8 last:pb-0 before:absolute before:top-4 before:bottom-0 before:left-5 before:w-px before:bg-border last:before:hidden",
            alternating && "@2xl:grid-cols-[1fr_2.5rem_1fr] @2xl:before:left-1/2",
          )}>
            <div className={cn("relative row-start-1 flex h-10 items-center justify-center", alternating && "@2xl:col-start-2")}>
              {icons && icon ? (
                <span className="flex size-10 items-center justify-center rounded-full border bg-background"><SectionIcon value={icon} /></span>
              ) : <span className="size-3 rounded-full bg-foreground" />}
            </div>
            <div className={cn(
              "col-start-2 row-start-1 min-w-0 space-y-2 pt-2",
              alternating && (index % 2 ? "@2xl:col-start-3" : "@2xl:col-start-1 @2xl:text-right"),
            )}>
              <div className={cn("flex items-center gap-2 font-medium empty:hidden", alternating && !(index % 2) && "@2xl:justify-end")}>
                {!icons && <SectionIcon value={icon} />}
                <Field source={fieldOf(item, "label")} />
              </div>
              <Step item={item} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const Vertical: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className="@container min-w-0 space-y-4">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
    <Milestones fields={fields} />
  </div>
);

const IconTimeline: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className="@container min-w-0 space-y-4">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
    <Milestones fields={fields} icons />
  </div>
);

const Alternating: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <Milestones fields={fields} alternating />
    <Actions fields={fields} center />
  </div>
);

const HeadingAbove: Layout = ({ fields, first }) => (
  <div className="mx-auto max-w-3xl space-y-6">
    <Intro fields={fields} first={first} />
    <Milestones fields={fields} />
    <Actions fields={fields} />
  </div>
);

export default {
  "process.horizontal": Horizontal,
  "process.illustrated": Illustrated,
  "process.steps": Steps,
  "process.timeline_heading_and_image_left_steps_right": HeadingImageLeft,
  "process.vertical_timeline": Vertical,
  "process.features_text_left_icon_timeline_right": IconTimeline,
  "process.timeline_centered_alternating_timeline": Alternating,
  "process.timeline_heading_above_vertical_timeline": HeadingAbove,
} satisfies Record<string, Layout>;
