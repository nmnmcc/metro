import type { Platform } from "@nmnmcc/metro-core";
import { classes, useControllableState, useMetroPlatform } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { useId, useMemo, useRef, useState } from "react";
import type { Temporal } from "temporal-polyfill";

import { useFormParticipation } from "../select/form-field.js";
import { PickerField, PickerPage } from "../select/picker-page.js";
import { pickerStrings } from "../select/picker-strings.js";
import { resolveLocale } from "../select/select-logic.js";
import type { SelectOption } from "../select/select.js";
import { Select } from "../select/select.js";
import { WheelPicker } from "../wheel-picker/wheel-picker.js";
import type { DateField, DateRange, DayFormat, MonthFormat, YearFormat } from "./date-logic.js";
import {
  clampDate,
  dateFieldName,
  dateFieldOrder,
  dayValues,
  defaultDateRange,
  formatDate,
  formatDateField,
  formatNumber,
  formatWeekday,
  monthValues,
  today,
  withField,
  yearValues,
} from "./date-logic.js";

export interface DatePickerProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "defaultValue" | "onChange" | "dir"
> {
  /** The date, or `null` when none is chosen. */
  value?: Temporal.PlainDate | null | undefined;
  /** The default is today. Pass `null` to start empty. */
  defaultValue?: Temporal.PlainDate | null | undefined;
  onValueChange?: ((value: Temporal.PlainDate | null) => void) | undefined;
  /** Earliest and latest dates offered. Default: 1 January 100 years ago to 31 December in 100 years. */
  min?: Temporal.PlainDate | undefined;
  max?: Temporal.PlainDate | undefined;
  label?: ReactNode;
  /** Phone page title. The default is the translated "CHOOSE DATE". */
  pageTitle?: string | undefined;
  /**
   * Which fields to offer, for example, `["month", "year"]` for a card expiry. Ordered by the locale, not this
   * list.
   */
  fields?: readonly DateField[] | undefined;
  /** Field styles as Intl options: for example, `{ month: "short" }`, `{ day: "2-digit", weekday: "short" }`. */
  dayFormat?: DayFormat | undefined;
  monthFormat?: MonthFormat | undefined;
  yearFormat?: YearFormat | undefined;
  /** Force desktop dropdowns or the phone picker page instead of following the platform. */
  presentation?: "dropdown" | "page" | undefined;
  platform?: Platform | undefined;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  /** Form field name; submits the ISO 8601 date (`2026-03-05`). */
  name?: string | undefined;
  form?: string | undefined;
  /** Language for names, digits and field order. The default is the document language. */
  locale?: string | undefined;
  invalid?: boolean | undefined;
}

const allFields: readonly DateField[] = ["year", "month", "day"];

/**
 * Metro date picker.
 *
 * - Desktop: side-by-side dropdowns for the date's fields (month, day, year in the locale's order and names).
 * - Phone: a field showing the date; tapping it opens the full-screen "CHOOSE DATE" page with a wheel per field
 * (month and day loop, the year stops at the range) and done / cancel commands. Escape or back cancels.
 *
 * Month lengths and leap years are handled (31 January becomes 28 or 29 February). The value is a
 * `Temporal.PlainDate`; forms receive the ISO date through a hidden native date input.
 */
export function DatePicker({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  label,
  pageTitle,
  fields = allFields,
  dayFormat,
  monthFormat,
  yearFormat,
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
}: DatePickerProps): ReactElement {
  const contextPlatform = useMetroPlatform();
  const presentation = forcedPresentation ?? ((forcedPlatform ?? contextPlatform) === "phone" ? "page" : "dropdown");
  const locale = resolveLocale(localeProp);
  const strings = pickerStrings(locale);
  const fallbackId = useId();
  const baseId = id ?? `metro-date${fallbackId}`;
  const labelId = `${baseId}-label`;
  const pickerPageId = `${baseId}-page`;
  const showPage = presentation === "page";

  const [now] = useState(today);
  const range: DateRange = useMemo(() => defaultDateRange(now, min, max), [min, max, now]);
  const [initial] = useState(() => (defaultValue === undefined ? clampDate(now, range) : defaultValue));
  const [date, setDate] = useControllableState<Temporal.PlainDate | null>({
    value,
    defaultValue: initial,
    onChange: onValueChange,
  });
  const commit = (next: Temporal.PlainDate | null): void => {
    if (next === date || (next && date && next.equals(date))) return;
    setDate(next);
  };

  const fieldFormats = {
    ...(dayFormat ? { day: dayFormat } : {}),
    ...(monthFormat ? { month: monthFormat } : {}),
    ...(yearFormat ? { year: yearFormat } : {}),
  };
  const order = dateFieldOrder(locale, fields, fieldFormats);

  // The hidden date input reports a missing or out-of-range date, so the error clears once the date is valid.
  const constraintFailed = !disabled && (date === null ? required : !clampDate(date, range).equals(date));
  const [invalidState, setInvalidState] = useState(false);
  if (invalidState && !constraintFailed) setInvalidState(false);
  const invalid = invalidProp ?? invalidState;
  const nativeRef = useRef<HTMLInputElement>(null);
  const fieldRef = useRef<HTMLButtonElement>(null);
  const groupRef = useRef<HTMLFieldSetElement>(null);

  const [pageRequested, setOpen] = useState(false);
  const open = pageRequested && showPage && !disabled;
  if (pageRequested && !open) setOpen(false);
  const [draftDate, setDraft] = useState<Temporal.PlainDate>(() => clampDate(date ?? now, range));
  const draft = clampDate(draftDate, range);
  const [expandedField, setExpandedField] = useState<DateField | null>(null);
  const firstWheelRef = useRef<HTMLDivElement>(null);

  useFormParticipation(nativeRef, {
    onReset: () => {
      setInvalidState(false);
      setOpen(false);
      if (value === undefined || defaultValue !== undefined) commit(initial);
    },
    onInvalid: (focus) => {
      setInvalidState(true);
      if (!focus) return;
      if (showPage) fieldRef.current?.focus();
      else groupRef.current?.querySelector<HTMLElement>("[role='combobox']")?.focus();
    },
  });

  const base = date ?? clampDate(now, range);
  const optionsFor = (field: DateField, around: Temporal.PlainDate): SelectOption[] => {
    if (field === "year")
      return yearValues(range).map((year) => ({
        value: String(year),
        label: formatDateField(around.with({ year, month: 1, day: 1 }), "year", locale, fieldFormats),
      }));
    if (field === "month")
      return monthValues(around.year, range).map((month) => ({
        value: String(month),
        label: formatDateField(around.with({ month, day: 1 }), "month", locale, fieldFormats),
      }));
    return dayValues(around.year, around.month, range).map((day) => ({
      value: String(day),
      label: formatDateField(around.with({ day }), "day", locale, fieldFormats),
    }));
  };

  const native = (
    <input
      ref={nativeRef}
      type="date"
      className="metro-picker-native"
      aria-hidden
      tabIndex={-1}
      name={name}
      form={form}
      required={required}
      disabled={disabled}
      min={range.min.toString()}
      max={range.max.toString()}
      value={date ? date.toString() : ""}
      onChange={() => {}}
    />
  );

  const header = label ? (
    <span id={labelId} className="metro-date-picker-label">
      {label}
    </span>
  ) : null;

  if (!showPage) {
    return (
      <div
        {...props}
        id={id}
        className={classes("metro-date-picker", className)}
        data-disabled={disabled ? "" : undefined}
      >
        {header}
        <fieldset
          ref={groupRef}
          aria-labelledby={ariaLabelledBy ?? (label ? labelId : undefined)}
          aria-label={ariaLabelledBy || label ? undefined : ariaLabel}
          aria-describedby={ariaDescribedBy}
          className="metro-date-picker-fields"
        >
          {order.map((field) => (
            <Select
              key={field}
              className={`metro-date-picker-field metro-date-picker-field--${field}`}
              platform="desktop"
              presentation="dropdown"
              aria-label={dateFieldName(field, locale)}
              aria-required={required || undefined}
              placeholder={dateFieldName(field, locale)}
              options={optionsFor(field, base)}
              value={date ? String(date[field]) : null}
              onValueChange={(next) => {
                if (next === null) return;
                commit(withField(base, field, Number(next), range));
              }}
              disabled={disabled}
              invalid={invalid}
              locale={locale}
            />
          ))}
        </fieldset>
        {native}
      </div>
    );
  }

  const openPage = (): void => {
    setDraft(clampDate(date ?? now, range));
    setExpandedField(null);
    setOpen(true);
  };

  const wheelFor = (field: DateField): ReactElement => {
    const items =
      field === "year"
        ? yearValues(range)
        : field === "month"
          ? monthValues(draft.year, range)
          : dayValues(draft.year, draft.month, range);
    const cellDate = (item: number): Temporal.PlainDate =>
      field === "year"
        ? draft.with({ year: item }, { overflow: "constrain" })
        : field === "month"
          ? draft.with({ month: item, day: 1 })
          : draft.with({ day: item });
    return (
      <WheelPicker<number>
        key={field}
        ref={field === order[0] ? firstWheelRef : undefined}
        className={`metro-date-picker-wheel metro-date-picker-wheel--${field}`}
        aria-label={dateFieldName(field, locale)}
        items={items}
        value={draft[field]}
        loop={field !== "year"}
        expanded={expandedField === field}
        onExpandedChange={(next) => setExpandedField(next ? field : expandedField === field ? null : expandedField)}
        getLabel={(item) =>
          field === "day"
            ? formatDateField(cellDate(item), "day", locale, {
                day: { day: "numeric", weekday: "long" },
              })
            : formatDateField(cellDate(item), field, locale, field === "month" ? { month: { month: "long" } } : {})
        }
        onValueChange={(item) => setDraft((previous) => withField(clampDate(previous, range), field, item, range))}
        renderItem={(item) => (
          <span className="metro-wheel-cell">
            <span className="metro-wheel-cell-number">{formatNumber(item, locale, field === "year" ? 1 : 2)}</span>
            <span className="metro-wheel-cell-name">
              {field === "month"
                ? formatDateField(cellDate(item), "month", locale, {
                    month: { month: "long" },
                  })
                : field === "day"
                  ? formatWeekday(cellDate(item), locale)
                  : "\u00A0"}
            </span>
          </span>
        )}
      />
    );
  };

  return (
    <div
      {...props}
      id={id}
      className={classes("metro-date-picker", "metro-date-picker--page", className)}
      data-disabled={disabled ? "" : undefined}
    >
      <PickerField
        id={baseId}
        pageId={pickerPageId}
        label={label}
        text={date ? formatDate(date, locale, fields) : ""}
        placeholder={pageTitle ?? strings.chooseDate}
        open={open}
        disabled={disabled}
        required={required}
        invalid={invalid}
        ariaLabel={ariaLabel ?? (label || ariaLabelledBy ? undefined : (pageTitle ?? strings.chooseDate))}
        ariaLabelledBy={ariaLabelledBy}
        ariaDescribedBy={ariaDescribedBy}
        buttonRef={fieldRef}
        onOpen={openPage}
      />
      <PickerPage
        id={pickerPageId}
        open={open}
        title={pageTitle ?? strings.chooseDate}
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
        <div className="metro-picker-wheels">{order.map(wheelFor)}</div>
      </PickerPage>
      {native}
    </div>
  );
}
