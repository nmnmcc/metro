import { Icon, classes, useMetroPlatform } from "@nmnmcc/metro-core";
import type { IconName, MetroStyle } from "@nmnmcc/metro-core";
import { useLayoutEffect, useRef, useState } from "react";
import type {
  ChangeEvent,
  ChangeEventHandler,
  ComponentPropsWithoutRef,
  ComponentPropsWithRef,
  ReactElement,
  ReactNode,
  Ref,
} from "react";

import { FieldFrame, present, useFieldIds } from "../field/field.js";
import type { FieldProps } from "../field/field.js";
import { useConstraintError, useFormReset } from "../field/form.js";
import { setNativeValue } from "../field/native-value.js";
import { useForwardedRef } from "../field/use-ref-callback.js";

/** A length counter ("12/140") below the field at the inline end. */
export interface TextFieldCounter {
  /**
   * The limit the counter shows. Unlike `maxLength` it does not stop typing; text past it is marked as over the
   * limit and the field reports itself invalid. The default is `maxLength`.
   */
  limit?: number;
  /** Show the counter from this length, or whenever the text is over the limit. The default is 0 (always). */
  threshold?: number;
  /** Spoken form of the counter. The default is "12 of 140 characters". */
  label?: (length: number, limit: number) => string;
}

/** An icon button inside the field at its inline end (for example "send" or "search"). */
export interface TextFieldAction {
  icon: IconName;
  /** Accessible name. */
  label: string;
  onClick: () => void;
  /** Hide the button while the field is empty. */
  hideWhenEmpty?: boolean;
}

export interface TextFieldProps
  extends FieldProps, Omit<ComponentPropsWithRef<"input">, "type" | "size" | "onChange" | "ref" | "children"> {
  ref?: Ref<HTMLInputElement | HTMLTextAreaElement>;
  /** Kind of text: picks the on-screen keyboard layout and native validation. Ignored when `multiline` is set. */
  type?: "text" | "email" | "url" | "tel" | "search" | "number";
  /** A multi-line field (Enter adds a line) that grows with its text. */
  multiline?: boolean;
  /** The fewest lines shown by a multi-line field. */
  rows?: number;
  /**
   * Desktop: shows the clear button (×) at the inline end while focus is inside a single-line field with text.
   * `true` by default.
   */
  clearButton?: boolean;
  /** Name that assistive technology reads for the clear button. */
  clearButtonLabel?: string;
  /** Shows a length counter ("12/140") below the field. `true` counts against `maxLength`. */
  counter?: boolean | TextFieldCounter;
  /** An icon button inside the field at its inline end. */
  action?: TextFieldAction;
  onChange?: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  /** Runs with the new text whenever it changes (typing, paste, clear button). */
  onValueChange?: (value: string) => void;
  /** Extra content inside the field at its inline end, after the built-in buttons. */
  endContent?: ReactNode;
  /** Class name for the outer field. `className` applies to the input element. */
  fieldClassName?: string;
}

/**
 * This field has a label above it, a placeholder, and a 2 px border (3 px on phones). Errors appear next to the
 * field, including browser messages for `required`, `type`, and `pattern`. On desktop, an end-edge clear button
 * (×) appears while a one-line field with text has focus. It clears the text and keeps focus. On phones the hint
 * hides on focus. The field can grow to fit more lines and show a count such as "12/140" or an icon button inside
 * the field. Native inputs keep names, validation, reset, and form actions working.
 */
export function TextField({
  id,
  label,
  description,
  error,
  multiline = false,
  rows = 3,
  type = "text",
  clearButton = true,
  clearButtonLabel = "Clear text",
  counter,
  action,
  value,
  defaultValue,
  onChange,
  onValueChange,
  disabled,
  readOnly,
  maxLength,
  endContent,
  className,
  fieldClassName,
  ref,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: TextFieldProps): ReactElement {
  const platform = useMetroPlatform();
  const element = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const attach = useForwardedRef(ref, element);
  const [innerLength, setInnerLength] = useState(String(defaultValue ?? "").length);
  const length = value === undefined ? innerLength : String(value).length;

  const counterOptions = counter === true ? {} : counter === false ? undefined : counter;
  const limit = counterOptions?.limit ?? maxLength;
  const over = counterOptions !== undefined && limit !== undefined && length > limit;
  const showCounter =
    counterOptions !== undefined && limit !== undefined && (over || length >= (counterOptions.threshold ?? 0));
  const counterLabel = counterOptions?.label ?? ((count, max) => `${count} of ${max} characters`);

  // Set the soft limit before checking the constraint message. Preserve custom validity supplied by the caller.
  const counterError = over ? counterLabel(length, limit) : "";
  useLayoutEffect(() => {
    const input = element.current;
    if (!input || !counterError || !input.willValidate || input.validity.customError) return;
    input.setCustomValidity(counterError);
    return () => {
      // Browsers hide the validation message when the control becomes disabled or read-only.
      if (!input.willValidate || input.validationMessage === counterError) input.setCustomValidity("");
    };
  });
  const constraintError = useConstraintError(element, multiline);
  // The visible and described counter already explains this error.
  const shownError = present(error) ?? present(constraintError === counterError ? "" : constraintError);
  const fieldDescription = showCounter ? (
    <>
      {description}
      <span className="metro-text-field-counter" data-over={over ? true : undefined}>
        <span aria-hidden="true">
          {length}/{limit}
        </span>
        <span className="metro-visually-hidden">{counterLabel(length, limit)}</span>
      </span>
    </>
  ) : (
    description
  );
  const ids = useFieldIds(id, { label, description: fieldDescription, error: shownError }, describedBy);

  // Without `field-sizing`, a multi-line field is fitted to its text after every render.
  useLayoutEffect(() => {
    const textarea = element.current;
    if (multiline && !fieldSizing && textarea instanceof HTMLTextAreaElement) fitToContent(textarea);
  });
  useLayoutEffect(() => {
    const textarea = element.current;
    if (!multiline || fieldSizing || !(textarea instanceof HTMLTextAreaElement)) return;
    let inlineSize: number | undefined;
    const observer = new ResizeObserver(([entry]) => {
      const size = entry?.contentBoxSize[0]?.inlineSize;
      if (size === undefined || size === inlineSize) return;
      inlineSize = size;
      fitToContent(textarea);
    });
    observer.observe(textarea);
    return () => observer.disconnect();
  }, [multiline]);
  useFormReset(element, (field) => {
    const resetValue = field.value;
    // Native reset bypasses React's value setter, which can hide the next input if it restores the old value.
    field.value = resetValue;
    if (!fieldSizing && field instanceof HTMLTextAreaElement) fitToContent(field);
    setInnerLength(resetValue.length);
  });

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
    if (!fieldSizing && event.target instanceof HTMLTextAreaElement) fitToContent(event.target);
    setInnerLength(event.target.value.length);
    onChange?.(event);
    onValueChange?.(event.target.value);
  };

  const showClear = clearButton && platform === "desktop" && !multiline && length > 0 && !readOnly && !disabled;
  const showAction = action !== undefined && !(action.hideWhenEmpty && length === 0);
  const invalid = shownError !== undefined || over ? true : ariaInvalid;
  const multilineRows: MetroStyle | undefined = multiline
    ? { "--metro-text-field-rows": rows > 0 ? Math.floor(rows) : 3 }
    : undefined;

  const shared = {
    ...props,
    id: ids.control,
    value,
    defaultValue,
    disabled,
    readOnly,
    maxLength,
    "aria-invalid": invalid,
    "aria-describedby": ids.describedBy,
    onChange: handleChange,
    className: classes("metro-text-field-input", className),
    ref: attach,
  };

  return (
    <FieldFrame
      ids={ids}
      label={label}
      description={fieldDescription}
      error={shownError}
      disabled={disabled}
      className={classes("metro-text-field", multiline && "metro-text-field--multiline", fieldClassName)}
    >
      <div
        className="metro-text-field-frame"
        data-invalid={invalid && invalid !== "false" ? true : undefined}
        style={multilineRows}
      >
        {multiline ? (
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same text-entry attributes, typed for <input>
          <textarea {...(shared as ComponentPropsWithoutRef<"textarea">)} ref={attach} rows={rows} />
        ) : (
          <input {...shared} type={type} />
        )}
        {showClear && (
          <button
            type="button"
            aria-label={clearButtonLabel}
            aria-controls={ids.control}
            className="metro-text-field-button metro-text-field-clear"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              const input = element.current;
              if (!input) return;
              setNativeValue(input, "");
              input.focus();
            }}
          >
            <Icon name="close" />
          </button>
        )}
        {showAction && (
          <button
            type="button"
            aria-label={action.label}
            disabled={disabled}
            className="metro-text-field-button metro-text-field-action"
            onPointerDown={(event) => event.preventDefault()}
            onClick={action.onClick}
          >
            <Icon name={action.icon} />
          </button>
        )}
        {endContent}
      </div>
    </FieldFrame>
  );
}

/** Whether the browser sizes text areas to their content itself (CSS `field-sizing: content`). */
const fieldSizing = typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");

/** Alternative for browsers without `field-sizing`: sets a text area's height to its content. */
function fitToContent(textarea: HTMLTextAreaElement): void {
  textarea.style.blockSize = "auto";
  textarea.style.blockSize = `${textarea.scrollHeight}px`;
}
