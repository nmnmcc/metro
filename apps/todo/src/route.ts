import { useEffect, useState } from "react";

import { dayKey, parseLocalIso, startOfDay } from "./dates.js";
import type { CalendarEvent } from "./events.js";

export type ViewName = "next" | "day" | "workweek" | "week" | "month";

export const viewNames: readonly ViewName[] = ["next", "day", "workweek", "week", "month"];

export const viewLabels: Record<ViewName, string> = {
  next: "What's next",
  day: "Day",
  workweek: "Work week",
  week: "Week",
  month: "Month",
};

/** A new event that has not been saved yet. */
export type EventDraft = Omit<CalendarEvent, "id">;

export interface Route {
  view: ViewName;
  date: Date;
  /** The open event: an id, or `new` with a draft. */
  event: string | null;
  /** The occurrence that opened the event, `YYYY-MM-DDTHH:mm`. */
  occurrence: string | null;
  draft: EventDraft | null;
}

function isViewName(value: string | null): value is ViewName {
  return value !== null && viewNames.some((name) => name === value);
}

function isDraft(value: unknown): value is { draft: EventDraft } {
  return typeof value === "object" && value !== null && "draft" in value && typeof value.draft === "object";
}

function readRoute(): Route {
  const params = new URLSearchParams(location.search);
  const view = params.get("view");
  const date = parseLocalIso(params.get("date") ?? "");
  const event = params.get("event");
  const state: unknown = history.state;
  return {
    view: isViewName(view) ? view : "month",
    date: startOfDay(date ?? new Date()),
    event,
    occurrence: params.get("at"),
    draft: event === "new" && isDraft(state) ? state.draft : null,
  };
}

export function viewHref(view: ViewName, date: Date): string {
  return `?${new URLSearchParams({ view, date: dayKey(date) }).toString()}`;
}

function routeUrl(route: Route): string {
  const params = new URLSearchParams({ view: route.view, date: dayKey(route.date) });
  if (route.event) params.set("event", route.event);
  if (route.occurrence) params.set("at", route.occurrence);
  return `${location.pathname}?${params.toString()}${location.hash}`;
}

export interface Navigator {
  route: Route;
  /** Changes the view or date in place, without a new history entry. */
  show: (view: ViewName, date: Date) => void;
  /** Opens an event page as a new history entry. */
  open: (event: string, occurrence: string | null, draft?: EventDraft | null) => void;
  /** Leaves the event page. */
  close: () => void;
}

export function useRoute(): Navigator {
  const [route, setRoute] = useState(readRoute);
  const [depth, setDepth] = useState(0);

  useEffect(() => {
    const pop = (): void => {
      setRoute(readRoute());
      setDepth((current) => Math.max(0, current - 1));
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);

  return {
    route,
    show(view, date) {
      const next: Route = { view, date: startOfDay(date), event: null, occurrence: null, draft: null };
      history.replaceState(null, "", routeUrl(next));
      setRoute(next);
    },
    open(event, occurrence, draft = null) {
      const next: Route = { ...route, event, occurrence, draft };
      history.pushState(draft ? { draft } : null, "", routeUrl(next));
      setDepth((current) => current + 1);
      setRoute(next);
    },
    close() {
      if (depth > 0) {
        history.back();
        return;
      }
      const next: Route = { ...route, event: null, occurrence: null, draft: null };
      history.replaceState(null, "", routeUrl(next));
      setRoute(next);
    },
  };
}
