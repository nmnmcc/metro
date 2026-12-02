import { Icon, classes, useControllableState, useEvent } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { bindDrag, isRTL } from "@ui-sdk/core";
import { useEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, ReactElement } from "react";

import { useFormReset } from "../field/form.js";
import { clampRating, ratingFromPoint, starFill } from "./rating-logic.js";

interface RatingPreview {
  value: number;
  source: "keyboard" | "pointer";
}

/** Default spoken description of the average rating. */
function averageLabel(average: number): string {
  return `Average rating ${average}`;
}

export interface RatingProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "role" | "onChange" | "defaultValue"
> {
  /** Number of stars. The default is 5. */
  max?: number;
  /** The user's own rating, 0 for none. */
  value?: number;
  defaultValue?: number;
  /** The user committed a rating (0 when cleared). */
  onValueChange?: (value: number) => void;
  /** The tentative rating while the user points, drags or uses the arrow keys. */
  onPreview?: (value: number) => void;
  /** The user left without committing (Esc, or the pointer left the stars). */
  onCancel?: () => void;
  /** Show other users’ average in its own color with a partial fill until this user rates. */
  average?: number;
  /** The user can clear their rating: drag before the first star, arrow down to 0, Home, or the 0 key. */
  clearable?: boolean;
  /** Shows the rating without interaction. */
  disabled?: boolean;
  /** Shows the rating; it can take focus to be read but not change. */
  readOnly?: boolean;
  /** Label of each rating for the tool tip and assistive technology; 0 is "clear". The default is "1"…"max". */
  getLabel?: (value: number) => string;
  /** Spoken description of the average rating. The default is "Average rating 3.5". */
  getAverageLabel?: (average: number) => string;
  /** Form field name: the committed rating is submitted under it. */
  name?: string;
  /** Associates the rating with a form elsewhere in the document. */
  form?: string;
}

/**
 * Show the user’s rating as a row of stars. Until they rate, show the average with a partial fill in its own
 * color. Hover, drag, or use the keyboard to preview a rating with a tooltip. Release to save a drag. Enter or Tab
 * saves a keyboard preview and Esc cancels it. Assistive technology sees a slider. With `name`, the form sends the
 * saved rating.
 */
export function Rating({
  max: maxProp = 5,
  value,
  defaultValue = 0,
  onValueChange,
  onPreview,
  onCancel,
  average: averageProp = 0,
  clearable = true,
  disabled = false,
  readOnly = false,
  getLabel,
  getAverageLabel = averageLabel,
  name,
  form,
  className,
  tabIndex,
  onKeyDown,
  onBlur,
  onPointerDown,
  onPointerMove,
  onPointerLeave,
  ...props
}: RatingProps): ReactElement {
  const max = Number.isFinite(maxProp) && maxProp >= 1 ? Math.floor(maxProp) : 5;
  const min = clearable ? 0 : 1;
  const [stored, setCommitted] = useControllableState({
    value: value === undefined ? undefined : clampRating(value, 0, max),
    defaultValue: clampRating(defaultValue, 0, max),
    onChange: onValueChange,
  });
  const [pending, setPending] = useState<RatingPreview | null>(null);
  const currentPreview = useRef<RatingPreview | null>(null);
  const stars = useRef<HTMLDivElement | null>(null);
  const hidden = useRef<HTMLInputElement | null>(null);
  const dragCleanup = useRef<(() => void) | null>(null);
  const interactive = !disabled && !readOnly;
  const committed = clampRating(stored, 0, max);
  const tentative = interactive && pending ? clampRating(pending.value, min, max) : null;
  const average = averageProp > 0 ? Math.min(max, averageProp) : 0;

  const emptyLabel = clearable ? "Clear your rating" : "No rating";
  const label = (rating: number): string => getLabel?.(rating) ?? (rating === 0 ? emptyLabel : String(rating));

  const stopDrag = useEvent(() => {
    dragCleanup.current?.();
    dragCleanup.current = null;
  });
  useEffect(() => stopDrag, [stopDrag]);

  const updatePreview = (next: RatingPreview | null): void => {
    // Pointer movement and dismissal can run before React renders the new preview.
    currentPreview.current = next;
    setPending(next);
  };
  const preview = useEvent((rating: number, source: RatingPreview["source"]) => {
    if (!interactive) return;
    updatePreview({ value: rating, source });
    onPreview?.(rating);
  });
  const commit = useEvent((rating: number) => {
    stopDrag();
    updatePreview(null);
    if (interactive) setCommitted(rating);
  });
  const cancel = useEvent(() => {
    stopDrag();
    if (!currentPreview.current) return;
    updatePreview(null);
    onCancel?.();
  });
  useEffect(() => {
    if (!interactive) cancel();
  }, [interactive, cancel]);
  useFormReset(hidden, () => {
    cancel();
    setCommitted(clampRating(defaultValue, 0, max));
  });

  const shown = tentative ?? committed;
  const mode = tentative === null ? (committed > 0 ? "user" : average > 0 ? "average" : "empty") : "tentative";
  const valueNow = tentative ?? (committed > 0 ? committed : average);
  const valueText = mode === "average" ? getAverageLabel(average) : label(shown);

  const fromPoint = useEvent((x: number): number => {
    const row = stars.current;
    if (!row) return shown;
    const box = row.getBoundingClientRect();
    return ratingFromPoint(x, box.left, box.width, max, isRTL(row), min);
  });

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    onKeyDown?.(event);
    if (event.defaultPrevented || !interactive) return;
    const active = currentPreview.current;
    const keyboardValue = active?.source === "keyboard" ? clampRating(active.value, min, max) : null;
    const current = keyboardValue ?? committed;
    const rtl = isRTL(event.currentTarget);
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    let next: number | null = null;
    if (event.key === forward || event.key === "ArrowUp") next = Math.min(max, current + 1);
    else if (event.key === backward || event.key === "ArrowDown") next = Math.max(min, current - 1);
    else if (event.key === "Home") next = min;
    else if (event.key === "End") next = max;
    else if (/^[0-9]$/u.test(event.key)) next = Math.max(min, Math.min(max, Number(event.key)));
    else if (event.key === "Enter") {
      if (keyboardValue !== null) {
        event.preventDefault();
        commit(keyboardValue);
      }
      return;
    } else if (event.key === "Escape") {
      if (active) {
        event.preventDefault();
        cancel();
      }
      return;
    } else if (event.key === "Tab") {
      if (keyboardValue !== null) commit(keyboardValue);
      return;
    }
    if (next === null) return;
    event.preventDefault();
    stopDrag();
    preview(next, "keyboard");
  };

  return (
    // The form value stays committed while the slider exposes the current preview to assistive technology.
    <div
      {...props}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The slider shows a preview while the form keeps the saved value.
      role="slider"
      tabIndex={disabled ? -1 : (tabIndex ?? 0)}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.max(min, valueNow)}
      aria-valuetext={valueText}
      aria-disabled={disabled || undefined}
      aria-readonly={readOnly || undefined}
      data-mode={mode}
      data-disabled={disabled || undefined}
      className={classes("metro-target", "metro-rating", className)}
      onKeyDown={keyDown}
      onBlur={(event) => {
        onBlur?.(event);
        cancel();
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (event.defaultPrevented || !interactive || event.button !== 0 || !event.isPrimary) return;
        const target = event.currentTarget;
        stopDrag();
        target.focus({ preventScroll: true });
        preview(fromPoint(event.clientX), "pointer");
        dragCleanup.current = bindDrag(target, event.nativeEvent, {
          onMove({ x }) {
            preview(fromPoint(x), "pointer");
          },
          onEnd(up, canceled) {
            dragCleanup.current = null;
            if (canceled) cancel();
            else commit(fromPoint(up.clientX));
          },
        });
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (
          event.defaultPrevented ||
          !interactive ||
          dragCleanup.current ||
          currentPreview.current?.source === "keyboard"
        )
          return;
        if (event.pointerType === "mouse" && event.buttons === 0) preview(fromPoint(event.clientX), "pointer");
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        if (!dragCleanup.current && currentPreview.current?.source === "pointer" && event.pointerType === "mouse")
          cancel();
      }}
    >
      <div ref={stars} className="metro-rating-stars">
        {Array.from({ length: max }, (_, index) => {
          const fill = starFill(index, mode, shown, average);
          const style: MetroStyle = { "--metro-rating-fill": fill };
          return (
            <span
              key={index + 1}
              className="metro-rating-star"
              data-fill={fill === 1 ? "full" : fill === 0 ? "empty" : "partial"}
              style={style}
            >
              <Icon name="star" className="metro-rating-empty" />
              <Icon name="star-fill" className="metro-rating-full" />
              {tentative === index + 1 && (
                <span className="metro-rating-tooltip" aria-hidden="true">
                  {label(tentative)}
                </span>
              )}
            </span>
          );
        })}
      </div>
      <input ref={hidden} type="hidden" name={name} form={form} value={committed} disabled={disabled} />
      {tentative === 0 && (
        <span className="metro-rating-tooltip metro-rating-tooltip--clear" aria-hidden="true">
          {label(0)}
        </span>
      )}
    </div>
  );
}
