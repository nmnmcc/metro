import { useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactElement } from "react";

import { AgendaDays, occurrenceTime } from "./agenda.js";
import { colorStyle } from "./choices.js";
import { addDays, dayKey, format, minutesIntoDay, minutesPerDay, sameDay } from "./dates.js";
import { availabilityLabels, occurrencesBetween, placeTimed, touchesDay } from "./events.js";
import type { Occurrence } from "./events.js";
import type { ViewProps } from "./view-props.js";

const hours = Array.from({ length: 24 }, (_, hour) => hour);

function vars(values: Record<string, number | string>): CSSProperties {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [`--cal-${key}`, value])) as CSSProperties;
}

function moveSlot(event: KeyboardEvent<HTMLElement>, columns: number): void {
  const target = event.target;
  if (!(target instanceof HTMLElement) || !target.matches(".cal-slot")) return;
  const row = Number(target.dataset["row"]);
  const column = Number(target.dataset["column"]);
  const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
  const moves: Record<string, [number, number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, rtl ? 1 : -1],
    ArrowRight: [0, rtl ? -1 : 1],
  };
  const move = moves[event.key];
  if (!move || event.ctrlKey || event.altKey || event.metaKey) return;
  const nextRow = row + move[0];
  const nextColumn = column + move[1];
  if (nextRow < 0 || nextRow > 23 || nextColumn < 0 || nextColumn >= columns) return;
  const next = event.currentTarget.querySelector<HTMLElement>(
    `.cal-slot[data-row="${nextRow}"][data-column="${nextColumn}"]`,
  );
  if (!next) return;
  event.preventDefault();
  for (const slot of event.currentTarget.querySelectorAll<HTMLElement>(".cal-slot")) slot.tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
}

export function TimeGrid({
  days,
  data,
  today,
  now,
  onOpen,
  onAdd,
  onShowDay,
  narrow,
}: ViewProps & { days: readonly Date[] }): ReactElement {
  const first = days[0] ?? today;
  const occurrences = occurrencesBetween(data, first, addDays(first, days.length));
  if (narrow && days.length > 1) {
    return <AgendaDays days={days} today={today} occurrences={occurrences} onOpen={onOpen} onAdd={onAdd} />;
  }
  return (
    <HourGrid
      days={days}
      occurrences={occurrences}
      today={today}
      now={now}
      onOpen={onOpen}
      onAdd={onAdd}
      onShowDay={onShowDay}
    />
  );
}

function HourGrid({
  days,
  occurrences,
  today,
  now,
  onOpen,
  onAdd,
  onShowDay,
}: Pick<ViewProps, "today" | "now" | "onOpen" | "onAdd" | "onShowDay"> & {
  days: readonly Date[];
  occurrences: readonly Occurrence[];
}): ReactElement {
  const scroller = useRef<HTMLDivElement>(null);
  const [slot, setSlot] = useState<{ day: string; hour: number } | null>(null);
  const showsToday = days.some((day) => sameDay(day, today));
  const defaultSlot = { day: dayKey(showsToday ? today : (days[0] ?? today)), hour: showsToday ? now.getHours() : 8 };
  const activeSlot = slot && days.some((day) => dayKey(day) === slot.day) ? slot : defaultSlot;

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const hour = element.scrollHeight / 24;
    const focusHour = showsToday ? Math.max(0, minutesIntoDay(new Date()) / 60 - 1.5) : 7.5;
    element.scrollTop = focusHour * hour;
  }, [showsToday]);

  const allDay = (day: Date): Occurrence[] =>
    occurrences.filter(
      (occurrence) =>
        touchesDay(occurrence, day) && (occurrence.event.allDay || occurrence.event.duration >= minutesPerDay),
    );
  const timed = (day: Date): Occurrence[] =>
    occurrences.filter(
      (occurrence) =>
        touchesDay(occurrence, day) && !occurrence.event.allDay && occurrence.event.duration < minutesPerDay,
    );
  const hasAllDay = days.some((day) => allDay(day).length > 0);

  return (
    <div
      className="cal-time"
      style={vars({ days: days.length })}
      data-single={days.length === 1 || undefined}
      data-all-day={hasAllDay || undefined}
    >
      <div className="cal-time-head">
        <span className="cal-time-gutter" />
        {days.map((day) => (
          <div key={dayKey(day)} className="cal-time-day-head" data-today={sameDay(day, today) || undefined}>
            <button
              type="button"
              className="cal-time-day-button metro-press"
              aria-label={`${sameDay(day, today) ? "Today, " : ""}${format.dayNumber(day)} ${format.weekday(day)}, ${format.monthYear(day)}. Show in Day view`}
              onClick={() => onShowDay(day)}
            >
              <span className="cal-time-day-number">{format.dayNumber(day)}</span>{" "}
              <span className="cal-time-day-name">{format.weekday(day)}</span>
            </button>
          </div>
        ))}
      </div>
      {hasAllDay && (
        <div className="cal-time-all-day">
          <span className="cal-time-gutter">All day</span>
          {days.map((day) => (
            <ul key={dayKey(day)} className="cal-time-all-day-list" aria-label={`All day, ${format.longDate(day)}`}>
              {allDay(day).map((occurrence) => (
                <li key={occurrence.key}>
                  <button
                    type="button"
                    className="cal-chip metro-press"
                    data-status={occurrence.event.status}
                    style={colorStyle(occurrence.calendar.color)}
                    onClick={() => onOpen(occurrence)}
                  >
                    <span className="cal-chip-title">{occurrence.event.title || "(No title)"}</span>
                    <span className="metro-visually-hidden">, all day, {occurrence.calendar.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
      <div ref={scroller} className="cal-time-scroll" tabIndex={-1}>
        <div className="cal-time-body" onKeyDown={(event) => moveSlot(event, days.length)}>
          <div className="cal-time-hours" aria-hidden="true">
            {hours.map((hour) => (
              <span key={hour} className="cal-time-hour" style={vars({ "hour-index": hour })}>
                {hour === 0 ? "" : format.hour(new Date(2000, 0, 1, hour))}
              </span>
            ))}
          </div>
          {days.map((day, column) => (
            <div key={dayKey(day)} className="cal-time-column" data-today={sameDay(day, today) || undefined}>
              {hours.map((hour) => {
                const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour);
                const date = dayKey(day);
                return (
                  <button
                    key={hour}
                    type="button"
                    className="cal-slot"
                    data-row={hour}
                    data-column={column}
                    tabIndex={date === activeSlot.day && hour === activeSlot.hour ? 0 : -1}
                    style={vars({ "hour-index": hour })}
                    aria-label={`${format.longDate(day)}, ${format.time(start)}. Add an event`}
                    onFocus={() => setSlot({ day: date, hour })}
                    onClick={(event) => {
                      const box = event.currentTarget.getBoundingClientRect();
                      const half = event.detail > 0 && event.clientY - box.top > box.height / 2;
                      onAdd(event.currentTarget, half ? new Date(start.getTime() + 30 * 60_000) : start, false);
                    }}
                  />
                );
              })}
              {placeTimed(timed(day), day).map(({ occurrence, column: lane, columns, top, bottom }) => (
                <button
                  key={occurrence.key}
                  type="button"
                  className="cal-event metro-press"
                  data-status={occurrence.event.status}
                  data-short={bottom - top < 45 || undefined}
                  style={{
                    ...colorStyle(occurrence.calendar.color),
                    ...vars({ top, length: bottom - top, lane, lanes: columns }),
                  }}
                  aria-label={`${occurrence.event.title || "(No title)"}${
                    occurrence.event.location ? `, ${occurrence.event.location}` : ""
                  }, ${occurrenceTime(occurrence, day)}, ${occurrence.calendar.name}, ${availabilityLabels[occurrence.event.status]}`}
                  onClick={() => onOpen(occurrence)}
                >
                  <span className="cal-event-title">{occurrence.event.title || "(No title)"}</span>{" "}
                  {occurrence.event.location && <span className="cal-event-where">{occurrence.event.location}</span>}
                </button>
              ))}
              {sameDay(day, today) && (
                <span className="cal-now" style={vars({ top: minutesIntoDay(now) })} aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
