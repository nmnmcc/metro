import { classes, useMetroDirection, useMetroPlatform, useSize } from "@nmnmcc/metro-core";
import { Label } from "@ui-sdk/react/label";
import {
  Slider as SdkSlider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
  createSliderController,
} from "@ui-sdk/react/slider";
import { useEffect, useId, useRef, useState } from "react";
import type { ComponentPropsWithRef, PointerEvent, ReactElement, ReactNode } from "react";

import { tickValues } from "./ticks.js";

/** Where tick marks are drawn: across the track, before it (above / start side), after it, or on both sides. */
export type SliderTicks = "none" | "inline" | "before" | "after" | "both";

export interface SliderProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "dangerouslySetInnerHTML" | "defaultValue" | "dir" | "onChange" | "onSelect" | "role"
> {
  /** The slider's name, above it. Without it, pass `aria-label` or `aria-labelledby`. */
  label?: ReactNode;
  value?: number;
  defaultValue?: number;
  /** Called continuously while the value changes. */
  onValueChange?: (value: number) => void;
  /** Runs when a drag or key press ends. */
  onValueCommit?: (value: number) => void;
  /** The default is 0. */
  min?: number;
  /** The default is 100. */
  max?: number;
  /** Values snap to multiples of `step` and the arrow keys move by it. The default is 1. */
  step?: number;
  /** Page Up / Page Down step. The default is 10. */
  largeStep?: number;
  /** Distance between tick marks, in value units. No ticks unless it is set. Marks closer than 20 px are dropped. */
  tickInterval?: number;
  /** Where tick marks are drawn. The default is `"inline"`. */
  ticks?: SliderTicks;
  orientation?: "horizontal" | "vertical";
  /** Maximum at the start (horizontal) or the bottom (vertical). */
  reversed?: boolean;
  /** Shows the value in a bubble above the thumb while it moves. The default is `true` on desktop, `false` on phone. */
  valueTooltip?: boolean;
  /** Formats the value bubble and the spoken value. */
  formatValue?: (value: number) => string;
  disabled?: boolean;
  readOnly?: boolean;
  /** Marks the slider required. A slider always has a value. */
  required?: boolean;
  /** Form field name. */
  name?: string;
  /** Associates the slider with a form elsewhere in the document. */
  form?: string;
}

/** How long the value bubble stays after a keyboard change (it stays for the whole of a drag). */
const keyboardTooltipMs = 1000;
/** Minimum distance between tick marks, in CSS px. */
const minTickSpacing = 20;

/**
 * Desktop shows a thin track with accent fill up to a small square thumb. Show the value in a bubble above the
 * thumb while it moves with a drag or keys. Phone uses a thick track and accent fill, with the thumb hidden. Both
 * support steps, a large step, tick marks, vertical or reversed direction, and native forms.
 */
export function Slider({
  id,
  label,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  value,
  defaultValue,
  onValueChange,
  onValueCommit,
  min = 0,
  max = 100,
  step = 1,
  largeStep = 10,
  tickInterval,
  ticks = "inline",
  orientation = "horizontal",
  reversed = false,
  valueTooltip,
  formatValue = String,
  disabled,
  readOnly,
  required,
  name,
  form,
  className,
  style,
  ...props
}: SliderProps): ReactElement {
  const fallbackId = useId();
  const dir = useMetroDirection();
  const platform = useMetroPlatform();
  const showTooltips = valueTooltip ?? platform === "desktop";
  const [keyboardTip, setKeyboardTip] = useState(false);
  const tipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(tipTimer.current), []);
  const control = useRef<HTMLDivElement | null>(null);
  const track = useRef<HTMLDivElement | null>(null);
  const size = useSize(control);

  const [controller] = useState(() => createSliderController<number>());
  const flipVertical = reversed && orientation === "vertical";
  const sliderDir = reversed && orientation === "horizontal" ? (dir === "rtl" ? "ltr" : "rtl") : dir;
  const length = orientation === "horizontal" ? size.width : size.height;
  // Wait for the first measurement, so marks closer than the minimum spacing never flash in.
  const marks =
    ticks === "none" || !tickInterval || tickInterval <= 0 || length <= 0
      ? []
      : tickValues(min, max, tickInterval, minTickSpacing / length);
  const sides = ticks === "both" ? (["before", "after"] as const) : ticks === "none" ? [] : [ticks];
  const rootId = id ?? fallbackId;
  const labelId = `${rootId}-label`;
  const hasLabel = typeof label !== "boolean" && (Boolean(label) || label === 0);
  const labelledBy = ariaLabelledBy ?? (hasLabel ? labelId : undefined);

  const endKeyboardTip = (): void => {
    clearTimeout(tipTimer.current);
    setKeyboardTip(false);
  };
  const showKeyboardTip = (): void => {
    if (!showTooltips) return;
    setKeyboardTip(true);
    clearTimeout(tipTimer.current);
    tipTimer.current = setTimeout(endKeyboardTip, keyboardTooltipMs);
  };

  const [reversedDrag, setReversedDrag] = useState(false);
  const reflectedDrag = useRef<{ id: number; initial: number; offset: number } | null>(null);
  const updateReversed = (
    event: PointerEvent<HTMLDivElement>,
    offset: number,
    reason: "track-press" | "drag",
  ): void => {
    const rail = track.current?.getBoundingClientRect();
    if (rail?.height)
      controller.setValue(min + ((event.clientY - rail.top - offset) / rail.height) * (max - min), {
        reason,
        event: event.nativeEvent,
      });
  };
  const endReversed = (event: PointerEvent<HTMLDivElement>): void => {
    const drag = reflectedDrag.current;
    if (drag?.id !== event.pointerId) return;
    reflectedDrag.current = null;
    setReversedDrag(false);
    const current = controller.getValue();
    if (drag.initial !== current) onValueCommit?.(current);
  };

  return (
    <SdkSlider<number>
      {...props}
      id={rootId}
      dir={sliderDir}
      data-platform={platform}
      data-reversed={reversed || undefined}
      data-keyboard-tip={keyboardTip || reversedDrag || undefined}
      className={classes("metro-field", "metro-slider", className)}
      {...(style !== undefined && { style })}
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : ariaLabel}
      controller={controller}
      {...(value !== undefined && { value })}
      defaultValue={defaultValue ?? min}
      min={min}
      max={max}
      step={step}
      largeStep={largeStep}
      orientation={orientation}
      {...(disabled !== undefined && { disabled })}
      {...(readOnly !== undefined && { readOnly })}
      {...(required !== undefined && { required })}
      {...(name !== undefined && { name })}
      {...(form !== undefined && { form })}
      format={formatValue}
      onValueChange={(next, details) => {
        if (details.reason === "step-key") showKeyboardTip();
        onValueChange?.(next);
      }}
      onValueCommit={(next) => onValueCommit?.(next)}
    >
      {hasLabel && (
        <Label htmlFor={rootId} id={labelId} dir={dir} className="metro-field-label">
          {label}
        </Label>
      )}
      <SliderControl
        ref={control}
        className="metro-slider-control"
        onPointerDownCapture={(event) => {
          if (
            !flipVertical ||
            event.button !== 0 ||
            !event.isPrimary ||
            readOnly ||
            Object.hasOwn(event.currentTarget.dataset, "disabled")
          )
            return;
          event.preventDefault();
          event.stopPropagation();
          if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
          const initial = controller.getValue();
          const thumb = event.target instanceof Element ? event.target.closest(".metro-slider-thumb") : null;
          const box = thumb?.getBoundingClientRect();
          const offset = box ? event.clientY - (box.top + box.height / 2) : 0;
          reflectedDrag.current = { id: event.pointerId, initial, offset };
          controller.focus();
          setReversedDrag(true);
          if (!thumb) updateReversed(event, 0, "track-press");
        }}
        onPointerMove={(event) => {
          const drag = reflectedDrag.current;
          if (drag?.id === event.pointerId) updateReversed(event, drag.offset, "drag");
        }}
        onPointerUp={endReversed}
        onPointerCancel={endReversed}
        onLostPointerCapture={endReversed}
      >
        <SliderTrack ref={track} className="metro-slider-track">
          <SliderIndicator className="metro-slider-range" />
          <SliderThumb
            aria-label={labelledBy ? undefined : ariaLabel}
            aria-labelledby={labelledBy}
            aria-describedby={ariaDescribedBy}
            className="metro-slider-thumb"
            onBlur={endKeyboardTip}
          >
            {showTooltips && <SliderValue className="metro-slider-tooltip" aria-hidden="true" />}
          </SliderThumb>
        </SliderTrack>
        {marks.length > 0 &&
          sides.map((side) => (
            <div key={side} data-side={side} className="metro-slider-ticks" aria-hidden="true">
              {marks.map((mark) => {
                const position = `${((mark - min) / (max - min || 1)) * 100}%`;
                return (
                  <span
                    key={mark}
                    className="metro-slider-tick"
                    style={orientation === "vertical" ? { insetBlockEnd: position } : { insetInlineStart: position }}
                  />
                );
              })}
            </div>
          ))}
      </SliderControl>
    </SdkSlider>
  );
}
