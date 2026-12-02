import {
  Button,
  Checkbox,
  DatePicker,
  IconButton,
  Select,
  TextField,
  TimePicker,
  dateFromPlain,
  plainDateFromDate,
  plainTimeFromDate,
} from "@nmnmcc/metro-controls";
import type { Temporal } from "@nmnmcc/metro-controls";
import { useMetroPlatform } from "@nmnmcc/metro-core";
import { enterPage } from "@nmnmcc/metro-motion";
import { Dialog, Flyout } from "@nmnmcc/metro-overlays";
import type { PopoverTriggerProps } from "@nmnmcc/metro-overlays";
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, SubmitEvent } from "react";

import {
  asAvailability,
  asRecurrence,
  calendarOptions,
  colorStyle,
  lengthChoice,
  lengthChoices,
  recurrenceOptions,
  reminderOptions,
  renderCalendarOption,
  statusOptions,
} from "./choices.js";
import { addDays, addMinutes, daysBetween, minutesPerDay, parseLocalIso, toLocalIso } from "./dates.js";
import { calendarPalette } from "./events.js";
import type { CalendarEvent, CalendarInfo } from "./events.js";
import type { EventDraft } from "./route.js";

export interface EventDetailsProps {
  /** The saved event, or `null` for a new one. */
  event: CalendarEvent | null;
  draft: EventDraft;
  calendars: readonly CalendarInfo[];
  onSave: (event: EventDraft) => void;
  onDelete: () => void;
  onClose: () => void;
}

function text(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function deleteTrigger(props: PopoverTriggerProps): ReactElement {
  return <IconButton {...props} icon="delete" label="Delete" />;
}

export function EventDetails({ event, draft, calendars, onSave, onDelete, onClose }: EventDetailsProps): ReactElement {
  const page = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);
  const fresh = event === null;
  const initialStart = parseLocalIso(draft.start) ?? new Date(2000, 0, 1, 9);
  const initialEnd = draft.allDay
    ? addDays(initialStart, Math.max(0, Math.round(draft.duration / minutesPerDay) - 1))
    : addMinutes(initialStart, draft.duration);
  const [date, setDate] = useState<Temporal.PlainDate | null>(() => plainDateFromDate(initialStart));
  const [time, setTime] = useState<Temporal.PlainTime | null>(() => plainTimeFromDate(initialStart));
  const [length, setLength] = useState(() => lengthChoice(draft.allDay, draft.duration));
  const [endDate, setEndDate] = useState<Temporal.PlainDate | null>(() => plainDateFromDate(initialEnd));
  const [endTime, setEndTime] = useState<Temporal.PlainTime | null>(() => plainTimeFromDate(initialEnd));
  const [calendarId, setCalendarId] = useState(draft.calendarId);
  const [more, setMore] = useState(draft.recurrence !== "none" || draft.invitees !== "" || draft.private);
  const [dirty, setDirty] = useState(fresh);
  const [error, setError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const phone = useMetroPlatform() === "phone";
  const save = { label: "Save", onAction: () => page.current?.requestSubmit() };
  const discard = { label: "Don't save", onAction: onClose };
  const color = calendars.find((calendar) => calendar.id === calendarId)?.color ?? calendarPalette[0].value;
  const customAllDay = length === "custom" && draft.allDay;

  useLayoutEffect(() => {
    const controller = new AbortController();
    const parts = page.current?.querySelectorAll(".cal-details-side, .cal-details-main");
    if (parts) void enterPage(parts, { signal: controller.signal });
    page.current?.querySelector<HTMLElement>(".cal-details-title")?.focus();
    return () => controller.abort();
  }, []);

  function saveEvent(data: FormData): string | null {
    if (!date) return "Choose a date.";
    const allDay = length === "all-day" || customAllDay;
    const start = dateFromPlain(date, allDay ? null : time);
    let duration = Number(length);
    if (length === "all-day") duration = minutesPerDay;
    if (length === "custom") {
      if (!endDate) return "Choose when the event ends.";
      const end = dateFromPlain(endDate, customAllDay ? null : endTime);
      duration = customAllDay
        ? (daysBetween(start, end) + 1) * minutesPerDay
        : Math.round((end.getTime() - start.getTime()) / 60_000);
      if (duration < 0 || (customAllDay && duration <= 0)) return "The end has to be after the start.";
    }
    const reminder = text(data, "reminder");
    submitted.current = true;
    onSave({
      calendarId,
      title: text(data, "title"),
      location: text(data, "location"),
      notes: text(data, "notes"),
      start: toLocalIso(start),
      duration: Number.isFinite(duration) ? duration : 60,
      allDay,
      recurrence: more ? asRecurrence(data.get("recurrence")) : draft.recurrence,
      reminder: reminder === "none" || reminder === "" ? null : Number(reminder),
      status: more ? asAvailability(data.get("status")) : draft.status,
      invitees: more ? text(data, "invitees") : draft.invitees,
      private: more ? data.get("private") === "on" : draft.private,
    });
    return null;
  }

  function submit(submission: SubmitEvent<HTMLFormElement>): void {
    submission.preventDefault();
    if (submitted.current) return;
    const issue = saveEvent(new FormData(submission.currentTarget));
    if (issue !== null) setError(issue);
  }

  function changed(): void {
    if (!dirty) setDirty(true);
  }

  function changedSchedule(): void {
    setError(null);
    changed();
  }

  function requestClose(): void {
    if (dirty) setConfirmClose(true);
    else onClose();
  }

  const lengths = lengthChoices();
  return (
    <main className="cal-details-page">
      <h1 className="metro-visually-hidden">{event ? "Event details" : "New event"}</h1>
      <form
        ref={page}
        className="cal-details"
        style={colorStyle(color)}
        onSubmit={submit}
        aria-label={event ? "Event details" : "New event"}
        onInput={changed}
        onKeyDown={(keyEvent) => {
          if ((keyEvent.ctrlKey || keyEvent.metaKey) && keyEvent.key.toLowerCase() === "s") {
            keyEvent.preventDefault();
            page.current?.requestSubmit();
          }
        }}
      >
        <title>{`${draft.title || (event ? "Event" : "New event")} – Calendar`}</title>
        <div className="cal-details-side">
          <DatePicker
            label="When"
            name="date"
            value={date}
            onValueChange={(value) => {
              setDate(value);
              changedSchedule();
            }}
          />
          {length !== "all-day" && !customAllDay && (
            <TimePicker
              label="Start"
              name="start"
              minuteStep={5}
              value={time}
              onValueChange={(value) => {
                setTime(value);
                changedSchedule();
              }}
            />
          )}
          <Select
            label="How long"
            options={lengths}
            value={length}
            onValueChange={(value) => {
              setLength(value ?? "60");
              changedSchedule();
            }}
          />
          {length === "custom" && (
            <>
              <DatePicker
                label="End"
                name="endDate"
                value={endDate}
                onValueChange={(value) => {
                  setEndDate(value);
                  changedSchedule();
                }}
              />
              {!customAllDay && (
                <TimePicker
                  aria-label="End time"
                  name="endTime"
                  minuteStep={5}
                  value={endTime}
                  onValueChange={(value) => {
                    setEndTime(value);
                    changedSchedule();
                  }}
                />
              )}
            </>
          )}
          <TextField label="Where" name="location" defaultValue={draft.location} />
          <Select
            label="Calendar"
            name="calendar"
            options={calendarOptions(calendars)}
            value={calendarId}
            renderOption={renderCalendarOption}
            onValueChange={(value) => {
              setCalendarId(value ?? draft.calendarId);
              changed();
            }}
          />
          {more ? (
            <>
              <Select
                label="How often"
                name="recurrence"
                options={recurrenceOptions()}
                defaultValue={draft.recurrence}
                onValueChange={changed}
              />
              {event && draft.recurrence !== "none" && (
                <p className="cal-details-note">Changes apply to every event in the series.</p>
              )}
              <Select
                label="Reminder"
                name="reminder"
                options={reminderOptions()}
                defaultValue={draft.reminder === null ? "none" : String(draft.reminder)}
                onValueChange={changed}
              />
              <Select
                label="Status"
                name="status"
                options={statusOptions()}
                defaultValue={draft.status}
                onValueChange={changed}
              />
              <TextField label="Who" name="invitees" placeholder="Invite people" defaultValue={draft.invitees} />
              <Checkbox label="Private" name="private" defaultChecked={draft.private} onCheckedChange={changed} />
            </>
          ) : (
            <>
              <input type="hidden" name="reminder" value={draft.reminder === null ? "none" : String(draft.reminder)} />
              <button type="button" className="cal-link cal-details-more" onClick={() => setMore(true)}>
                Show more
              </button>
            </>
          )}
        </div>
        <div className="cal-details-main">
          <div className="cal-details-commands">
            <IconButton icon="save" label="Save" type="submit" />
            {event && (
              <Flyout title="Delete this event?" placement="bottom" trigger={deleteTrigger}>
                {(close) => (
                  <div className="cal-confirm">
                    <p>
                      {event.recurrence === "none"
                        ? "It will be removed from your calendar."
                        : "Every event in the series will be removed from your calendar."}
                    </p>
                    <Button
                      variant="accent"
                      onClick={() => {
                        close();
                        onDelete();
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                )}
              </Flyout>
            )}
            <IconButton icon="close" label="Close" onClick={requestClose} />
          </div>
          {error && (
            <p className="cal-details-error" role="alert">
              {error}
            </p>
          )}
          <TextField
            name="title"
            aria-label="Title"
            placeholder="Add a title"
            className="cal-details-title"
            defaultValue={draft.title}
            clearButton={false}
          />
          <TextField
            name="notes"
            aria-label="Message"
            placeholder="Add a message"
            className="cal-details-notes"
            multiline
            rows={8}
            defaultValue={draft.notes}
          />
        </div>
        <Dialog
          title="Save changes to this event?"
          open={confirmClose}
          onOpenChange={setConfirmClose}
          {...(phone
            ? { actions: [save, discard] as const }
            : { actions: [save, discard, { label: "Cancel" }] as const, cancelAction: 2 as const })}
          defaultAction={0}
        >
          Your changes haven&rsquo;t been saved yet.
        </Dialog>
      </form>
    </main>
  );
}
