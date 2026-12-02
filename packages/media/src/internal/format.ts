/// <reference lib="es2025.intl" />

/**
 * Format media times with numbers and units for the user’s language. Use `Intl.DurationFormat` when the browser
 * has it. Otherwise build the same format with `Intl.NumberFormat`.
 */

interface DurationParts {
  hours: number;
  minutes: number;
  seconds: number;
}

/** Whether the browser formats durations natively (`Intl.DurationFormat`). */
function hasDurationFormat(): boolean {
  return "DurationFormat" in Intl;
}

/** Whole hours, minutes and seconds of a non-negative time. Non-finite input is read as zero. */
export function splitTime(seconds: number): DurationParts {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return { hours: Math.floor(total / 3600), minutes: Math.floor((total % 3600) / 60), seconds: total % 60 };
}

/** The `Intl.NumberFormat` form of `formatClock`: `mm:ss`, or `h:mm:ss` when hours show. */
export function composeClock(parts: DurationParts, locale: string | undefined, showHours: boolean): string {
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const padded = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false });
  const tail = `${padded.format(parts.minutes)}:${padded.format(parts.seconds)}`;
  return showHours ? `${plain.format(parts.hours)}:${tail}` : tail;
}

/**
 * Clock form of a media position (`01:05`, `1:02:03`) in the locale's digits. `reference` (the duration) keeps the
 * hour field when the media is an hour or longer, so elapsed and remaining times line up.
 */
export function formatClock(seconds: number, locale?: string, reference = 0): string {
  const parts = splitTime(seconds);
  const showHours = parts.hours > 0 || reference >= 3600;
  if (hasDurationFormat()) {
    const clock = new Intl.DurationFormat(locale, {
      style: "digital",
      hoursDisplay: showHours ? "always" : "auto",
      hours: "numeric",
      minutes: showHours ? "2-digit" : "numeric",
      seconds: "2-digit",
    });
    return clock.format(parts);
  }
  return composeClock(parts, locale, showHours);
}

/** Remaining time with a leading minus sign (U+2212). */
export function formatRemaining(seconds: number, locale?: string, reference = 0): string {
  return `−${formatClock(seconds, locale, reference)}`;
}

/** The `Intl.NumberFormat` form of `formatSpokenDuration`. */
export function composeSpoken(parts: DurationParts, locale: string | undefined): string {
  const unit = (value: number, name: "hour" | "minute" | "second"): string =>
    new Intl.NumberFormat(locale, { style: "unit", unit: name, unitDisplay: "long" }).format(value);
  const list: string[] = [];
  if (parts.hours > 0) list.push(unit(parts.hours, "hour"));
  if (parts.minutes > 0) list.push(unit(parts.minutes, "minute"));
  if (parts.seconds > 0 || list.length === 0) list.push(unit(parts.seconds, "second"));
  return new Intl.ListFormat(locale, { style: "short", type: "unit" }).format(list);
}

/** Spoken form for assistive technology: "1 minute, 5 seconds". */
export function formatSpokenDuration(seconds: number, locale?: string): string {
  const parts = splitTime(seconds);
  if (hasDurationFormat()) {
    const empty = parts.hours === 0 && parts.minutes === 0 && parts.seconds === 0;
    return new Intl.DurationFormat(locale, { style: "long", ...(empty ? { secondsDisplay: "always" } : {}) }).format(
      parts,
    );
  }
  return composeSpoken(parts, locale);
}

/** Whole percentage in the locale's format ("50%"). */
export function formatPercent(fraction: number, locale?: string): string {
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(fraction);
}

/** The given language or closest `lang` attribute, falling back to the browser's language. */
export function localeOf(element: Element | null, language?: string): string | undefined {
  const tagged = language ?? element?.closest("[lang]")?.getAttribute("lang");
  if (tagged) {
    try {
      return Intl.getCanonicalLocales(tagged)[0];
    } catch {
      // HTML permits language tags that Intl rejects.
    }
  }
  return (
    element?.ownerDocument.defaultView?.navigator.language ??
    (typeof navigator === "undefined" ? undefined : navigator.language)
  );
}

/** Clamps `value` into `[min, max]`. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
