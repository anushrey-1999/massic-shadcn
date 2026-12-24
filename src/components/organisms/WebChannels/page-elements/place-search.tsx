"use client";

import { useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebounce } from "@/hooks/use-debounce";
import { useWebPlaces } from "@/hooks/use-web-places";
import { cn } from "@/lib/utils";
import type { WebPlaceSuggestion } from "@/types/web-content-library";
import { FieldError } from "./element-editor";

export function PlaceSearch({ id, businessId, disabled, error, onSelect }: {
  id: string;
  businessId: string;
  disabled: boolean;
  error?: string;
  onSelect: (place: WebPlaceSuggestion) => void;
}) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [composing, setComposing] = useState(false);
  const query = input.trim();
  const expanded = open && !disabled && !composing && query.length >= 3;
  const debouncedQuery = useDebounce(query, 450);
  const ready = expanded && debouncedQuery === query;
  const places = useWebPlaces(businessId, ready ? query : "");
  const loading = expanded && (!ready || places.isFetching);
  const results = ready && !loading && !places.isError ? places.data ?? [] : [];
  const listId = `${id}-results`;
  const optionId = (index: number) => `${listId}-${index}`;
  const status = !expanded ? "" : loading ? "Searching…"
    : places.isError ? "Couldn’t search. Change your search or press Enter to retry."
    : results.length ? `${results.length} ${results.length === 1 ? "place" : "places"} found.`
    : "No places found. Try adding a city or street address.";

  function close() {
    setOpen(false);
    setActiveIndex(-1);
  }

  function select(place: WebPlaceSuggestion) {
    setInput("");
    close();
    onSelect(place);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="sr-only">Search Google Maps</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={results[activeIndex] ? optionId(activeIndex) : undefined}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          autoComplete="off"
          placeholder="Search Google Maps"
          className="ps-9 pe-9"
          value={input}
          maxLength={200}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={close}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onChange={(event) => {
            setInput(event.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape" && expanded) {
              close();
            } else if (event.key === "Enter") {
              event.preventDefault();
              if (!expanded) setOpen(true);
              else if (places.isError) void places.refetch();
              else if (results.length) select(results[activeIndex] ?? results[0]);
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              if (query.length < 3) return;
              event.preventDefault();
              setOpen(true);
              if (!results.length) return;
              const next = event.key === "ArrowDown"
                ? Math.min(activeIndex + 1, results.length - 1)
                : activeIndex < 0 ? results.length - 1 : Math.max(activeIndex - 1, 0);
              setActiveIndex(next);
              document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        {loading && <Loader2 className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />}
        {expanded && (
          <div className="absolute inset-x-0 top-full z-10 mt-1 rounded-lg border bg-popover text-popover-foreground shadow-sm">
            <ul id={listId} role="listbox" aria-label="Google Maps results" aria-busy={loading} className="max-h-52 overflow-y-auto p-1 empty:p-0">
              {results.map((place, index) => (
                <li
                  key={place.googlePlaceId}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={cn("flex cursor-pointer items-start gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent", index === activeIndex && "bg-accent")}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(place)}
                >
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0">
                    <span className="block wrap-anywhere font-medium">{place.name}</span>
                    <span className="block wrap-anywhere text-xs text-muted-foreground">{place.address}</span>
                  </span>
                </li>
              ))}
            </ul>
            {!results.length && <p className="px-3 py-2 text-sm text-muted-foreground">{status}</p>}
          </div>
        )}
      </div>
      <span role="status" className="sr-only">{status}</span>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
