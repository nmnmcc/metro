import { Icon } from "@nmnmcc/metro-core";
import type { ReactElement } from "react";

import { colorStyle } from "./choices.js";
import { addDays, dayKey, format, formatRange, relativeDay, sameDay } from "./dates.js";
import { touchesDay } from "./events.js";
import type { Occurrence } from "./events.js";

export function occurrenceTime(occurrence: Occurrence, day: Date): string {
  const { event, start, end } = occurrence;
  if (event.allDay || (!sameDay(start, day) && !sameDay(end, day))) return "All day";
  if (!sameDay(start, day)) return `Until ${format.time(end)}`;
  if (!sameDay(end, day) && end.getTime() !== addDays(day, 1).getTime()) return `From ${format.time(start)}`;
  return event.duration === 0 ? format.time(start) : formatRange(start, end);
}

export function AgendaItem({
  occurrence,
  day,
  onOpen,
}: {
  occurrence: Occurrence;
  day: Date;
  onOpen: (occurrence: Occurrence) => void;
}): ReactElement {
  const { event, calendar } = occurrence;
  const title = event.title || "(No title)";
  return (
    <li className="cal-agenda-item" style={colorStyle(calendar.color)}>
      <button type="button" className="cal-agenda-button metro-press" onClick={() => onOpen(occurrence)}>
        <span className="cal-agenda-time">{occurrenceTime(occurrence, day)}</span>
        <span className="cal-agenda-title">{title}</span>
        {event.location && <span className="cal-agenda-where">{event.location}</span>}
        <span className="metro-visually-hidden">, {calendar.name}</span>
      </button>
    </li>
  );
}

export function AgendaDay({
  day,
  today,
  items,
  onOpen,
  onAdd,
}: {
  day: Date;
  today: Date;
  items: readonly Occurrence[];
  onOpen: (occurrence: Occurrence) => void;
  onAdd: (target: HTMLElement, start: Date, allDay: boolean) => void;
}): ReactElement {
  const headingId = `agenda-${dayKey(day)}`;
  return (
    <section className="cal-agenda-day" aria-labelledby={headingId} data-today={sameDay(day, today) || undefined}>
      <div className="cal-agenda-heading">
        <h2 id={headingId}>{relativeDay(day, today)}</h2>
        <button
          type="button"
          className="cal-agenda-add metro-press"
          aria-label={`Add an event on ${format.longDate(day)}`}
          onClick={(event) => onAdd(event.currentTarget, day, true)}
        >
          <Icon name="add" />
        </button>
      </div>
      {items.length === 0 ? (
        <p className="cal-agenda-empty">No events</p>
      ) : (
        <ul className="cal-agenda-list">
          {items.map((occurrence) => (
            <AgendaItem key={occurrence.key} occurrence={occurrence} day={day} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function AgendaDays({
  days,
  today,
  occurrences,
  onOpen,
  onAdd,
}: {
  days: readonly Date[];
  today: Date;
  occurrences: readonly Occurrence[];
  onOpen: (occurrence: Occurrence) => void;
  onAdd: (target: HTMLElement, start: Date, allDay: boolean) => void;
}): ReactElement {
  return (
    <div className="cal-agenda">
      {days.map((day) => (
        <AgendaDay
          key={dayKey(day)}
          day={day}
          today={today}
          items={occurrences.filter((occurrence) => touchesDay(occurrence, day))}
          onOpen={onOpen}
          onAdd={onAdd}
        />
      ))}
    </div>
  );
}
