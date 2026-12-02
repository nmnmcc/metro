import type { Platform } from "@nmnmcc/metro-core";
import { classes, mergeRefs, useControllableState } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { useRef, useState } from "react";
import type { Temporal } from "temporal-polyfill";

import { useFormParticipation } from "../select/form-field.js";
import type { DayFormat, MonthFormat, YearFormat } from "./date-logic.js";
import { clampDate, defaultDateRange, today } from "./date-logic.js";
import { DatePicker } from "./date-picker.js";
import type { DateRangeValue } from "./date-range-logic.js";
import { earliestEnd, minimumRangeLength, updateDateRange } from "./date-range-logic.js";

export interface DateRangePickerProps extends Omit<
  ComponentPropsWithRef<"fieldset">,
  "children" | "defaultValue" | "onChange" | "dir" | "disabled"
> {
  /** The start and end dates. */
  value?: DateRangeValue | undefined;
  /** The default starts as close to today as the bounds allow and ends `minLength` days later. */
  defaultValue?: DateRangeValue | undefined;
  onValueChange?: ((value: DateRangeValue) => void) | undefined;
  /** Earliest start and latest end the pickers offer. */
  min?: Temporal.PlainDate | undefined;
  max?: Temporal.PlainDate | undefined;
  /** Shortest range in days, defaulting to 0. If the bounds cannot fit that length, the end picker is unavailable. */
  minLength?: number | undefined;
  /** Name for the pair, shown above the pickers as the group's legend. */
  label?: ReactNode;
  /** The default is "Start". */
  startLabel?: ReactNode;
  /** The default is "End". */
  endLabel?: ReactNode;
  /** Form field names; each submits its ISO 8601 date. */
  startName?: string | undefined;
  endName?: string | undefined;
  form?: string | undefined;
  disabled?: boolean | undefined;
  /** Turns off the end picker and its minimum gap, for example on a one-way trip. */
  endDisabled?: boolean | undefined;
  required?: boolean | undefined;
  dayFormat?: DayFormat | undefined;
  monthFormat?: MonthFormat | undefined;
  yearFormat?: YearFormat | undefined;
  presentation?: "dropdown" | "page" | undefined;
  platform?: Platform | undefined;
  locale?: string | undefined;
}

/**
 * Two linked date pickers for a start and an end, such as depart and return. The end picker never offers a date
 * before the start. Moving the start past the end carries the end along and keeps the length when it fits.
 * Each picker behaves like `DatePicker`: dropdowns on desktop and the "CHOOSE DATE" page on phones.
 */
export function DateRangePicker({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  minLength = 0,
  label,
  startLabel = "Start",
  endLabel = "End",
  startName,
  endName,
  form,
  disabled = false,
  endDisabled = false,
  required = false,
  dayFormat,
  monthFormat,
  yearFormat,
  presentation,
  platform,
  locale,
  className,
  ref,
  ...props
}: DateRangePickerProps): ReactElement {
  const [now] = useState(today);
  const bounds = defaultDateRange(now, min, max);
  const requestedGap = minimumRangeLength(minLength);
  const endUnavailable = requestedGap > bounds.min.until(bounds.max).days;
  const endOff = endDisabled || endUnavailable;
  const gap = endOff ? 0 : requestedGap;
  const startBounds = { min: bounds.min, max: bounds.max.subtract({ days: gap }) };
  const [initial] = useState<DateRangeValue>(() => {
    if (defaultValue) return defaultValue;
    const start = clampDate(now, startBounds);
    const length = Math.min(requestedGap, start.until(bounds.max).days);
    return { start, end: endUnavailable ? null : start.add({ days: length }) };
  });
  const [range, setRange] = useControllableState<DateRangeValue>({
    value,
    defaultValue: initial,
    onChange: onValueChange,
  });
  const fieldset = useRef<HTMLFieldSetElement>(null);
  useFormParticipation(fieldset, {
    onReset: () => {
      if (value !== undefined && defaultValue === undefined) return;
      if (range.start?.toString() !== initial.start?.toString() || range.end?.toString() !== initial.end?.toString()) {
        setRange(initial);
      }
    },
  });
  const change = (edge: "start" | "end", date: Temporal.PlainDate | null): void => {
    setRange(updateDateRange(range, edge, date, gap, bounds.max));
  };
  const shared = { dayFormat, monthFormat, yearFormat, presentation, platform, locale, form, required };
  const startForEnd = range.start && clampDate(range.start, startBounds);
  const firstEnd = bounds.min.add({ days: gap });

  return (
    <fieldset
      {...props}
      ref={mergeRefs(fieldset, ref)}
      form={form}
      disabled={disabled}
      data-disabled={disabled || undefined}
      className={classes("metro-date-range-picker", className)}
    >
      {label ? <legend className="metro-date-range-picker-label">{label}</legend> : null}
      <div className="metro-date-range-picker-fields">
        <DatePicker
          {...shared}
          label={startLabel}
          name={startName}
          value={range.start}
          onValueChange={(date) => change("start", date)}
          min={startBounds.min}
          max={startBounds.max}
          disabled={disabled}
        />
        <DatePicker
          {...shared}
          label={endLabel}
          name={endName}
          value={range.end}
          onValueChange={(date) => change("end", date)}
          min={earliestEnd(startForEnd, firstEnd, gap)}
          max={bounds.max}
          disabled={disabled || endOff}
          required={required && !endOff}
        />
      </div>
    </fieldset>
  );
}
