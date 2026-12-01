export interface DateGroup<T> {
  readonly key: string;
  readonly label: string;
  readonly items: readonly T[];
}

const day = 86_400_000;
const groupLabels = [
  ["today", "Today"],
  ["yesterday", "Yesterday"],
  ["this-week", "Earlier this week"],
  ["last-week", "Last week"],
  ["this-month", "Earlier this month"],
  ["last-month", "Last month"],
  ["older", "Older"],
] as const;

type GroupKey = (typeof groupLabels)[number][0];

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function firstDayOfWeek(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
    };
    return (locale.getWeekInfo?.().firstDay ?? 1) % 7;
  } catch {
    return 1;
  }
}

function groupKey(time: number, now: number): GroupKey {
  const today = startOfDay(now);
  if (time >= today) return "today";
  if (time >= today - day) return "yesterday";
  const date = new Date(today);
  const weekStart = today - ((date.getDay() - firstDayOfWeek() + 7) % 7) * day;
  if (time >= weekStart) return "this-week";
  if (time >= weekStart - 7 * day) return "last-week";
  const monthStart = new Date(date.getFullYear(), date.getMonth(), 1).getTime();
  if (time >= monthStart) return "this-month";
  if (time >= new Date(date.getFullYear(), date.getMonth() - 1, 1).getTime()) return "last-month";
  return "older";
}

/** Groups items by the day they were saved (or deleted), newest first, leaving out empty groups. */
export function groupByDate<T>(items: readonly T[], time: (item: T) => number, now: number): DateGroup<T>[] {
  const sorted = items.toSorted((a, b) => time(b) - time(a));
  const buckets = new Map<GroupKey, T[]>();
  for (const item of sorted) {
    const key = groupKey(time(item), now);
    buckets.set(key, [...(buckets.get(key) ?? []), item]);
  }
  return groupLabels.flatMap(([key, label]) => {
    const entries = buckets.get(key);
    return entries ? [{ key, label, items: entries }] : [];
  });
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const shortDate = new Intl.DateTimeFormat("en", { month: "long", day: "numeric" });
const longDate = new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" });

/** "5 minutes ago", "3 hours ago", "yesterday", "Tuesday" or a date, like the saved time under each item. */
export function savedTime(time: number, now: number): string {
  const minutes = Math.round((now - time) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return relative.format(-minutes, "minute");
  if (time >= startOfDay(now)) return relative.format(-Math.round(minutes / 60), "hour");
  const days = Math.round((startOfDay(now) - startOfDay(time)) / day);
  if (days === 1) return "Yesterday";
  if (days < 7) return relative.format(-days, "day");
  return new Date(time).getFullYear() === new Date(now).getFullYear() ? shortDate.format(time) : longDate.format(time);
}

/** Days until a deleted item is removed for good. */
export function daysLeft(deletedAt: number, keepDays: number, now: number): number {
  return Math.max(1, Math.ceil((deletedAt + keepDays * day - now) / day));
}
