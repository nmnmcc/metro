import {
  Button,
  Select,
  TextField,
  TimePicker,
  dateFromPlain,
  plainDateFromDate,
  plainTimeFromDate,
} from "@nmnmcc/metro-controls";
import type { Temporal } from "@nmnmcc/metro-controls";
import { Flyout } from "@nmnmcc/metro-overlays";
import { useState } from "react";
import type { ReactElement } from "react";

import { calendarOptions, lengthChoices, renderCalendarOption } from "./choices.js";
import { format, minutesPerDay, toLocalIso } from "./dates.js";
import type { CalendarInfo } from "./events.js";
import type { EventDraft } from "./route.js";

export interface QuickAddRequest {
  /** The day or time slot the user picked; the flyout opens beside it. */
  target: HTMLElement;
  start: Date;
  allDay: boolean;
}

/** A new one-hour event at the next hour today, or at 9:00 on another day. */
export function nextDraft(date: Date, now: Date, calendarId: string): EventDraft {
  const today = date.toDateString() === now.toDateString();
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), today ? now.getHours() + 1 : 9);
  return draftFor(start, false, calendarId);
}

export function draftFor(start: Date, allDay: boolean, calendarId: string, title = ""): EventDraft {
  return {
    calendarId,
    title,
    location: "",
    notes: "",
    start: toLocalIso(start),
    duration: allDay ? minutesPerDay : 60,
    allDay,
    recurrence: "none",
    reminder: allDay ? null : 15,
    status: allDay ? "free" : "busy",
    invitees: "",
    private: false,
  };
}

function QuickAddForm({
  request,
  calendars,
  defaultCalendar,
  onSave,
  onMore,
}: {
  request: QuickAddRequest;
  calendars: readonly CalendarInfo[];
  defaultCalendar: string;
  onSave: (draft: EventDraft) => void;
  onMore: (draft: EventDraft) => void;
}): ReactElement {
  const [title, setTitle] = useState("");
  const [time, setTime] = useState<Temporal.PlainTime | null>(() => plainTimeFromDate(request.start));
  const [length, setLength] = useState(request.allDay ? "all-day" : "60");
  const [calendarId, setCalendarId] = useState(defaultCalendar);
  const [where, setWhere] = useState("");
  const day = plainDateFromDate(request.start);

  function draft(): EventDraft {
    const allDay = length === "all-day";
    const start = dateFromPlain(day, allDay ? null : time);
    const minutes = Number(length);
    return {
      ...draftFor(start, allDay, calendarId, title.trim()),
      location: where.trim(),
      duration: allDay ? minutesPerDay : Number.isFinite(minutes) ? minutes : 60,
    };
  }

  return (
    <form
      className="cal-quick"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft());
      }}
    >
      <TextField
        name="title"
        aria-label="Title"
        placeholder="Add a title"
        className="cal-quick-title"
        value={title}
        onValueChange={setTitle}
      />
      <p className="cal-quick-when">{format.fullDate(request.start)}</p>
      <div className="cal-quick-row">
        {length !== "all-day" && <TimePicker label="Start" minuteStep={5} value={time} onValueChange={setTime} />}
        <Select
          label="How long"
          options={lengthChoices().filter((choice) => choice.value !== "custom")}
          value={length}
          onValueChange={(value) => setLength(value ?? "60")}
        />
      </div>
      <TextField label="Where" name="location" value={where} onValueChange={setWhere} />
      <Select
        label="Calendar"
        options={calendarOptions(calendars)}
        value={calendarId}
        renderOption={renderCalendarOption}
        onValueChange={(value) => setCalendarId(value ?? defaultCalendar)}
      />
      <div className="cal-quick-actions">
        <button type="button" className="cal-link" onClick={() => onMore(draft())}>
          More details
        </button>
        <Button type="submit" variant="accent">
          Add
        </Button>
      </div>
    </form>
  );
}

export function QuickAdd({
  request,
  calendars,
  defaultCalendar,
  onClose,
  onSave,
  onMore,
}: {
  request: QuickAddRequest | null;
  calendars: readonly CalendarInfo[];
  defaultCalendar: string;
  onClose: () => void;
  onSave: (draft: EventDraft) => void;
  onMore: (draft: EventDraft) => void;
}): ReactElement {
  return (
    <Flyout
      aria-label="New event"
      placement="end"
      className="cal-quick-flyout"
      anchor={request?.target ?? null}
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {request && (
        <QuickAddForm
          key={`${request.start.getTime()}-${request.allDay}`}
          request={request}
          calendars={calendars}
          defaultCalendar={defaultCalendar}
          onSave={onSave}
          onMore={onMore}
        />
      )}
    </Flyout>
  );
}
