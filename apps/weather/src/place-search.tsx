import { SearchField } from "@nmnmcc/metro";
import type { SearchResultSuggestion, SearchSuggestion } from "@nmnmcc/metro";
import { useState } from "react";
import type { ReactElement } from "react";

import { searchCities } from "./cities.js";

export interface PlaceSearchProps {
  readonly label: string;
  readonly placeholder?: string;
  /** Runs with the id of the place the user picked. */
  readonly onPick: (id: string) => void;
  readonly className?: string;
}

/** Search for a place by name, with suggestions as the user types. Enter picks the best match. */
export function PlaceSearch({ label, placeholder, onPick, className }: PlaceSearchProps): ReactElement {
  const [query, setQuery] = useState("");
  const matches = searchCities(query);
  const suggestions: SearchSuggestion[] = matches.map((city): SearchResultSuggestion => ({
    kind: "result",
    id: city.id,
    text: city.name,
    detail: city.area,
  }));
  const [notFound, setNotFound] = useState(false);
  return (
    <SearchField
      className={className}
      aria-label={label}
      placeholder={placeholder ?? "Enter a city"}
      value={query}
      onValueChange={(value) => {
        setQuery(value);
        setNotFound(false);
      }}
      suggestions={suggestions}
      suggestionsLabel="Places"
      searchButtonLabel="Search places"
      enterSelectsFirst
      error={notFound ? `We couldn't find "${query.trim()}". Check the spelling or try a nearby city.` : undefined}
      onResultSelect={(result) => {
        setQuery("");
        setNotFound(false);
        onPick(result.id);
      }}
      onQuerySubmit={(text) => {
        const [first] = searchCities(text, 1);
        if (!first) {
          setNotFound(text.trim() !== "");
          return;
        }
        setQuery("");
        setNotFound(false);
        onPick(first.id);
      }}
    />
  );
}
