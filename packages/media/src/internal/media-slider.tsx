import { classes, useEvent } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useEffect, useRef } from "react";
import type { KeyboardEvent, ReactElement } from "react";

import { clamp } from "./format.js";

export interface MediaSliderProps {
  value: number;
  min?: number;
  max: number;
  /** Arrow-key step. Pointer input is continuous. */
  step: number;
  /** Page Up / Page Down step. The default is ten steps. */
  largeStep?: number;
  /** Accessible name. */
  label: string;
  /** Spoken value (`aria-valuetext`). */
  valueText?: string | undefined;
  /** Fraction (0–1) of the range already downloaded, drawn behind the value. */
  buffered?: number | undefined;
  disabled?: boolean;
  className?: string | undefined;
  /** Called while the value changes (dragging, keys). */
  onValueChange: (value: number) => void;
  /** Runs when the user lets go of the thumb or after a key press. */
  onValueCommit?: (value: number) => void;
  /** Runs when the native pointer gesture starts or ends, even if the value did not change. */
  onScrubChange?: (scrubbing: boolean) => void;
}

/**
 * The thin Metro media slider: a native `<input type="range">` styled as a flat track with an accent fill and a
 * narrow rectangular thumb. Arrow keys move by `step` (the start/end arrows follow the writing direction),
 * Page Up/Down by `largeStep`, Home/End to the ends; pointer dragging is continuous.
 */
export function MediaSlider({
  value,
  min = 0,
  max,
  step,
  largeStep = step * 10,
  label,
  valueText,
  buffered,
  disabled = false,
  className,
  onValueChange,
  onValueCommit,
  onScrubChange,
}: MediaSliderProps): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const pointer = useRef<number | null>(null);
  const span = max - min;
  const fraction = span > 0 ? clamp((value - min) / span, 0, 1) : 0;
  const style: MetroStyle = {
    "--metro-media-slider-value": `${fraction * 100}%`,
    "--metro-media-slider-buffered": `${clamp(buffered ?? 0, fraction, 1) * 100}%`,
  };
  const commit = useEvent((next: number) => onValueCommit?.(next));
  const scrub = useEvent((active: boolean) => onScrubChange?.(active));
  const scrubbable = onScrubChange !== undefined;

  // The native `change` event marks the end of a drag; React's `onChange` fires on every `input`.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const onChange = (): void => commit(Number(input.value));
    input.addEventListener("change", onChange);
    return () => input.removeEventListener("change", onChange);
  }, [commit]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input || disabled || !scrubbable) return;
    const document = input.ownerDocument;
    const view = document.defaultView;
    const finish = (): void => {
      if (pointer.current === null) return;
      pointer.current = null;
      scrub(false);
    };
    const onRelease = (event: PointerEvent): void => {
      if (event.pointerId === pointer.current) finish();
    };
    document.addEventListener("pointerup", onRelease, true);
    document.addEventListener("pointercancel", onRelease, true);
    input.addEventListener("lostpointercapture", onRelease);
    view?.addEventListener("blur", finish);
    return () => {
      document.removeEventListener("pointerup", onRelease, true);
      document.removeEventListener("pointercancel", onRelease, true);
      input.removeEventListener("lostpointercapture", onRelease);
      view?.removeEventListener("blur", finish);
      finish();
    };
  }, [disabled, scrub, scrubbable]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (disabled || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    let next: number | undefined;
    if (event.key === forward || event.key === "ArrowUp") next = value + step;
    else if (event.key === backward || event.key === "ArrowDown") next = value - step;
    else if (event.key === "PageUp") next = value + largeStep;
    else if (event.key === "PageDown") next = value - largeStep;
    else if (event.key === "Home") next = min;
    else if (event.key === "End") next = max;
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    const clamped = clamp(next, min, max);
    onValueChange(clamped);
    onValueCommit?.(clamped);
  };

  return (
    <input
      ref={inputRef}
      type="range"
      className={classes("metro-media-slider", className)}
      min={min}
      max={span > 0 ? max : min + 1}
      step="any"
      value={span > 0 ? clamp(value, min, max) : min}
      disabled={disabled}
      aria-label={label}
      aria-valuetext={valueText}
      style={style}
      onPointerDown={(event) => {
        if (!scrubbable || disabled || event.defaultPrevented || event.button !== 0 || pointer.current !== null) return;
        pointer.current = event.pointerId;
        scrub(true);
      }}
      onChange={(event) => onValueChange(Number(event.currentTarget.value))}
      onKeyDown={onKeyDown}
    />
  );
}
