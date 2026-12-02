const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const weekday = new Intl.DateTimeFormat("en", { weekday: "long" });
const monthDay = new Intl.DateTimeFormat("en", { month: "long", day: "numeric" });
const monthDayYear = new Intl.DateTimeFormat("en", { dateStyle: "long" });
const fullDate = new Intl.DateTimeFormat("en", { dateStyle: "full", timeStyle: "short" });

function localDay(date: Date): number {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000);
}

export function timeAgo(at: number, now: number = Date.now()): string {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return relative.format(-minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return relative.format(-hours, "hour");
  const date = new Date(at);
  const today = new Date(now);
  const days = localDay(today) - localDay(date);
  if (days === 1) return "Yesterday";
  if (days < 7) return weekday.format(date);
  return (date.getFullYear() === today.getFullYear() ? monthDay : monthDayYear).format(date);
}

export function exactTime(at: number): string {
  return fullDate.format(at);
}

export function isoTime(at: number): string {
  return new Date(at).toISOString();
}

export function count(value: number, one: string, many: string): string {
  return `${value} ${value === 1 ? one : many}`;
}
