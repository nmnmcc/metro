import type { Platform } from "@nmnmcc/metro-core";
import { classes, useControllableState, useMetroPlatform } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { useId, useMemo, useRef, useState } from "react";
import { Temporal } from "temporal-polyfill";
import { PickerField } from "../date-picker/picker-field.js";
import { useFormParticipation } from "../select/form-field.js";
import { PickerPage } from "../select/picker-page.js";
import { pickerStrings } from "../select/picker-strings.js";
import type { SelectOption } from "../select/select.js";
import { Select } from "../select/select.js";
import { resolveLocale } from "../select/select-logic.js";
import { WheelPicker } from "../wheel-picker/wheel-picker.js";
import type { DayPeriod, HourCycle, TimeField, TimeRange } from "./time-logic.js";
import {
  coerceTime,
  now as currentTime,
  formatHour,
  formatMinute,
  formatPeriod,
  formatTime,
  fullDay,
  hourValues,
  localeHourCycle,
  minuteValues,
  normalizeStep,
  periodOf,
  periodValues,
  timeFieldName,
  timeFieldOrder,
  timeValue,
  withTimeField,
} from "./time-logic.js";

export interface TimePickerProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "defaultValue" | "onChange" | "dir"
> {
  /** The time, or `null` when none is chosen. */
  value?: Temporal.PlainTime | null | undefined;
  /** Defaults to the current time. Pass `null` to start empty. */
  defaultValue?: Temporal.PlainTime | null | undefined;
  onValueChange?: ((value: Temporal.PlainTime | null) => void) | undefined;
  /** Earliest and latest times offered, at minute precision and within one day. */
  min?: Temporal.PlainTime | undefined;
  max?: Temporal.PlainTime | undefined;
  /** `h12` shows hours 12, 1 … 11 and a day-period field; `h23` shows 0 … 23. Defaults to the locale's clock. */
  hourCycle?: HourCycle | undefined;
  /** Minutes offered within each hour (15 offers 00, 15, 30, 45). An off-grid range with no step offers its start. Default 1. */
  minuteStep?: number | undefined;
  label?: ReactNode;
  /** Phone page title. Defaults to the localized "CHOOSE TIME". */
  pageTitle?: string | undefined;
  presentation?: "dropdown" | "page" | undefined;
  platform?: Platform | undefined;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  /** Form field name; submits `HH:mm` in 24-hour form. */
  name?: string | undefined;
  form?: string | undefined;
  locale?: string | undefined;
  invalid?: boolean | undefined;
}

/**
 * Metro time picker.
 *
 * - Desktop: side-by-side dropdowns for hour, minute and (on a 12-hour clock) day period, in the locale's order.
 * - Phone: a field showing the time; tapping it opens the full-screen "CHOOSE TIME" page with looping hour and
 *   minute wheels and a day-period wheel, plus done / cancel commands. Escape or back cancels.
 *
 * The value is a `Temporal.PlainTime`; forms receive `HH:mm` through a hidden native time input.
 */
export function TimePicker({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  hourCycle,
  minuteStep,
  label,
  pageTitle,
  presentation: forcedPresentation,
  platform: forcedPlatform,
  disabled = false,
  required = false,
  name,
  form,
  locale: localeProp,
  invalid: invalidProp,
  id,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: TimePickerProps): ReactElement {
  const contextPlatform = useMetroPlatform();
  const presentation = forcedPresentation ?? ((forcedPlatform ?? contextPlatform) === "phone" ? "page" : "dropdown");
  const showPage = presentation === "page";
  const locale = resolveLocale(localeProp);
  const strings = pickerStrings(locale);
  const cycle = hourCycle ?? localeHourCycle(locale);
  const step = normalizeStep(minuteStep);
  const fallbackId = useId();
  const baseId = id ?? `metro-time-${fallbackId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const labelId = `${baseId}-label`;
  const range: TimeRange = useMemo(() => {
    const lower = min ?? fullDay.min;
    const upper = max ?? fullDay.max;
    return Temporal.PlainTime.compare(lower, upper) <= 0 ? { min: lower, max: upper } : { min: upper, max: lower };
  }, [min, max]);

  const [initial] = useState(() =>
    defaultValue === undefined
      ? coerceTime(currentTime(), range, step)
      : defaultValue && coerceTime(defaultValue, range, step),
  );
  const [selected, setTime] = useControllableState<Temporal.PlainTime | null>({
    value,
    defaultValue: initial,
    onChange: onValueChange,
  });
  const time = useMemo(() => selected && coerceTime(selected, range, step), [selected, range, step]);
  const commit = (next: Temporal.PlainTime | null): void => {
    if (next === time || (next && time && next.equals(time))) return;
    setTime(next);
  };
  const order = timeFieldOrder(locale, cycle);

  const [invalidState, setInvalidState] = useState(false);
  const invalid = invalidProp ?? (invalidState && required && !disabled && time === null);
  const nativeRef = useRef<HTMLInputElement>(null);
  const fieldRef = useRef<HTMLButtonElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  useFormParticipation(nativeRef, {
    onReset: () => {
      setInvalidState(false);
      commit(initial && coerceTime(initial, range, step));
    },
    onInvalid: () => {
      setInvalidState(true);
      if (showPage) fieldRef.current?.focus();
      else groupRef.current?.querySelector<HTMLElement>("[role='combobox']")?.focus();
    },
  });

  const [pageRequested, setOpen] = useState(false);
  const open = pageRequested && showPage && !disabled;
  if (pageRequested && !open) setOpen(false);
  const [draftTime, setDraft] = useState<Temporal.PlainTime>(() => time ?? currentTime());
  const draft = useMemo(() => coerceTime(draftTime, range, step), [draftTime, range, step]);
  const [expandedField, setExpandedField] = useState<TimeField | null>(null);
  const firstWheelRef = useRef<HTMLDivElement>(null);

  const base = time ?? coerceTime(currentTime(), range, step);
  const valuesFor = (field: TimeField, around: Temporal.PlainTime): (number | DayPeriod)[] => {
    if (field === "hour") return hourValues(cycle, periodOf(around), range, step);
    if (field === "minute") return minuteValues(around.hour, range, step);
    return periodValues(range, step);
  };
  const labelFor = (field: TimeField, item: number | DayPeriod): string => {
    if (typeof item === "string") return formatPeriod(item, locale);
    return field === "hour" ? formatHour(item, cycle, locale) : formatMinute(item, locale);
  };
  const fieldValue = (field: TimeField, at: Temporal.PlainTime): number | DayPeriod =>
    field === "hour" ? at.hour : field === "minute" ? at.minute : periodOf(at);

  // The picker restarts its minute grid every hour; native step instead counts from the range minimum.
  const native = (
    <input
      ref={nativeRef}
      type="time"
      className="metro-picker-native"
      aria-hidden
      tabIndex={-1}
      name={name}
      form={form}
      required={required}
      disabled={disabled}
      min={timeValue(range.min)}
      max={timeValue(range.max)}
      step="any"
      value={time ? timeValue(time) : ""}
      onChange={() => {}}
    />
  );

  const dropdowns = !showPage && (
    <>
      {label && (
        <span id={labelId} className="metro-time-picker-label">
          {label}
        </span>
      )}
      <div
        ref={groupRef}
        role="group"
        aria-labelledby={ariaLabelledBy ?? (label ? labelId : undefined)}
        aria-label={ariaLabelledBy || label ? undefined : ariaLabel}
        aria-describedby={ariaDescribedBy}
        className="metro-time-picker-fields"
      >
        {order.map((field) => {
          const choices = valuesFor(field, base);
          const options: SelectOption[] = choices.map((item) => ({
            value: String(item),
            label: labelFor(field, item),
          }));
          return (
            <Select
              key={field}
              className={`metro-time-picker-field metro-time-picker-field--${field}`}
              platform="desktop"
              presentation="dropdown"
              aria-label={timeFieldName(field, locale)}
              placeholder={timeFieldName(field, locale)}
              options={options}
              value={time ? String(fieldValue(field, time)) : null}
              onValueChange={(next) => {
                const item = choices.find((choice) => String(choice) === next);
                if (item !== undefined) commit(withTimeField(base, field, item, range, step));
              }}
              disabled={disabled}
              invalid={invalid}
              locale={locale}
            />
          );
        })}
      </div>
    </>
  );

  const openPage = (): void => {
    setDraft(coerceTime(time ?? currentTime(), range, step));
    setExpandedField(null);
    setOpen(true);
  };

  const page = showPage && (
    <>
      <PickerField
        id={baseId}
        label={label}
        text={time ? formatTime(time, locale, cycle) : ""}
        placeholder={pageTitle ?? strings.chooseTime}
        open={open}
        disabled={disabled}
        invalid={invalid}
        ariaLabel={ariaLabel ?? strings.chooseTime}
        ariaLabelledBy={ariaLabelledBy}
        ariaDescribedBy={ariaDescribedBy}
        buttonRef={fieldRef}
        onOpen={openPage}
      />
      <PickerPage
        open={open}
        title={pageTitle ?? strings.chooseTime}
        strings={strings}
        motion="tilt"
        initialFocus={firstWheelRef}
        returnFocus={fieldRef}
        onCancel={() => setOpen(false)}
        onDone={() => {
          commit(draft);
          setOpen(false);
        }}
      >
        <div className="metro-picker-wheels">
          {order.map((field) => (
            <WheelPicker<number | DayPeriod>
              key={field}
              ref={field === order[0] ? firstWheelRef : undefined}
              className={`metro-time-picker-wheel metro-time-picker-wheel--${field}`}
              aria-label={timeFieldName(field, locale)}
              items={valuesFor(field, draft)}
              value={fieldValue(field, draft)}
              loop={field !== "period"}
              expanded={expandedField === field}
              onExpandedChange={(next) =>
                setExpandedField(next ? field : expandedField === field ? null : expandedField)
              }
              getLabel={(item) => labelFor(field, item)}
              getKey={(item) => item}
              onValueChange={(item) =>
                setDraft((previous) => withTimeField(coerceTime(previous, range, step), field, item, range, step))
              }
              renderItem={(item) => (
                <span className="metro-wheel-cell">
                  <span className="metro-wheel-cell-number">{labelFor(field, item)}</span>
                </span>
              )}
            />
          ))}
        </div>
      </PickerPage>
    </>
  );

  return (
    <div
      {...props}
      id={id}
      className={classes("metro-time-picker", showPage && "metro-time-picker--page", className)}
      data-disabled={disabled ? "" : undefined}
    >
      {dropdowns}
      {page}
      {native}
    </div>
  );
}
