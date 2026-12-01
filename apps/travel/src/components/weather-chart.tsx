import type { ReactElement } from "react";

import type { Climate } from "../data/climate.js";
import { formatRain, formatTemperature, temperatureUnit, usePreferences } from "../preferences.js";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const width = 480;
const columnWidth = width / 12;

/**
 * Monthly averages as two small charts that share the month axis: a high–low temperature range per month, and
 * rainfall bars. Each column carries a hover hint, and a table holds the same numbers.
 */
export function WeatherChart({ climate, compact = false }: { climate: Climate; compact?: boolean }): ReactElement {
  const preferences = usePreferences();
  const lowest = Math.min(...climate.low) - 3;
  const highest = Math.max(...climate.high) + 3;
  const tempHeight = compact ? 120 : 160;
  const rainHeight = compact ? 60 : 90;
  const rainMax = Math.max(60, ...climate.rain);
  const y = (celsius: number): number => tempHeight - ((celsius - lowest) / (highest - lowest)) * tempHeight;
  return (
    <figure className="travel-weather">
      <figcaption className="travel-weather-legend">
        <span>
          <span className="travel-weather-key travel-weather-key--high" aria-hidden="true" />
          Average high
        </span>
        <span>
          <span className="travel-weather-key travel-weather-key--low" aria-hidden="true" />
          Average low
        </span>
        <span className="travel-weather-unit">{temperatureUnit(preferences)}</span>
      </figcaption>
      <svg className="travel-weather-chart" viewBox={`0 0 ${width} ${tempHeight + 24}`} aria-hidden="true">
        {months.map((month, index) => {
          const high = climate.high[index] ?? 0;
          const low = climate.low[index] ?? 0;
          const x = index * columnWidth + columnWidth / 2;
          return (
            <g key={month} className="travel-weather-column">
              <title>{`${month}: high ${formatTemperature(high, preferences)}, low ${formatTemperature(low, preferences)}`}</title>
              <rect
                x={index * columnWidth}
                y={0}
                width={columnWidth}
                height={tempHeight + 24}
                className="travel-weather-hit"
              />
              <line x1={x} x2={x} y1={y(high)} y2={y(low)} className="travel-weather-range" />
              <circle cx={x} cy={y(high)} r={4.5} className="travel-weather-high" />
              <circle cx={x} cy={y(low)} r={4.5} className="travel-weather-low" />
              <text x={x} y={Math.max(12, y(high) - 10)} className="travel-weather-value">
                {formatTemperature(high, preferences)}
              </text>
              <text x={x} y={tempHeight + 20} className="travel-weather-month">
                {month.slice(0, 1)}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="travel-weather-subhead">Rainfall</p>
      <svg className="travel-weather-chart" viewBox={`0 0 ${width} ${rainHeight + 4}`} aria-hidden="true">
        <line x1={0} x2={width} y1={rainHeight} y2={rainHeight} className="travel-weather-axis" />
        {months.map((month, index) => {
          const rain = climate.rain[index] ?? 0;
          const barHeight = Math.max(1, (rain / rainMax) * (rainHeight - 4));
          return (
            <g key={month}>
              <title>{`${month}: ${formatRain(rain, preferences)}`}</title>
              <rect
                x={index * columnWidth + 6}
                y={rainHeight - barHeight}
                width={columnWidth - 12}
                height={barHeight}
                className="travel-weather-rain"
              />
            </g>
          );
        })}
      </svg>
      <table className="metro-visually-hidden">
        <caption>Monthly averages</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">High</th>
            <th scope="col">Low</th>
            <th scope="col">Rainfall</th>
          </tr>
        </thead>
        <tbody>
          {months.map((month, index) => (
            <tr key={month}>
              <th scope="row">{month}</th>
              <td>{formatTemperature(climate.high[index] ?? 0, preferences)}</td>
              <td>{formatTemperature(climate.low[index] ?? 0, preferences)}</td>
              <td>{formatRain(climate.rain[index] ?? 0, preferences)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
