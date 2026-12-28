"use client";

import { useContext, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import {
  ArchitectureExportMode, Field, ImageSlot, Markdown, PreviewLink, assetOf, fieldOf, linkOf, numberOf, records, textOf,
} from "../architecture-section-fields";
import { useArchitectureImages } from "../images/architecture-images-context";
import { SplitIntro } from "./proof";
import { Intro, darkCopy, type Layout } from "./shared";

function ProjectCaption({ item, point }: { item: Fields; point?: Fields }) {
  const heading = point && !textOf(item, "heading") ? fieldOf(point, "title") : fieldOf(item, "heading");
  const body = point && !textOf(item, "body") ? fieldOf(point, "description") : fieldOf(item, "body");
  return (
    <figcaption className="space-y-2">
      <p className="text-xs text-muted-foreground uppercase empty:hidden"><Field source={fieldOf(item, "category", "caption")} /></p>
      <h3 className="text-lg font-medium empty:hidden"><Field source={heading} /></h3>
      <Markdown text={body.text} fieldPath={body.path} />
    </figcaption>
  );
}

function Pairs({ fields, cards = false }: { fields: Fields; cards?: boolean }) {
  const items = Array.isArray(fields.items)
    ? records(fields, "items")
    : fields.before_ref || fields.after_ref ? [fields] : [];
  const points = records(fields, "points");
  return (
    <div className="grid gap-6 empty:hidden @2xl:grid-cols-2">
      {items.map((item, i) => (
        <figure key={i} className={cn("space-y-3", cards && "rounded-lg border p-4")}>
          <div className="flex gap-3">
            {["before", "after"].map((side, j) => (
              <div key={side} className="min-w-0 flex-1 space-y-2 empty:hidden has-[>span:only-child]:hidden">
                <ImageSlot fields={item} name={item[`${side}_image_ref`] || !item[`${side}_ref`] ? `${side}_image_ref` : `${side}_ref`} frame={cards ? "portrait" : "split"} />
                {!cards && (
                  <>
                    {textOf(item, `${side}_eyebrow`) ? (
                      <p className="text-xs uppercase"><Field source={fieldOf(item, `${side}_eyebrow`)} /></p>
                    ) : <span className="block text-xs uppercase">{j === 0 ? "Before" : "After"}</span>}
                    {(textOf(item, `${side}_caption`) || textOf(item, "caption")) && (
                      <p className="text-sm text-muted-foreground"><Field source={fieldOf(item, `${side}_caption`, "caption")} /></p>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
          {cards && <ProjectCaption item={item} point={points[i]} />}
        </figure>
      ))}
    </div>
  );
}

function Points({ fields, offset = 0 }: { fields: Fields; offset?: number }) {
  return (
    <div className="grid gap-5 empty:hidden @xl:grid-cols-3">
      {records(fields, "points").slice(offset).map((point, i) => (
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
    <div className="flex flex-wrap items-end justify-between gap-4">
      <Intro {...props} />
      <PreviewLink url={linkOf(props.fields.view_all_ref)?.url} fallback={null} className="rounded-lg border px-5 py-3 hover:bg-muted">
        View all
      </PreviewLink>
    </div>
    <Pairs fields={props.fields} cards />
    <Points fields={props.fields} offset={records(props.fields, "items").length} />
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
  const editing = useArchitectureImages()?.enabled && !exporting;
  const posts = records(fields, "posts");
  const counts = [["posts_count", "Posts"], ["followers_count", "Followers"], ["following_count", "Following"]];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-12 empty:hidden [&_img]:rounded-full">
          <ImageSlot fields={fields} name="image_ref" frame="thumbnail" />
        </div>
        <div className="min-w-0 flex-1 empty:hidden">
          <PreviewLink url={url} className="font-medium underline underline-offset-4">
            {textOf(fields, "name") ? <Field source={fieldOf(fields, "name")} /> : url}
          </PreviewLink>
          {textOf(fields, "username") && <p className="text-sm text-muted-foreground"><Field source={fieldOf(fields, "username")} /></p>}
        </div>
        {counts.map(([key, label]) => numberOf(fields, key) && (
          <p key={key} className="text-sm">
            <span className="block font-medium">{textOf(fields, key) ? <Field source={fieldOf(fields, key)} /> : numberOf(fields, key)}</span>
            <span className="text-muted-foreground">{label}</span>
          </p>
        ))}
        {textOf(fields, "button_label") && (
          <PreviewLink url={url} className="rounded-lg bg-primary px-5 py-3 text-primary-foreground hover:bg-primary/90">
            <Field source={fieldOf(fields, "button_label")} />
          </PreviewLink>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2 empty:hidden @xl:grid-cols-6">
        {posts.map((post, i) => {
          const image = <ImageSlot fields={post} name="image_ref" frame="thumbnail" />;
          const postUrl = linkOf(post.link_ref)?.url;
          const label = `View post ${i + 1}`;
          // Editor image controls are buttons, so keep the post link beside them.
          return editing || !assetOf(post.image_ref)?.url ? (
            <div key={i} className="empty:hidden">
              {image}
              <PreviewLink url={postUrl} fallback={null} className="text-sm underline">{label}</PreviewLink>
            </div>
          ) : (
            <PreviewLink key={i} url={postUrl} fallback={image}>
              {image}<span className="sr-only">{label}</span>
            </PreviewLink>
          );
        })}
      </div>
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
    <div className="grid gap-6 empty:hidden @xl:grid-cols-2">
      {records(props.fields, "captions").map((caption, index) => (
        <Intro key={index} fields={caption} />
      ))}
    </div>
    {(props.fields.heading || props.fields.eyebrow || props.fields.body || props.fields.cta_refs) && <SplitIntro {...props} />}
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
