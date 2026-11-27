import * as checkbox from "@zag-js/checkbox";
import { normalizeProps, useMachine } from "@zag-js/react";
import type { ReactElement, ReactNode } from "react";
import { useId } from "react";
import { classes } from "../../internal/classes.js";
import { useMetroDirection } from "../../internal/environment.js";
import type { MachineProps } from "../../internal/machine.js";
import { Icon } from "../icon/icon.js";

export interface CheckboxProps extends MachineProps<checkbox.Props> {
  label: ReactNode;
  className?: string;
}

export function Checkbox({ id, label, className, ...props }: CheckboxProps): ReactElement {
  const fallbackId = useId();
  const dir = useMetroDirection();
  const service = useMachine(checkbox.machine, { ...props, value: props.value ?? "on", id: id ?? fallbackId, dir });
  const api = checkbox.connect(service, normalizeProps);

  return (
    <label {...api.getRootProps()} className={classes("metro-target", "metro-choice", className)}>
      <input {...api.getHiddenInputProps()} />
      <span {...api.getControlProps()} className="metro-choice-control">
        {api.indeterminate ? <Icon name="mixed" /> : api.checked && <Icon name="check" />}
      </span>
      <span {...api.getLabelProps()}>{label}</span>
    </label>
  );
}
