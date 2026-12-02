import { Page } from "@nmnmcc/metro";
import { useState } from "react";
import type { ReactElement } from "react";

import { ClimateChart } from "./charts.js";
import { cityOrDefault } from "./cities.js";
import { climate, localTime } from "./forecast.js";
import { usePreferences } from "./preferences.js";
import { goBack } from "./routes.js";
import type { Route } from "./routes.js";
import { monthName, monthShort, rainfall, temp } from "./units.js";

/** A year of climate records for a place: charts to pick a month, and a table of every month. */
export function HistoryPage({ now, route }: { now: number; route: Extract<Route, { name: "history" }> }): ReactElement {
  const city = cityOrDefault(route.id);
  const { unit } = usePreferences();
  const months = climate(city);
  const [month, setMonth] = useState(() => localTime(city, now).date.getUTCMonth());
  const selected = months[month] ?? months[0];

  return (
    <Page
      title="Historical Weather"
      appTitle="WEATHER"
      back={{ label: "Back", onBack: () => goBack(route) }}
      className="wx-page wx-history-page"
    >
      <title>{`Historical Weather - ${city.name} - Weather`}</title>
      <p className="wx-history-place">{city.name}</p>
      <div className="wx-history-layout">
        <div className="wx-history-charts">
          <h2 className="wx-chart-title">Average temperature</h2>
          <ClimateChart
            months={months}
            selected={month}
            onSelect={setMonth}
            unit={unit}
            kind="temperature"
            label="Average temperature by month"
            large
          />
          <h2 className="wx-chart-title">Rainfall</h2>
          <ClimateChart
            months={months}
            selected={month}
            onSelect={setMonth}
            unit={unit}
            kind="rainfall"
            label="Average rainfall by month"
            large
          />
          <h2 className="wx-chart-title">Rain and snow days</h2>
          <ClimateChart
            months={months}
            selected={month}
            onSelect={setMonth}
            unit={unit}
            kind="days"
            label="Rain and snow days by month"
            large
          />
        </div>
        <div className="wx-history-side">
          {selected && (
            <section className="wx-history-month" aria-labelledby="wx-history-month" aria-live="polite">
              <h2 id="wx-history-month" className="wx-history-month-name">
                {monthName(selected.month)}
              </h2>
              <dl className="wx-facts wx-facts--history">
                <div>
                  <dt>Average high</dt>
                  <dd>{temp(selected.high, unit)}</dd>
                </div>
                <div>
                  <dt>Average low</dt>
                  <dd>{temp(selected.low, unit)}</dd>
                </div>
                <div>
                  <dt>Record high</dt>
                  <dd>{temp(selected.recordHigh, unit)}</dd>
                </div>
                <div>
                  <dt>Record low</dt>
                  <dd>{temp(selected.recordLow, unit)}</dd>
                </div>
                <div>
                  <dt>Rainfall</dt>
                  <dd>{rainfall(selected.rainfall, unit)}</dd>
                </div>
                <div>
                  <dt>Rain days</dt>
                  <dd>{selected.rainDays}</dd>
                </div>
                <div>
                  <dt>Snow days</dt>
                  <dd>{selected.snowDays}</dd>
                </div>
              </dl>
            </section>
          )}
          <section
            className="wx-history-records"
            aria-label="Climate records"
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must take keyboard focus
            tabIndex={0}
          >
            <table className="wx-history-table">
              <caption className="metro-visually-hidden">Monthly averages for {city.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">High</th>
                  <th scope="col">Low</th>
                  <th scope="col">Rainfall</th>
                  <th scope="col">Rain days</th>
                  <th scope="col">Snow days</th>
                </tr>
              </thead>
              <tbody>
                {months.map((entry) => (
                  <tr key={entry.month} aria-current={entry.month === month ? "true" : undefined}>
                    <th scope="row">{monthShort(entry.month)}</th>
                    <td>{temp(entry.high, unit)}</td>
                    <td>{temp(entry.low, unit)}</td>
                    <td>{rainfall(entry.rainfall, unit)}</td>
                    <td>{entry.rainDays}</td>
                    <td>{entry.snowDays}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </Page>
  );
}
