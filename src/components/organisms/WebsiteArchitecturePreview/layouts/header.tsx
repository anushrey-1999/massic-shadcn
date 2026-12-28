import { Link2, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import {
  AssetView, Field, FieldList, ImageSlot, LinkView, Markdown, assetOf, fieldOf, linkOf, records,
} from "../architecture-section-fields";
import { Actions, Intro, Overlay, darkCopy, type Layout } from "./shared";

export function Breadcrumb({ fields, center }: { fields: Fields; center?: boolean }) {
  const crumbs = records(fields, "breadcrumb").filter((item) => fieldOf(item, "label").text);
  if (!crumbs.length) return null;
  return (
    <ol className={cn("flex flex-wrap items-center gap-2 text-sm text-muted-foreground", center && "justify-center")}>
      {crumbs.map((item, index) => (
        <li key={index} className="flex items-center gap-2">
          {index > 0 && <span aria-hidden>/</span>}
          <LinkView link={linkOf(item.link_ref)}><Field source={fieldOf(item, "label")} /></LinkView>
        </li>
      ))}
    </ol>
  );
}

const Compact: Layout = ({ fields, first }) => (
  <div className="flex max-w-prose flex-col gap-4">
    <Breadcrumb fields={fields} />
    <Intro fields={fields} first={first} />
    <Actions fields={fields} />
  </div>
);

const Centered: Layout = ({ fields, first }) => (
  <div className="mx-auto flex max-w-prose flex-col gap-4 text-center">
    <Breadcrumb fields={fields} center />
    <Intro fields={fields} first={first} center />
    <Actions fields={fields} center />
  </div>
);

export const SplitHeading: Layout = ({ fields, first }) => {
  const body = fieldOf(fields, "body");
  return (
    <div className="grid min-w-0 gap-6 @2xl:grid-cols-2 @2xl:gap-12">
      <div className="@container min-w-0">
        <Intro fields={{ eyebrow: fields.eyebrow, heading: fields.heading }} first={first} />
      </div>
      <div className="flex min-w-0 flex-col gap-4 empty:hidden">
        <Markdown text={body.text} fieldPath={body.path} />
        <Actions fields={fields} />
      </div>
    </div>
  );
};

const DarkSplit: Layout = (props) => (
  <div className={cn("flex flex-col gap-6 rounded-lg bg-foreground p-6", darkCopy)}>
    <Breadcrumb fields={props.fields} />
    <SplitHeading {...props} />
  </div>
);

const Directory: Layout = ({ fields, first }) => (
  <div className="flex flex-col gap-3 border-b pb-4">
    <Breadcrumb fields={fields} />
    <div className="flex flex-wrap items-center justify-between gap-4 [&_h1]:text-3xl [&_h2]:text-2xl">
      <Intro fields={fields} first={first} />
      <Actions fields={fields} />
    </div>
  </div>
);

const HeadingLeft: Layout = (props) => (
  <div className="flex flex-col gap-4">
    <Breadcrumb fields={props.fields} />
    <SplitHeading {...props} />
  </div>
);

function Byline({ fields, center, wide }: { fields: Fields; center?: boolean; wide?: boolean }) {
  const photo = assetOf(fields.author_image_ref);
  const name = fieldOf(fields, "author_name");
  const date = fieldOf(fields, "date");
  const details = wide ? [date] : [date, fieldOf(fields, "read_time")];
  const hasPhoto = photo?.url.trim() || photo?.alt.trim();
  if (!wide && !hasPhoto && !name.text && !details.some((item) => item.text)) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-3 text-sm", center && "justify-center")}>
      {hasPhoto && (
        <div className={cn(photo?.url && "size-12 shrink-0 overflow-hidden rounded-full [&_img]:size-full [&_img]:object-cover")}>
          <AssetView asset={photo} inline />
        </div>
      )}
      {wide ? (
        <>
          {name.text && <div><p className="text-muted-foreground">Written by</p><Field source={name} /></div>}
          {date.text && <div><p className="text-muted-foreground">Published on</p><Field source={date} /></div>}
        </>
      ) : (
        <div className="text-left">
          {name.text && <p className="font-medium"><Field source={name} /></p>}
          <span className="text-muted-foreground"><FieldList sources={details} /></span>
        </div>
      )}
      <span aria-hidden className={cn("flex gap-3 text-muted-foreground", !center && "ml-auto")}>
        <Link2 className="size-4" /><Share2 className="size-4" />
      </span>
    </div>
  );
}

const Editorial: Layout = ({ fields, first }) => (
  <div className="flex flex-col gap-6">
    <Breadcrumb fields={fields} />
    <Intro fields={fields} first={first} />
    <Byline fields={fields} />
    <ImageSlot fields={fields} name="image_ref" frame="wide" />
  </div>
);

const CenteredCopy: Layout = ({ fields, first }) => (
  <div className="mx-auto flex max-w-prose flex-col gap-6 text-center">
    <Breadcrumb fields={fields} center />
    <Intro fields={fields} first={first} center />
    <Byline fields={fields} center />
  </div>
);

const CenteredTitle: Layout = (props) => (
  <div className="space-y-6">
    <CenteredCopy {...props} />
    <ImageSlot fields={props.fields} name="image_ref" frame="wide" />
  </div>
);

const BackgroundTitle: Layout = (props) => (
  <Overlay fields={props.fields} name="image_ref" scrim short><CenteredCopy {...props} /></Overlay>
);

const AuthorBelow: Layout = ({ fields, first }) => {
  const [back] = records(fields, "breadcrumb");
  return (
    <div className="flex flex-col gap-6">
      {back && <p className="text-sm"><LinkView link={linkOf(back.link_ref)}>‹ All Posts</LinkView></p>}
      <p className="text-sm uppercase tracking-wide text-muted-foreground empty:hidden">
        <FieldList sources={[fieldOf(fields, "category"), fieldOf(fields, "read_time")]} />
      </p>
      <Intro fields={fields} first={first} />
      <ImageSlot fields={fields} name="image_ref" frame="wide" />
      <Byline fields={fields} wide />
    </div>
  );
};

const ImageHeader: Layout = (props) => (
  <div className="[&_.pointer-events-auto]:ml-0">
    <Overlay fields={props.fields} name="image_ref" scrim short><Compact {...props} /></Overlay>
  </div>
);

const CenteredImage: Layout = (props) => (
  <Overlay fields={props.fields} name="image_ref" scrim short><Centered {...props} /></Overlay>
);

const SliderHeader: Layout = (props) => (
  <Overlay fields={props.fields} name="image_ref" scrim short>
    <div className={cn(
      "space-y-6 [&_h1]:text-5xl [&_h2]:text-4xl",
      !assetOf(props.fields.image_ref)?.url.trim() && cn("rounded-lg bg-foreground p-6", darkCopy),
    )}>
      <Compact {...props} />
      <div aria-hidden className="flex gap-2">
        {[0, 1, 2].map((index) => <span key={index} className="h-1 w-8 bg-current opacity-50 first:opacity-100" />)}
      </div>
    </div>
  </Overlay>
);

export default {
  "header.compact": Compact,
  "header.centered_text_and_buttons": Centered,
  "header.dark_breadcrumb_split_subheading": DarkSplit,
  "header.directory_breadcrumb_and_heading_bar": Directory,
  "header.heading_left_text_right": HeadingLeft,
  "header.editorial": Editorial,
  "header.blog_post_header_centered_title_no_image": CenteredTitle,
  "header.blog_post_header_centered_title_on_background_image": BackgroundTitle,
  "header.blog_post_header_title_wide_image_author_row": AuthorBelow,
  "header.image": ImageHeader,
  "header.centered_text_on_background_image": CenteredImage,
  "header.dark_large_heading_slider_dots": SliderHeader,
} satisfies Record<string, Layout>;
