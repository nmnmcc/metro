import * as checkbox from "@zag-js/checkbox";
import * as radio from "@zag-js/radio-group";
import * as select from "@zag-js/select";
import * as slider from "@zag-js/slider";
import * as toggle from "@zag-js/switch";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useId, useMemo } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { Button, Icon, MetroPortal, Text, classes, useMetroDirection } from "./foundation.js";

type MachineProps<Props> = Omit<Props, "id" | "dir"> & { id?: string };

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
  const service = useMachine(radio.machine, { ...props, orientation: props.orientation ?? "vertical", id: id ?? fallbackId, dir });
  const api = radio.connect(service, normalizeProps);
  const labelProps = api.getLabelProps();

  return (
    <div {...api.getRootProps()} aria-labelledby={labelProps.id} className="metro-field metro-radio">
      <div {...labelProps} className="metro-field-label">{label}</div>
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
        <span className="metro-switch-state metro-muted" aria-hidden="true">{api.checked ? onLabel : offLabel}</span>
      </span>
    </label>
  );
}

export interface SliderProps extends Omit<MachineProps<slider.Props>, "value" | "defaultValue" | "onValueChange" | "orientation"> {
  label: string;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  formatValue?: (value: number) => string;
  stepLabel?: string;
}

export function Slider({ id, label, value, defaultValue, onValueChange, formatValue = String, stepLabel, ...props }: SliderProps): ReactElement {
  const fallbackId = useId();
  const dir = useMetroDirection();
  const service = useMachine(slider.machine, {
    ...props, id: id ?? fallbackId, dir,
    value: value === undefined ? undefined : [value],
    defaultValue: [defaultValue ?? props.min ?? 0],
    min: props.min ?? 0, max: props.max ?? 100, step: props.step ?? 1,
    largeStep: props.largeStep ?? (props.step ?? 1) * 10,
    origin: props.origin ?? "start", thumbAlignment: props.thumbAlignment ?? "contain",
    minStepsBetweenThumbs: props.minStepsBetweenThumbs ?? 0,
    thumbCollisionBehavior: props.thumbCollisionBehavior ?? "none",
    onValueChange: ({ value: values }) => {
      const next = values[0];
      if (next !== undefined) onValueChange?.(next);
    },
    getAriaValueText: props.getAriaValueText ?? ((details) => formatValue(details.value)),
  });
  const api = slider.connect(service, normalizeProps);
  const thumb = { index: 0 };

  return (
    <div {...api.getRootProps()} className="metro-field metro-slider">
      <div className="metro-slider-row">
        <label {...api.getLabelProps()} className="metro-field-label">{label}</label>
        <output {...api.getValueTextProps()}>{formatValue(api.getThumbValue(0))}</output>
      </div>
      <div {...api.getControlProps()} className="metro-target metro-slider-control">
        <div {...api.getTrackProps()} className="metro-slider-track">
          <div {...api.getRangeProps()} className="metro-slider-range" />
        </div>
        <div {...api.getThumbProps(thumb)} className="metro-target metro-slider-thumb">
          <input {...api.getHiddenInputProps(thumb)} />
        </div>
      </div>
      <div className="metro-slider-row metro-muted">
        <Text roleStyle="supporting">{formatValue(props.min ?? 0)}</Text>
        {stepLabel && <Text roleStyle="supporting">{stepLabel}</Text>}
        <Text roleStyle="supporting">{formatValue(props.max ?? 100)}</Text>
      </div>
    </div>
  );
}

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
    ...props, collection, id: id ?? fallbackId, dir,
    closeOnSelect: props.closeOnSelect ?? !props.multiple, loopFocus: props.loopFocus ?? false,
    composite: props.composite ?? true, positioning: props.positioning ?? {},
  });
  const api = select.connect(service, normalizeProps);

  return (
    <div {...api.getRootProps()} className="metro-field metro-select">
      <label {...api.getLabelProps()} className="metro-field-label">{label}</label>
      <div {...api.getControlProps()}>
        <Button {...api.getTriggerProps()} className="metro-select-trigger">
          <span {...api.getValueTextProps()}>{api.valueAsString || placeholder}</span>
          <Icon name="down" />
        </Button>
      </div>
      <select {...api.getHiddenSelectProps()}>
        <option value="" />
        {options.map((item) => <option key={item.value} value={item.value} disabled={item.disabled}>{item.label}</option>)}
      </select>
      <MetroPortal>
        <div {...api.getPositionerProps()} className="metro-positioner">
          <div {...api.getContentProps()} inert={!api.open} className="metro-overlay metro-popup metro-select-options">
            {options.map((item) => (
              <div {...api.getItemProps({ item })} key={item.value} className="metro-target metro-menu-item">
                <span {...api.getItemTextProps({ item })}>{item.label}</span>
                <span {...api.getItemIndicatorProps({ item })}><Icon name="check" /></span>
              </div>
            ))}
          </div>
        </div>
      </MetroPortal>
    </div>
  );
}

export interface TextFieldProps extends Omit<ComponentPropsWithRef<"input">, "size"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

export function TextField({ label, hint, error, id, className, ...props }: TextFieldProps): ReactElement {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className={classes("metro-field", className)}>
      <label htmlFor={inputId} className="metro-field-label">{label}</label>
      <input {...props} id={inputId} className="metro-target metro-input"
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={classes(props["aria-describedby"], hintId, errorId) || undefined} />
      {hint && <Text id={hintId} roleStyle="supporting" className="metro-muted">{hint}</Text>}
      <span className="metro-field-error" aria-live="polite">
        {error && <span id={errorId}><Icon name="warning" />{error}</span>}
      </span>
    </div>
  );
}
