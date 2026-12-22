"use client";

import { useContext, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Play, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import {
  ArchitectureExportMode, Field, ImageSlot, PreviewLink, assetOf, fieldOf, linkOf, records, textOf,
} from "../architecture-section-fields";
import { SplitIntro } from "./proof";
import { Intro, darkCopy, type Layout } from "./shared";

function Pairs({ fields, cards = false }: { fields: Fields; cards?: boolean }) {
  const items = Array.isArray(fields.items)
    ? records(fields, "items")
    : fields.before_ref || fields.after_ref ? [fields] : [];
  return (
    <div className={cn("grid gap-6 empty:hidden", cards && "@2xl:grid-cols-2")}>
      {items.map((item, i) => (
        <figure key={i} className={cn("space-y-3", cards && "rounded-lg border p-4")}>
          <div className="flex gap-3">
            {["before", "after"].map((side, j) => (
              <div key={side} className="relative min-w-0 flex-1 empty:hidden has-[>span:only-child]:hidden">
                <ImageSlot fields={item} name={item[`${side}_image_ref`] || !item[`${side}_ref`] ? `${side}_image_ref` : `${side}_ref`} frame={cards ? "portrait" : "split"} />
                {!cards && (
                  <span className="pointer-events-none absolute bottom-3 left-3 rounded bg-background px-2 py-1 text-xs only:hidden">
                    {j === 0 ? "Before" : "After"}
                  </span>
                )}
              </div>
            ))}
          </div>
          <figcaption className={cn("empty:hidden", cards ? "text-lg font-medium" : "text-center text-muted-foreground")}>
            <Field source={fieldOf(item, "caption")} />
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function Points({ fields }: { fields: Fields }) {
  return (
    <div className="grid gap-5 empty:hidden @xl:grid-cols-3">
      {records(fields, "points").map((point, i) => (
        <div key={i} className="space-y-2">
          <h3 className="text-lg font-medium empty:hidden"><Field source={fieldOf(point, "title")} /></h3>
          <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(point, "description")} /></p>
        </div>
      ))}
    </div>
  );
}

const BeforeAfter: Layout = props => (
  <div className="space-y-6">
    <SplitIntro {...props} />
    <Pairs fields={props.fields} />
    <Points fields={props.fields} />
  </div>
);

const Portfolio: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} center />
    <Pairs fields={props.fields} cards />
    <Points fields={props.fields} />
  </div>
);

export function Slider({ slides, thumbnails = false }: { slides: ReactNode[]; thumbnails?: boolean }) {
  const [index, setIndex] = useState(0);
  const exporting = useContext(ArchitectureExportMode);
  const count = slides.length;
  if (!count) return null;
  if (exporting) return <div className="grid gap-4 @xl:grid-cols-2">{slides}</div>;
  const current = index % count;
  const arrow = "cursor-pointer rounded-full border p-2 hover:bg-muted focus-visible:ring-2";
  return (
    <div className="min-w-0 space-y-4 only:col-span-full" aria-label="Slides" aria-roledescription="carousel" role="group">
      <div className="flex gap-3 overflow-hidden" aria-live="polite">
        {slides.map((_, order) => {
          const i = (current + order) % count;
          return (
            <div key={i} className={cn("min-w-0 flex-1", order > 0 && "hidden",
              thumbnails && order === 1 && "@sm:block", thumbnails && order === 2 && "@3xl:block")}>
              {slides[i]}
            </div>
          );
        })}
      </div>
      {count > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" aria-label="Previous slide" className={arrow} onClick={() => setIndex((current + count - 1) % count)}>
            <ArrowLeft className="size-4" />
          </button>
          <div className="flex flex-wrap justify-center">
            {slides.map((_, i) => (
              <button key={i} type="button" aria-label={`Show slide ${i + 1}`} aria-current={current === i}
                className="cursor-pointer rounded-full p-2 hover:bg-muted" onClick={() => setIndex(i)}>
                <span className={cn("block size-2 rounded-full", current === i ? "bg-foreground" : "bg-border")} />
              </button>
            ))}
          </div>
          <button type="button" aria-label="Next slide" className={arrow} onClick={() => setIndex((current + 1) % count)}>
            <ArrowRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function Photos({ fields, thumbnails = false }: { fields: Fields; thumbnails?: boolean }) {
  return (
    <Slider thumbnails={thumbnails} slides={records(fields, "items").map((item, i) => (
      <figure key={i} className="space-y-2">
        <ImageSlot fields={item} name="image_ref" frame={thumbnails ? "portrait" : "split"} />
        <figcaption className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "label")} /></figcaption>
      </figure>
    ))} />
  );
}

const Carousel: Layout = props => (
  <div className="grid items-center gap-6 @2xl:grid-cols-[1fr_2fr]">
    <Intro {...props} />
    <Photos fields={props.fields} thumbnails />
  </div>
);

const LargeSlider: Layout = props => (
  <div className="grid items-center gap-6 @2xl:grid-cols-[2fr_3fr]">
    <Intro {...props} />
    <Photos fields={props.fields} />
  </div>
);

function GalleryImages({ fields, portrait = false }: { fields: Fields; portrait?: boolean }) {
  return records(fields, "items").map((item, i) => (
    <figure key={i} className="min-w-0 space-y-2">
      <ImageSlot fields={item} name="image_ref" frame={portrait ? "portrait" : "media"} />
      <figcaption className="text-sm text-muted-foreground empty:hidden"><Field source={fieldOf(item, "caption")} /></figcaption>
    </figure>
  ));
}

const Gallery: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} center />
    <div className="grid gap-4 @sm:grid-cols-2 @4xl:grid-cols-4"><GalleryImages fields={props.fields} /></div>
  </div>
);

const ThreeImages: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} center />
    <div className="grid gap-6 @xl:grid-cols-3"><GalleryImages fields={props.fields} portrait /></div>
  </div>
);

const SixImages: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} center />
    <div className="grid gap-4 @sm:grid-cols-2 @3xl:grid-cols-3"><GalleryImages fields={props.fields} /></div>
  </div>
);

const SocialFeed: Layout = ({ fields }) => {
  const url = linkOf(fields.profile_ref)?.url;
  const exporting = useContext(ArchitectureExportMode);
  if (!url && !textOf(fields, "button_label")) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <UserRound aria-hidden className="size-12 rounded-full bg-muted p-3" />
        <div className="min-w-0 flex-1">
          <PreviewLink url={url} className="font-medium underline underline-offset-4">{url}</PreviewLink>
        </div>
        {textOf(fields, "button_label") && (
          <PreviewLink url={url} className="rounded-lg bg-primary px-5 py-3 text-primary-foreground hover:bg-primary/90">
            <Field source={fieldOf(fields, "button_label")} />
          </PreviewLink>
        )}
      </div>
      {!exporting && url && (
        <p className="rounded-lg border border-dashed bg-muted px-4 py-3 text-sm text-muted-foreground">Recent posts are unavailable in preview.</p>
      )}
    </div>
  );
};

function VideoPlayer({ fields }: { fields: Fields }) {
  const exporting = useContext(ArchitectureExportMode);
  const [opened, setOpened] = useState(false);
  const video = assetOf(fields.video_ref)?.url.trim();
  const poster = assetOf(fields.poster_ref)?.url.trim();
  const covered = !exporting && !opened && video && poster;
  return (
    <div className="space-y-4">
      <div className={cn("relative empty:hidden", video && poster && !covered && "hidden")}>
        <ImageSlot fields={fields} name="poster_ref" frame="wide" />
        {covered && (
          <button type="button" aria-label="Show video" onClick={() => setOpened(true)}
            className="absolute top-1/2 left-1/2 z-20 -translate-1/2 cursor-pointer rounded-full bg-background p-4 text-foreground hover:bg-muted">
            <Play className="size-6" />
          </button>
        )}
      </div>
      <div className={cn("empty:hidden", covered && "hidden")}>
        <ImageSlot fields={fields} name="video_ref" frame="wide" video />
      </div>
    </div>
  );
}

const Video: Layout = props => (
  <div className="space-y-6">
    <SplitIntro {...props} />
    <VideoPlayer fields={props.fields} />
  </div>
);

const DarkMedia: Layout = props => (
  <div className={cn("space-y-6 rounded-lg bg-foreground p-6", darkCopy)}>
    <VideoPlayer fields={props.fields} />
    <SplitIntro {...props} />
  </div>
);

export default {
  "media.before_after": BeforeAfter,
  "media.portfolio_4_image_pair_project_cards": Portfolio,
  "media.carousel": Carousel,
  "media.gallery_text_left_large_image_slider": LargeSlider,
  "media.gallery": Gallery,
  "media.gallery_3_images_in_a_row": ThreeImages,
  "media.gallery_6_images_3_columns": SixImages,
  "media.social_feed": SocialFeed,
  "media.video": Video,
  "media.features_dark_media_2_captions": DarkMedia,
} satisfies Record<string, Layout>;
