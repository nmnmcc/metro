import type { Weekday } from "./dates.js";
import type { CalendarData, Occurrence } from "./events.js";

export interface ViewProps {
  data: CalendarData;
  anchor: Date;
  today: Date;
  now: Date;
  firstDay: Weekday;
  narrow: boolean;
  onOpen: (occurrence: Occurrence) => void;
  /** Starts a quick add next to `target`. */
  onAdd: (target: HTMLElement, start: Date, allDay: boolean) => void;
  /** Shows a day in the Day view. */
  onShowDay: (date: Date) => void;
  /** Moves the selected date without changing the view. */
  onSelect: (date: Date) => void;
}
