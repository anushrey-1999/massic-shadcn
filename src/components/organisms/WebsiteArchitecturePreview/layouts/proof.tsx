import { Check, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { CtaView, Field, ImageSlot, Markdown, PreviewLink, fieldOf, linkOf, numberOf, records, textOf } from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, type Layout, type LayoutProps } from "./shared";

const split = "grid items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12";
const numeric = "text-3xl font-medium tracking-tight tabular-nums @lg:text-4xl";

export function SplitIntro({ fields, first }: LayoutProps) {
  const body = fieldOf(fields, "body");
  return (
    <div className={split}>
      <Intro fields={{ eyebrow: fields.eyebrow, heading: fields.heading }} first={first} />
      <div className="space-y-4 empty:hidden">
        <Markdown text={body.text} fieldPath={body.path} />
        <Actions fields={fields} />
      </div>
    </div>
  );
}

const BeforeAfter: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    {(Array.isArray(fields.items) ? records(fields, "items") : fields.before || fields.after ? [fields] : []).map((item, i) => (
      <figure key={i} className="space-y-3 text-center">
        <div className="grid grid-cols-2 gap-4">
          {["before", "after"].map(key => (textOf(item, key) || item[`${key}_image_ref`]) && (
            <div key={key} className="space-y-3 rounded-lg bg-muted p-4 only:col-span-full @xl:p-8">
              <ImageSlot fields={item} name={`${key}_image_ref`} />
              <p className="text-sm text-muted-foreground capitalize">{key}</p>
              {textOf(item, key) && <div className={numeric}><Field source={fieldOf(item, key)} /></div>}
            </div>
          ))}
        </div>
        <figcaption className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "caption")} /></figcaption>
      </figure>
    ))}
  </div>
);

const CredentialGrid: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <SplitIntro fields={fields} first={first} />
    <div className="grid gap-6 @xl:grid-cols-2 @3xl:grid-cols-3">
      {records(fields, "items").map((item, i) => (
        <div key={i} className="space-y-2">
          <div className="max-w-32 empty:hidden [&_img]:h-14 [&_img]:object-left">
            <ImageSlot fields={item} name="logo_ref" />
          </div>
          <SectionIcon value={textOf(item, "icon")} />
          <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "label")} /></p>
          <h3 className="text-xl font-medium empty:hidden"><Field source={fieldOf(item, "title")} /></h3>
          <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
        </div>
      ))}
    </div>
  </div>
);

function Metrics({ fields, grid = false }: { fields: Fields; grid?: boolean }) {
  const items = records(fields, "items");
  return (
    <div className={cn("grid gap-6 @sm:grid-cols-2", !grid && (items.length === 4 ? "@3xl:grid-cols-4" : "@2xl:grid-cols-3"))}>
      {items.map((item, i) => (
        <div key={i} className="space-y-2">
          <p className={numeric}><Field source={fieldOf(item, "value")} /></p>
          <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "label")} /></p>
        </div>
      ))}
    </div>
  );
}

const KpiStrip: Layout = ({ fields, first }) => (
  <div className="space-y-8 text-center">
    <Intro fields={fields} first={first} center />
    <Metrics fields={fields} />
    <Actions fields={fields} center />
  </div>
);

const SplitStats: Layout = props => (
  <div className="space-y-8">
    <SplitIntro {...props} />
    <Metrics fields={props.fields} />
  </div>
);

function StatIntro({ fields, first }: LayoutProps) {
  return (
    <div className="@container space-y-4 empty:hidden">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
  );
}

const StatsGrid: Layout = props => (
  <div className={split}>
    <StatIntro {...props} />
    <Metrics fields={props.fields} grid />
  </div>
);

function Logos({ fields, cards = false }: { fields: Fields; cards?: boolean }) {
  return records(fields, "items").map((item, i) => (
    <div key={i} className={cn("min-w-0 space-y-2 text-center", cards && "rounded-lg border p-6")}>
      <div className={cards ? "space-y-2" : "flex items-center justify-center gap-2"}>
        <div className={cn("min-w-0 max-w-40 empty:hidden [&_img]:h-14", cards && "mx-auto")}>
          <ImageSlot fields={item} name="logo_ref" />
        </div>
        <p className="font-medium empty:hidden"><Field source={fieldOf(item, "name")} /></p>
      </div>
      <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
    </div>
  ));
}

const LogoWall: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} center />
    <div className="flex flex-wrap items-center justify-center gap-6 [&>*]:w-36"><Logos fields={props.fields} /></div>
  </div>
);

const LogoCards: Layout = props => {
  const view = linkOf(props.fields.view_all_ref);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 empty:hidden">
        <Intro {...props} />
        {view?.url && <CtaView cta={{ text: "View all", url: view.url }} secondary />}
      </div>
      <div className="grid gap-4 @xl:grid-cols-2 @3xl:grid-cols-3"><Logos fields={props.fields} cards /></div>
    </div>
  );
};

const LogoStrip: Layout = props => (
  <div className="space-y-4">
    <Intro {...props} center />
    <div className="flex items-center gap-6 overflow-x-auto py-3 [&>*]:min-w-28 [&>*]:flex-1">
      <Logos fields={props.fields} />
    </div>
  </div>
);

const LogoSplit: Layout = props => (
  <div className={split}>
    <StatIntro {...props} />
    <div className="grid grid-cols-2 items-center gap-6 only:col-span-full @4xl:grid-cols-3"><Logos fields={props.fields} /></div>
  </div>
);

export function Stars({ item }: { item: Fields }) {
  const rating = numberOf(item, "rating");
  if (!rating || !Number.isFinite(Number(rating))) return null;
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className="relative">
          <Star aria-hidden className="size-4 opacity-40" />
          <span className="absolute inset-0 overflow-hidden" style={{ width: `${Math.min(1, Math.max(0, Number(rating) - i)) * 100}%` }}>
            <Star aria-hidden className="size-4 fill-current" />
          </span>
        </span>
      ))}
    </span>
  );
}

function Ratings({ fields, dark = false }: { fields: Fields; dark?: boolean }) {
  const items = records(fields, "items");
  return (
    <div className={cn("grid gap-4 text-center @xl:grid-cols-2 empty:hidden",
      items.length === 3 && "@3xl:grid-cols-3", items.length === 4 && "@4xl:grid-cols-4",
      dark && "rounded-lg bg-foreground p-5 text-background")}>
      {items.map((item, i) => {
        const count = numberOf(item, "review_count");
        return (
          <div key={i} className={cn("space-y-2", !dark && "rounded-lg border p-6")}>
            {dark && <div className="mx-auto max-w-32 empty:hidden [&_img]:h-14"><ImageSlot fields={item} name="logo_ref" /></div>}
            <PreviewLink url={linkOf(item.link_ref)?.url} className="underline underline-offset-4">
              <Field source={fieldOf(item, "platform")} />
            </PreviewLink>
            <p className={numeric}>{numberOf(item, "rating")}</p>
            <Stars item={item} />
            {count && <p className="text-sm">{count} {count === "1" ? "review" : "reviews"}</p>}
            <p className="text-sm empty:hidden"><Field source={fieldOf(item, "description")} /></p>
          </div>
        );
      })}
    </div>
  );
}

const RatingCards: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} center />
    <Ratings fields={props.fields} />
    <Actions fields={props.fields} center />
  </div>
);

const RatingStrip: Layout = props => (
  <div className="space-y-4">
    <Intro {...props} />
    <Ratings fields={props.fields} dark />
    <Actions fields={props.fields} />
  </div>
);

const Result: Layout = ({ fields, first }) => {
  const Title = first ? "h1" : "h2";
  return (
    <div className="mx-auto max-w-3xl space-y-4 rounded-lg bg-muted p-6 text-center @xl:p-12">
      <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "eyebrow")} /></p>
      <p className="text-5xl font-medium tracking-tight empty:hidden @xl:text-7xl"><Field source={fieldOf(fields, "value")} /></p>
      <Title className="text-2xl font-medium empty:hidden"><Field source={fieldOf(fields, "title")} /></Title>
      <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "description")} /></p>
    </div>
  );
};

function Stats({ fields, className }: { fields: Fields; className: string }) {
  return records(fields, "items").map((item, i) => (
    <article key={i} className={cn("min-w-0 space-y-2", className)}>
      {textOf(item, "category") && <p className="text-sm text-muted-foreground"><Field source={fieldOf(item, "category")} /></p>}
      <p className={cn(numeric, "stat-value")}><Field source={fieldOf(item, "value")} /></p>
      <h3 className="text-lg font-medium empty:hidden"><Field source={fieldOf(item, "title")} /></h3>
      <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
    </article>
  ));
}

const StatCards: Layout = props => (
  <div className="grid items-center gap-6 @3xl:grid-cols-[2fr_3fr]">
    <StatIntro {...props} />
    <div className="grid gap-4 @xl:grid-cols-2"><Stats fields={props.fields} className="rounded-lg border p-5" /></div>
  </div>
);

const TwoStats: Layout = props => (
  <div className="space-y-8">
    <SplitIntro {...props} />
    <div className="grid gap-6 @xl:grid-cols-2"><Stats fields={props.fields} className="border-t pt-5" /></div>
  </div>
);

const LargeTiles: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} center />
    <div className="grid gap-4 @xl:grid-cols-2">
      <Stats fields={props.fields} className="rounded-lg bg-muted p-8 text-center @2xl:p-12 @2xl:[&>.stat-value]:text-6xl" />
    </div>
    <Actions fields={props.fields} center />
  </div>
);

const StackedStats: Layout = props => (
  <div className={split}>
    <StatIntro {...props} />
    <div className="divide-y"><Stats fields={props.fields} className="py-5" /></div>
  </div>
);

const TwoStatCards: Layout = props => (
  <div className="grid gap-6 @3xl:grid-cols-[1fr_2fr]">
    <StatIntro {...props} />
    <div className="grid gap-4 @xl:grid-cols-2">
      <Stats fields={props.fields} className="flex flex-col justify-center rounded-lg border bg-muted p-6 @3xl:min-h-64" />
    </div>
  </div>
);

const TrustBar: Layout = ({ fields }) => Array.isArray(fields.items) ? (
  <ul className="grid grid-cols-2 gap-4 rounded-lg bg-foreground p-4 text-sm text-background empty:hidden @2xl:flex @2xl:justify-evenly">
    {fields.items.map((text, i) => typeof text === "string" && text && (
      <li key={i} className="flex items-center gap-2">
        <Check aria-hidden className="size-4 shrink-0" />
        <Field source={{ path: `fields.items.${i}`, text }} />
      </li>
    ))}
  </ul>
) : null;

export default {
  "proof.before_after": BeforeAfter,
  "proof.credential_grid": CredentialGrid,
  "proof.kpi_strip": KpiStrip,
  "proof.stats_split_heading_3_stats_row": SplitStats,
  "proof.stats_text_left_2x2_stats": StatsGrid,
  "proof.logo_wall": LogoWall,
  "proof.logo_6_logo_cards_with_text": LogoCards,
  "proof.logo_single_row_logo_strip": LogoStrip,
  "proof.logo_text_left_logo_grid_right": LogoSplit,
  "proof.rating_cards": RatingCards,
  "proof.stats_dark_rating_strip_4_items": RatingStrip,
  "proof.results_highlight": Result,
  "proof.stat_cards": StatCards,
  "proof.features_split_heading_2_stats": TwoStats,
  "proof.stats_2x2_large_stat_tiles_buttons": LargeTiles,
  "proof.stats_text_left_2_stacked_stats": StackedStats,
  "proof.stats_text_left_2_stat_cards": TwoStatCards,
  "proof.trust_bar": TrustBar,
} satisfies Record<string, Layout>;
