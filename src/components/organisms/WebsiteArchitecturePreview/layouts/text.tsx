import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import {
  Field, ImageSlot, LinkView, Markdown, fieldOf, linkOf, records, textOf,
} from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, Widget, type Layout } from "./shared";

function Prose({ fields, name = "body" }: { fields: Fields; name?: string }) {
  const source = fieldOf(fields, name);
  return <Markdown text={source.text} fieldPath={source.path} className="max-w-prose leading-relaxed" />;
}

function Authors({ fields }: { fields: Fields }) {
  const authors = records(fields, "authors");
  if (!authors.length) return null;
  return (
    <div className="space-y-4">
      <p className="font-medium">Contributors</p>
      {authors.map((author, index) => (
        <div key={index} className="flex items-center gap-3 text-sm">
          <div className="size-12 shrink-0 overflow-hidden rounded-full empty:hidden [&_img]:size-full [&_img]:object-cover [&>div]:h-full">
            <ImageSlot fields={author} name="image_ref" />
          </div>
          <div className="min-w-0">
            <Field source={fieldOf(author, "name")} />
            <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(author, "role")} /></p>
          </div>
        </div>
      ))}
    </div>
  );
}

function Newsletter({ fields }: { fields: Fields }) {
  if (fields.form_ref != null) return (
    <div className="space-y-3 rounded-lg border bg-muted p-4 text-sm">
      <Widget type="form" value={fields.form_ref} />
    </div>
  );
  const text = fieldOf(fields, "newsletter_text");
  if (!text.text) return null;
  return (
    <div className="space-y-3 rounded-lg border bg-muted p-4 text-sm">
      <Field source={text} />
      <div className="rounded-lg border bg-background px-3 py-2 text-muted-foreground">Email address</div>
      <div className="rounded-lg bg-primary px-3 py-2 text-center text-primary-foreground">Subscribe</div>
    </div>
  );
}

function Article({ fields, sidebar }: { fields: Fields; sidebar: "contents" | "newsletter" | "authors" }) {
  const headings = sidebar === "contents"
    ? Array.from(textOf(fields, "body").matchAll(/^#{1,3}\s+(.+)$/gm), (match) => match[1])
    : [];
  const right = sidebar === "newsletter";
  return (
    <div className="flex min-w-0 flex-col gap-6 @2xl:flex-row @2xl:gap-12">
      <aside className={cn("min-w-0 space-y-6 empty:hidden @2xl:w-1/3 @2xl:max-w-xs", right && "order-last")}>
        {headings.length > 0 && (
          <div className="space-y-3">
            <p className="font-medium">Table of contents</p>
            <ol className="space-y-2 border-l pl-3 text-sm text-muted-foreground">
              {headings.map((heading, index) => <li key={index}>{heading}</li>)}
            </ol>
          </div>
        )}
        {right && <Newsletter fields={fields} />}
        <Authors fields={fields} />
        {!right && <Newsletter fields={fields} />}
      </aside>
      <article className="min-w-0 flex-1 empty:hidden"><Prose fields={fields} /></article>
    </div>
  );
}

const ArticleSidebar: Layout = ({ fields }) => <Article fields={fields} sidebar="contents" />;
const NewsletterRight: Layout = ({ fields }) => <Article fields={fields} sidebar="newsletter" />;
const ContributorsLeft: Layout = ({ fields }) => <Article fields={fields} sidebar="authors" />;

const EditorialWide: Layout = ({ fields, first }) => {
  const link = linkOf(fields.link_ref);
  return (
    <div className="grid min-w-0 gap-6 @2xl:grid-cols-2 @2xl:gap-12">
      <div className="@container min-w-0 space-y-4">
        <Intro fields={fields} first={first} />
        <Prose fields={fields} name="body_left" />
      </div>
      <div className="min-w-0 space-y-4 empty:hidden">
        <Prose fields={fields} name="body_right" />
        {link?.url && <LinkView link={link}>Read more</LinkView>}
      </div>
    </div>
  );
};

const Highlight: Layout = ({ fields, first }) => (
  <figure className="mx-auto max-w-prose space-y-5 text-center">
    <Intro fields={fields} first={first} center />
    <blockquote className="text-2xl leading-tight font-medium text-balance empty:hidden @2xl:text-4xl">
      <Field source={fieldOf(fields, "text")} />
    </blockquote>
    <figcaption className="text-muted-foreground empty:hidden"><Field source={fieldOf(fields, "attribution")} /></figcaption>
  </figure>
);

const Rich: Layout = ({ fields, first }) => (
  <article className="mx-auto max-w-prose space-y-6">
    <Intro fields={{ heading: fields.heading }} first={first} />
    <Prose fields={fields} />
  </article>
);

function Columns({ fields }: { fields: Fields }) {
  return (
    <div className="grid min-w-0 gap-6 empty:hidden @xl:grid-cols-2 @2xl:gap-12">
      {records(fields, "items").map((item, index) => (
        <div key={index} className="flex min-w-0 flex-col gap-4">
          <SectionIcon value={textOf(item, "icon")} />
          <h3 className="text-xl leading-tight font-medium empty:hidden"><Field source={fieldOf(item, "heading")} /></h3>
          <Prose fields={item} />
          <Actions fields={item} />
        </div>
      ))}
    </div>
  );
}

const TwoColumn: Layout = ({ fields, first }) => (
  <div className="space-y-6">
    <Intro fields={fields} first={first} />
    <Columns fields={fields} />
  </div>
);

const SplitSubheadings: Layout = ({ fields, first }) => (
  <div className="grid min-w-0 gap-6 @2xl:grid-cols-2 @2xl:gap-12 [&>*:only-child]:col-span-full">
    <Intro fields={{ eyebrow: fields.eyebrow, heading: fields.heading, subheading: fields.subheading }} first={first} />
    <div className="@container min-w-0 space-y-6">
      <Prose fields={fields} />
      <Columns fields={fields} />
    </div>
  </div>
);

export default {
  "text.article_sidebar": ArticleSidebar,
  "text.content_article_newsletter_sidebar_right": NewsletterRight,
  "text.content_contributors_sidebar_left_article": ContributorsLeft,
  "text.editorial_wide": EditorialWide,
  "text.highlight": Highlight,
  "text.rich": Rich,
  "text.two_column": TwoColumn,
  "text.features_split_heading_2_subheadings": SplitSubheadings,
} satisfies Record<string, Layout>;
