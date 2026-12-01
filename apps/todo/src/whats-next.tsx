import { photo } from "@metro-demo/photos";
import type { ReactElement } from "react";

import { AgendaItem } from "./agenda.js";
import { addDays, dayKey, format, relativeDay, startOfDay } from "./dates.js";
import { occurrencesBetween } from "./events.js";
import type { Occurrence } from "./events.js";
import type { ViewProps } from "./view-props.js";

const seasonPhotos = [
  "storm",
  "rain",
  "flowers",
  "flowers",
  "forest",
  "coast",
  "ocean",
  "sunrise",
  "mountain",
  "forest",
  "rain",
  "night",
] as const;

const upcomingLimit = 24;

export function WhatsNext({ data, today, now, onOpen, onAdd }: ViewProps): ReactElement {
  const upcoming = occurrencesBetween(data, now, addDays(today, 45))
    .filter((occurrence) => occurrence.end > now || occurrence.event.allDay)
    .slice(0, upcomingLimit);
  const groups = new Map<string, { day: Date; items: Occurrence[] }>();
  for (const occurrence of upcoming) {
    const day = occurrence.start < today ? today : startOfDay(occurrence.start);
    const group = groups.get(dayKey(day)) ?? { day, items: [] };
    group.items.push(occurrence);
    groups.set(dayKey(day), group);
  }
  const image = photo(seasonPhotos[today.getMonth()] ?? "sunrise");

  return (
    <div className="cal-next">
      <div className="cal-next-hero">
        <img className="cal-next-photo" src={image} alt="" />
        <p className="cal-next-date">
          <span className="cal-next-weekday">{format.weekday(today)}</span>
          <span className="cal-next-day">{format.dayNumber(today)}</span>
          <span className="cal-next-month">{format.monthYear(today)}</span>
        </p>
      </div>
      <section className="cal-next-list" aria-labelledby="cal-next-heading">
        <h2 id="cal-next-heading" className="metro-visually-hidden">
          Upcoming events
        </h2>
        {groups.size === 0 ? (
          <div className="cal-next-empty">
            <p>Nothing coming up.</p>
            <button type="button" className="cal-link" onClick={(event) => onAdd(event.currentTarget, today, true)}>
              Add an event
            </button>
          </div>
        ) : (
          [...groups.values()].map(({ day, items }) => (
            <section key={dayKey(day)} className="cal-next-group" aria-labelledby={`next-${dayKey(day)}`}>
              <h3 id={`next-${dayKey(day)}`} className="cal-next-group-title">
                {relativeDay(day, today)}
              </h3>
              <ul className="cal-agenda-list">
                {items.map((occurrence) => (
                  <AgendaItem key={occurrence.key} occurrence={occurrence} day={day} onOpen={onOpen} />
                ))}
              </ul>
            </section>
          ))
        )}
      </section>
    </div>
  );
}
