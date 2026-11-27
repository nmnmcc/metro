import { Icon, classes, useMetroPlatform } from "@nmnmcc/metro-core";
import { createContext, useContext, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, Context, ReactElement, ReactNode } from "react";
import { present } from "../field/field.js";
import { useForwardedRef } from "../field/use-ref-callback.js";

interface RadioGroupState {
  name: string;
  value: string | null;
  controlled: boolean;
  disabled: boolean;
  required: boolean;
  invalid: boolean;
  form: string | undefined;
  errorId: string | undefined;
  onValueChange: ((value: string) => void) | undefined;
}

const RadioGroupContext: Context<RadioGroupState | null> = createContext<RadioGroupState | null>(null);

export interface RadioGroupProps extends Omit<
  ComponentPropsWithRef<"fieldset">,
  "onChange" | "defaultValue" | "children" | "disabled" | "form"
> {
  /** The group's label (METRO.md §6.1), shown above the options. */
  label: ReactNode;
  /** Form field name shared by the radios. Defaults to a generated name. */
  name?: string;
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string) => void;
  /** Lay the options out in a column (default) or a row. */
  orientation?: "vertical" | "horizontal";
  disabled?: boolean;
  /** One option must be selected before the form submits. */
  required?: boolean;
  /** Inline error that says how to fix the choice (METRO.md §6.2). */
  error?: ReactNode;
  /** Associates the radios with a form elsewhere in the document. */
  form?: string;
  children: ReactNode;
}

/**
 * A labelled set of mutually exclusive `Radio` options. Native radio buttons in a `fieldset`: one Tab stop for the
 * group, the arrow keys move the selection, and `name`, `required`, form reset and form actions work as usual.
 */
export function RadioGroup({
  label,
  name,
  value,
  defaultValue = null,
  onValueChange,
  orientation = "vertical",
  disabled = false,
  required = false,
  error,
  form,
  className,
  children,
  id,
  ...props
}: RadioGroupProps): ReactElement {
  const fallbackId = useId();
  const groupId = id ?? fallbackId;
  const platform = useMetroPlatform();
  const fieldError = present(error);
  const errorId = fieldError === undefined ? undefined : `${groupId}-error`;
  const controlled = value !== undefined;
  const [initialValue] = useState(defaultValue);
  const checkedValue = controlled ? value : initialValue;
  const state = useMemo<RadioGroupState>(
    () => ({
      name: name ?? groupId,
      value: checkedValue,
      controlled,
      disabled,
      required,
      invalid: errorId !== undefined,
      form,
      errorId,
      onValueChange,
    }),
    [name, groupId, checkedValue, controlled, disabled, required, form, errorId, onValueChange],
  );
  return (
    <fieldset
      {...props}
      id={groupId}
      disabled={disabled}
      form={form}
      data-platform={platform}
      data-orientation={orientation}
      className={classes("metro-field", "metro-radio-group", className)}
    >
      <legend className="metro-field-label">{label}</legend>
      <div className="metro-radio-group-items">
        <RadioGroupContext value={state}>{children}</RadioGroupContext>
      </div>
      <span className="metro-field-error" aria-live="polite">
        {errorId && (
          <span id={errorId} className="metro-field-error-text">
            <Icon name="warning" />
            <span>{fieldError}</span>
          </span>
        )}
      </span>
    </fieldset>
  );
}

export interface RadioProps extends Omit<
  ComponentPropsWithRef<"input">,
  "type" | "name" | "checked" | "defaultChecked" | "children"
> {
  value: string;
  children: ReactNode;
}

/** Metro radio button: a round outline that shows a solid inner dot when selected. Use inside `RadioGroup`. */
export function Radio({
  value,
  children,
  disabled,
  className,
  onChange,
  onInput,
  ref,
  ...props
}: RadioProps): ReactElement {
  const group = useContext(RadioGroupContext);
  const input = useRef<HTMLInputElement | null>(null);
  const attach = useForwardedRef(ref, input);
  const checked = group?.controlled ? group.value === value : undefined;
  useLayoutEffect(() => {
    if (input.current && checked !== undefined) input.current.defaultChecked = checked;
  }, [checked]);
  if (!group) throw new Error("Radio must be rendered inside a RadioGroup.");
  const isDisabled = group.disabled || disabled === true;
  return (
    <label
      className={classes("metro-target", "metro-choice", "metro-radio", className)}
      data-disabled={isDisabled ? true : undefined}
      data-invalid={group.invalid ? true : undefined}
    >
      <input
        {...props}
        ref={attach}
        type="radio"
        name={group.name}
        value={value}
        form={props.form ?? group.form}
        required={group.required || props.required}
        disabled={isDisabled}
        aria-describedby={classes(props["aria-describedby"], group.errorId) || undefined}
        {...(checked === undefined ? { defaultChecked: group.value === value } : { checked })}
        onChange={(event) => {
          onChange?.(event);
          if (group.controlled && event.currentTarget.checked) group.onValueChange?.(value);
        }}
        onInput={(event) => {
          onInput?.(event);
          // React's change tracker misses the first repeat selection after a native form reset.
          if (!group.controlled && event.currentTarget.checked) group.onValueChange?.(value);
        }}
        className="metro-radio-input"
      />
      <span className="metro-choice-label">{children}</span>
    </label>
  );
}
