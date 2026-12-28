"use client";

import { useContext, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import {
  ArchitectureExportMode, AssetView, assetOf, Field, FieldList, fieldOf, ImageSlot,
  linkOf, numberOf, objectOf, PreviewLink, records, textOf,
} from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, Overlay, type Layout } from "./shared";

const STACK = "flex min-w-0 flex-col gap-6 @2xl:gap-10";
const GRID = "grid min-w-0 gap-6 empty:hidden @xl:grid-cols-2 @3xl:grid-cols-3";
const SPLIT = "grid min-w-0 items-start gap-6 @2xl:grid-cols-[2fr_3fr] @2xl:gap-12";
const LABEL = "text-sm font-medium uppercase tracking-wide empty:hidden";
const TITLE = "text-xl font-medium leading-tight text-foreground empty:hidden";

function ViewAll({ fields }: { fields: Fields }) {
  return (
    <PreviewLink url={linkOf(fields.view_all_ref)?.url} fallback={null}
      className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg border px-5 py-3 font-medium text-primary hover:bg-muted">
      View all <ArrowRight aria-hidden className="size-4" />
    </PreviewLink>
  );
}

function Title({ item }: { item: Fields }) {
  return (
    <PreviewLink url={linkOf(item.link_ref)?.url} className="underline-offset-4 hover:underline">
      <Field source={fieldOf(item, "title")} />
    </PreviewLink>
  );
}

function Groups({ fields, cards = false }: { fields: Fields; cards?: boolean }) {
  const groups = records(fields, "groups");
  return (
    <div className={cn("grid gap-6 empty:hidden @xl:grid-cols-2",
      !cards && groups.length === 3 && "@3xl:grid-cols-3", !cards && groups.length >= 4 && "@4xl:grid-cols-4")}>
      {groups.map((group, index) => (
        <div key={index} className={cn("flex min-w-0 flex-col gap-4", cards && "rounded-lg border p-5")}>
          <h3 className={LABEL}><Field source={fieldOf(group, "label")} /></h3>
          <ul className={cn("grid gap-4", cards && "@4xl:grid-cols-2")}>
            {records(group, "items").map((item, i) => (
              <li key={i} className="flex min-w-0 items-start gap-3">
                <SectionIcon value={textOf(item, "icon")} />
                <div className="min-w-0">
                  <p className="font-medium text-foreground"><Title item={item} /></p>
                  <p className="mt-1 text-sm empty:hidden"><Field source={fieldOf(item, "description")} /></p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const Categories: Layout = (props) => (
  <div className={STACK}><Intro {...props} /><Groups fields={props.fields} /></div>
);

const DirectoryCards: Layout = (props) => (
  <div className={STACK}>
    <Intro {...props} center />
    <div className={GRID}>
      {records(props.fields, "cards").map((item, i) => <Post key={i} item={item} bordered />)}
    </div>
    <Groups fields={props.fields} cards />
  </div>
);

function Destination({ item }: { item: Fields }) {
  return (
    <PreviewLink url={linkOf(item.link_ref)?.url} className="block underline-offset-4 hover:underline">
      <span className="flex items-center justify-between gap-3">
        <span className="min-w-0">
          <span className={cn(LABEL, "mb-2 block")}><Field source={fieldOf(item, "label")} /></span>
          <span className="block text-xl font-medium"><Field source={fieldOf(item, "title")} /></span>
          <span className="mt-1 block text-sm empty:hidden"><Field source={fieldOf(item, "description")} /></span>
        </span>
        {linkOf(item.link_ref)?.url && <ArrowRight aria-hidden className="size-5 shrink-0" />}
      </span>
    </PreviewLink>
  );
}

const FeaturedLinks: Layout = (props) => {
  const items = records(props.fields, "items");
  return (
    <div className={STACK}>
      <Intro {...props} />
      <div className="flex flex-wrap gap-4 empty:hidden">
        {items.map((item, index) => (
          <article key={index} className="min-w-0 grow basis-full rounded-lg bg-foreground text-background @xl:basis-[45%] @3xl:basis-[30%]">
            <Overlay fields={item} name="image_ref" scrim short>
              <div className={cn(!assetOf(item.image_ref)?.url.trim() && "p-5")}><Destination item={item} /></div>
            </Overlay>
          </article>
        ))}
      </div>
    </div>
  );
};

function LinkRows({ items, thumbnails = false }: { items: Fields[]; thumbnails?: boolean }) {
  return (
    <div className="min-w-0 divide-y border-y text-foreground empty:hidden">
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-4 py-4">
          {thumbnails && <div className="w-16 shrink-0 empty:hidden"><ImageSlot fields={item} name="image_ref" frame="thumbnail" /></div>}
          <div className="min-w-0 flex-1"><Destination item={item} /></div>
        </div>
      ))}
    </div>
  );
}

const DirectoryList: Layout = (props) => (
  <div className={SPLIT}>
    <Intro {...props} />
    <LinkRows items={records(props.fields, "items")} thumbnails />
  </div>
);

const ImageList: Layout = (props) => {
  const items = records(props.fields, "items");
  return (
    <div className="grid items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12">
      <div className="grid min-w-0 grid-cols-2 gap-3 empty:hidden [&>:first-child]:col-span-2">
        <ImageSlot fields={props.fields} name="image_ref" frame="split" />
        {items.map((item, index) => <ImageSlot key={index} fields={item} name="image_ref" frame="split" />)}
      </div>
      <div className={STACK}><Intro {...props} /><LinkRows items={items} /></div>
    </div>
  );
};

function Byline({ item }: { item: Fields }) {
  const avatar = assetOf(item.author_image_ref);
  return (
    <div className="mt-auto flex items-center gap-2 text-sm empty:hidden">
      {avatar?.url && (
        <div className="size-8 shrink-0 overflow-hidden rounded-full [&>img]:size-full [&>img]:object-cover">
          <AssetView asset={avatar} inline />
        </div>
      )}
      <FieldList sources={[fieldOf(item, "author_name"), fieldOf(item, "date")]} />
    </div>
  );
}

function Post({ item, row = false, featured = false, readMore = false, bordered = false }: {
  item: Fields; row?: boolean; featured?: boolean; readMore?: boolean; bordered?: boolean;
}) {
  return (
    <article className={cn("flex min-w-0 gap-4", row ? "items-start" : "flex-col", bordered && "rounded-lg border p-4")}>
      <div className={cn("min-w-0 empty:hidden", row && (featured ? "w-1/2" : "w-1/3"))}>
        <ImageSlot fields={item} name="image_ref" frame="media" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <SectionIcon value={textOf(item, "icon")} />
        <p className={LABEL}><Field source={fieldOf(item, "eyebrow", "tag")} /></p>
        <p className={LABEL}><FieldList sources={[fieldOf(item, "category"), fieldOf(item, "read_time")]} /></p>
        <h3 className={cn(TITLE, featured && "text-2xl @2xl:text-3xl")}><Title item={item} /></h3>
        <p className="empty:hidden"><Field source={fieldOf(item, "description")} /></p>
        <Byline item={item} />
        {readMore && (
          <PreviewLink url={linkOf(item.link_ref)?.url} fallback={null} className="inline-flex items-center gap-2 font-medium text-primary hover:underline">
            Read more <ArrowRight aria-hidden className="size-4" />
          </PreviewLink>
        )}
      </div>
    </article>
  );
}

const FeaturedList: Layout = ({ fields, first }) => {
  const featured = objectOf(fields, "featured");
  return (
    <div className={STACK}>
      <Intro fields={fields} first={first} />
      <h3 className={TITLE}><Field source={fieldOf(fields, "featured_heading")} /></h3>
      <div className="grid gap-6 @2xl:grid-cols-2">
        {featured && <Post item={featured} featured />}
        <div className="flex min-w-0 flex-col gap-5 empty:hidden">
          {records(fields, "items").map((item, i) => <Post key={i} item={item} row />)}
        </div>
      </div>
      <h3 className={TITLE}><Field source={fieldOf(fields, "latest_heading")} /></h3>
      <div className={GRID}>
        {records(fields, "latest").map((item, i) => <Post key={i} item={item} />)}
      </div>
    </div>
  );
};

function Collection({ fields, sidebar = false, featured = false, readMore = false }: {
  fields: Fields; sidebar?: boolean; featured?: boolean; readMore?: boolean;
}) {
  const exporting = useContext(ArchitectureExportMode);
  const [selected, setSelected] = useState("");
  const groups = sidebar ? records(fields, "filter_groups") : [];
  const grouped = groups.map((group) => ({
    label: fieldOf(group, "label"),
    entries: records(group, "items").map((item) => ({
      ...fieldOf(item, "label"), count: numberOf(item, "count"),
    })).filter(({ text }) => text.trim()),
  }));
  const filters = grouped.length ? grouped.flatMap(({ entries }) => entries) : Array.isArray(fields.filters) ? fields.filters.flatMap((text, index) =>
    typeof text === "string" && text.trim() ? [{ text, path: `fields.filters.${index}` }] : []) : [];
  const isAll = (text: string) => /^(?:view all|all(?: posts)?)$/i.test(text.trim());
  const active = !exporting && filters.some(({ text }) => text === selected) ? selected : "";
  const items = records(fields, "items");
  const visible = active
    ? items.filter((item) => textOf(item, "category").trim().toLowerCase() === active.trim().toLowerCase())
    : items;
  const explicit = featured && objectOf(fields, "featured");
  const lead = explicit || (featured && !active ? visible[0] : undefined);
  const grid = lead && !explicit ? visible.slice(1) : visible;
  const control = (filter?: { text: string; path: string; count?: string }) => {
    if (exporting) {
      return filter ? (
        <div key={filter.path} className="flex items-center justify-between gap-2">
          <Field source={filter} />
          {filter.count && <span className="text-muted-foreground">{filter.count}</span>}
        </div>
      ) : null;
    }
    const text = filter && !isAll(filter.text) ? filter.text : "";
    return (
      <button key={filter?.path ?? "all"} type="button" aria-pressed={active === text} onClick={() => setSelected(text)}
        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-transparent px-4 py-2 text-left hover:bg-muted aria-pressed:border-border aria-pressed:bg-muted aria-pressed:text-foreground">
        {text && filter ? <Field source={filter} /> : "View all"}
        {filter?.count && <span className="text-muted-foreground">{filter.count}</span>}
      </button>
    );
  };
  const controls = (!exporting || sidebar) && (filters.length > 0 || grouped.length > 0) && (
    <div className={cn("flex flex-wrap gap-2", sidebar ? "@2xl:flex-col" : "justify-center")}>
      {filters.length > 0 && !filters.some(({ text }) => isAll(text)) && control()}
      {grouped.length ? grouped.map(({ label, entries }) => (
        <div key={label.path} className="flex flex-col gap-2">
          <p className={LABEL}><Field source={label} /></p>
          {entries.map(control)}
        </div>
      )) : filters.map(control)}
    </div>
  );
  return (
    <>
      {lead && <Post item={lead} featured row />}
      <div className={cn(STACK, sidebar && controls && "@2xl:grid @2xl:grid-cols-[1fr_3fr] @2xl:items-start")}>
        {controls}
        <div className="min-w-0 space-y-4">
          {sidebar && (
            <div className="flex flex-wrap items-center gap-3 empty:hidden">
              <p className="mr-auto font-medium empty:hidden"><Field source={fieldOf(fields, "toolbar_heading")} /></p>
              {records(fields, "toolbar_links").map((item, index) => (
                <PreviewLink key={index} url={linkOf(item.link_ref)?.url} className="underline underline-offset-4">
                  <Field source={fieldOf(item, "label")} />
                </PreviewLink>
              ))}
            </div>
          )}
          <div className={cn(GRID, sidebar && "@3xl:grid-cols-2 @4xl:grid-cols-3")}>
            {grid.map((item) => <Post key={fieldOf(item, "title").path} item={item} readMore={readMore} bordered={sidebar} />)}
            {active && !grid.length && <p role="status">No posts in this category.</p>}
          </div>
        </div>
      </div>
    </>
  );
}

const FilterableGrid: Layout = (props) => (
  <div className={STACK}><Intro {...props} center /><Collection fields={props.fields} /></div>
);

const FeaturedGrid: Layout = (props) => (
  <div className={STACK}><Intro {...props} /><Collection fields={props.fields} featured /></div>
);

const ReadMoreGrid: Layout = (props) => (
  <div className={STACK}><Intro {...props} center /><Collection fields={props.fields} readMore /></div>
);

const SidebarGrid: Layout = (props) => (
  <div className={STACK}>
    <div className="flex flex-wrap items-end justify-between gap-4"><Intro {...props} /><Actions fields={props.fields} /></div>
    <div className="flex flex-wrap gap-2 empty:hidden">
      {records(props.fields, "toggles").map((item, index) => (
        <span key={index} className="rounded-lg border px-3 py-1 text-sm empty:hidden"><Field source={fieldOf(item, "label")} /></span>
      ))}
    </div>
    <Collection fields={props.fields} sidebar />
  </div>
);

const RelatedCards: Layout = (props) => {
  const items = records(props.fields, "items");
  return (
    <div className={STACK}>
      <Intro {...props} center />
      <div className={cn("grid gap-4 @xl:grid-cols-2", items.length === 4 ? "@4xl:grid-cols-4" : "@3xl:grid-cols-3")}>
        {items.map((item, i) => (
          <Overlay key={i} fields={item} name="image_ref">
            <SectionIcon value={textOf(item, "icon")} />
            <h3 className={TITLE}><Title item={item} /></h3>
            <p className="empty:hidden"><Field source={fieldOf(item, "description")} /></p>
            <PreviewLink url={linkOf(item.link_ref)?.url} fallback={null} className="text-primary underline underline-offset-4">Learn more</PreviewLink>
          </Overlay>
        ))}
      </div>
      <div className="self-center empty:hidden"><ViewAll fields={props.fields} /></div>
    </div>
  );
};

function Posts({ fields, two = false, bordered = false, readMore = false }: {
  fields: Fields; two?: boolean; bordered?: boolean; readMore?: boolean;
}) {
  return (
    <div className={two ? "grid gap-6 @xl:grid-cols-2" : GRID}>
      {records(fields, "items").map((item, i) => <Post key={i} item={item} bordered={bordered} readMore={readMore} />)}
    </div>
  );
}

const TwoPosts: Layout = (props) => (
  <div className={STACK}>
    <div className="flex flex-wrap items-end justify-between gap-4"><Intro {...props} /><ViewAll fields={props.fields} /></div>
    <Posts fields={props.fields} two />
  </div>
);

const BorderedPosts: Layout = (props) => (
  <div className={STACK}>
    <Intro {...props} center />
    <Posts fields={props.fields} bordered />
    <div className="self-center empty:hidden"><ViewAll fields={props.fields} /></div>
  </div>
);

const ReadMorePosts: Layout = (props) => (
  <div className={STACK}>
    <Intro {...props} />
    <Posts fields={props.fields} readMore />
    <ViewAll fields={props.fields} />
  </div>
);

const ThreePosts: Layout = (props) => (
  <div className={STACK}>
    <div className="flex flex-wrap items-end justify-between gap-4"><Intro {...props} /><ViewAll fields={props.fields} /></div>
    <Posts fields={props.fields} />
  </div>
);

const PostList: Layout = (props) => (
  <div className={SPLIT}>
    <div className={STACK}><Intro {...props} /><ViewAll fields={props.fields} /></div>
    <div className={STACK}>
      {records(props.fields, "items").map((item, i) => <Post key={i} item={item} row />)}
    </div>
  </div>
);

export default {
  "navigation.category_list": Categories,
  "navigation.directory_card_grid_link_columns": DirectoryCards,
  "navigation.featured_links": FeaturedLinks,
  "navigation.directory_heading_left_link_list_right": DirectoryList,
  "navigation.features_image_left_linked_list_right": ImageList,
  "navigation.featured_list": FeaturedList,
  "navigation.filterable_grid": FilterableGrid,
  "navigation.blog_featured_post_filter_tabs_grid": FeaturedGrid,
  "navigation.blog_filter_tabs_3_column_grid_read_more": ReadMoreGrid,
  "navigation.directory_filter_sidebar_card_grid": SidebarGrid,
  "navigation.related_cards": RelatedCards,
  "navigation.blog_2_posts_with_author_view_all": TwoPosts,
  "navigation.blog_3_bordered_post_cards": BorderedPosts,
  "navigation.blog_3_posts_read_more_view_all": ReadMorePosts,
  "navigation.blog_3_posts_with_author_view_all": ThreePosts,
  "navigation.blog_heading_left_post_list_right": PostList,
} satisfies Record<string, Layout>;
