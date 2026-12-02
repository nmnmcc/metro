import type { ReactElement } from "react";

import type { HourForecast, MonthClimate } from "./forecast.js";
import { WeatherGlyph } from "./glyphs.js";
import type { Unit } from "./units.js";
import { degrees, hourLabel, monthName, monthShort, rainfall } from "./units.js";

/** Hourly temperature line with the chance of precipitation as bars below it. */
export function HourlyChart({ hours, unit }: { hours: readonly HourForecast[]; unit: Unit }): ReactElement {
  const column = 56;
  const width = hours.length * column;
  const top = 96;
  const lineHeight = 150;
  const barTop = top + lineHeight + 46;
  const barHeight = 60;
  const precipitationBaseline = barTop + barHeight + 22;
  const height = precipitationBaseline + 10;
  const values = hours.map((hour) => degrees(hour.temperature, unit));
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = Math.max(1, max - min);
  const y = (value: number): number => top + lineHeight - ((value - min) / range) * lineHeight;
  const points = values.map((value, index) => `${index * column + column / 2},${y(value)}`).join(" ");
  const first = hours[0];
  const last = hours.at(-1);
  const label =
    first && last
      ? `Hourly temperatures and chance of precipitation. From ${hourLabel(first.hour)} to ${hourLabel(last.hour)}, temperatures range from ${min}°${unit} to ${max}°${unit}.`
      : "Hourly temperatures and chance of precipitation";
  return (
    <section
      className="wx-hourly-chart"
      data-metro-native-scroll=""
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must take keyboard focus
      tabIndex={0}
      aria-label="Hourly forecast chart"
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        {hours.map((hour, index) => (
          <g key={`${hour.day}-${hour.hour}`}>
            {index > 0 && (
              <line className="wx-chart-rule" x1={index * column} x2={index * column} y1={0} y2={height - 24} />
            )}
            <text className="wx-chart-label" x={index * column + column / 2} y={18} textAnchor="middle">
              {hourLabel(hour.hour)}
            </text>
            <foreignObject x={index * column + column / 2 - 14} y={30} width={28} height={28}>
              <WeatherGlyph condition={hour.condition} night={hour.night} className="wx-chart-glyph" />
            </foreignObject>
            <text
              className="wx-chart-value"
              x={index * column + column / 2}
              y={y(values[index] ?? 0) - 12}
              textAnchor="middle"
            >
              {values[index]}°
            </text>
            <rect
              className="wx-chart-bar"
              x={index * column + 14}
              y={barTop + barHeight - (hour.precipitation / 100) * barHeight}
              width={column - 28}
              height={(hour.precipitation / 100) * barHeight}
            />
            <text
              className="wx-chart-label"
              x={index * column + column / 2}
              y={precipitationBaseline}
              textAnchor="middle"
            >
              {hour.precipitation}%
            </text>
          </g>
        ))}
        <polyline className="wx-chart-line" points={points} />
        {values.map((value, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- one dot per hour column, in a fixed order
          <circle key={index} className="wx-chart-dot" cx={index * column + column / 2} cy={y(value)} r={3.5} />
        ))}
      </svg>
    </section>
  );
}

interface ClimateChartProps {
  readonly months: readonly MonthClimate[];
  readonly selected: number;
  readonly onSelect: (month: number) => void;
  readonly unit: Unit;
  readonly kind: "temperature" | "rainfall" | "days";
  readonly label: string;
  readonly large?: boolean;
}

/**
 * Twelve monthly bars. Temperature bars float between the average low and high; rainfall bars rise from zero;
 * day bars stack rain days and snow days. Each bar is a button that picks its month.
 */
export function ClimateChart({
  months,
  selected,
  onSelect,
  unit,
  kind,
  label,
  large = false,
}: ClimateChartProps): ReactElement {
  const column = large ? 52 : 48;
  const height = large ? 200 : 120;
  const values = months.map((month) => {
    if (kind === "temperature") return [degrees(month.low, unit), degrees(month.high, unit)] as const;
    if (kind === "rainfall") return [0, month.rainfall] as const;
    return [month.snowDays, month.rainDays + month.snowDays] as const;
  });
  const max = Math.max(...values.map(([, high]) => high));
  const min = kind === "temperature" ? Math.min(...values.map(([low]) => low)) : 0;
  const range = max > min ? max - min : 1;
  const scale = (value: number): number => ((value - min) / range) * height;
  return (
    <fieldset className={`wx-climate-chart wx-climate-chart--${kind}`}>
      <legend className="metro-visually-hidden">{label}</legend>
      <div className="wx-climate-bars" style={{ blockSize: `${height}px` }}>
        {months.map((month, index) => {
          const [low, high] = values[index] ?? [0, 0];
          const name = monthName(month.month);
          let description: string;
          if (kind === "temperature") description = `${name}: average high ${high}°${unit}, low ${low}°${unit}`;
          else if (kind === "rainfall") description = `${name}: ${rainfall(month.rainfall, unit)}`;
          else description = `${name}: ${month.rainDays} rain days, ${month.snowDays} snow days`;
          return (
            <button
              key={month.month}
              type="button"
              className="wx-climate-bar"
              style={{ inlineSize: `${column}px` }}
              aria-pressed={selected === month.month}
              aria-label={description}
              onClick={() => onSelect(month.month)}
            >
              {kind === "days" ? (
                <>
                  <span className="wx-climate-fill wx-climate-fill--snow" style={{ blockSize: `${scale(low)}px` }} />
                  <span
                    className="wx-climate-fill"
                    style={{ blockSize: `${scale(high) - scale(low)}px`, insetBlockEnd: `${scale(low)}px` }}
                  />
                </>
              ) : (
                <span
                  className="wx-climate-fill"
                  style={{
                    blockSize: `${scale(high) - scale(low)}px`,
                    insetBlockEnd: `${scale(low)}px`,
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="wx-climate-axis" aria-hidden="true">
        {months.map((month) => (
          <span key={month.month} style={{ inlineSize: `${column}px` }}>
            {monthShort(month.month)}
          </span>
        ))}
      </div>
    </fieldset>
  );
}
