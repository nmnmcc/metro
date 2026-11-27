import { normalizeProps, useMachine } from "@zag-js/react";
import * as toggle from "@zag-js/switch";
import type { ReactElement, ReactNode } from "react";
import { useId } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import type { MachineProps } from "../../internal/machine.js";

export interface SwitchProps extends Omit<MachineProps<toggle.Props>, "label"> {
  label: ReactNode;
  onLabel: string;
  offLabel: string;
}

export function Switch({ id, label, onLabel, offLabel, ...props }: SwitchProps): ReactElement {
  const fallbackId = useId();
  const dir = useMetroDirection();
  const service = useMachine(toggle.machine, { ...props, value: props.value ?? "on", id: id ?? fallbackId, dir });
  const api = toggle.connect(service, normalizeProps);

  return (
    <label {...api.getRootProps()} className="metro-target metro-choice metro-switch">
      <input {...api.getHiddenInputProps()} role="switch" />
      <span {...api.getControlProps()} className="metro-switch-track">
        <span {...api.getThumbProps()} className="metro-switch-thumb" />
      </span>
      <span>
        <span {...api.getLabelProps()}>{label}</span>
        <span className="metro-switch-state metro-muted" aria-hidden="true">
          {api.checked ? onLabel : offLabel}
        </span>
      </span>
    </label>
  );
}
