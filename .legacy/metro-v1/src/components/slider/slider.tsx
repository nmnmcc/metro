import { normalizeProps, useMachine } from "@zag-js/react";
import * as slider from "@zag-js/slider";
import type { ReactElement } from "react";
import { useId } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import type { MachineProps } from "../../internal/machine.js";
import { Text } from "../text/text.js";

export interface SliderProps
  extends Omit<MachineProps<slider.Props>, "value" | "defaultValue" | "onValueChange" | "orientation"> {
  label: string;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  formatValue?: (value: number) => string;
  stepLabel?: string;
}

export function Slider({
  id,
  label,
  value,
  defaultValue,
  onValueChange,
  formatValue = String,
  stepLabel,
  ...props
}: SliderProps): ReactElement {
  const fallbackId = useId();
  const dir = useMetroDirection();
  const service = useMachine(slider.machine, {
    ...props,
    id: id ?? fallbackId,
    dir,
    value: value === undefined ? undefined : [value],
    defaultValue: [defaultValue ?? props.min ?? 0],
    min: props.min ?? 0,
    max: props.max ?? 100,
    step: props.step ?? 1,
    largeStep: props.largeStep ?? (props.step ?? 1) * 10,
    origin: props.origin ?? "start",
    thumbAlignment: props.thumbAlignment ?? "contain",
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
        <label {...api.getLabelProps()} className="metro-field-label">
          {label}
        </label>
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
