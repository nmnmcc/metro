import { normalizeProps, useMachine } from "@zag-js/react";
import * as select from "@zag-js/select";
import type { ReactElement, ReactNode } from "react";
import { useId, useMemo } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import type { MachineProps } from "../../internal/machine.js";
import { MetroPortal } from "../../internal/portal.js";
import { Button } from "../button/button.js";
import { Icon } from "../icon/icon.js";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<MachineProps<select.Props<SelectOption>>, "collection"> {
  label: ReactNode;
  options: readonly SelectOption[];
  placeholder: string;
}

export function Select({ id, label, options, placeholder, ...props }: SelectProps): ReactElement {
  const fallbackId = useId();
  const dir = useMetroDirection();
  const collection = useMemo(() => select.collection<SelectOption>({ items: [...options] }), [options]);
  const service = useMachine(select.machine, {
    ...props,
    collection,
    id: id ?? fallbackId,
    dir,
    closeOnSelect: props.closeOnSelect ?? !props.multiple,
    loopFocus: props.loopFocus ?? false,
    composite: props.composite ?? true,
    positioning: props.positioning ?? {},
  });
  const api = select.connect(service, normalizeProps);

  return (
    <div {...api.getRootProps()} className="metro-field metro-select">
      <label {...api.getLabelProps()} className="metro-field-label">
        {label}
      </label>
      <div {...api.getControlProps()}>
        <Button {...api.getTriggerProps()} className="metro-select-trigger">
          <span {...api.getValueTextProps()}>{api.valueAsString || placeholder}</span>
          <Icon name="down" />
        </Button>
      </div>
      <select {...api.getHiddenSelectProps()}>
        <option value="" />
        {options.map((item) => (
          <option key={item.value} value={item.value} disabled={item.disabled}>
            {item.label}
          </option>
        ))}
      </select>
      <MetroPortal>
        <div {...api.getPositionerProps()} className="metro-positioner">
          <div {...api.getContentProps()} inert={!api.open} className="metro-overlay metro-popup metro-select-options">
            {options.map((item) => (
              <div {...api.getItemProps({ item })} key={item.value} className="metro-target metro-menu-item">
                <span {...api.getItemTextProps({ item })}>{item.label}</span>
                <span {...api.getItemIndicatorProps({ item })}>
                  <Icon name="check" />
                </span>
              </div>
            ))}
          </div>
        </div>
      </MetroPortal>
    </div>
  );
}
