import { useSyncExternalStore } from "react";
import type { ReactElement } from "react";

import { editionPublishedAt, useEdition } from "../state.js";

const minute = 60_000;
const relative = new Intl.RelativeTimeFormat("en", { numeric: "always" });
const dateFormat = new Intl.DateTimeFormat("en", { month: "long", day: "numeric" });
const clockFormat = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });

let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) now = Date.now();
  listeners.add(listener);
  timer ??= setInterval(() => {
    now = Date.now();
    for (const each of listeners) each();
  }, minute);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/** The current time, updated once a minute so "12 minutes ago" keeps counting. */
function useNow(): number {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => now,
  );
}

/** "Just now", "18 minutes ago", "3 hours ago", then the date. */
export function formatAgo(elapsed: number, published: number): string {
  const minutes = Math.floor(elapsed / minute);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return relative.format(-minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return relative.format(-hours, "hour");
  return dateFormat.format(published);
}

/** When an article was published, relative to now, as a `<time>` element. */
export function TimeAgo({ minutes }: { minutes: number }): ReactElement {
  const current = useNow();
  const published = editionPublishedAt - minutes * minute;
  return <time dateTime={new Date(published).toISOString()}>{formatAgo(current - published, published)}</time>;
}

/** "Updated 9:41 AM": when the edition was last downloaded. */
export function UpdatedAt(): ReactElement {
  const { updatedAt } = useEdition();
  return (
    <span>
      Updated <time dateTime={new Date(updatedAt).toISOString()}>{clockFormat.format(updatedAt)}</time>
    </span>
  );
}
