import { enterPage } from "@nmnmcc/metro-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { addDays, addMonths, dayKey, format, formatDayRange, startOfDay, startOfWeek } from "./dates.js";
import type { Weekday } from "./dates.js";
import { MonthView } from "./month-view.js";
import { Pager } from "./pager.js";
import { viewLabels } from "./route.js";
import type { ViewName } from "./route.js";
import { TimeGrid } from "./time-grid.js";
import type { ViewProps } from "./view-props.js";
import { WhatsNext } from "./whats-next.js";

export function useNow(): { now: Date; today: Date } {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return { now, today: startOfDay(now) };
}

export function periodDays(view: ViewName, date: Date, firstDay: Weekday, dayCount: number): Date[] {
  switch (view) {
    case "day":
      return Array.from({ length: dayCount }, (_, index) => addDays(date, index));
    case "workweek": {
      const monday = startOfWeek(date, 1);
      return Array.from({ length: 5 }, (_, index) => addDays(monday, index));
    }
    case "week": {
      const first = startOfWeek(date, firstDay);
      return Array.from({ length: 7 }, (_, index) => addDays(first, index));
    }
    case "month":
    case "next":
      return [date];
    default:
      return [date];
  }
}

export function pageDate(view: ViewName, date: Date, delta: number): Date {
  switch (view) {
    case "month":
      return addMonths(date, delta);
    case "week":
    case "workweek":
      return addDays(date, delta * 7);
    case "day":
      return addDays(date, delta);
    case "next":
      return date;
    default:
      return date;
  }
}

export function periodTitle(view: ViewName, date: Date, days: readonly Date[]): string {
  const first = days[0] ?? date;
  const last = days.at(-1) ?? date;
  switch (view) {
    case "month":
      return format.monthYear(date);
    case "day":
      return first.getMonth() === last.getMonth() ? format.monthYear(first) : formatDayRange(first, last);
    case "week":
    case "workweek":
      return formatDayRange(first, last);
    case "next":
      return viewLabels.next;
    default:
      return format.monthYear(date);
  }
}

function unitLabel(view: ViewName): string {
  return view === "month" ? "month" : view === "day" ? "day" : "week";
}

export interface CalendarBodyProps extends ViewProps {
  view: ViewName;
  days: readonly Date[];
  direction: number;
  onPage: (delta: number) => void;
}

function Period({ view, days, ...props }: CalendarBodyProps): ReactElement {
  const first = days[0] ?? props.anchor;
  switch (view) {
    case "next":
      return <WhatsNext {...props} />;
    case "month":
      return <MonthView {...props} />;
    case "week":
    case "workweek":
    case "day":
      return <TimeGrid key={dayKey(first)} {...props} days={days} />;
    default:
      return <MonthView {...props} />;
  }
}

/** The header and the period of one view. The page enters when the view changes. */
export function CalendarBody(props: CalendarBodyProps & { header: ReactElement }): ReactElement {
  const { view, days, direction, onPage, narrow, anchor, header } = props;
  const area = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const controller = new AbortController();
    const parts = area.current?.querySelectorAll(":scope > .cal-header, :scope > .cal-body");
    if (parts) void enterPage(parts, { signal: controller.signal });
    return () => controller.abort();
  }, []);

  const unit = unitLabel(view);
  return (
    <main ref={area} className="cal-view" aria-label={viewLabels[view]}>
      {header}
      <div className="cal-body">
        {view === "next" ? (
          <Period {...props} />
        ) : (
          <Pager
            periodKey={`${view}:${dayKey(days[0] ?? anchor)}`}
            direction={direction}
            previousLabel={`Previous ${unit}`}
            nextLabel={`Next ${unit}`}
            verticalWheel={view === "month" && !narrow}
            onPage={onPage}
          >
            <Period {...props} />
          </Pager>
        )}
      </div>
    </main>
  );
}
