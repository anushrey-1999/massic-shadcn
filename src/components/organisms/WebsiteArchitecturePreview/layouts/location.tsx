import { cn } from "@/lib/utils";
import type { ArchitectureSectionFields as Fields } from "@/types/website-architecture-content-types";
import { Field, fieldOf, ImageSlot, linkOf, numberOf, PreviewLink, records, textOf } from "../architecture-section-fields";
import { SectionIcon } from "../section-icon";
import { Actions, Intro, Widget, darkCopy, type Layout } from "./shared";

const STACK = "flex min-w-0 flex-col gap-6";
const SPLIT = "grid min-w-0 items-center gap-6 @2xl:grid-cols-2 @2xl:gap-12";
const FOUR = "grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-4";
const DARK = cn("rounded-lg bg-foreground p-6", darkCopy);

function ViewAll({ fields }: { fields: Fields }) {
  return (
    <PreviewLink url={linkOf(fields.view_all_ref)?.url} fallback={null} className="w-fit font-medium underline underline-offset-4">
      View all
    </PreviewLink>
  );
}

function Details({ fields }: { fields: Fields }) {
  const hours = records(fields, "hours");
  const phone = fieldOf(fields, "phone");
  return (
    <>
      <address className="space-y-1 not-italic empty:hidden">
        {textOf(fields, "address") && <p><Field source={fieldOf(fields, "address")} /></p>}
        {phone.text && (
          <PreviewLink url={`tel:${phone.text}`} className="underline underline-offset-4">
            <Field source={phone} />
          </PreviewLink>
        )}
      </address>
      {hours.length > 0 && (
        <table className="w-full text-left text-sm">
          <tbody>
            {hours.map((entry, index) => (
              <tr key={index} className="border-y border-current/20">
                <th scope="row" className="py-2 pr-3 font-medium"><Field source={fieldOf(entry, "day")} /></th>
                <td className="py-2 text-right tabular-nums"><Field source={fieldOf(entry, "time")} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-auto empty:hidden"><Actions fields={fields} /></div>
    </>
  );
}

function LocationCard({ item, dark = false }: { item: Fields; dark?: boolean }) {
  return (
    <article className={cn("flex min-w-0 flex-col gap-4 rounded-lg",
      dark ? DARK : "border p-4")}>
      <ImageSlot fields={item} name="image_ref" frame="media" />
      <p className="text-sm font-medium uppercase tracking-wide empty:hidden"><Field source={fieldOf(item, "label")} /></p>
      <h3 className="text-xl font-medium empty:hidden">
        <PreviewLink url={linkOf(item.link_ref)?.url} className="underline-offset-4 hover:underline">
          <Field source={fieldOf(item, "name")} />
        </PreviewLink>
      </h3>
      <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
      <Details fields={item} />
    </article>
  );
}

const Cards: Layout = (props) => (
  <div className={STACK}>
    <Intro {...props} />
    <div className="grid gap-6 @xl:grid-cols-2 @3xl:grid-cols-3">
      {records(props.fields, "items").map((item, index) => <LocationCard key={index} item={item} />)}
    </div>
  </div>
);

const DarkCards: Layout = (props) => (
  <div className={STACK}>
    <Intro {...props} center />
    <div className="grid gap-6 @xl:grid-cols-2">
      {records(props.fields, "items").map((item, index) => <LocationCard key={index} item={item} dark />)}
    </div>
  </div>
);

const FourCards: Layout = (props) => {
  const items = records(props.fields, "items");
  return (
    <div className={STACK}>
      <Intro {...props} />
      <ViewAll fields={props.fields} />
      <div className={FOUR}>
        {items.slice(0, 4).map((item, i) => <LocationCard key={i} item={item} />)}
      </div>
      {items.length > 4 && (
        <details className="group">
          <summary className="mx-auto w-fit cursor-pointer list-none rounded-lg border px-5 py-3 hover:bg-muted">
            <span className="group-open:hidden">{linkOf(props.fields.view_all_ref)?.url ? "Show more" : "View all"}</span>
            <span className="hidden group-open:inline">Show fewer</span>
          </summary>
          <div className={cn(FOUR, "mt-6")}>
            {items.slice(4).map((item, i) => <LocationCard key={i} item={item} />)}
          </div>
        </details>
      )}
    </div>
  );
};

function Facts({ fields, row = false }: { fields: Fields; row?: boolean }) {
  const items = records(fields, "items");
  return (
    <div className={cn("grid gap-5 empty:hidden", row && (items.length === 3 ? "@xl:grid-cols-3" : FOUR))}>
      {items.map((item, index) => (
        <div key={index} className={cn("flex min-w-0 gap-3", row ? "flex-col items-center text-center" : "items-start")}>
          <SectionIcon value={textOf(item, "icon")} />
          <div className="min-w-0 space-y-1">
            <h3 className="font-medium"><Field source={fieldOf(item, "label")} /></h3>
            <p className="text-muted-foreground empty:hidden"><Field source={fieldOf(item, "description")} /></p>
            <PreviewLink url={linkOf(item.link_ref)?.url} className="underline underline-offset-4">
              <Field source={fieldOf(item, "text")} />
            </PreviewLink>
          </div>
        </div>
      ))}
    </div>
  );
}

const ContactDetails: Layout = (props) => (
  <div className={STACK}>
    <Intro {...props} center />
    <Facts fields={props.fields} row />
  </div>
);

const ContactCard: Layout = (props) => (
  <div className={cn(SPLIT, "rounded-lg border p-6 [&>*:only-child]:col-span-full")}>
    <div className={STACK}>
      <Intro {...props} />
      <Facts fields={props.fields} />
      <ViewAll fields={props.fields} />
    </div>
    <ImageSlot fields={props.fields} name="image_ref" frame="split" />
  </div>
);

function Chips({ fields, grid = false, dark = false }: { fields: Fields; grid?: boolean; dark?: boolean }) {
  return (
    <div className={cn(STACK, grid && "items-center")}>
      <ul className={cn("w-full gap-2 empty:hidden", grid ? "grid grid-cols-2 @xl:grid-cols-3 @4xl:grid-cols-5" : "flex flex-wrap")}>
        {records(fields, "items").map((item, index) => (
          <li key={index} className={cn("rounded-lg border px-3 py-2 text-sm", grid && "text-center", dark && "border-current/40")}>
            <PreviewLink url={linkOf(item.link_ref)?.url} className="block underline-offset-4 hover:underline">
              <Field source={fieldOf(item, "label")} />
              {numberOf(item, "count") && <span className="ml-2 text-muted-foreground">{numberOf(item, "count")}</span>}
            </PreviewLink>
          </li>
        ))}
      </ul>
      <ViewAll fields={fields} />
      {dark && <Actions fields={fields} />}
    </div>
  );
}

const Coverage: Layout = (props) => (
  <div className={SPLIT}>
    <div className={STACK}>
      <Intro {...props} />
      <Chips fields={props.fields} />
    </div>
    <Widget type="map" value={props.fields.map_ref} />
  </div>
);

const ChipList: Layout = (props) => (
  <div className={SPLIT}>
    <div className={STACK}>
      <Intro {...props} />
      <Chips fields={props.fields} />
    </div>
    <div className={cn(STACK, "empty:hidden [&>div]:min-h-64")}>
      <ImageSlot fields={props.fields} name="image_ref" frame="split" />
      <Widget type="map" value={props.fields.map_ref} />
    </div>
  </div>
);

const ChipGrid: Layout = (props) => (
  <div className={STACK}>
    <Intro {...props} center />
    <Chips fields={props.fields} grid />
    <Widget type="map" value={props.fields.map_ref} />
  </div>
);

const DarkChips: Layout = (props) => (
  <div className={cn(DARK, STACK)}>
    <div className={cn(SPLIT, "[&_.text-muted-foreground]:text-background/80")}>
      <Intro {...props} />
      <Chips fields={props.fields} dark />
    </div>
    <Widget type="map" value={props.fields.map_ref} />
  </div>
);

const MapDetails: Layout = (props) => (
  <div className={props.fields.map_ref != null ? SPLIT : STACK}>
    <div className={STACK}>
      <Intro {...props} />
      <Details fields={props.fields} />
    </div>
    {props.fields.map_ref != null && <div className="grid self-stretch empty:hidden [&>div]:min-h-64"><Widget type="map" value={props.fields.map_ref} /></div>}
  </div>
);

export default {
  "location.cards": Cards,
  "location.contact_2_dark_location_cards": DarkCards,
  "location.contact_4_location_cards_view_all": FourCards,
  "location.contact_details": ContactDetails,
  "location.directory_contact_card_image_right": ContactCard,
  "location.coverage": Coverage,
  "location.directory_chip_list_image_right": ChipList,
  "location.directory_location_chip_grid": ChipGrid,
  "location.features_dark_heading_left_tag_chips": DarkChips,
  "location.map_details": MapDetails,
} satisfies Record<string, Layout>;
