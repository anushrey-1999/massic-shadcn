import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { CtaView, Field, fieldOf, ImageSlot, linkOf, Markdown, PreviewLink, records, textOf } from "../architecture-section-fields";
import { Slider } from "./media";
import { Actions, Intro, darkCopy, type Layout } from "./shared";

const fourColumns = "grid min-w-0 gap-6 empty:hidden @xl:grid-cols-2 @4xl:grid-cols-4";
const split = "grid min-w-0 items-start gap-6 @2xl:grid-cols-[2fr_3fr] @2xl:gap-12 [&>*:only-child]:col-span-full";

function Bio({ item }: { item: Fields }) {
  const bio = fieldOf(item, "bio");
  return <Markdown text={bio.text} fieldPath={bio.path} className="max-w-prose" />;
}

const Featured: Layout = ({ fields, first }) => {
  const Heading = first ? "h1" : "h2";
  const credentials = fields.credentials;
  return (
    <div className="grid items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12 [&>*:only-child]:col-span-full">
      <div className="min-w-0 empty:hidden [&_img]:rounded-full [&_img]:aspect-square">
        <ImageSlot fields={fields} name="image_ref" frame="portrait" />
      </div>
      <div className="min-w-0 space-y-4">
        <Heading className={cn("font-medium tracking-tight empty:hidden", first ? "text-4xl @lg:text-5xl" : "text-2xl @lg:text-3xl")}>
          <Field source={fieldOf(fields, "name")} />
        </Heading>
        <p className="text-lg font-medium empty:hidden"><Field source={fieldOf(fields, "role")} /></p>
        <Bio item={fields} />
        {Array.isArray(credentials) && (
          <ul className="flex flex-wrap gap-2 empty:hidden">
            {credentials.map((text, index) => typeof text === "string" && text.trim() && (
              <li key={index} className="rounded-md border px-3 py-1 text-sm">
                <Field source={{ path: `fields.credentials.${index}`, text }} />
              </li>
            ))}
          </ul>
        )}
        <Actions fields={fields} />
      </div>
    </div>
  );
};

function SocialLinks({ item }: { item: Fields }) {
  return (
    <div className="flex flex-wrap gap-3 empty:hidden">
      {records(item, "social_links").map((social, index) => textOf(social, "platform") && (
        <PreviewLink key={index} url={linkOf(social.link_ref)?.url} className="inline-flex items-center gap-1 text-sm hover:underline">
          <Field source={fieldOf(social, "platform")} />
          <ArrowUpRight aria-hidden className="size-4" strokeWidth={1.5} />
        </PreviewLink>
      ))}
    </div>
  );
}

function Members({ fields, avatar, list }: { fields: Fields; avatar?: boolean; list?: boolean }) {
  return records(fields, "items").map((item, index) => (
    <article key={index} className={cn(
      "min-w-0",
      list ? "flex flex-wrap items-start gap-4 py-5" : "space-y-4",
      avatar && !list && "text-center",
    )}>
      <div className={cn(
        "empty:hidden",
        avatar && "[&_img]:aspect-square [&_img]:rounded-full [&_img]:p-0",
        avatar && (list ? "w-20 shrink-0" : "mx-auto w-28 max-w-full"),
        avatar && !item.image_ref && "has-[button]:w-full",
      )}>
        <ImageSlot fields={item} name={item.image_ref || !item.photo_ref ? "image_ref" : "photo_ref"} frame="portrait" />
      </div>
      <div className={cn("min-w-0 space-y-2", list && "flex-1 basis-48")}>
        <h3 className="text-xl font-medium empty:hidden"><Field source={fieldOf(item, "name")} /></h3>
        <p className="text-sm opacity-80 empty:hidden"><Field source={fieldOf(item, "role")} /></p>
        <Bio item={item} />
        <SocialLinks item={item} />
        {!list && (
          <PreviewLink url={linkOf(item.link_ref)?.url} fallback={null} className="inline-flex items-center gap-1 underline underline-offset-4">
            Read more<span className="sr-only"> about {textOf(item, "name")}</span>
            <ArrowUpRight aria-hidden className="size-4" strokeWidth={1.5} />
          </PreviewLink>
        )}
      </div>
    </article>
  ));
}

const TeamHeader: Layout = ({ fields, first }) => {
  const view = linkOf(fields.view_all_ref);
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 empty:hidden">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
      {view?.url && <CtaView cta={{ text: "View all", url: view.url }} secondary />}
    </div>
  );
};

function TeamCopy({ fields, prefix }: { fields: Fields; prefix: "hiring" | "feature" }) {
  const body = fieldOf(fields, `${prefix}_body`);
  return (
    <div className="space-y-3 empty:hidden">
      <h3 className="text-xl font-medium empty:hidden"><Field source={fieldOf(fields, `${prefix}_heading`)} /></h3>
      <Markdown text={body.text} fieldPath={body.path} />
      <Actions fields={fields} />
    </div>
  );
}

const Profiles: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <TeamHeader fields={fields} first={first} />
    <div className="grid gap-6 empty:hidden @xl:grid-cols-2 @3xl:grid-cols-3"><Members fields={fields} /></div>
  </div>
);

const Promo: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <TeamHeader fields={fields} first={first} />
    <div className={fourColumns}>
      <Members fields={fields} />
      {(textOf(fields, "promo_eyebrow") || textOf(fields, "promo_heading")) && (
        <aside className={cn("flex min-w-0 flex-col justify-between gap-6 rounded-lg bg-foreground p-5", darkCopy)}>
          <p className="text-sm empty:hidden"><Field source={fieldOf(fields, "promo_eyebrow")} /></p>
          <h3 className="text-2xl font-medium empty:hidden"><Field source={fieldOf(fields, "promo_heading")} /></h3>
        </aside>
      )}
    </div>
  </div>
);

const Photos: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <div className={fourColumns}><Members fields={fields} /></div>
    <TeamCopy fields={fields} prefix="hiring" />
  </div>
);

const Avatars: Layout = ({ fields, first }) => (
  <div className="space-y-8">
    <Intro fields={fields} first={first} center />
    <div className={fourColumns}><Members fields={fields} avatar /></div>
    <TeamCopy fields={fields} prefix="hiring" />
  </div>
);

const AvatarSlider: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} center />
    <Slider slides={Members({ fields, avatar: true })} thumbnails />
    <TeamCopy fields={fields} prefix="hiring" />
  </div>
);

const DarkTeam: Layout = ({ fields, first }) => (
  <div className={cn("space-y-6 rounded-lg bg-foreground p-6", darkCopy)}>
    <Intro fields={fields} first={first} />
    <div className="grid gap-6 empty:hidden @3xl:grid-cols-3"><Members fields={fields} /></div>
    <aside className="grid items-center gap-6 @2xl:grid-cols-2 [&>*:only-child]:col-span-full">
      <ImageSlot fields={fields} name="feature_image_ref" />
      <TeamCopy fields={fields} prefix="feature" />
    </aside>
  </div>
);

const PhotoSlider: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <Slider slides={Members({ fields })} thumbnails />
    <TeamCopy fields={fields} prefix="hiring" />
  </div>
);

const AvatarGrid: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className="@container min-w-0 space-y-4 empty:hidden">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
    <div className="grid gap-6 empty:hidden @xl:grid-cols-2"><Members fields={fields} avatar /></div>
  </div>
);

const ProfileList: Layout = ({ fields, first }) => (
  <div className={split}>
    <div className="@container min-w-0 space-y-4 empty:hidden">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
    <div className="min-w-0 divide-y empty:hidden"><Members fields={fields} avatar list /></div>
  </div>
);

export default {
  "people.featured": Featured,
  "people.profile_grid": Profiles,
  "people.team_3_photo_cards_dark_promo_card": Promo,
  "people.team_4_column_photo_grid": Photos,
  "people.team_8_avatar_members_hiring_cta": Avatars,
  "people.team_avatar_slider_hiring_cta": AvatarSlider,
  "people.team_dark_3_photo_cards_feature_card": DarkTeam,
  "people.team_photo_card_slider_hiring_cta": PhotoSlider,
  "people.team_text_left_2x2_avatar_grid": AvatarGrid,
  "people.profile_list": ProfileList,
} satisfies Record<string, Layout>;
