import { GridView, SemanticZoom, useMediaQuery, useMetroPlatform } from "@nmnmcc/metro";
import { useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { DestinationTile, Photo, TileLabel } from "../components/tiles.js";
import { destinations, regions } from "../data/destinations.js";
import type { Destination } from "../data/destinations.js";
import { TravelPage } from "./common.js";

const groups = regions
  .map((region) => ({
    key: region.id,
    label: region.name,
    items: destinations.filter((destination) => destination.region === region.id),
  }))
  .filter((group) => group.items.length > 0);

const overviewGroups = groups.map((group) => ({
  id: group.key,
  label: group.label,
  summary: `${group.items.length} ${group.items.length === 1 ? "destination" : "destinations"}`,
}));

function WideGrid(): ReactElement {
  const navigate = useNavigate();
  return (
    <GridView<Destination>
      aria-label="Destinations by region"
      className="travel-destination-grid"
      groups={groups}
      getKey={(destination) => `destination-${destination.id}`}
      getLabel={(destination) => `${destination.name}, ${destination.country}`}
      selectionMode="none"
      cellWidth={250}
      cellHeight={160}
      pageInset
      getItemHref={(destination) => `#/destination/${destination.id}`}
      onItemClick={(destination) => void navigate({ to: "/destination/$id", params: { id: destination.id } })}
      renderItem={(destination) => (
        <span className="travel-tile travel-destination-tile travel-grid-tile">
          <Photo picture={destination.picture} />
          <TileLabel title={destination.name} subtitle={destination.country} />
        </span>
      )}
    />
  );
}

function StackedList(): ReactElement {
  return (
    <div className="travel-destination-stack">
      {groups.map((group) => (
        <section key={group.key} data-metro-anchor={group.key} className="travel-destination-group">
          <h2 className="travel-group-title" tabIndex={-1}>
            {group.label}
          </h2>
          <div className="travel-tile-grid travel-tile-grid--small">
            {group.items.map((destination) => (
              <DestinationTile key={destination.id} destination={destination} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function DestinationsPage(): ReactElement {
  const compact = useMediaQuery("(width < 48em), (height < 30rem)");
  const phone = useMetroPlatform() === "phone";
  const stacked = compact || phone;
  return (
    <TravelPage
      title="Destinations"
      documentTitle="Destinations"
      axis={stacked ? "vertical" : "responsive"}
      className="travel-destinations"
    >
      <SemanticZoom
        label="Regions"
        groups={overviewGroups}
        {...(stacked ? { showOverviewLabel: "Show regions", showItemsLabel: "Show destinations" } : {})}
        zoomOutLabel="Show regions"
        axis={stacked ? "vertical" : "responsive"}
        className="travel-destinations-zoom"
      >
        {stacked ? <StackedList /> : <WideGrid />}
      </SemanticZoom>
      <PageBar />
    </TravelPage>
  );
}
