import {
  addDays,
  addMinutes,
  addMonths,
  dayKey,
  daysBetween,
  isWeekday,
  localeFirstDay,
  minutesIntoDay,
  minutesPerDay,
  parseLocalIso,
  startOfDay,
  toLocalIso,
} from "./dates.js";
import type { Weekday } from "./dates.js";

export type Recurrence = "none" | "daily" | "weekdays" | "weekly" | "monthly" | "yearly";
export type Availability = "free" | "tentative" | "busy" | "away";

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  location: string;
  notes: string;
  /** Local start, `YYYY-MM-DDTHH:mm`. All-day events start at midnight. */
  start: string;
  /** Length in minutes; all-day events use whole days. */
  duration: number;
  allDay: boolean;
  recurrence: Recurrence;
  /** Minutes before the start, or `null` for no reminder. */
  reminder: number | null;
  status: Availability;
  invitees: string;
  private: boolean;
}

export interface CalendarInfo {
  id: string;
  name: string;
  account: string;
  color: string;
  visible: boolean;
}

export type ThemeSetting = "system" | "light" | "dark";

export interface Preferences {
  theme: ThemeSetting;
  /** `null` follows the language's first day of the week. */
  firstDay: Weekday | null;
}

export interface CalendarData {
  calendars: CalendarInfo[];
  events: CalendarEvent[];
  preferences: Preferences;
}

export interface Occurrence {
  key: string;
  event: CalendarEvent;
  calendar: CalendarInfo;
  start: Date;
  end: Date;
}

/** Colours people can give a calendar. Each keeps 4.5:1 with white text and on the white canvas. */
export const calendarPalette = [
  { value: "#6b2fa0", label: "Purple" },
  { value: "#0063b1", label: "Blue" },
  { value: "#00747a", label: "Teal" },
  { value: "#2a7a2e", label: "Green" },
  { value: "#6b6b00", label: "Olive" },
  { value: "#b04500", label: "Orange" },
  { value: "#c0262d", label: "Red" },
  { value: "#a8186c", label: "Magenta" },
  { value: "#4a5868", label: "Slate" },
  { value: "#7a5230", label: "Brown" },
] as const;

export const recurrenceLabels: Record<Recurrence, string> = {
  none: "Once",
  daily: "Every day",
  weekdays: "Every weekday",
  weekly: "Every week",
  monthly: "Every month",
  yearly: "Every year",
};

export const availabilityLabels: Record<Availability, string> = {
  free: "Free",
  tentative: "Tentative",
  busy: "Busy",
  away: "Out of office",
};

export const reminderChoices: readonly (number | null)[] = [null, 0, 5, 15, 30, 60, 18 * 60, 24 * 60, 7 * 24 * 60];

export const storageKey = "metro-calendar:v1";

const defaultCalendars: CalendarInfo[] = [
  { id: "personal", name: "Calendar", account: "Personal", color: "#6b2fa0", visible: true },
  { id: "family", name: "Family", account: "Personal", color: "#2a7a2e", visible: true },
  { id: "work", name: "Work", account: "Northwind Studio", color: "#0063b1", visible: true },
  { id: "birthdays", name: "Birthdays", account: "Personal", color: "#b04500", visible: true },
  { id: "holidays", name: "Holidays", account: "Personal", color: "#c0262d", visible: true },
];

type SeedEvent = Partial<CalendarEvent> & Pick<CalendarEvent, "id" | "calendarId" | "title">;

interface Seed {
  day: number;
  time?: string;
  duration?: number;
  event: SeedEvent;
}

function seedEvent(today: Date, { day, time, duration, event }: Seed): CalendarEvent {
  const date = addDays(today, day);
  const allDay = time === undefined;
  const length = duration ?? (allDay ? 1 : 60);
  return {
    location: "",
    notes: "",
    recurrence: "none",
    reminder: allDay ? null : 15,
    status: allDay ? "free" : "busy",
    invitees: "",
    private: false,
    ...event,
    start: `${dayKey(date)}T${time ?? "00:00"}`,
    duration: allDay ? length * minutesPerDay : length,
    allDay,
  };
}

function nextWeekday(today: Date, weekday: Weekday, weeks = 0): number {
  return ((weekday - today.getDay() + 7) % 7) + weeks * 7;
}

/** Fictional events placed around today so every view has something to show. */
export function sampleEvents(now: Date): CalendarEvent[] {
  const today = startOfDay(now);
  const monday = nextWeekday(today, 1) - 7;
  const seeds: Seed[] = [
    {
      day: monday,
      time: "09:30",
      duration: 15,
      event: {
        id: "standup",
        calendarId: "work",
        title: "Studio stand-up",
        location: "Room 4B",
        recurrence: "weekdays",
        notes: "Two minutes each: yesterday, today, anything in the way.",
      },
    },
    {
      day: nextWeekday(today, 2) - 7,
      time: "18:00",
      duration: 45,
      event: {
        id: "cello",
        calendarId: "personal",
        title: "Cello lesson",
        location: "Harbour Music School",
        recurrence: "weekly",
      },
    },
    {
      day: -today.getDate() + 1,
      event: { id: "rent", calendarId: "personal", title: "Pay rent", recurrence: "monthly", status: "free" },
      duration: 1,
    },
    {
      day: 0,
      time: "08:00",
      duration: 60,
      event: { id: "swim", calendarId: "personal", title: "Lap swim", location: "Eastside Pool" },
    },
    {
      day: 0,
      time: "11:00",
      duration: 90,
      event: {
        id: "review",
        calendarId: "work",
        title: "Design review: wayfinding signs",
        location: "Studio loft",
        invitees: "ines.okafor@northwind.example; teo.marsh@northwind.example",
        notes: "Bring the printed type samples and the colour swatches for level 3.",
      },
    },
    {
      day: 0,
      time: "11:30",
      duration: 60,
      event: {
        id: "vendor",
        calendarId: "work",
        title: "Call with sign fabricator",
        location: "Phone",
        status: "tentative",
      },
    },
    {
      day: 0,
      time: "13:00",
      duration: 60,
      event: { id: "lunch", calendarId: "family", title: "Lunch with Mira", location: "Lantern Noodle Bar" },
    },
    {
      day: 0,
      time: "19:30",
      duration: 120,
      event: { id: "film", calendarId: "personal", title: "Film club: silent comedies", location: "Rialto Annex" },
    },
    {
      day: 1,
      time: "10:00",
      duration: 120,
      event: { id: "market", calendarId: "family", title: "Farmers market", location: "Canal Street" },
    },
    {
      day: 1,
      time: "15:00",
      duration: 90,
      event: { id: "bike", calendarId: "personal", title: "Fix bike brakes", location: "Garage" },
    },
    {
      day: 2,
      event: { id: "aunt", calendarId: "birthdays", title: "Aunt Odile's birthday", recurrence: "yearly" },
    },
    {
      day: 2,
      time: "12:30",
      duration: 150,
      event: { id: "brunch", calendarId: "family", title: "Family brunch", location: "Grandma's house" },
    },
    {
      day: 3,
      time: "14:00",
      duration: 60,
      event: { id: "client", calendarId: "work", title: "Client check-in: Harbour Library", location: "Video call" },
    },
    {
      day: 3,
      time: "14:30",
      duration: 60,
      event: { id: "dentist", calendarId: "personal", title: "Dentist", location: "Dr. Alvarez, 12 Pine Row" },
    },
    {
      day: 3,
      time: "16:00",
      duration: 30,
      event: { id: "invoice", calendarId: "work", title: "Send October invoices" },
    },
    {
      day: 4,
      time: "07:00",
      duration: 60,
      event: { id: "run", calendarId: "personal", title: "Morning run", location: "River loop" },
    },
    {
      day: 4,
      time: "13:00",
      duration: 180,
      event: {
        id: "workshop",
        calendarId: "work",
        title: "Signage workshop",
        location: "Harbour Library, meeting room 2",
        status: "away",
      },
    },
    {
      day: 5,
      time: "18:30",
      duration: 150,
      event: { id: "concert", calendarId: "family", title: "Choir winter concert", location: "St. Brendan's Hall" },
    },
    {
      day: 6,
      duration: 3,
      event: { id: "cabin", calendarId: "family", title: "Cabin weekend", location: "Lake Tamsin" },
    },
    {
      day: 8,
      time: "10:00",
      duration: 60,
      event: { id: "planning", calendarId: "work", title: "Quarter planning", location: "Studio loft" },
    },
    {
      day: 9,
      time: "17:30",
      duration: 60,
      event: { id: "pottery", calendarId: "personal", title: "Pottery pickup", location: "Kiln & Co." },
    },
    {
      day: 10,
      event: { id: "jonah", calendarId: "birthdays", title: "Jonah's birthday", recurrence: "yearly" },
    },
    {
      day: 11,
      time: "19:00",
      duration: 120,
      event: { id: "boardgames", calendarId: "personal", title: "Board game night", location: "Ana's flat" },
    },
    {
      day: 13,
      time: "09:00",
      duration: 480,
      event: { id: "offsite", calendarId: "work", title: "Team offsite", location: "Greenhouse Hall" },
    },
    {
      day: 15,
      time: "16:00",
      duration: 60,
      event: { id: "school", calendarId: "family", title: "School recital", location: "Maple Primary" },
    },
    {
      day: 17,
      event: { id: "lantern", calendarId: "holidays", title: "Lantern Festival", recurrence: "yearly" },
    },
    {
      day: 19,
      time: "12:00",
      duration: 60,
      event: { id: "haircut", calendarId: "personal", title: "Haircut", location: "Shear Joy" },
    },
    {
      day: 22,
      time: "20:00",
      duration: 90,
      event: { id: "skate", calendarId: "family", title: "Ice skating", location: "Civic Square rink" },
    },
    {
      day: 26,
      duration: 2,
      event: { id: "winterbreak", calendarId: "holidays", title: "Winter break", recurrence: "yearly" },
    },
    {
      day: -2,
      time: "18:00",
      duration: 120,
      event: { id: "potluck", calendarId: "family", title: "Neighbourhood potluck", location: "Courtyard" },
    },
    {
      day: -4,
      time: "10:00",
      duration: 60,
      event: { id: "retro", calendarId: "work", title: "Project retro", location: "Studio loft" },
    },
    {
      day: -6,
      event: { id: "sami", calendarId: "birthdays", title: "Sami's birthday", recurrence: "yearly" },
    },
    {
      day: -9,
      time: "14:00",
      duration: 120,
      event: { id: "museum", calendarId: "family", title: "Museum of Maps", location: "Old Customs House" },
    },
    {
      day: -12,
      time: "09:00",
      duration: 60,
      event: { id: "car", calendarId: "personal", title: "Car service", location: "Ridgeway Motors" },
    },
    {
      day: -15,
      time: "19:00",
      duration: 60,
      event: {
        id: "reading",
        calendarId: "personal",
        title: "Book club",
        location: "Corner library",
        recurrence: "monthly",
      },
    },
    {
      day: -20,
      event: { id: "harvest", calendarId: "holidays", title: "Harvest Day", recurrence: "yearly" },
    },
  ];
  return seeds.map((seed) => seedEvent(today, seed));
}

export function defaultData(now = new Date()): CalendarData {
  return {
    calendars: structuredClone(defaultCalendars),
    events: sampleEvents(now),
    preferences: { theme: "system", firstDay: null },
  };
}

const recurrences = new Set<string>(["none", "daily", "weekdays", "weekly", "monthly", "yearly"]);
const statuses = new Set<string>(["free", "tentative", "busy", "away"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isRecurrence(value: unknown): value is Recurrence {
  return typeof value === "string" && recurrences.has(value);
}

function isAvailability(value: unknown): value is Availability {
  return typeof value === "string" && statuses.has(value);
}

function readEvent(value: unknown): CalendarEvent | null {
  if (!isRecord(value)) return null;
  const { id, calendarId, title, location, notes, start, duration, allDay, recurrence, reminder, status } = value;
  if (typeof id !== "string" || typeof calendarId !== "string" || typeof start !== "string") return null;
  if (parseLocalIso(start) === null || typeof duration !== "number" || duration < 0) return null;
  return {
    id,
    calendarId,
    title: typeof title === "string" ? title : "",
    location: typeof location === "string" ? location : "",
    notes: typeof notes === "string" ? notes : "",
    start,
    duration,
    allDay: allDay === true,
    recurrence: isRecurrence(recurrence) ? recurrence : "none",
    reminder: typeof reminder === "number" ? reminder : null,
    status: isAvailability(status) ? status : "busy",
    invitees: typeof value["invitees"] === "string" ? value["invitees"] : "",
    private: value["private"] === true,
  };
}

function readCalendar(value: unknown): CalendarInfo | null {
  if (!isRecord(value)) return null;
  const { id, name, account, color, visible } = value;
  if (typeof id !== "string" || typeof name !== "string" || typeof color !== "string") return null;
  return {
    id,
    name,
    account: typeof account === "string" ? account : "Personal",
    color: calendarPalette.some((entry) => entry.value === color) ? color : calendarPalette[0].value,
    visible: visible !== false,
  };
}

/** Reads the saved calendar, or `null` when storage cannot be read. */
export function readData(): CalendarData | null {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === null) return defaultData();
    const parsed: unknown = JSON.parse(stored);
    if (!isRecord(parsed)) return defaultData();
    const calendars = Array.isArray(parsed["calendars"])
      ? parsed["calendars"].map(readCalendar).filter((calendar) => calendar !== null)
      : [];
    const events = Array.isArray(parsed["events"])
      ? parsed["events"].map(readEvent).filter((event) => event !== null)
      : [];
    const preferences = isRecord(parsed["preferences"]) ? parsed["preferences"] : {};
    const firstDay = preferences["firstDay"];
    const theme = preferences["theme"];
    return {
      calendars: calendars.length > 0 ? calendars : defaultData().calendars,
      events,
      preferences: {
        theme: theme === "light" || theme === "dark" ? theme : "system",
        firstDay: typeof firstDay === "number" && isWeekday(firstDay) ? firstDay : null,
      },
    };
  } catch {
    return null;
  }
}

export function writeData(data: CalendarData): boolean {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function firstDayOf(preferences: Preferences): Weekday {
  return preferences.firstDay ?? localeFirstDay();
}

export function newEventId(): string {
  return `event-${crypto.randomUUID()}`;
}

function stepOccurrence(origin: Date, recurrence: Recurrence, index: number): Date {
  switch (recurrence) {
    case "none":
      return origin;
    case "daily":
    case "weekdays":
      return addDays(origin, index);
    case "weekly":
      return addDays(origin, index * 7);
    case "monthly":
      return withTime(addMonths(origin, index), origin);
    case "yearly":
      return withTime(addMonths(origin, index * 12), origin);
    default:
      return origin;
  }
}

function withTime(date: Date, time: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), time.getHours(), time.getMinutes());
}

function firstIndexNear(origin: Date, recurrence: Recurrence, from: Date): number {
  const days = daysBetween(origin, from);
  switch (recurrence) {
    case "daily":
    case "weekdays":
      return Math.max(0, days - 1);
    case "weekly":
      return Math.max(0, Math.floor(days / 7) - 1);
    case "monthly":
      return Math.max(0, Math.floor(days / 31) - 1);
    case "yearly":
      return Math.max(0, Math.floor(days / 366) - 1);
    case "none":
      return 0;
    default:
      return 0;
  }
}

function allDayLength(duration: number): number {
  return Math.max(1, Math.round(duration / minutesPerDay));
}

function occurrenceEnd(event: CalendarEvent, start: Date, minimumMinutes: number): Date {
  return event.allDay
    ? startOfDay(addDays(start, allDayLength(event.duration)))
    : addMinutes(start, Math.max(event.duration, minimumMinutes));
}

/** Starts of an event that overlap `[from, to)`. */
export function startsBetween(event: CalendarEvent, from: Date, to: Date): Date[] {
  const origin = parseLocalIso(event.start);
  if (!origin || from >= to) return [];
  if (event.recurrence === "none") {
    return origin < to && occurrenceEnd(event, origin, 1) > from ? [origin] : [];
  }
  const starts: Date[] = [];
  const lookback = event.allDay
    ? addDays(from, -allDayLength(event.duration))
    : addMinutes(from, -Math.max(event.duration, 1));
  const firstIndex = firstIndexNear(origin, event.recurrence, lookback);
  for (let index = firstIndex; index < firstIndex + 1000; index += 1) {
    const next = stepOccurrence(origin, event.recurrence, index);
    const start = event.allDay ? startOfDay(next) : next;
    if (start >= to) break;
    if (event.recurrence === "weekdays" && (start.getDay() === 0 || start.getDay() === 6)) continue;
    if (occurrenceEnd(event, start, 1) > from) starts.push(start);
  }
  return starts;
}

/** Occurrences of the visible calendars that overlap `[from, to)`, sorted by start (all-day first). */
export function occurrencesBetween(data: CalendarData, from: Date, to: Date): Occurrence[] {
  const calendars = new Map(data.calendars.map((calendar) => [calendar.id, calendar]));
  const result: Occurrence[] = [];
  for (const event of data.events) {
    const calendar = calendars.get(event.calendarId);
    if (!calendar?.visible) continue;
    for (const start of startsBetween(event, from, to)) {
      result.push({
        key: `${event.id}@${toLocalIso(start)}`,
        event,
        calendar,
        start,
        end: occurrenceEnd(event, start, 0),
      });
    }
  }
  return result.toSorted(compareOccurrences);
}

export function compareOccurrences(first: Occurrence, second: Occurrence): number {
  const days = startOfDay(first.start).getTime() - startOfDay(second.start).getTime();
  if (days !== 0) return days;
  if (first.event.allDay !== second.event.allDay) return first.event.allDay ? -1 : 1;
  return (
    first.start.getTime() - second.start.getTime() ||
    second.end.getTime() - first.end.getTime() ||
    first.event.title.localeCompare(second.event.title)
  );
}

/** Whether an occurrence touches a given day. */
export function touchesDay(occurrence: Occurrence, day: Date): boolean {
  const from = startOfDay(day);
  const to = addDays(from, 1);
  const end = occurrence.end > occurrence.start ? occurrence.end : addMinutes(occurrence.start, 1);
  return occurrence.start < to && end > from;
}

export interface PlacedOccurrence {
  occurrence: Occurrence;
  column: number;
  columns: number;
  top: number;
  bottom: number;
}

/** Lays out timed occurrences of one day side by side where they overlap. Values are minutes into the day. */
export function placeTimed(occurrences: readonly Occurrence[], day: Date): PlacedOccurrence[] {
  const from = startOfDay(day);
  const to = addDays(from, 1);
  const items = occurrences
    .map((occurrence) => {
      const top = occurrence.start < from ? 0 : minutesIntoDay(occurrence.start);
      const end = occurrence.end >= to ? minutesPerDay : minutesIntoDay(occurrence.end);
      return { occurrence, top, bottom: Math.min(minutesPerDay, Math.max(end, top + 30)), column: 0, columns: 1 };
    })
    .toSorted((first, second) => first.top - second.top || second.bottom - first.bottom);
  let cluster: typeof items = [];
  let clusterEnd = -1;
  const columnsEnd: number[] = [];
  const finish = (): void => {
    const count = Math.max(1, ...cluster.map((item) => item.column + 1));
    for (const item of cluster) item.columns = count;
    cluster = [];
    columnsEnd.length = 0;
  };
  for (const item of items) {
    if (item.top >= clusterEnd && cluster.length > 0) finish();
    let column = columnsEnd.findIndex((end) => end <= item.top);
    if (column < 0) column = columnsEnd.length;
    columnsEnd[column] = item.bottom;
    item.column = column;
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, item.bottom);
  }
  if (cluster.length > 0) finish();
  return items;
}
