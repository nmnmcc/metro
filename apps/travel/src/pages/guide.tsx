import { PanRegion } from "@nmnmcc/metro";
import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";

import { PageBar } from "../bars.js";
import { CurrencyConverter } from "../components/currency-converter.js";
import { WeatherChart } from "../components/weather-chart.js";
import { climates } from "../data/climate.js";
import { findDestination, regionName } from "../data/destinations.js";
import { usePreferences } from "../preferences.js";
import { NotFoundPage, TravelPage } from "./common.js";

export function GuidePage(): ReactElement {
  const { id } = useParams({ from: "/destination/$id/guide" });
  const preferences = usePreferences();
  const destination = findDestination(id);
  if (!destination) return <NotFoundPage />;
  const climate = climates[destination.climate];
  return (
    <TravelPage
      title={`${destination.name} travel guide`}
      documentTitle={`${destination.name} travel guide`}
      axis="responsive"
      className="travel-guide-page"
    >
      <PanRegion label={`${destination.name} travel guide`} contentClassName="travel-guide-row">
        <section id="overview" className="travel-guide-column" data-metro-anchor="overview">
          <h2 className="travel-guide-heading" tabIndex={-1}>
            Overview
          </h2>
          <p>{destination.overview}</p>
          <p>{`${destination.name} is in ${destination.country}, ${regionName(destination.region)}. People speak ${destination.language}, and the best time to visit is ${destination.bestTime.toLowerCase()}.`}</p>
        </section>
        <section id="history" className="travel-guide-column" data-metro-anchor="history">
          <h2 className="travel-guide-heading" tabIndex={-1}>
            History
          </h2>
          <p>{destination.history}</p>
        </section>
        <section id="getting-around" className="travel-guide-column" data-metro-anchor="getting-around">
          <h2 className="travel-guide-heading" tabIndex={-1}>
            Getting around
          </h2>
          <p>{destination.gettingAround}</p>
        </section>
        <section id="weather" className="travel-guide-column travel-guide-column--wide" data-metro-anchor="weather">
          <h2 className="travel-guide-heading" tabIndex={-1}>
            Weather
          </h2>
          <p className="travel-guide-note">Monthly averages</p>
          <WeatherChart climate={climate} />
        </section>
        <section id="currency" className="travel-guide-column" data-metro-anchor="currency">
          <h2 className="travel-guide-heading" tabIndex={-1}>
            Currency
          </h2>
          <CurrencyConverter key={destination.id} local={destination.currency} home={preferences.currency} />
        </section>
      </PanRegion>
      <PageBar />
    </TravelPage>
  );
}
