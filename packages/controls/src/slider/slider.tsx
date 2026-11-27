import { classes, useMetroDirection, useMetroPlatform, useSize } from "@nmnmcc/metro-core";
import { normalizeProps, useMachine } from "@zag-js/react";
import * as slider from "@zag-js/slider";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { tickValues } from "./ticks.js";

/** Where tick marks are drawn: across the track, before it (above / start side), after it, or on both sides. */
export type SliderTicks = "none" | "inline" | "before" | "after" | "both";

export interface SliderProps {
  id?: string;
  /** The slider's name, above it. Without it, pass `aria-label`. */
  label?: ReactNode;
  "aria-label"?: string;
  value?: number;
  defaultValue?: number;
  /** Called continuously while the value changes. */
  onValueChange?: (value: number) => void;
  /** Called when a drag or key press ends. */
  onValueCommit?: (value: number) => void;
  /** Defaults to 0. */
  min?: number;
  /** Defaults to 100. */
  max?: number;
  /** Values snap to multiples of `step` and the arrow keys move by it. Defaults to 1. */
  step?: number;
  /** Page Up / Page Down step. Defaults to 10. */
  largeStep?: number;
  /** Distance between tick marks, in value units. No ticks unless it is set. Marks closer than 20px are dropped. */
  tickInterval?: number;
  /** Where tick marks are drawn. Defaults to `"inline"`. */
  ticks?: SliderTicks;
  orientation?: "horizontal" | "vertical";
  /** Maximum at the start (horizontal) or the bottom (vertical). */
  reversed?: boolean;
  /** Shows the value in a bubble above the thumb while it moves. Defaults to `true` on desktop, `false` on phone. */
  valueTooltip?: boolean;
  /** Formats the value bubble and the spoken value. */
  formatValue?: (value: number) => string;
  disabled?: boolean;
  readOnly?: boolean;
  /** Form field name. */
  name?: string;
  /** Associates the slider with a form elsewhere in the document. */
  form?: string;
  className?: string;
}

/** How long the value bubble stays after a keyboard change (it stays for the whole of a drag). */
const keyboardTooltipMs = 1000;
/** Minimum distance between tick marks, in CSS px. */
const minTickSpacing = 20;

/**
 * Metro slider. Desktop: a thin track filled with the accent color up to a small square thumb, and a value bubble
 * above the thumb while it moves (by drag or keyboard). Phone: a thick track with the accent fill and no visible
 * thumb. Supports steps, a large step, tick marks, vertical and reversed orientations, and native forms.
 */
export function Slider({
  id,
  label,
  "aria-label": ariaLabel,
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
  name,
  form,
  className,
}: SliderProps): ReactElement {
  const fallbackId = useId();
  const dir = useMetroDirection();
  const platform = useMetroPlatform();
  const showTooltips = valueTooltip ?? platform === "desktop";
  const [keyboardTip, setKeyboardTip] = useState(false);
  const tipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(tipTimer.current), []);
  const control = useRef<HTMLDivElement | null>(null);
  const size = useSize(control);

  // The machine puts the minimum at the start (or bottom); a reversed slider mirrors the direction instead.
  const effectiveDir = reversed && orientation === "horizontal" ? (dir === "rtl" ? "ltr" : "rtl") : dir;
  const service = useMachine(slider.machine, {
    id: id ?? fallbackId,
    dir: effectiveDir,
    min,
    max,
    step,
    largeStep,
    orientation,
    origin: reversed && orientation === "vertical" ? "end" : "start",
    thumbAlignment: "contain",
    ...(name !== undefined && { name }),
    ...(form !== undefined && { form }),
    ...(disabled !== undefined && { disabled }),
    ...(readOnly !== undefined && { readOnly }),
    ...(value !== undefined && { value: [value] }),
    defaultValue: [defaultValue ?? min],
    onValueChange: ({ value: values }) => {
      const next = values[0];
      if (next !== undefined) onValueChange?.(next);
    },
    onValueChangeEnd: ({ value: values }) => {
      const next = values[0];
      if (next !== undefined) onValueCommit?.(next);
    },
    getAriaValueText: ({ value: current }) => formatValue(current),
  });
  const api = slider.connect(service, normalizeProps);
  const thumb = { index: 0 };
  const current = api.getThumbValue(0);
  const thumbProps = api.getThumbProps(thumb);
  const length = orientation === "horizontal" ? size.width : size.height;
  const marks =
    ticks === "none" || !tickInterval || tickInterval <= 0
      ? []
      : tickValues(min, max, tickInterval, length > 0 ? minTickSpacing / length : 0);
  const sides = ticks === "both" ? (["before", "after"] as const) : ticks === "none" ? [] : [ticks];
  const showTip = showTooltips && (api.dragging || keyboardTip);
  const labelProps = api.getLabelProps();

  return (
    <div
      {...api.getRootProps()}
      data-platform={platform}
      data-reversed={reversed || undefined}
      className={classes("metro-field", "metro-slider", className)}
    >
      {label && (
        <label {...labelProps} className="metro-field-label">
          {label}
        </label>
      )}
      <div {...api.getControlProps()} ref={control} className="metro-slider-control">
        <div {...api.getTrackProps()} className="metro-slider-track">
          <div {...api.getRangeProps()} className="metro-slider-range" />
        </div>
        {marks.length > 0 &&
          sides.map((side) => (
            <div
              key={side}
              {...api.getMarkerGroupProps()}
              data-side={side}
              className="metro-slider-ticks"
              aria-hidden="true"
            >
              {marks.map((mark) => (
                <span key={mark} {...api.getMarkerProps({ value: mark })} className="metro-slider-tick" />
              ))}
            </div>
          ))}
        <div
          {...thumbProps}
          aria-label={label ? undefined : ariaLabel}
          aria-labelledby={label ? labelProps.id : undefined}
          className="metro-slider-thumb"
          onKeyDown={(event) => {
            if ((event.key === "PageUp" || event.key === "PageDown") && !disabled && !readOnly) {
              // Page keys add the large step to the current value (31 → 41), rather than snapping to its grid.
              event.preventDefault();
              const delta = (event.key === "PageUp" ? 1 : -1) * largeStep;
              const next = Math.min(max, Math.max(min, current + delta));
              if (next !== current) {
                api.setThumbValue(0, next);
                onValueCommit?.(next);
              }
            } else {
              thumbProps.onKeyDown?.(event);
            }
            if (!showTooltips || !event.defaultPrevented) return;
            setKeyboardTip(true);
            clearTimeout(tipTimer.current);
            tipTimer.current = setTimeout(() => setKeyboardTip(false), keyboardTooltipMs);
          }}
          onBlur={(event) => {
            thumbProps.onBlur?.(event);
            clearTimeout(tipTimer.current);
            setKeyboardTip(false);
          }}
        >
          <input {...api.getHiddenInputProps(thumb)} />
        </div>
        {showTip && (
          <output className="metro-slider-tooltip" aria-hidden="true">
            {formatValue(current)}
          </output>
        )}
      </div>
    </div>
  );
}
