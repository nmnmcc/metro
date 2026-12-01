import type { Platform } from "@nmnmcc/metro-core";
import { classes, useControllableState } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { useState } from "react";
import type { Temporal } from "temporal-polyfill";

import type { DayFormat, MonthFormat, YearFormat } from "./date-logic.js";
import { today } from "./date-logic.js";
import { DatePicker } from "./date-picker.js";
import type { DateRangeValue } from "./date-range-logic.js";
import { earliestEnd, updateDateRange } from "./date-range-logic.js";

export interface DateRangePickerProps extends Omit<
  ComponentPropsWithRef<"fieldset">,
  "children" | "defaultValue" | "onChange" | "dir" | "disabled"
> {
  /** The start and end dates. */
  value?: DateRangeValue | undefined;
  /** The default starts today and ends `minLength` days later. */
  defaultValue?: DateRangeValue | undefined;
  onValueChange?: ((value: DateRangeValue) => void) | undefined;
  /** Earliest start and latest end the pickers offer. */
  min?: Temporal.PlainDate | undefined;
  max?: Temporal.PlainDate | undefined;
  /** Shortest range in days: 0 lets the end fall on the start day, 1 asks for at least one night. The default is 0. */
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
  /** Turns off only the end picker, for example on a one-way trip. */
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
 * before the start. Moving the start past the end carries the end along and keeps the length of the range.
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
  ...props
}: DateRangePickerProps): ReactElement {
  const [initial] = useState<DateRangeValue>(() => {
    if (defaultValue) return defaultValue;
    const start = today();
    return { start, end: start.add({ days: Math.max(0, Math.floor(minLength)) }) };
  });
  const [range, setRange] = useControllableState<DateRangeValue>({
    value,
    defaultValue: initial,
    onChange: onValueChange,
  });
  const change = (edge: "start" | "end", date: Temporal.PlainDate | null): void => {
    setRange(updateDateRange(range, edge, date, minLength));
  };
  const shared = { dayFormat, monthFormat, yearFormat, presentation, platform, locale, form, required };

  return (
    <fieldset
      {...props}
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
          min={min}
          max={max}
          disabled={disabled}
        />
        <DatePicker
          {...shared}
          label={endLabel}
          name={endName}
          value={range.end}
          onValueChange={(date) => change("end", date)}
          min={earliestEnd(range.start, min, minLength)}
          max={max}
          disabled={disabled || endDisabled}
          required={required && !endDisabled}
        />
      </div>
    </fieldset>
  );
}
