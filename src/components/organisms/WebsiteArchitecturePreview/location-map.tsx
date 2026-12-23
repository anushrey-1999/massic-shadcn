import { useContext } from "react";
import { MapPreview } from "@/components/organisms/WebChannels/page-elements/element-previews";
import { ArchitectureExportMode, CtaView } from "./architecture-section-fields";
import { useSectionMap, type MapSnapshot } from "./page-widgets";

function directionsLink(snapshot: MapSnapshot) {
  const address = snapshot.address.trim();
  const id = snapshot.googlePlaceId?.trim();
  const place = id && /^[A-Za-z0-9_-]+$/.test(id) ? id : undefined;
  const directions = new URL("https://www.google.com/maps/dir/");
  directions.searchParams.set("api", "1");
  directions.searchParams.set("destination", address);
  if (place) directions.searchParams.set("destination_place_id", place);
  return directions.href;
}

export function LocationMap() {
  const exporting = useContext(ArchitectureExportMode);
  const { snapshot } = useSectionMap();
  if (!snapshot?.address?.trim()) return null;
  const directions = directionsLink(snapshot);
  if (exporting) return <a href={directions} target="_blank" rel="noopener noreferrer">Get directions</a>;
  return (
    <div className="flex min-w-0 flex-col items-start gap-6">
      <div className="w-full [&>iframe]:aspect-video [&>iframe]:h-auto [&>iframe]:min-h-60 [&>iframe]:border-0 @2xl:[&>iframe]:min-h-80">
        <MapPreview location={snapshot} purpose="page" />
      </div>
      <CtaView cta={{ text: "Get directions", url: directions }} />
    </div>
  );
}
