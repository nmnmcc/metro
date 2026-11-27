import { Icon, classes, useMetroDirection } from "@nmnmcc/metro-core";
import * as checkbox from "@zag-js/checkbox";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useId } from "react";
import type { ReactElement, ReactNode } from "react";

export interface CheckboxProps extends Omit<checkbox.Props, "id" | "dir"> {
  id?: string;
  label: ReactNode;
  className?: string;
}

/** Square checkbox with a 2px border; supports the mixed (indeterminate) state. */
export function Checkbox({ id, label, className, ...props }: CheckboxProps): ReactElement {
  const fallbackId = useId();
  const dir = useMetroDirection();
  const service = useMachine(checkbox.machine, { ...props, value: props.value ?? "on", id: id ?? fallbackId, dir });
  const api = checkbox.connect(service, normalizeProps);
  return (
    <label {...api.getRootProps()} className={classes("metro-target", "metro-choice", className)}>
      <input {...api.getHiddenInputProps()} />
      <span {...api.getControlProps()} className="metro-checkbox-control">
        {api.indeterminate ? <Icon name="mixed" /> : api.checked && <Icon name="check" />}
      </span>
      <span {...api.getLabelProps()} className="metro-choice-label">
        {label}
      </span>
    </label>
  );
}
