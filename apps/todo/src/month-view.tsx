import { useSize } from "@nmnmcc/metro-core";
import { useRef, useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import { AgendaDay } from "./agenda.js";
import { colorStyle } from "./choices.js";
import { addDays, dayKey, format, sameDay, startOfMonth, startOfWeek } from "./dates.js";
import { occurrencesBetween, touchesDay } from "./events.js";
import type { Occurrence } from "./events.js";
import type { ViewProps } from "./view-props.js";

const lineHeight = 20;
const numberHeight = 36;

export function monthWeeks(anchor: Date, firstDay: ViewProps["firstDay"]): Date[][] {
  const first = startOfMonth(anchor);
  const start = startOfWeek(first, firstDay);
  const end = new Date(first.getFullYear(), first.getMonth() + 1, 1);
  const weeks: Date[][] = [];
  for (let week = start; week < end; week = addDays(week, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(week, index)));
  }
  return weeks;
}

export function moveFocus(event: KeyboardEvent<HTMLElement>, selector: string, columns: number): void {
  const step: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -columns,
    ArrowDown: columns,
  };
  if (!(event.key in step) || event.ctrlKey || event.altKey || event.metaKey) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(selector));
  const index = items.findIndex((item) => item === document.activeElement);
  if (index < 0) return;
  const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
  const delta = (step[event.key] ?? 0) * (rtl && columns > 1 && Math.abs(step[event.key] ?? 0) === 1 ? -1 : 1);
  const next = items[index + delta];
  if (!next) return;
  event.preventDefault();
  for (const item of items) item.tabIndex = item === next ? 0 : -1;
  next.focus();
}

function dayLabel(day: Date, count: number, today: Date): string {
  const parts = [format.fullDate(day)];
  if (sameDay(day, today)) parts.unshift("Today");
  parts.push(count === 0 ? "no events" : count === 1 ? "1 event" : `${count} events`);
  return parts.join(", ");
}

export function MonthView(props: ViewProps): ReactElement {
  const { data, anchor, today, firstDay, narrow, onOpen, onAdd, onShowDay, onSelect } = props;
  const grid = useRef<HTMLTableElement>(null);
  const size = useSize(grid);
  const weeks = monthWeeks(anchor, firstDay);
  const firstShown = weeks[0]?.[0] ?? anchor;
  const occurrences = occurrencesBetween(data, firstShown, addDays(firstShown, weeks.length * 7));
  const headHeight = 32;
  const rowHeight = size.height > 0 ? (size.height - headHeight) / weeks.length : 100;
  const lines = Math.max(0, Math.floor((rowHeight - numberHeight - 4) / lineHeight));
  const [focused, setFocused] = useState<string | null>(null);
  const shownDays = weeks.flat();
  const activeKey =
    focused !== null && shownDays.some((day) => dayKey(day) === focused)
      ? focused
      : dayKey(shownDays.find((day) => sameDay(day, anchor)) ?? firstShown);

  if (narrow) {
    const dayItems = occurrences.filter((occurrence) => touchesDay(occurrence, anchor));
    return (
      <div className="cal-month cal-month--narrow">
        <table className="cal-mini" aria-label={format.monthYear(anchor)}>
          <thead>
            <tr>
              {weeks[0]?.map((day) => (
                <th key={day.getDay()} scope="col" abbr={format.weekday(day)}>
                  {format.weekdayShort(day).slice(0, 2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody onKeyDown={(event) => moveFocus(event, ".cal-mini-day", 7)}>
            {weeks.map((week) => (
              <tr key={dayKey(week[0] ?? anchor)}>
                {week.map((day) => {
                  const count = occurrences.filter((occurrence) => touchesDay(occurrence, day)).length;
                  return (
                    <td
                      key={dayKey(day)}
                      data-outside={day.getMonth() !== anchor.getMonth() || undefined}
                      data-today={sameDay(day, today) || undefined}
                    >
                      <button
                        type="button"
                        className="cal-mini-day metro-press"
                        tabIndex={dayKey(day) === activeKey ? 0 : -1}
                        aria-label={dayLabel(day, count, today)}
                        onFocus={() => setFocused(dayKey(day))}
                        aria-pressed={sameDay(day, anchor)}
                        onClick={() => onSelect(day)}
                      >
                        {format.dayNumber(day)}
                        {count > 0 && <span className="cal-mini-dot" aria-hidden="true" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <AgendaDay day={anchor} today={today} items={dayItems} onOpen={onOpen} onAdd={onAdd} />
      </div>
    );
  }

  return (
    <table ref={grid} className="cal-month" aria-label={format.monthYear(anchor)}>
      <thead>
        <tr>
          {weeks[0]?.map((day) => (
            <th key={day.getDay()} scope="col">
              {format.weekday(day)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody onKeyDown={(event) => moveFocus(event, ".cal-month-day", 7)}>
        {weeks.map((week) => (
          <tr key={dayKey(week[0] ?? anchor)}>
            {week.map((day) => {
              const items = occurrences.filter((occurrence) => touchesDay(occurrence, day));
              const shown = items.length > lines ? Math.max(0, lines - 1) : items.length;
              const hidden = items.length - shown;
              return (
                <td
                  key={dayKey(day)}
                  data-outside={day.getMonth() !== anchor.getMonth() || undefined}
                  data-today={sameDay(day, today) || undefined}
                >
                  <button
                    type="button"
                    className="cal-month-day"
                    tabIndex={dayKey(day) === activeKey ? 0 : -1}
                    aria-label={`${dayLabel(day, items.length, today)}. Add an event`}
                    onFocus={() => setFocused(dayKey(day))}
                    onClick={(event) => onAdd(event.currentTarget, day, true)}
                  >
                    <span className="cal-month-number">{format.dayNumber(day)}</span>
                  </button>
                  {shown > 0 && (
                    <ul className="cal-month-events">
                      {items.slice(0, shown).map((occurrence) => (
                        <MonthEvent
                          key={occurrence.key}
                          occurrence={occurrence}
                          day={day}
                          focusable={dayKey(day) === activeKey}
                          onOpen={onOpen}
                        />
                      ))}
                    </ul>
                  )}
                  {hidden > 0 && (
                    <button
                      type="button"
                      className="cal-month-more"
                      tabIndex={dayKey(day) === activeKey ? 0 : -1}
                      aria-label={`${hidden} more on ${format.longDate(day)}`}
                      onClick={() => onShowDay(day)}
                    >
                      +{hidden} more
                    </button>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MonthEvent({
  occurrence,
  day,
  focusable,
  onOpen,
}: {
  occurrence: Occurrence;
  day: Date;
  focusable: boolean;
  onOpen: (occurrence: Occurrence) => void;
}): ReactElement {
  const { event, calendar, start } = occurrence;
  const continues = !sameDay(start, day);
  const time = event.allDay || continues ? "" : format.time(start);
  return (
    <li>
      <button
        type="button"
        className="cal-month-event metro-press"
        data-all-day={event.allDay || continues || undefined}
        style={colorStyle(calendar.color)}
        tabIndex={focusable ? 0 : -1}
        aria-label={`${event.title || "(No title)"}${time ? `, ${time}` : ""}, ${calendar.name}`}
        onClick={() => onOpen(occurrence)}
      >
        {event.title || "(No title)"}
      </button>
    </li>
  );
}
