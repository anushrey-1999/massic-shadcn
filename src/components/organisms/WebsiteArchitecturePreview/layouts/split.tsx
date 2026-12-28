import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { Field, ImageSlot, Markdown, assetOf, fieldOf, records, textOf } from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, type Layout, type LayoutProps } from "./shared";

const split = "grid min-w-0 items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12 [&>*:only-child]:col-span-full";
const copy = "@container flex min-w-0 flex-col gap-5";

function Features({ fields, bullets, rows }: { fields: Fields; bullets?: boolean; rows?: boolean }) {
  const items = records(fields, "items").filter((item) =>
    ["title", "description", "icon"].some((field) => textOf(item, field).trim()));
  if (!items.length) return null;
  return (
    <ul className={cn("grid min-w-0 gap-4", bullets && "list-disc pl-5", rows && "gap-x-6 @xl:grid-cols-2")}>
      {items.map((item) => (
        <li key={fieldOf(item, "title").path} className={cn(
          rows && "min-w-0 border-t pt-3",
          !rows && !bullets && "rounded-lg border bg-background p-4",
        )}>
          <div className="flex items-start gap-3">
            <SectionIcon value={textOf(item, "icon")} />
            <div className="min-w-0 space-y-1">
              <h3 className="text-lg font-medium empty:hidden"><Field source={fieldOf(item, "title")} /></h3>
              <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const FeatureList: Layout = ({ fields, first }) => {
  const asset = assetOf(fields.image_ref);
  const intro = <Intro fields={fields} first={first} />;
  const actions = <Actions fields={fields} compact className="@max-sm:[&>*]:w-full" />;
  const image = <ImageSlot fields={fields} name="image_ref" frame="split" />;
  if (!asset?.url.trim() && !asset?.alt.trim()) {
    return (
      <div className="space-y-6">
        {intro}
        <Features fields={fields} rows />
        {actions}
        {image}
      </div>
    );
  }
  return (
    <div className={cn(split, "items-start")}>
      <div className={copy}>{intro}{actions}{image}</div>
      <Features fields={fields} />
    </div>
  );
};

const BulletCopy: Layout = ({ fields, first }) => (
  <div className={copy}>
    <Intro fields={fields} first={first} />
    <Features fields={fields} bullets />
    <Actions fields={fields} />
  </div>
);

const BulletsLeft: Layout = (props) => (
  <div className={split}>
    <BulletCopy {...props} />
    <ImageSlot fields={props.fields} name="image_ref" frame="split" />
  </div>
);

const BulletsRight: Layout = (props) => (
  <div className={split}>
    <ImageSlot fields={props.fields} name="image_ref" frame="split" />
    <BulletCopy {...props} />
  </div>
);

const styles = {
  plain: "grid gap-3",
  icons: "grid gap-5 @xs:grid-cols-2",
  rows: "grid gap-4 divide-y [&>div]:pb-4",
  subheadings: "grid gap-5 @xs:grid-cols-2 [&_h3]:text-xl",
  grid: "grid gap-4 @xs:grid-cols-2 [&>div]:rounded-lg [&>div]:border [&>div]:p-3",
  lead: "grid gap-4",
  logos: "flex flex-wrap items-center gap-5 border-t pt-5 [&_svg]:size-8",
  stats: "grid grid-cols-2 gap-5 [&_h3]:text-3xl [&_h3]:tabular-nums",
};

function ImageFeature({ fields, first, style }: LayoutProps & { style: keyof typeof styles }) {
  const extras = records(fields, "extras");
  const lead = style === "lead" && extras[0] ? textOf(extras[0], "icon") : "";
  return (
    <div className={split}>
      <div className={copy}>
        {lead && <div className="[&_svg]:size-10"><SectionIcon value={lead} /></div>}
        <Intro fields={fields} first={first} />
        {style === "rows" && <Actions fields={fields} />}
        <div className={cn("min-w-0 empty:hidden", styles[style])}>
          {extras.map((extra, index) => (
            <div key={index} className={cn("min-w-0 space-y-2 empty:hidden", (style === "rows" || style === "logos") && "flex items-start gap-3")}>
              {!(lead && index === 0) && <SectionIcon value={textOf(extra, "icon")} />}
              {(textOf(extra, "title") || textOf(extra, "text")) && (
                <div className="min-w-0 space-y-1">
                  <h3 className="text-lg leading-tight font-medium empty:hidden"><Field source={fieldOf(extra, "title")} /></h3>
                  <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(extra, "text")} /></p>
                </div>
              )}
              {style === "grid" && <Actions fields={extra} compact />}
            </div>
          ))}
        </div>
        {style !== "rows" && <Actions fields={fields} />}
      </div>
      <ImageSlot fields={fields} name="image_ref" frame="split" />
    </div>
  );
}

const ImageText: Layout = (props) => <ImageFeature {...props} style="plain" />;
const IconButtons: Layout = (props) => <ImageFeature {...props} style="icons" />;
const IconRows: Layout = (props) => <ImageFeature {...props} style="rows" />;
const Subheadings: Layout = (props) => <ImageFeature {...props} style="subheadings" />;
const IconGrid: Layout = (props) => <ImageFeature {...props} style="grid" />;
const LeadIcon: Layout = (props) => <ImageFeature {...props} style="lead" />;
const LogoRow: Layout = (props) => <ImageFeature {...props} style="logos" />;
const Stats: Layout = (props) => <ImageFeature {...props} style="stats" />;

const DualText: Layout = ({ fields, first }) => (
  <div className="grid min-w-0 gap-6 @xl:grid-cols-2 @2xl:gap-12">
    {records(fields, "items").map((item, index) => {
      const Heading = first && index === 0 ? "h1" : "h2";
      const body = fieldOf(item, "body");
      return (
        <div key={index} className={copy}>
          <Heading className="text-2xl leading-tight font-medium empty:hidden"><Field source={fieldOf(item, "heading")} /></Heading>
          <Markdown text={body.text} fieldPath={body.path} />
        </div>
      );
    })}
  </div>
);

const VideoText: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className="min-w-0 space-y-3 has-[>div:only-child:empty]:hidden">
      <ImageSlot fields={fields} name="video_ref" video frame="split" />
      <div className={cn("empty:hidden", assetOf(fields.video_ref)?.url && "max-w-36")}>
        <ImageSlot fields={fields} name="poster_ref" frame="media" />
      </div>
    </div>
    <div className={copy}>
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
  </div>
);

export default {
  "split.feature_list": FeatureList,
  "split.features_bullet_list_left_image_right": BulletsLeft,
  "split.features_image_left_bullet_list_right": BulletsRight,
  "split.image_text": ImageText,
  "split.features_2_icon_features_buttons_image_right": IconButtons,
  "split.features_2_icon_features_image_right": IconRows,
  "split.features_2_subheadings_button_image_right": Subheadings,
  "split.features_2x2_icon_features_image_right": IconGrid,
  "split.features_icon_text_left_image_right": LeadIcon,
  "split.features_text_logo_row_image_right": LogoRow,
  "split.features_text_with_2_stats_image_right": Stats,
  "split.text_text": DualText,
  "split.video_text": VideoText,
} satisfies Record<string, Layout>;
