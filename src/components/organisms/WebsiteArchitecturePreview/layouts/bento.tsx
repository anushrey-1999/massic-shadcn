import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { boolOf, Field, fieldOf, ImageSlot, records, textOf } from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, type Layout } from "./shared";

function Copy({ item, large }: { item: Fields; large: boolean }) {
  return (
    <>
      <h3 className={cn("font-medium leading-tight empty:hidden", large ? "text-2xl @3xl:text-3xl" : "text-lg")}>
        <Field source={fieldOf(item, "title")} />
      </h3>
      <p className="max-w-prose leading-relaxed empty:hidden"><Field source={fieldOf(item, "description")} /></p>
    </>
  );
}

function FeatureCards({ fields, single }: { fields: Fields; single: boolean }) {
  const items = records(fields, "items");
  const featured = items.findIndex(item => boolOf(item, "emphasis"));
  return (
    <div className="grid min-w-0 grid-flow-dense gap-4 empty:hidden @xl:grid-cols-2 @4xl:grid-cols-4">
      {items.map((item, index) => {
        const large = single
          ? index === (featured < 0 ? items.length - 1 : featured)
          : featured < 0 ? index === 0 || (items.length > 4 && index === items.length - 1) : boolOf(item, "emphasis");
        return (
          <article key={index} className={cn(
            "flex min-w-0 flex-col gap-3 rounded-lg border p-6 empty:hidden",
            large && "justify-end bg-muted @xl:col-span-2 @4xl:row-span-2 @4xl:p-8",
            single && large && "@4xl:col-start-3 @4xl:row-start-1",
          )}>
            <ImageSlot fields={item} name="image_ref" frame="media" />
            <SectionIcon value={textOf(item, "icon")} />
            <p className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "eyebrow")} /></p>
            <Copy item={item} large={large} />
            <Actions fields={item} compact />
          </article>
        );
      })}
    </div>
  );
}

const Features: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <FeatureCards fields={fields} single={false} />
  </div>
);

const OneLarge: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <FeatureCards fields={fields} single />
  </div>
);

function MediaTiles({ fields, dark }: { fields: Fields; dark: boolean }) {
  const items = records(fields, "items");
  const lead = items.findIndex(item => item.kind === "image" || (item.kind !== "text" && item.image_ref));
  return (
    <div className="grid min-w-0 grid-flow-dense gap-4 empty:hidden @xl:grid-cols-2 @4xl:grid-cols-4">
      {items.map((item, index) => {
        const large = dark ? index === lead : item.kind === "image" || (item.kind !== "text" && !!item.image_ref);
        return (
          <article key={index} className={cn(
            "flex min-w-0 flex-col overflow-hidden rounded-lg empty:hidden",
            large && "@xl:col-span-2",
            large && dark && "@4xl:row-span-2",
            dark ? "bg-background text-foreground" : "bg-foreground text-background",
          )}>
            <div className="flex-1 empty:hidden [&_img]:h-full [&>[data-architecture-image]]:h-full">
              <ImageSlot fields={item} name="image_ref" frame={large && dark ? "portrait" : "split"} />
            </div>
            {(textOf(item, "icon") || textOf(item, "title") || textOf(item, "description")) && (
              <div className="flex flex-col gap-3 p-5 [&_svg]:text-current">
                <SectionIcon value={textOf(item, "icon")} />
                <Copy item={item} large={large} />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

const Media: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <MediaTiles fields={fields} dark={false} />
  </div>
);

const DarkMedia: Layout = ({ fields, first }) => (
  <div className="space-y-6 rounded-lg bg-foreground p-6 text-background [&_header]:text-background">
    <div className="[&_*]:text-inherit"><Intro fields={fields} first={first} /></div>
    <MediaTiles fields={fields} dark />
  </div>
);

export default {
  "bento.features": Features,
  "bento.features_card_grid_4_small_1_large": OneLarge,
  "bento.media": Media,
  "bento.features_dark_large_image_4_image_tiles": DarkMedia,
} satisfies Record<string, Layout>;
