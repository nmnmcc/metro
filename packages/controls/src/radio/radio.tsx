import { Icon, classes, useControllableState, useMetroPlatform } from "@nmnmcc/metro-core";
import { createContext, useContext, useId, useMemo, useState } from "react";
import type { ComponentPropsWithRef, Context, ReactElement, ReactNode } from "react";

interface RadioGroupState {
  name: string;
  value: string | null;
  controlled: boolean;
  disabled: boolean;
  required: boolean;
  invalid: boolean;
  form: string | undefined;
  errorId: string | undefined;
  select: (value: string) => void;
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
  const errorId = error ? `${groupId}-error` : undefined;
  const controlled = value !== undefined;
  const [selected, setSelected] = useControllableState<string | null>({
    value,
    defaultValue,
    onChange: (next) => {
      if (next !== null) onValueChange?.(next);
    },
  });
  const invalid = error !== undefined && error !== null && error !== false;
  const state = useMemo<RadioGroupState>(
    () => ({
      name: name ?? groupId,
      value: selected,
      controlled,
      disabled,
      required,
      invalid,
      form,
      errorId,
      select: setSelected,
    }),
    [name, groupId, selected, controlled, disabled, required, invalid, form, errorId, setSelected],
  );
  return (
    <fieldset
      {...props}
      id={groupId}
      disabled={disabled}
      data-platform={platform}
      data-orientation={orientation}
      className={classes("metro-field", "metro-radio-group", className)}
    >
      <legend className="metro-field-label">{label}</legend>
      <div className="metro-radio-group-items">
        <RadioGroupContext value={state}>{children}</RadioGroupContext>
      </div>
      <span className="metro-field-error" aria-live="polite">
        {error && (
          <span id={errorId} className="metro-field-error-text">
            <Icon name="warning" />
            <span>{error}</span>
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
export function Radio({ value, children, disabled, className, onChange, ...props }: RadioProps): ReactElement {
  const group = useContext(RadioGroupContext);
  if (!group) throw new Error("Radio must be rendered inside a RadioGroup.");
  // Uncontrolled groups keep the native checked state (so form reset works); the first render sets the default.
  const [initial] = useState(group.value === value);
  const isDisabled = group.disabled || disabled === true;
  return (
    <label
      className={classes("metro-target", "metro-choice", "metro-radio", className)}
      data-disabled={isDisabled ? true : undefined}
      data-invalid={group.invalid ? true : undefined}
    >
      <input
        {...props}
        type="radio"
        name={group.name}
        value={value}
        form={group.form}
        required={group.required}
        disabled={isDisabled}
        aria-describedby={group.errorId}
        {...(group.controlled ? { checked: group.value === value } : { defaultChecked: initial })}
        onChange={(event) => {
          onChange?.(event);
          if (event.target.checked) group.select(value);
        }}
        className="metro-radio-input"
      />
      <span className="metro-choice-label">{children}</span>
    </label>
  );
}
