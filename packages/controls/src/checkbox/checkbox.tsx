import { Icon, classes } from "@nmnmcc/metro-core";
import { checkbox } from "@ui-sdk/core/checkbox";
import type { CheckedState } from "@ui-sdk/core/checkbox";
import { createParts } from "@ui-sdk/react/primitive";
import { useId } from "react";
import type { ReactElement, ReactNode } from "react";

const parts = createParts(checkbox, { root: "button", input: "input", indicator: "span" });

export interface CheckboxProps {
  id?: string | undefined;
  ids?:
    | {
        root?: string | undefined;
        hiddenInput?: string | undefined;
        control?: string | undefined;
        label?: string | undefined;
      }
    | undefined;
  label: ReactNode;
  className?: string | undefined;
  checked?: CheckedState | undefined;
  defaultChecked?: CheckedState | undefined;
  onCheckedChange?: ((details: { checked: CheckedState }) => void) | undefined;
  disabled?: boolean | undefined;
  invalid?: boolean | undefined;
  readOnly?: boolean | undefined;
  required?: boolean | undefined;
  name?: string | undefined;
  form?: string | undefined;
  value?: string | undefined;
}

/** Square checkbox with a 2 px border and a mixed state. */
export function Checkbox({
  id,
  ids,
  label,
  invalid,
  className,
  onCheckedChange,
  ...props
}: CheckboxProps): ReactElement {
  const fallback = useId();
  const controlId = ids?.control ?? `${id ?? fallback}-control`;
  const labelId = ids?.label ?? `${id ?? fallback}-label`;
  return (
    <label
      id={ids?.root ?? id}
      htmlFor={controlId}
      data-invalid={invalid ? "true" : undefined}
      className={classes("metro-target", "metro-choice", className)}
    >
      <parts.Root
        {...(props.checked !== undefined && { checked: props.checked })}
        {...(props.defaultChecked !== undefined && { defaultChecked: props.defaultChecked })}
        {...(props.disabled !== undefined && { disabled: props.disabled })}
        {...(props.readOnly !== undefined && { readOnly: props.readOnly })}
        {...(props.required !== undefined && { required: props.required })}
        {...(props.name !== undefined && { name: props.name })}
        {...(props.form !== undefined && { form: props.form })}
        {...(props.value !== undefined && { value: props.value })}
        id={controlId}
        aria-labelledby={labelId}
        aria-invalid={invalid ? "true" : undefined}
        className="metro-checkbox-control"
        onCheckedChange={(checked) => onCheckedChange?.({ checked })}
        render={({ children, ...control }) => (
          <>
            <button {...control}>{children}</button>
            <parts.Input {...(ids?.hiddenInput !== undefined && { id: ids.hiddenInput })} />
          </>
        )}
      >
        <parts.Indicator aria-hidden="true">
          {({ indeterminate }) => <Icon name={indeterminate ? "mixed" : "check"} />}
        </parts.Indicator>
      </parts.Root>
      <span id={labelId} className="metro-choice-label">
        {label}
      </span>
    </label>
  );
}
