import { useContext } from "react";
import { ArchitectureExportMode, CtaView } from "./architecture-section-fields";
import { useSectionMap, type MapSnapshot } from "./page-widgets";

// Keep the URLs in sync with @massic/sections' Astro location_map adapter.
function mapLinks(snapshot: MapSnapshot) {
  const address = snapshot.address.trim();
  const id = snapshot.googlePlaceId?.trim();
  const place = id && /^[A-Za-z0-9_-]+$/.test(id) ? id : undefined;
  const directions = new URL("https://www.google.com/maps/dir/");
  directions.searchParams.set("api", "1");
  directions.searchParams.set("destination", address);
  if (place) directions.searchParams.set("destination_place_id", place);
  const map = new URL("https://maps.google.com/maps");
  const name = snapshot.name?.trim();
  const q = place && name ? `${name}, ${address}` : address;
  map.search = new URLSearchParams({ q, t: "m", z: "15", output: "embed", iwloc: "near" }).toString();
  return { directions: directions.href, embed: map.href };
}

export function LocationMap() {
  const exporting = useContext(ArchitectureExportMode);
  const { snapshot } = useSectionMap();
  if (!snapshot?.address?.trim()) return null;
  const links = mapLinks(snapshot);
  if (exporting) return <a href={links.directions} target="_blank" rel="noopener noreferrer">Get directions</a>;
  return (
    <div className="flex min-w-0 flex-col items-start gap-6">
      <iframe title={`Location map: ${snapshot.name?.trim() || snapshot.address}`}
        src={links.embed} loading="lazy" sandbox="allow-scripts allow-same-origin"
        referrerPolicy="strict-origin-when-cross-origin" className="aspect-video min-h-60 w-full rounded-lg border-0 @2xl:min-h-80" />
      <CtaView cta={{ text: "Get directions", url: links.directions }} />
    </div>
  );
}
