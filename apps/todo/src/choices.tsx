import type { MetroStyle } from "@nmnmcc/metro-core";
import type { ReactElement } from "react";

import { formatDuration, minutesPerDay } from "./dates.js";
import { availabilityLabels, recurrenceLabels, reminderChoices } from "./events.js";
import type { Availability, CalendarInfo, Recurrence } from "./events.js";

export function colorStyle(color: string): MetroStyle {
  return { "--cal-color": color };
}

export interface Choice {
  readonly value: string;
  readonly label: string;
}

export interface ColorChoice extends Choice {
  readonly color: string;
}

const lengths = [0, 30, 60, 90, 120];

export function lengthChoices(): Choice[] {
  return [
    ...lengths.map((minutes) => ({ value: String(minutes), label: formatDuration(minutes) })),
    { value: "all-day", label: "All day" },
    { value: "custom", label: "Custom" },
  ];
}

/** The "How long" choice that matches an event. */
export function lengthChoice(allDay: boolean, duration: number): string {
  if (allDay) return duration === minutesPerDay ? "all-day" : "custom";
  return lengths.includes(duration) ? String(duration) : "custom";
}

export function reminderLabel(minutes: number | null): string {
  if (minutes === null) return "None";
  return formatDuration(minutes);
}

export function reminderOptions(): Choice[] {
  return reminderChoices.map((minutes) => ({
    value: minutes === null ? "none" : String(minutes),
    label: reminderLabel(minutes),
  }));
}

export function recurrenceOptions(): Choice[] {
  return Object.entries(recurrenceLabels).map(([value, label]) => ({ value, label }));
}

export function statusOptions(): Choice[] {
  return Object.entries(availabilityLabels).map(([value, label]) => ({ value, label }));
}

export function calendarOptions(calendars: readonly CalendarInfo[]): ColorChoice[] {
  return calendars.map((calendar) => ({
    value: calendar.id,
    label:
      calendars.filter((other) => other.name === calendar.name).length > 1
        ? `${calendar.name} (${calendar.account})`
        : calendar.name,
    color: calendar.color,
  }));
}

const recurrenceValues: readonly Recurrence[] = ["none", "daily", "weekdays", "weekly", "monthly", "yearly"];
const statusValues: readonly Availability[] = ["free", "tentative", "busy", "away"];

export function asRecurrence(value: unknown): Recurrence {
  return recurrenceValues.find((entry) => entry === value) ?? "none";
}

export function asAvailability(value: unknown): Availability {
  return statusValues.find((entry) => entry === value) ?? "busy";
}

export function renderCalendarOption(option: ColorChoice): ReactElement {
  return (
    <span className="cal-option" style={colorStyle(option.color)}>
      <span className="cal-swatch" aria-hidden="true" />
      {option.label}
    </span>
  );
}
