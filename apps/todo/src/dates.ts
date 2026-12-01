export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const minutesPerDay = 24 * 60;

export function appLocale(): string | undefined {
  return typeof document === "undefined" ? undefined : document.documentElement.lang || undefined;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes());
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export function addMonths(date: Date, months: number): Date {
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), last));
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function startOfWeek(date: Date, firstDay: Weekday): Date {
  const day = startOfDay(date);
  return addDays(day, -((day.getDay() - firstDay + 7) % 7));
}

export function sameDay(first: Date, second: Date): boolean {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);
}

export function minutesIntoDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toLocalIso(date: Date): string {
  return `${dayKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const isoPattern = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/u;

export function parseLocalIso(value: string): Date | null {
  const match = isoPattern.exec(value);
  if (!match) return null;
  const [, year, month, day, hours = "0", minutes = "0"] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hours), Number(minutes));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function isWeekday(value: number): value is Weekday {
  return Number.isInteger(value) && value >= 0 && value <= 6;
}

interface WeekInfo {
  firstDay: number;
}

function hasWeekInfo(locale: Intl.Locale): locale is Intl.Locale & { getWeekInfo: () => WeekInfo } {
  return "getWeekInfo" in locale && typeof locale.getWeekInfo === "function";
}

export function localeFirstDay(): Weekday {
  try {
    const locale = new Intl.Locale(appLocale() ?? navigator.language);
    const maximized = locale.maximize();
    const first = hasWeekInfo(maximized) ? maximized.getWeekInfo().firstDay % 7 : 0;
    return isWeekday(first) ? first : 0;
  } catch {
    return 0;
  }
}

function formatter(options: Intl.DateTimeFormatOptions): (date: Date) => string {
  let cached: Intl.DateTimeFormat | null = null;
  return (date) => {
    cached ??= new Intl.DateTimeFormat(appLocale(), options);
    return cached.format(date);
  };
}

export const format = {
  monthYear: formatter({ month: "long", year: "numeric" }),
  month: formatter({ month: "long" }),
  year: formatter({ year: "numeric" }),
  weekday: formatter({ weekday: "long" }),
  weekdayShort: formatter({ weekday: "short" }),
  dayNumber: formatter({ day: "numeric" }),
  monthDay: formatter({ month: "long", day: "numeric" }),
  monthDayShort: formatter({ month: "short", day: "numeric" }),
  longDate: formatter({ weekday: "long", month: "long", day: "numeric" }),
  fullDate: formatter({ weekday: "long", month: "long", day: "numeric", year: "numeric" }),
  time: formatter({ hour: "numeric", minute: "2-digit" }),
  hour: formatter({ hour: "numeric" }),
};

export function formatRange(start: Date, end: Date): string {
  try {
    return new Intl.DateTimeFormat(appLocale(), { hour: "numeric", minute: "2-digit" }).formatRange(start, end);
  } catch {
    return `${format.time(start)} – ${format.time(end)}`;
  }
}

export function formatDayRange(start: Date, end: Date): string {
  const options: Intl.DateTimeFormatOptions =
    start.getFullYear() === end.getFullYear()
      ? { month: "long", day: "numeric", year: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" };
  return new Intl.DateTimeFormat(appLocale(), options).formatRange(start, end);
}

export function formatDuration(minutes: number): string {
  const [unit, amount] =
    minutes > 0 && minutes % minutesPerDay === 0
      ? (["day", minutes / minutesPerDay] as const)
      : minutes > 0 && minutes % 60 === 0
        ? (["hour", minutes / 60] as const)
        : (["minute", minutes] as const);
  return new Intl.NumberFormat(appLocale(), { style: "unit", unit, unitDisplay: "long" }).format(amount);
}

export function relativeDay(date: Date, today: Date): string {
  const offset = daysBetween(today, date);
  if (offset >= -1 && offset <= 1) {
    const text = new Intl.RelativeTimeFormat(appLocale(), { numeric: "auto" }).format(offset, "day");
    return text.charAt(0).toLocaleUpperCase(appLocale()) + text.slice(1);
  }
  return format.longDate(date);
}
