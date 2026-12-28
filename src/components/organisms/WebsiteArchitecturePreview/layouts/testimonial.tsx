import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { CtaView, Field, ImageSlot, PreviewLink, fieldOf, linkOf, numberOf, records, textOf } from "../architecture-section-fields";
import { Slider } from "./media";
import { Stars } from "./proof";
import { Actions, darkCopy, Intro, type Layout } from "./shared";

const split = "grid items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12";
const card = "flex min-w-0 flex-col items-start gap-4 rounded-lg border p-5";
const thirds = "grid gap-6 @xl:grid-cols-2 @3xl:grid-cols-3";

function Logo({ item }: { item: Fields }) {
  return (
    <div className="w-32 max-w-full empty:hidden [&_img]:h-12">
      <ImageSlot fields={item} name="logo_ref" />
    </div>
  );
}

function Author({ item, center = false }: { item: Fields; center?: boolean }) {
  return (
    <div className={cn("flex w-full min-w-0 items-center gap-3", center && "flex-col text-center")}>
      <div className="w-12 max-w-full shrink-0 empty:hidden [&_img]:rounded-full [&_img]:object-cover">
        <ImageSlot fields={item} name="image_ref" frame="thumbnail" />
      </div>
      <div className="min-w-0">
        <p className="font-medium empty:hidden"><Field source={fieldOf(item, "name")} /></p>
        <p className="text-sm opacity-75 empty:hidden"><Field source={fieldOf(item, "role")} /></p>
      </div>
    </div>
  );
}

function Quote({ item, className }: { item: Fields; className?: string }) {
  return (
    <blockquote className={cn("leading-relaxed empty:hidden", className)}>
      <Field source={fieldOf(item, "quote")} />
    </blockquote>
  );
}

function Review({ item, className }: { item: Fields; className?: string }) {
  return (
    <figure className={cn(card, className)}>
      <Stars item={item} />
      <Quote item={item} className="grow" />
      <Author item={item} />
      <Logo item={item} />
    </figure>
  );
}

const Cards: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} />
    <div className="grid gap-6 @xl:grid-cols-2">
      {records(props.fields, "items").map((item, i) => (
        <Review key={i} item={item} className="p-6 [&_blockquote]:text-xl" />
      ))}
    </div>
  </div>
);

const CenteredQuotes: Layout = props => (
  <div className="space-y-8">
    <Intro {...props} center />
    <div className={thirds}>
      {records(props.fields, "items").map((item, i) => (
        <figure key={i} className="flex flex-col items-center gap-4 text-center">
          <Logo item={item} />
          <Stars item={item} />
          <Quote item={item} className="grow text-lg" />
          <Author item={item} center />
        </figure>
      ))}
    </div>
  </div>
);

const LogosBelow: Layout = props => (
  <div className="space-y-8">
    <Intro {...props} />
    <div className={thirds}>
      {records(props.fields, "items").map((item, i) => (
        <figure key={i} className="flex flex-col items-start gap-5">
          <Stars item={item} />
          <Quote item={item} className="grow text-lg" />
          <Author item={item} />
          <Logo item={item} />
        </figure>
      ))}
    </div>
  </div>
);

const ShortCards: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} center />
    <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-4">
      {records(props.fields, "items").map((item, i) => (
        <Review key={i} item={item} className="gap-3 bg-muted p-4 text-sm" />
      ))}
    </div>
  </div>
);

const Masonry: Layout = props => (
  <div className="space-y-6">
    <Intro {...props} center />
    <div className="columns-1 gap-4 @xl:columns-2 @3xl:columns-3">
      {records(props.fields, "items").map((item, i) => (
        <Review key={i} item={item} className="mb-4 break-inside-avoid" />
      ))}
    </div>
  </div>
);

function RatingSummary({ fields }: { fields: Fields }) {
  return (
    <div className="grid gap-4 empty:hidden @xl:grid-cols-2">
      {records(fields, "rating_cards").map((item, i) => (
        <article key={i} className={cn("flex flex-wrap items-end justify-between gap-4 rounded-lg bg-foreground p-5", darkCopy)}>
          <div className="space-y-3">
            <p className="text-4xl font-medium empty:hidden">{numberOf(item, "rating")}</p>
            <Actions fields={item} />
          </div>
          <div className="space-y-1">
            <Stars item={item} />
            <p className="font-medium empty:hidden"><Field source={fieldOf(item, "name")} /></p>
            <p className="text-sm opacity-75 empty:hidden"><Field source={fieldOf(item, "category")} /></p>
          </div>
        </article>
      ))}
    </div>
  );
}

const RatingCards: Layout = props => {
  const view = linkOf(props.fields.view_all_ref);
  return (
    <div className="space-y-6">
      <Intro {...props} center />
      <RatingSummary fields={props.fields} />
      <div className={thirds}>
        {records(props.fields, "items").map((item, i) => (
          <figure key={i} className={card}>
            {(numberOf(item, "rating") || item.logo_ref) && (
              <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-md bg-muted p-3 empty:hidden">
                {numberOf(item, "rating") && <span className="text-2xl font-medium">{numberOf(item, "rating")}</span>}
                <Stars item={item} />
                <Logo item={item} />
              </div>
            )}
            <Quote item={item} className="grow" />
            <Author item={item} />
          </figure>
        ))}
      </div>
      {view?.url && <CtaView cta={{ text: "View all", url: view.url }} secondary />}
    </div>
  );
};

const StackedCards: Layout = props => (
  <div className="grid items-start gap-6 @2xl:grid-cols-[2fr_3fr]">
    <div className="space-y-4 empty:hidden">
      <Intro {...props} />
      <Actions fields={props.fields} />
    </div>
    <div className="space-y-4 only:col-span-full">
      {records(props.fields, "items").map((item, i) => <Review key={i} item={item} />)}
    </div>
  </div>
);

function CenteredReview({ item }: { item: Fields }) {
  return (
    <figure className="mx-auto flex max-w-3xl flex-col items-center gap-5 text-center">
      <Logo item={item} />
      <Stars item={item} />
      <Quote item={item} className="text-xl font-medium text-balance @xl:text-3xl" />
      <Author item={item} center />
    </figure>
  );
}

const Carousel: Layout = props => (
  <div className="space-y-8">
    <Intro {...props} center />
    <Slider slides={records(props.fields, "items").map((item, i) => <CenteredReview key={i} item={item} />)} />
  </div>
);

const SplitCarousel: Layout = props => (
  <div className={split}>
    <Intro {...props} />
    <Slider slides={records(props.fields, "items").map((item, i) => <Review key={i} item={item} className="p-6 text-lg" />)} />
  </div>
);

function StudyDetails({ fields, slide }: { fields: Fields; slide?: boolean }) {
  const url = linkOf(fields.link_ref)?.url;
  return (
    <>
      <Quote item={fields} className="text-xl font-medium @xl:text-2xl" />
      <p className="font-medium empty:hidden"><Field source={fieldOf(fields, "name", "quote_name")} /></p>
      <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "role")} /></p>
      <div className="flex flex-wrap gap-4 empty:hidden">
        {records(fields, "stats").map((stat, i) => (
          <div key={i} className="min-w-20 flex-1 space-y-1">
            <p className="text-2xl font-medium tabular-nums"><Field source={fieldOf(stat, "value")} /></p>
            <p className="text-sm text-muted-foreground"><Field source={fieldOf(stat, "label")} /></p>
          </div>
        ))}
      </div>
      {url && <PreviewLink url={url} fallback={null} className="inline-block underline underline-offset-4">{slide ? "Read case study" : "Read more"}</PreviewLink>}
    </>
  );
}

const CaseStudy: Layout = props => (
  <div className={split}>
    <figure className="space-y-2 empty:hidden">
      <ImageSlot fields={props.fields} name="image_ref" frame="portrait" />
      {textOf(props.fields, "caption") && <figcaption className="text-sm text-muted-foreground"><Field source={fieldOf(props.fields, "caption")} /></figcaption>}
    </figure>
    <div className="@container space-y-5 only:col-span-full">
      <Intro {...props} />
      <StudyDetails fields={props.fields} />
    </div>
  </div>
);

const StudySlider: Layout = props => {
  const items = records(props.fields, "items").filter(item =>
    textOf(item, "quote") || textOf(item, "name") || textOf(item, "role") || item.image_ref || item.logo_ref || linkOf(item.link_ref)
  );
  const legacy = props.fields;
  const hasLegacy = legacy.quote || legacy.quote_name || legacy.image_ref || linkOf(legacy.link_ref)?.url || records(legacy, "stats").length;
  const slides = items.length ? items : hasLegacy ? [legacy] : [];
  return (
    <div className="space-y-6">
      <Intro {...props} />
      <Slider slides={slides.map((item, i) => (
        <article key={i} className="grid items-center gap-6 rounded-lg border p-6 @2xl:grid-cols-[3fr_2fr]">
          <div className="space-y-4 only:col-span-full">
            {items.length > 0 && <Logo item={item} />}
            <StudyDetails fields={item} slide />
          </div>
          <ImageSlot fields={item} name="image_ref" frame="split" />
        </article>
      ))} />
    </div>
  );
};

const Featured: Layout = ({ fields }) => <CenteredReview item={fields} />;

const DarkQuote: Layout = ({ fields, first }) => (
  <div className={cn(split, "rounded-lg bg-foreground p-6 @xl:p-10", darkCopy)}>
    <div className="space-y-4 empty:hidden">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
    <figure className="space-y-4">
      <Logo item={fields} />
      <Stars item={fields} />
      <Quote item={fields} className="text-2xl font-medium" />
      <Author item={fields} />
    </figure>
  </div>
);

const FeaturedList: Layout = ({ fields, first }) => {
  const items = records(fields, "items");
  return (
    <div className="space-y-6">
      <Intro fields={fields} first={first} />
      <div className={cn("grid gap-6", items.length > 0 && "@2xl:grid-cols-2")}>
        <figure className="space-y-6">
          <Logo item={fields} />
          <Quote item={fields} className="border-l-4 pl-5 text-2xl font-medium @xl:text-4xl" />
          <figcaption className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
            <Author item={fields} />
            <Stars item={fields} />
          </figcaption>
        </figure>
        <div className="space-y-6 empty:hidden">
          {items.map((item, i) => (
            <figure key={i} className="space-y-2">
              <Quote item={item} />
              <p className="font-medium empty:hidden"><Field source={fieldOf(item, "name")} /></p>
              <p className="text-sm opacity-75 empty:hidden"><Field source={fieldOf(item, "role")} /></p>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
};

export default {
  "testimonial.cards": Cards,
  "testimonial.3_centered_quotes_with_logos": CenteredQuotes,
  "testimonial.3_quotes_logos_below": LogosBelow,
  "testimonial.4_short_quote_cards": ShortCards,
  "testimonial.masonry_grid_6_cards": Masonry,
  "testimonial.rating_cards_3_quote_cards": RatingCards,
  "testimonial.text_left_stacked_cards_right": StackedCards,
  "testimonial.carousel": Carousel,
  "testimonial.text_left_card_slider_right": SplitCarousel,
  "testimonial.case_study": CaseStudy,
  "testimonial.case_study_card_slider": StudySlider,
  "testimonial.featured": Featured,
  "testimonial.dark_heading_left_quote_right": DarkQuote,
  "testimonial.featured_quote_quote_list": FeaturedList,
} satisfies Record<string, Layout>;
