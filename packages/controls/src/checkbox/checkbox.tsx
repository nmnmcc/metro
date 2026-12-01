import { Icon, classes } from "@nmnmcc/metro-core";
import { checkbox } from "@ui-sdk/core/checkbox";
import type { CheckedState } from "@ui-sdk/core/checkbox";
import { createParts } from "@ui-sdk/react/primitive";
import { useId } from "react";
import type { ReactElement, ReactNode, Ref } from "react";

const parts = createParts(checkbox, { root: "button", input: "input", indicator: "span" });

export interface CheckboxProps {
  /** The checkbox button. */
  ref?: Ref<HTMLButtonElement> | undefined;
  /** Id of the outer label. The checkbox gets `<id>-control` and its text gets `<id>-label`. */
  id?: string | undefined;
  /** Exact ids for each part, when a form or test needs them. */
  ids?:
    | {
        root?: string | undefined;
        hiddenInput?: string | undefined;
        control?: string | undefined;
        label?: string | undefined;
      }
    | undefined;
  /** The option's text, beside the box. A click on it toggles the checkbox. */
  label: ReactNode;
  /** Class name for the outer label. */
  className?: string | undefined;
  /** `true`, `false`, or `"indeterminate"` for a parent whose items are only partly selected. */
  checked?: CheckedState | undefined;
  defaultChecked?: CheckedState | undefined;
  /** Runs with the new state when the user changes it, or when a form reset restores it. */
  onCheckedChange?: ((checked: CheckedState) => void) | undefined;
  disabled?: boolean | undefined;
  /** Marks the checkbox as invalid with the error color. Say how to fix it in nearby text. */
  invalid?: boolean | undefined;
  /** The checkbox can take focus but does not change. */
  readOnly?: boolean | undefined;
  /** The box must be checked before the form submits. */
  required?: boolean | undefined;
  /** Form field name. A checked box sends `value`, or "on". */
  name?: string | undefined;
  /** Associates the checkbox with a form elsewhere in the document. */
  form?: string | undefined;
  value?: string | undefined;
}

/**
 * Metro checkbox: a square box with a 2 px border on the input surface and its label beside it. Checked shows a
 * check mark and mixed shows the mixed mark. The box inverts while pressed. A hidden native input joins the form, so `name`,
 * `required`, reset, and form actions work.
 */
export function Checkbox({
  ref,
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
        {...(ref !== undefined && { ref })}
        id={controlId}
        aria-labelledby={labelId}
        aria-invalid={invalid ? "true" : undefined}
        className="metro-checkbox-control"
        onCheckedChange={(checked) => onCheckedChange?.(checked)}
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
