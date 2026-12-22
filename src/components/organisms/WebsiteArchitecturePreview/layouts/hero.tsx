import { MapPin, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import {
  CtaView, Field, ImageSlot, LinkView, assetOf, boolOf, ctaIn, fieldOf, linkOf, numberOf, pathOf, records, textOf,
} from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Breadcrumb, SplitHeading } from "./header";
import { Slider } from "./media";
import { Actions, Intro, MapDetailValue, Overlay, Widget, darkCopy, type Layout, type LayoutProps } from "./shared";
import type { AssetFrame } from "../architecture-section-fields";

const columns = "grid min-w-0 items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12 [&>*:only-child]:col-span-full";
const dark = cn("rounded-lg bg-foreground p-6 @2xl:p-10", darkCopy);

function Copy({ fields, first, center }: LayoutProps & { center?: boolean }) {
  return (
    <div className={cn("@container flex min-w-0 flex-col gap-5 empty:hidden", center && "mx-auto max-w-3xl text-center")}>
      <Intro fields={fields} first={first} center={center} />
      <Actions fields={fields} center={center} />
    </div>
  );
}

const Centered: Layout = (props) => (
  <Overlay fields={props.fields} name="image_ref" scrim>
    <div className="py-8"><Copy {...props} center /></div>
  </Overlay>
);

const FullMedia: Layout = (props) => (
  <div className="[&_.pointer-events-auto]:mr-auto [&_.pointer-events-auto]:ml-0">
    <Overlay fields={props.fields} name="media_ref" scrim>
      <div className="max-w-xl py-8"><Copy {...props} /></div>
    </Overlay>
  </div>
);

const Minimal: Layout = (props) => (
  <div className={dark}><Copy {...props} /></div>
);

const Features: Layout = (props) => (
  <Overlay fields={props.fields} name="image_ref" scrim>
    <div className={cn("space-y-8", !assetOf(props.fields.image_ref)?.url.trim() && dark)}>
      <Copy {...props} />
      <div className="flex flex-wrap gap-5 border-t border-current/30 pt-5 empty:hidden">
        {records(props.fields, "features").map((item, index) => (
          <div key={index} className="flex min-w-0 flex-1 basis-32 items-center gap-3">
            <SectionIcon value={textOf(item, "icon")} />
            <Field source={fieldOf(item, "text")} />
          </div>
        ))}
      </div>
    </div>
  </Overlay>
);

const Stats: Layout = (props) => (
  <Overlay fields={props.fields} name="image_ref" scrim>
    <div className={cn("space-y-8", !assetOf(props.fields.image_ref)?.url.trim() && dark)}>
      <Copy {...props} center />
      <div className="flex flex-wrap gap-5 border-t border-current/30 pt-5 text-center empty:hidden">
        {records(props.fields, "stats").map((item, index) => (
          <div key={index} className="min-w-0 flex-1 basis-28 space-y-1">
            <p className="text-3xl font-medium tabular-nums empty:hidden @2xl:text-4xl"><Field source={fieldOf(item, "value")} /></p>
            <Field source={fieldOf(item, "label")} />
          </div>
        ))}
      </div>
    </div>
  </Overlay>
);

function Tags({ fields, name }: { fields: Fields; name: "chips" | "tags" | "trust_items" }) {
  const values = fields[name];
  if (!Array.isArray(values)) return null;
  return (
    <div className="flex flex-wrap gap-2 empty:hidden">
      {values.map((text, index) => typeof text === "string" && text.trim() && (
        <span key={index} className={cn("text-sm", name === "chips" && "rounded-full border px-3 py-1", name === "tags" && "rounded bg-muted px-2 py-1")}>
          {name === "trust_items" && <span aria-hidden>✓ </span>}
          <Field source={{ path: `${pathOf(fields)}.${name}.${index}`, text }} />
        </span>
      ))}
    </div>
  );
}

const Form: Layout = ({ fields, first }) => (
  <Overlay fields={fields} name="image_ref" scrim>
    <div className={cn(columns, !assetOf(fields.image_ref)?.url.trim() && dark)}>
      <div className="rounded-lg bg-background p-4 text-foreground empty:hidden [&_.text-muted-foreground]:text-muted-foreground">
        <Widget value={fields.form_ref} />
      </div>
      <div className="@container flex min-w-0 flex-col items-start gap-4">
        <Intro fields={fields} first={first} />
        <CtaView cta={ctaIn(fields, "phone_cta_ref")} />
        {records(fields, "review").map((review, index) => {
          const rating = Number(numberOf(review, "rating"));
          return (
            <figure key={index} className="space-y-2 border-t border-current/30 pt-4">
              {rating > 0 && <span aria-label={`${rating} out of 5`}>{"★".repeat(Math.min(5, Math.round(rating)))}</span>}
              <blockquote className="empty:hidden"><Field source={fieldOf(review, "quote")} /></blockquote>
              <figcaption className="text-sm empty:hidden"><Field source={fieldOf(review, "name")} /></figcaption>
            </figure>
          );
        })}
        <Tags fields={fields} name="trust_items" />
      </div>
    </div>
  </Overlay>
);

const SearchHero: Layout = ({ fields, first }) => {
  const placeholder = fieldOf(fields, "search_placeholder");
  const location = boolOf(fields, "show_location_filter");
  return (
    <div className={cn(dark, "flex flex-col items-center gap-6")}>
      <div className="flex flex-wrap justify-center gap-5 empty:hidden">
        {records(fields, "quick_links").map((item, index) => (
          <LinkView key={index} link={linkOf(item.link_ref)}>
            <span className="flex flex-col items-center gap-2">
              <SectionIcon value={textOf(item, "icon")} />
              <Field source={fieldOf(item, "label")} />
            </span>
          </LinkView>
        ))}
      </div>
      <Intro fields={fields} first={first} center />
      {(placeholder.text || location) && (
        <div className="flex w-full max-w-xl flex-wrap items-center gap-3 rounded-lg bg-background p-4 text-foreground">
          <Search aria-hidden className="size-4" />
          <span className="min-w-0 flex-1"><Field source={placeholder} /></span>
          {location && <span className="flex items-center gap-2 border-l pl-3"><MapPin aria-hidden className="size-4" />Location</span>}
        </div>
      )}
    </div>
  );
};

const galleryStyles = {
  rows: "grid grid-cols-2 gap-3 @2xl:grid-cols-3",
  grid: "grid grid-cols-2 gap-3",
  collage: "grid grid-cols-2 gap-2 @xl:grid-cols-4 [&>*:first-child]:col-span-2 [&>*:first-child]:row-span-2",
};

function Gallery({ fields, mode }: { fields: Fields; mode: keyof typeof galleryStyles }) {
  const key = mode === "collage" ? "images" : "media";
  const values = fields[key];
  // Infer can edit an existing list entry, but cannot append one via an image edit.
  if (!Array.isArray(values) || !values.length) return null;
  return (
    <div className={cn("min-w-0 empty:hidden [&>*:only-child]:col-span-full", galleryStyles[mode])}>
      {values.map((value, index) => value && typeof value === "object" && !Array.isArray(value) && (
        <ImageSlot key={index} fields={fields} name={`${key}.${index}`} frame="split" />
      ))}
    </div>
  );
}

function HeroMedia({ fields, frame = "split", inset = false }: { fields: Fields; frame?: AssetFrame; inset?: boolean }) {
  if (!Array.isArray(fields.media)) {
    return <ImageSlot fields={fields} name={fields.media_ref ? "media_ref" : "image_ref"} frame={frame} />;
  }
  const slides = fields.media.flatMap((value, index) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? [<ImageSlot key={index} fields={fields} name={`media.${index}`} frame={frame} />]
      : []);
  if (!slides.length) return null;
  if (!inset) return <Slider slides={slides} />;
  return <div className="min-w-0 rounded-lg bg-muted p-4 @2xl:p-6"><Slider slides={slides} /></div>;
}

const ListingDetail: Layout = (props) => {
  const { fields } = props;
  return (
    <div className="space-y-6">
      <Breadcrumb fields={fields} />
      <Gallery fields={fields} mode="collage" />
      <div className="grid min-w-0 items-start gap-6 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Tags fields={fields} name="tags" />
          <Copy {...props} />
          <h3 className="text-lg font-medium empty:hidden"><Field source={fieldOf(fields, "chips_title")} /></h3>
          <Tags fields={fields} name="chips" />
        </div>
        <aside className="min-w-0 space-y-4 rounded-lg border p-4 empty:hidden">
          {textOf(fields, "info_title") && <h3 className="text-lg font-medium"><Field source={fieldOf(fields, "info_title")} /></h3>}
          {records(fields, "info_rows").map((row, index) => (
            <div key={index} className="flex items-start gap-3 text-sm">
              <SectionIcon value={textOf(row, "icon")} />
              <div className="min-w-0">
                <p className="font-medium empty:hidden"><Field source={fieldOf(row, "label")} /></p>
                <MapDetailValue fields={fields} row={row}>
                  <LinkView link={linkOf(row.link_ref)}><Field source={fieldOf(row, "text")} /></LinkView>
                </MapDetailValue>
              </div>
            </div>
          ))}
          <Widget value={fields.map_ref} />
        </aside>
      </div>
    </div>
  );
};

const Showcase: Layout = (props) => (
  <div className="space-y-6"><SplitHeading {...props} /><HeroMedia fields={props.fields} frame="wide" /></div>
);

const ImageRows: Layout = (props) => (
  <div className="space-y-6"><Copy {...props} center /><Gallery fields={props.fields} mode="rows" /></div>
);

const ImageTop: Layout = (props) => (
  <div className="space-y-6"><HeroMedia fields={props.fields} frame="wide" /><SplitHeading {...props} /></div>
);

const LargeHeading: Layout = (props) => (
  <div className="space-y-8 @2xl:[&_h1]:text-6xl @2xl:[&_h2]:text-5xl">
    <Copy {...props} center />
    <HeroMedia fields={props.fields} frame="wide" />
  </div>
);

const Split: Layout = (props) => (
  <div className={columns}>
    <Copy {...props} />
    {Array.isArray(props.fields.media) && props.fields.media.length > 1
      ? <Gallery fields={props.fields} mode="grid" />
      : <HeroMedia fields={props.fields} />}
  </div>
);

const BleedLeft: Layout = (props) => (
  <div className={columns}><HeroMedia fields={props.fields} frame="cover" /><Copy {...props} /></div>
);

const InsetLeft: Layout = (props) => (
  <div className={columns}><HeroMedia fields={props.fields} inset /><Copy {...props} /></div>
);

const GridRight: Layout = (props) => (
  <div className={columns}><Copy {...props} /><Gallery fields={props.fields} mode="grid" /></div>
);

const SliderRight: Layout = (props) => (
  <div className={columns}><Copy {...props} /><HeroMedia fields={props.fields} /></div>
);

const InsetRight: Layout = (props) => (
  <div className={columns}><Copy {...props} /><HeroMedia fields={props.fields} inset /></div>
);

export default {
  "hero.centered": Centered,
  "hero.features": Features,
  "hero.form": Form,
  "hero.full_media": FullMedia,
  "hero.listing_detail": ListingDetail,
  "hero.media_showcase": Showcase,
  "hero.centered_text_image_rows_below": ImageRows,
  "hero.image_top_split_text_below": ImageTop,
  "hero.large_centered_heading_media_below": LargeHeading,
  "hero.minimal": Minimal,
  "hero.search": SearchHero,
  "hero.split": Split,
  "hero.full_bleed_image_left_text_right": BleedLeft,
  "hero.inset_image_left_text_right": InsetLeft,
  "hero.text_left_image_grid_right": GridRight,
  "hero.text_left_image_slider_right": SliderRight,
  "hero.text_left_inset_image_right": InsetRight,
  "hero.stats": Stats,
} satisfies Record<string, Layout>;
