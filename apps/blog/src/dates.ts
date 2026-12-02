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

function startOfDay(time: number, offset = 0): number {
  const date = new Date(time);
  date.setDate(date.getDate() + offset);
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

function groupBounds(now: number): readonly (readonly [GroupKey, number])[] {
  const today = startOfDay(now);
  const date = new Date(today);
  const weekOffset = (date.getDay() - firstDayOfWeek() + 7) % 7;
  return [
    ["today", today],
    ["yesterday", startOfDay(today, -1)],
    ["this-week", startOfDay(today, -weekOffset)],
    ["last-week", startOfDay(today, -weekOffset - 7)],
    ["this-month", new Date(date.getFullYear(), date.getMonth(), 1).getTime()],
    ["last-month", new Date(date.getFullYear(), date.getMonth() - 1, 1).getTime()],
  ];
}

/** Groups items by the day they were saved (or deleted), newest first, leaving out empty groups. */
export function groupByDate<T>(items: readonly T[], time: (item: T) => number, now: number): DateGroup<T>[] {
  const sorted = items.toSorted((a, b) => time(b) - time(a));
  const bounds = groupBounds(now);
  const buckets = new Map<GroupKey, T[]>();
  for (const item of sorted) {
    const saved = time(item);
    const key = bounds.find(([, start]) => saved >= start)?.[0] ?? "older";
    const bucket = buckets.get(key);
    if (bucket) bucket.push(item);
    else buckets.set(key, [item]);
  }
  return groupLabels.flatMap(([key, label]) => {
    const entries = buckets.get(key);
    return entries ? [{ key, label, items: entries }] : [];
  });
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const shortDate = new Intl.DateTimeFormat("en", { month: "long", day: "numeric" });
const longDate = new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" });

/** Formats the saved time as a relative label for recent items, or an absolute date. */
export function savedTime(time: number, now: number): string {
  const today = startOfDay(now);
  if (time < today && time >= startOfDay(today, -1)) return "Yesterday";
  const minutes = Math.round((now - time) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return relative.format(-minutes, "minute");
  if (time >= today) return relative.format(-Math.round(minutes / 60), "hour");
  const days = Math.round((today - startOfDay(time)) / day);
  if (days < 7) return relative.format(-days, "day");
  return new Date(time).getFullYear() === new Date(now).getFullYear() ? shortDate.format(time) : longDate.format(time);
}

/** Days until a deleted item is removed for good. */
export function daysLeft(deletedAt: number, keepDays: number, now: number): number {
  return Math.max(1, Math.ceil((deletedAt + keepDays * day - now) / day));
}
