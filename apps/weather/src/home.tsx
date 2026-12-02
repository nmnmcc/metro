import {
  Flyout,
  Hub,
  HubSection,
  IconButton,
  MetroProvider,
  Select,
  useMediaQuery,
  useMetroPlatform,
  usePrefersReducedMotion,
  useTilt,
} from "@nmnmcc/metro";
import { RiArrowDownSLine, RiDropLine, RiLineChartLine, RiListView } from "@remixicon/react";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { ClimateChart, HourlyChart } from "./charts.js";
import { WeatherGlyph, sceneFor, scenePhoto } from "./glyphs.js";
import {
  climate,
  clock,
  clockHours,
  conditionName,
  dailyForecast,
  dayDate,
  degrees,
  distance,
  goBack,
  hourForecast,
  hourLabel,
  hourlyForecast,
  longDate,
  mapLayers,
  monthName,
  navigate,
  observe,
  pressure,
  rainfall,
  shortDate,
  speed,
  temp,
  usePreferences,
  weekday,
  weekdayLong,
  windDirection,
  windDirectionName,
} from "./model.js";
import type { City, DayForecast, HourForecast, Route, Unit } from "./model.js";
import { PlaceSearch } from "./place-search.js";
import { RouteLink } from "./route-link.js";
import { WeatherMap, boundsAround, place } from "./weather-map.js";

/** "Seattle, Washington" */
export function placeName(city: City): string {
  const [first] = city.area.split(", ");
  return first && first !== city.name ? `${city.name}, ${first}` : city.name;
}

function uvLabel(uv: number): string {
  if (uv <= 2) return "Low";
  if (uv <= 5) return "Moderate";
  if (uv <= 7) return "High";
  if (uv <= 10) return "Very High";
  return "Extreme";
}

function DayTile({
  forecast,
  index,
  unit,
  selected,
  onSelect,
}: {
  forecast: DayForecast;
  index: number;
  unit: Unit;
  selected: boolean;
  onSelect: () => void;
}): ReactElement {
  const tilt = useTilt<HTMLButtonElement>();
  const date = dayDate(forecast.day);
  const name = index === 0 ? "Today" : weekday(date);
  const condition = conditionName(forecast.condition);
  return (
    <li>
      <button ref={tilt} type="button" className="wx-day" aria-pressed={selected} onClick={onSelect}>
        <span className="wx-day-name">{name}</span>
        <span className="wx-day-date">{shortDate(date)}</span>
        <WeatherGlyph condition={forecast.condition} className="wx-day-glyph" />
        <span className="wx-day-temps">
          <span className="wx-day-high">
            <span className="metro-visually-hidden">High </span>
            {temp(forecast.high, unit)}
          </span>
          <span className="wx-day-low">
            <span className="metro-visually-hidden">Low </span>
            {temp(forecast.low, unit)}
          </span>
        </span>
        <span className="wx-day-text">{condition}</span>
        <span className="wx-day-rain">
          <RiDropLine aria-hidden="true" focusable="false" />
          {forecast.precipitation}%<span className="metro-visually-hidden"> chance of precipitation</span>
        </span>
      </button>
    </li>
  );
}

function HourlyList({ hours, unit }: { hours: readonly HourForecast[]; unit: Unit }): ReactElement {
  return (
    <section
      className="wx-hourly-list"
      data-metro-native-scroll=""
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must take keyboard focus
      tabIndex={0}
      aria-label="Hourly forecast list"
    >
      <table>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Forecast</th>
            <th scope="col">Temp</th>
            <th scope="col">Feels like</th>
            <th scope="col">Precip</th>
            <th scope="col">Wind</th>
          </tr>
        </thead>
        <tbody>
          {hours.map((hour) => (
            <tr key={`${hour.day}-${hour.hour}`}>
              <th scope="row">{hourLabel(hour.hour)}</th>
              <td className="wx-hourly-condition">
                <WeatherGlyph condition={hour.condition} night={hour.night} className="wx-row-glyph" />
                {conditionName(hour.condition, hour.night)}
              </td>
              <td className="wx-hourly-temp">{temp(hour.temperature, unit)}</td>
              <td>{temp(hour.feelsLike, unit)}</td>
              <td>{hour.precipitation}%</td>
              <td>
                <span className="metro-visually-hidden">From the {windDirectionName(hour.windDirection)} at </span>
                <span aria-hidden="true">{windDirection(hour.windDirection)} </span>
                {speed(hour.wind, unit)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function SegmentButton({
  pressed,
  label,
  onPress,
  children,
}: {
  pressed: boolean;
  label: string;
  onPress: () => void;
  children: ReactElement;
}): ReactElement {
  return (
    <button
      type="button"
      className="wx-segment metro-target"
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onPress}
    >
      {children}
    </button>
  );
}

export interface HomePageProps {
  readonly city: City;
  readonly isHome: boolean;
  readonly showBack: boolean;
  readonly route: Route;
  readonly now: number;
  readonly view: ForecastView;
  readonly onViewChange: (view: ForecastView) => void;
}

export interface ForecastView {
  readonly day: number | null;
  readonly hourView: "list" | "chart";
  readonly month: number | null;
}

export const defaultForecastView: ForecastView = { day: null, hourView: "list", month: null };

/** The forecast hub for one place: current conditions over a photo, then hourly, details, maps and history. */
export function HomePage({ city, isHome, showBack, route, now, view, onViewChange }: HomePageProps): ReactElement {
  const { unit } = usePreferences();
  const phone = useMetroPlatform() === "phone";
  const wide = useMediaQuery("(min-width: 80em) and (min-height: 46.25em)") && !phone;
  const reduced = usePrefersReducedMotion();
  const observation = observe(city, now);
  const days = dailyForecast(city, observation.time.day, 10);
  const { hourView } = view;
  const month = view.month ?? observation.time.date.getUTCMonth();
  const [locationOpen, setLocationOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLImageElement>(null);
  const details = useRef<HTMLElement>(null);

  const selected = Math.max(
    0,
    days.findIndex((forecast) => forecast.day === view.day),
  );
  const day = days[selected] ?? observation.today;
  const hours =
    selected === 0
      ? hourlyForecast(city, observation.time.day, observation.time.hour, 24)
      : Array.from({ length: 24 }, (_, hour) => hourForecast(city, day.day, hour));
  const months = climate(city);
  const monthClimate = months[month] ?? months[0];
  const scene = sceneFor(city, observation.condition, observation.night, observation.time.hour);
  const name = placeName(city);

  // Gentle parallax: the photo moves at a fraction of the hub's pan.
  useEffect(() => {
    const element = scroller.current;
    const image = backdrop.current;
    if (!element || !image || reduced || !wide) {
      image?.style.removeProperty("translate");
      return;
    }
    let frame = 0;
    const update = (): void => {
      frame = 0;
      const range = Math.max(1, element.scrollWidth - element.clientWidth);
      const travel = image.offsetWidth - element.clientWidth;
      const progress = Math.min(1, Math.abs(element.scrollLeft) / range);
      const direction = getComputedStyle(element).direction === "rtl" ? 1 : -1;
      image.style.translate = `${direction * progress * travel}px 0`;
    };
    const onScroll = (): void => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const resize = new ResizeObserver(onScroll);
    resize.observe(element);
    element.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      resize.disconnect();
      element.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reduced, wide]);

  const selectDay = (forecast: DayForecast): void => {
    onViewChange({ ...view, day: forecast.day });
    details.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest", inline: "nearest" });
  };
  const setMonth = (value: number): void => onViewChange({ ...view, month: value });

  const condition = conditionName(observation.condition, observation.night);
  const facts: readonly [string, string, string?][] = [
    ["Feels like", temp(observation.feelsLike, unit)],
    [
      "Wind",
      `${windDirection(observation.windDirection)} ${speed(observation.wind, unit)}`,
      `From the ${windDirectionName(observation.windDirection)} at ${speed(observation.wind, unit)}`,
    ],
    ["Visibility", distance(observation.visibility, unit)],
    ["Humidity", `${observation.humidity}%`],
    ["Barometer", pressure(observation.pressure, unit)],
    ["Dew point", temp(observation.dewPoint, unit)],
  ];

  return (
    <MetroProvider theme="dark" className="wx-content">
      <div className={`wx-home${wide ? " wx-home--wide" : ""}`}>
        <title>{`${name} - Weather`}</title>
        <div className="wx-backdrop" aria-hidden="true">
          <img ref={backdrop} src={scenePhoto(scene)} alt="" decoding="async" />
        </div>
        <main className="wx-home-stage">
          <Hub
            label={`Forecast for ${name}`}
            orientation={wide ? "horizontal" : "vertical"}
            scrollRef={scroller}
            sectionHeaderAlign={wide ? "title" : "content"}
            className="wx-hub"
          >
            <section className="metro-hub-section wx-now" data-metro-anchor="now" aria-labelledby="wx-location">
              <header className="wx-now-header">
                {showBack && (
                  <span className="wx-back">
                    <IconButton icon="back" label="Back" title="Back" onClick={() => goBack(route)} />
                  </span>
                )}
                <h1 className="wx-location" id="wx-location" tabIndex={-1} data-metro-page-heading="">
                  <Flyout
                    title="Find a place"
                    placement="bottom"
                    open={locationOpen}
                    onOpenChange={setLocationOpen}
                    className="wx-place-flyout"
                    trigger={
                      <button type="button" className="metro-hub-section-header-link wx-location-button">
                        <span className="wx-location-name">{name}</span>
                        <RiArrowDownSLine className="wx-location-chevron" aria-hidden="true" focusable="false" />
                        <span className="metro-visually-hidden">, change location</span>
                      </button>
                    }
                  >
                    <PlaceSearch
                      label="Place"
                      onPick={(id) => {
                        setLocationOpen(false);
                        navigate({ name: "place", id });
                      }}
                    />
                  </Flyout>
                </h1>
                {isHome && <p className="wx-home-badge">Home</p>}
              </header>
              <div className="wx-now-body">
                <div className="wx-current" aria-live="polite">
                  <p className="wx-current-temp">
                    <span className="wx-current-number">{degrees(observation.temperature, unit)}</span>
                    <span className="wx-current-unit">°{unit}</span>
                    <span className="metro-visually-hidden">{unit === "F" ? " Fahrenheit" : " Celsius"}</span>
                  </p>
                  <p className="wx-current-condition">
                    <WeatherGlyph
                      condition={observation.condition}
                      night={observation.night}
                      className="wx-current-glyph"
                    />
                    <span>{condition}</span>
                  </p>
                </div>
                <dl className="wx-facts">
                  {facts.map(([term, value, spoken]) => (
                    <div key={term}>
                      <dt>{term}</dt>
                      <dd>
                        {spoken ? (
                          <>
                            <span aria-hidden="true">{value}</span>
                            <span className="metro-visually-hidden">{spoken}</span>
                          </>
                        ) : (
                          value
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="wx-provider">
                  Cumulus Data Service <span aria-hidden="true">·</span> Updated {clock(observation.updated)}
                </p>
              </div>
              <ol className="wx-days" aria-label="Daily forecast">
                {days.map((forecast, index) => (
                  <DayTile
                    key={forecast.day}
                    forecast={forecast}
                    index={index}
                    unit={unit}
                    selected={index === selected}
                    onSelect={() => selectDay(forecast)}
                  />
                ))}
              </ol>
            </section>

            <HubSection
              ref={details}
              value="details"
              header={selected === 0 ? "Today" : weekdayLong(dayDate(day.day))}
              className="wx-details"
            >
              <p className="wx-details-date">{longDate(dayDate(day.day))}</p>
              <div className="wx-daynight">
                <div>
                  <h3>Day</h3>
                  <p className="wx-daynight-main">
                    <WeatherGlyph condition={day.condition} className="wx-detail-glyph" />
                    <span className="wx-daynight-temp">{temp(day.high, unit)}</span>
                  </p>
                  <p>
                    {conditionName(day.condition)}. High {temp(day.high, unit)}. Winds{" "}
                    {windDirectionName(day.windDirection)} at {speed(day.wind, unit)}.
                  </p>
                </div>
                <div>
                  <h3>Night</h3>
                  <p className="wx-daynight-main">
                    <WeatherGlyph condition={day.nightCondition} night className="wx-detail-glyph" />
                    <span className="wx-daynight-temp">{temp(day.low, unit)}</span>
                  </p>
                  <p>
                    {conditionName(day.nightCondition, true)}. Low {temp(day.low, unit)}.
                  </p>
                </div>
              </div>
              <dl className="wx-facts wx-facts--details">
                <div>
                  <dt>Precipitation</dt>
                  <dd>{day.precipitation}%</dd>
                </div>
                <div>
                  <dt>Amount</dt>
                  <dd>{rainfall(day.amount, unit)}</dd>
                </div>
                <div>
                  <dt>Humidity</dt>
                  <dd>{day.humidity}%</dd>
                </div>
                <div>
                  <dt>UV index</dt>
                  <dd>
                    {day.uv} ({uvLabel(day.uv)})
                  </dd>
                </div>
                <div>
                  <dt>Sunrise</dt>
                  <dd>{clockHours(day.sunrise)}</dd>
                </div>
                <div>
                  <dt>Sunset</dt>
                  <dd>{clockHours(day.sunset)}</dd>
                </div>
                <div>
                  <dt>Moon</dt>
                  <dd>{day.moon}</dd>
                </div>
              </dl>
            </HubSection>

            <HubSection
              value="hourly"
              header="Hourly Forecast"
              className="wx-hourly"
              viewAll={
                <fieldset className="wx-segments">
                  <legend className="metro-visually-hidden">Hourly view</legend>
                  <SegmentButton
                    pressed={hourView === "list"}
                    label="List"
                    onPress={() => onViewChange({ ...view, hourView: "list" })}
                  >
                    <RiListView aria-hidden="true" focusable="false" />
                  </SegmentButton>
                  <SegmentButton
                    pressed={hourView === "chart"}
                    label="Chart"
                    onPress={() => onViewChange({ ...view, hourView: "chart" })}
                  >
                    <RiLineChartLine aria-hidden="true" focusable="false" />
                  </SegmentButton>
                </fieldset>
              }
            >
              <p className="wx-section-note">{selected === 0 ? "Next 24 hours" : longDate(dayDate(day.day))}</p>
              {hourView === "list" ? (
                <HourlyList hours={hours} unit={unit} />
              ) : (
                <HourlyChart hours={hours} unit={unit} />
              )}
            </HubSection>

            <HubSection
              value="maps"
              header="Maps"
              className="wx-maps"
              headerLink={
                <RouteLink data-metro-focus="maps" to={{ name: "maps", id: city.id, layer: "temperature" }} />
              }
            >
              <ul className="wx-map-cards">
                {mapLayers.map((layer) => (
                  <li key={layer.id}>
                    <RouteLink
                      className="wx-map-card metro-press"
                      data-metro-focus={layer.id}
                      to={{ name: "maps", id: city.id, layer: layer.id }}
                    >
                      <WeatherMap
                        layer={layer.id}
                        bounds={boundsAround(city, 40)}
                        now={now}
                        label={`${layer.name} map around ${city.name}`}
                      >
                        <span className="wx-map-pin" style={place(boundsAround(city, 40), city.lon, city.lat)} />
                      </WeatherMap>
                      <span className="wx-map-card-label">{layer.name}</span>
                    </RouteLink>
                  </li>
                ))}
              </ul>
            </HubSection>

            <HubSection
              value="history"
              header="Historical Weather"
              className="wx-history"
              headerLink={<RouteLink data-metro-focus="history" to={{ name: "history", id: city.id }} />}
            >
              <Select
                className="wx-month"
                aria-label="Month"
                options={months.map((entry) => ({ value: String(entry.month), label: monthName(entry.month) }))}
                value={String(month)}
                onValueChange={(value) => {
                  if (value !== null) setMonth(Number(value));
                }}
              />
              {monthClimate && (
                <dl className="wx-facts wx-facts--history">
                  <div>
                    <dt>Average high</dt>
                    <dd>{temp(monthClimate.high, unit)}</dd>
                  </div>
                  <div>
                    <dt>Average low</dt>
                    <dd>{temp(monthClimate.low, unit)}</dd>
                  </div>
                  <div>
                    <dt>Rainfall</dt>
                    <dd>{rainfall(monthClimate.rainfall, unit)}</dd>
                  </div>
                  <div>
                    <dt>Rain days</dt>
                    <dd>{monthClimate.rainDays}</dd>
                  </div>
                  <div>
                    <dt>Snow days</dt>
                    <dd>{monthClimate.snowDays}</dd>
                  </div>
                </dl>
              )}
              <h3 className="wx-chart-title">Temperature</h3>
              <ClimateChart
                months={months}
                selected={month}
                onSelect={setMonth}
                unit={unit}
                kind="temperature"
                label="Average temperature by month"
              />
              <h3 className="wx-chart-title">Rainfall</h3>
              <ClimateChart
                months={months}
                selected={month}
                onSelect={setMonth}
                unit={unit}
                kind="rainfall"
                label="Average rainfall by month"
              />
            </HubSection>
          </Hub>
        </main>
      </div>
    </MetroProvider>
  );
}
