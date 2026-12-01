import { Select, Switch } from "@nmnmcc/metro-controls";
import { SettingsPane } from "@nmnmcc/metro-overlays";
import type { ReactElement } from "react";

import { renderCalendarOption } from "./choices.js";
import type { ColorChoice } from "./choices.js";
import { addDays, format, isWeekday, startOfWeek } from "./dates.js";
import { calendarPalette } from "./events.js";
import type { CalendarData, CalendarInfo } from "./events.js";

export type SettingsPage = "options" | "accounts" | "about" | "privacy";

export const settingsTitles: Record<SettingsPage, string> = {
  options: "Options",
  accounts: "Accounts",
  about: "About",
  privacy: "Privacy",
};

const colorOptions: ColorChoice[] = calendarPalette.map(({ value, label }) => ({ value, label, color: value }));

const themeOptions = [
  { value: "system", label: "Use system setting" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

function accounts(calendars: readonly CalendarInfo[]): Map<string, CalendarInfo[]> {
  const groups = new Map<string, CalendarInfo[]>();
  for (const calendar of calendars) groups.set(calendar.account, [...(groups.get(calendar.account) ?? []), calendar]);
  return groups;
}

function Options({
  data,
  onChange,
}: {
  data: CalendarData;
  onChange: (change: (data: CalendarData) => CalendarData) => void;
}): ReactElement {
  const setCalendar = (id: string, change: Partial<CalendarInfo>): void =>
    onChange((current) => ({
      ...current,
      calendars: current.calendars.map((calendar) => (calendar.id === id ? { ...calendar, ...change } : calendar)),
    }));
  const sunday = startOfWeek(new Date(2026, 0, 4), 0);
  const weekdays = [
    { value: "auto", label: "Use my language setting" },
    ...Array.from({ length: 7 }, (_, index) => ({
      value: String(index),
      label: format.weekday(addDays(sunday, index)),
    })),
  ];
  return (
    <div className="cal-settings">
      {[...accounts(data.calendars)].map(([account, calendars]) => (
        <section key={account} className="cal-settings-group" aria-label={account}>
          <h3 className="cal-settings-account">{account}</h3>
          {calendars.map((calendar) => (
            <div key={calendar.id} className="cal-settings-calendar">
              <Switch
                label={calendar.name}
                onLabel="Show"
                offLabel="Hide"
                checked={calendar.visible}
                onCheckedChange={(visible) => setCalendar(calendar.id, { visible })}
              />
              <Select
                aria-label={`${calendar.name} colour`}
                options={colorOptions}
                value={calendar.color}
                renderOption={renderCalendarOption}
                onValueChange={(color) => {
                  if (color) setCalendar(calendar.id, { color });
                }}
              />
            </div>
          ))}
        </section>
      ))}
      <Select
        label="Theme"
        options={themeOptions}
        value={data.preferences.theme}
        onValueChange={(value) => {
          const theme = value === "light" || value === "dark" ? value : "system";
          onChange((current) => ({ ...current, preferences: { ...current.preferences, theme } }));
        }}
      />
      <Select
        label="First day of the week"
        options={weekdays}
        value={data.preferences.firstDay === null ? "auto" : String(data.preferences.firstDay)}
        onValueChange={(value) => {
          const day = Number(value);
          onChange((current) => ({
            ...current,
            preferences: { ...current.preferences, firstDay: value !== "auto" && isWeekday(day) ? day : null },
          }));
        }}
      />
    </div>
  );
}

export function CalendarSettings({
  page,
  data,
  onChange,
  onClose,
}: {
  page: SettingsPage | null;
  data: CalendarData;
  onChange: (change: (data: CalendarData) => CalendarData) => void;
  onClose: () => void;
}): ReactElement {
  const shown = page ?? "options";
  return (
    <SettingsPane
      title={settingsTitles[shown]}
      open={page !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {shown === "options" && <Options data={data} onChange={onChange} />}
      {shown === "accounts" && (
        <div className="cal-settings">
          {[...accounts(data.calendars)].map(([account, calendars]) => (
            <section key={account} className="cal-settings-group" aria-label={account}>
              <h3 className="cal-settings-account">{account}</h3>
              <p className="cal-settings-detail">
                {calendars.length === 1 ? "1 calendar" : `${calendars.length} calendars`}:{" "}
                {calendars.map((calendar) => calendar.name).join(", ")}
              </p>
            </section>
          ))}
          <p className="cal-settings-detail">These accounts keep their calendars on this device only.</p>
        </div>
      )}
      {shown === "about" && (
        <div className="cal-settings">
          <p className="cal-settings-account">Calendar</p>
          <p className="cal-settings-detail">Version 1.0</p>
          <p>A Metro design study built with React. The people, places and events in it are made up.</p>
          <p className="cal-settings-detail">Photos are used under the Pexels license.</p>
        </div>
      )}
      {shown === "privacy" && (
        <div className="cal-settings">
          <p>Calendar keeps your events, calendars and options in this browser&rsquo;s local storage.</p>
          <p>Nothing you enter leaves this device, and the app collects no usage data.</p>
        </div>
      )}
    </SettingsPane>
  );
}
