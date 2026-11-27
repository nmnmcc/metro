import { Icon, classes, useControllableState, useMetroDirection } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, PointerEvent, ReactElement } from "react";
import { useFormReset } from "../field/form.js";
import { clampRating, ratingFromPoint, starFill } from "./rating-logic.js";
import { capturePointer } from "../field/pointer.js";

/** Default spoken description of the average rating. */
function averageLabel(average: number): string {
  return `Average rating ${average}`;
}

export interface RatingProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "role" | "onChange" | "defaultValue"
> {
  /** Number of stars. Defaults to 5. */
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
  /** Average of other people's ratings: shown, partially filled and in a distinct color, until the user rates. */
  average?: number;
  /** The user can clear their rating: drag before the first star, arrow down to 0, Home, or the 0 key. */
  clearable?: boolean;
  /** Shows the rating without interaction. */
  disabled?: boolean;
  /** Shows the rating; it can take focus to be read but not change. */
  readOnly?: boolean;
  /** Label of each rating for the tool tip and assistive technology; 0 is "clear". Defaults to "1"…"max". */
  getLabel?: (value: number) => string;
  /** Spoken description of the average rating. Defaults to "Average rating 3.5". */
  getAverageLabel?: (average: number) => string;
  /** Form field name: the committed rating is submitted under it. */
  name?: string;
  /** Associates the rating with a form elsewhere in the document. */
  form?: string;
}

/**
 * Metro rating: a row of stars for the user's rating. Until the user rates, it shows the average rating (partially
 * filled, in a distinct color). Hovering, dragging a finger across the stars or the keyboard (arrows, Home, End,
 * digits) set a tentative rating with a tool tip; release, Enter or Tab commits it and Esc cancels. Exposed as a
 * slider; with `name`, the committed rating is submitted with its form.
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
  ...props
}: RatingProps): ReactElement {
  const max = maxProp > 0 ? Math.floor(maxProp) : 5;
  const min = clearable ? 0 : 1;
  const dir = useMetroDirection();
  const [committed, setCommitted] = useControllableState({
    value: value === undefined ? undefined : clampRating(value, 0, max),
    defaultValue: clampRating(defaultValue, 0, max),
    onChange: onValueChange,
  });
  const [tentative, setTentativeState] = useState<number | null>(null);
  const [tip, setTip] = useState(false);
  const stars = useRef<HTMLDivElement | null>(null);
  const hidden = useRef<HTMLInputElement | null>(null);
  useFormReset(hidden, () => setCommitted(clampRating(defaultValue, 0, max)));
  const dragging = useRef<number | null>(null);
  const interactive = !disabled && !readOnly;
  const average = averageProp > 0 ? Math.min(max, Math.max(1, averageProp)) : 0;

  const label = (rating: number): string => getLabel?.(rating) ?? (rating === 0 ? "Clear your rating" : String(rating));

  const preview = (rating: number | null): void => {
    setTentativeState(rating);
    if (rating !== null) onPreview?.(rating);
  };
  const commit = (rating: number): void => {
    setTentativeState(null);
    setTip(false);
    setCommitted(rating);
  };
  const cancel = (): void => {
    if (tentative === null) return;
    setTentativeState(null);
    setTip(false);
    onCancel?.();
  };

  const shown = tentative ?? committed;
  const mode = tentative === null ? (committed > 0 ? "user" : average > 0 ? "average" : "empty") : "tentative";
  const valueNow = tentative ?? (committed > 0 ? committed : average);
  const valueText =
    tentative !== null || committed > 0 ? label(shown) : average > 0 ? getAverageLabel(average) : label(0);

  const fromPointer = (event: PointerEvent<HTMLDivElement>): number => {
    const box = stars.current?.getBoundingClientRect();
    if (!box) return shown;
    return ratingFromPoint(event.clientX, box.left, box.width, max, dir === "rtl", min);
  };

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    onKeyDown?.(event);
    if (event.defaultPrevented || !interactive) return;
    const current = tentative ?? committed;
    const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const backward = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
    let next: number | null = null;
    if (event.key === forward || event.key === "ArrowUp") next = Math.min(max, current + 1);
    else if (event.key === backward || event.key === "ArrowDown") next = Math.max(min, current - 1);
    else if (event.key === "Home") next = min;
    else if (event.key === "End") next = max;
    else if (/^[0-9]$/u.test(event.key)) next = Math.max(min, Math.min(max, Number(event.key)));
    else if (event.key === "Enter") {
      if (tentative !== null) {
        event.preventDefault();
        commit(tentative);
      }
      return;
    } else if (event.key === "Escape") {
      if (tentative !== null) {
        event.preventDefault();
        cancel();
      }
      return;
    } else if (event.key === "Tab") {
      if (tentative !== null) commit(tentative);
      return;
    }
    if (next === null) return;
    event.preventDefault();
    setTip(true);
    preview(next);
  };

  return (
    // A slider role rather than <input type="range">: the rating previews a tentative value that Enter or Tab
    // commits and Esc cancels, and shows a fractional average, which a range input cannot express.
    <div
      {...props}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- see above
      role="slider"
      tabIndex={disabled ? -1 : (tabIndex ?? 0)}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={valueNow}
      aria-valuetext={valueText}
      aria-disabled={disabled || undefined}
      aria-readonly={readOnly || undefined}
      data-mode={mode}
      data-disabled={disabled || undefined}
      className={classes("metro-target", "metro-rating", className)}
      onKeyDown={keyDown}
      onBlur={(event) => {
        onBlur?.(event);
        dragging.current = null;
        cancel();
      }}
      onPointerDown={(event) => {
        props.onPointerDown?.(event);
        if (!interactive || event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.focus({ preventScroll: true });
        capturePointer(event.currentTarget, event.pointerId);
        dragging.current = event.pointerId;
        setTip(true);
        preview(fromPointer(event));
      }}
      onPointerMove={(event) => {
        props.onPointerMove?.(event);
        if (!interactive) return;
        // A mouse previews on hover; touch and pen preview only while down (a drag across the stars).
        if (dragging.current === event.pointerId || (dragging.current === null && event.pointerType === "mouse")) {
          setTip(true);
          preview(fromPointer(event));
        }
      }}
      onPointerUp={(event) => {
        props.onPointerUp?.(event);
        if (dragging.current !== event.pointerId) return;
        dragging.current = null;
        commit(fromPointer(event));
      }}
      onPointerCancel={(event) => {
        props.onPointerCancel?.(event);
        dragging.current = null;
        cancel();
      }}
      onPointerLeave={(event) => {
        props.onPointerLeave?.(event);
        if (dragging.current === null && event.pointerType === "mouse") cancel();
      }}
    >
      <div ref={stars} className="metro-rating-stars">
        {Array.from({ length: max }, (_, index) => {
          const fill = starFill(index, mode, shown, average);
          const style: MetroStyle = { "--metro-rating-fill": fill };
          return (
            <span
              key={index}
              className="metro-rating-star"
              data-fill={fill === 1 ? "full" : fill === 0 ? "empty" : "partial"}
              style={style}
            >
              <Icon name="star" className="metro-rating-empty" />
              <Icon name="star-fill" className="metro-rating-full" />
              {tip && tentative !== null && tentative === index + 1 && (
                <span className="metro-rating-tooltip" aria-hidden="true">
                  {label(tentative)}
                </span>
              )}
            </span>
          );
        })}
      </div>
      {name && <input ref={hidden} type="hidden" name={name} form={form} value={committed} />}
      {tip && tentative === 0 && (
        <span className="metro-rating-tooltip metro-rating-tooltip--clear" aria-hidden="true">
          {label(0)}
        </span>
      )}
    </div>
  );
}
