import { useEffect, useState } from "react";

import type { Weekday } from "./dates.js";
import { defaultData, firstDayOf, newEventId, readData, storageKey, writeData } from "./events.js";
import type { CalendarData, CalendarEvent } from "./events.js";

export interface CalendarStore {
  data: CalendarData;
  saveFailed: boolean;
  update: (change: (data: CalendarData) => CalendarData) => void;
  retry: () => void;
  firstDay: Weekday;
  /** Adds an event and returns its id. */
  add: (event: Omit<CalendarEvent, "id">) => string;
  replace: (id: string, event: Omit<CalendarEvent, "id">) => void;
  remove: (id: string) => void;
}

export function useCalendarStore(): CalendarStore {
  const [data, setData] = useState(() => readData() ?? defaultData());
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (saveFailed) return;
    function sync(event: StorageEvent): void {
      if (event.storageArea !== localStorage || (event.key !== storageKey && event.key !== null)) return;
      const next = readData();
      if (next) setData(next);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [saveFailed]);

  function update(change: (current: CalendarData) => CalendarData): void {
    const next = change(saveFailed ? data : (readData() ?? data));
    setSaveFailed(!writeData(next));
    setData(next);
  }

  return {
    data,
    saveFailed,
    firstDay: firstDayOf(data.preferences),
    update,
    add(event) {
      const id = newEventId();
      update((current) => ({ ...current, events: [...current.events, { ...event, id }] }));
      return id;
    },
    replace(id, event) {
      update((current) => ({
        ...current,
        events: current.events.map((item) => (item.id === id ? { ...event, id } : item)),
      }));
    },
    remove(id) {
      update((current) => ({ ...current, events: current.events.filter((item) => item.id !== id) }));
    },
    retry() {
      setSaveFailed(!writeData(data));
    },
  };
}
