import * as radio from "@zag-js/radio-group";
import { normalizeProps, useMachine } from "@zag-js/react";
import type { ReactElement, ReactNode } from "react";
import { useId } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import type { MachineProps } from "../../internal/machine.js";

export interface RadioOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps extends MachineProps<radio.Props> {
  label: ReactNode;
  options: readonly RadioOption[];
}

export function RadioGroup({ id, label, options, ...props }: RadioGroupProps): ReactElement {
  const fallbackId = useId();
  const dir = useMetroDirection();
  const service = useMachine(radio.machine, {
    ...props,
    orientation: props.orientation ?? "vertical",
    id: id ?? fallbackId,
    dir,
  });
  const api = radio.connect(service, normalizeProps);
  const labelProps = api.getLabelProps();

  return (
    <div {...api.getRootProps()} aria-labelledby={labelProps.id} className="metro-field metro-radio">
      <div {...labelProps} className="metro-field-label">
        {label}
      </div>
      <div className="metro-choice-list" data-orientation={props.orientation ?? "vertical"}>
        {options.map(({ label: optionLabel, ...item }) => (
          <label {...api.getItemProps(item)} key={item.value} className="metro-target metro-choice">
            <input {...api.getItemHiddenInputProps(item)} />
            <span {...api.getItemControlProps(item)} className="metro-choice-control metro-radio-control" />
            <span {...api.getItemTextProps(item)}>{optionLabel}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
