import { classes, useMetroPlatform } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { useFormReset } from "../field/form.js";
import { capturePointer } from "../field/pointer.js";
import { useForwardedRef } from "../field/use-ref-callback.js";

export interface SwitchProps extends Omit<
  ComponentPropsWithRef<"input">,
  "type" | "role" | "children" | "checked" | "defaultChecked"
> {
  checked?: boolean;
  defaultChecked?: boolean;
  /** Called when the switch turns on or off. The change takes effect at once (METRO.md §6.1). */
  onCheckedChange?: (checked: boolean) => void;
  /** The setting's name, above the switch. Without it, pass `aria-label`. */
  label?: ReactNode;
  /** State text while on. Defaults to "On". */
  onLabel?: ReactNode;
  /** State text while off. Defaults to "Off". */
  offLabel?: ReactNode;
  /** Class name for the outer element. `className` applies to the input. */
  fieldClassName?: string;
}

/** Pointer travel (CSS px) that turns a press into a drag: the 2.7 mm tap/pan threshold (METRO.md §7.2). */
const dragThreshold = 10.2;

/**
 * Metro switch: the setting's name above, the current state as text ("On" / "Off") and a rectangular track whose
 * rectangular thumb slides between the ends, filled with the accent color when on. Desktop puts the state text
 * before the switch; phone puts the switch at the end edge. A tap, click or Space toggles it; the thumb follows
 * a drag and releasing it past the middle commits the new state. A native checkbox with `role="switch"`, so
 * `name`, `value`, `required`, form reset and form actions work as usual.
 */
export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  onChange,
  label,
  onLabel = "On",
  offLabel = "Off",
  disabled,
  readOnly,
  className,
  fieldClassName,
  ref,
  ...props
}: SwitchProps): ReactElement {
  const platform = useMetroPlatform();
  const controlled = checked !== undefined;
  const [inner, setInner] = useState(defaultChecked);
  const on = controlled ? checked : inner;
  const input = useRef<HTMLInputElement | null>(null);
  const attach = useForwardedRef(ref, input);
  const track = useRef<HTMLSpanElement | null>(null);
  const thumb = useRef<HTMLSpanElement | null>(null);
  const press = useRef<{
    x: number;
    offset: number;
    travel: number;
    sign: number;
    pointer: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<number | null>(null);

  const endPress = (pointer: number): void => {
    if (press.current?.pointer !== pointer) return;
    press.current = null;
    setDrag(null);
  };

  useLayoutEffect(() => {
    // Form reset must keep the owner's current value on a controlled checkbox.
    if (checked !== undefined && input.current) input.current.defaultChecked = checked;
  }, [checked]);

  useFormReset(input, (field) => {
    if (!controlled && field instanceof HTMLInputElement) setInner(field.checked);
  });

  const style: MetroStyle | undefined = drag === null ? undefined : { "--metro-switch-drag": `${drag}px` };

  return (
    <label
      className={classes("metro-switch", fieldClassName)}
      data-platform={platform}
      data-state={on ? "checked" : "unchecked"}
      data-dragging={drag === null ? undefined : true}
      data-disabled={disabled ? true : undefined}
      onClickCapture={(event) => {
        if (event.target === input.current) {
          // Native checkboxes ignore readOnly, so undo the activation without discarding focus.
          if (readOnly) event.preventDefault();
          return;
        }
        // A drag commits on release; the click that follows it must not toggle again.
        if (!suppressClick.current || event.detail === 0) return;
        suppressClick.current = false;
        event.preventDefault();
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary || press.current) return;
        suppressClick.current = false;
        if (readOnly || input.current?.matches(":disabled")) return;
        const trackElement = track.current;
        const thumbElement = thumb.current;
        if (!trackElement || !thumbElement) return;
        // The thumb's visible body travels the track's length (on phone its border is a gap in the page color).
        const travel = trackElement.offsetWidth - thumbElement.clientWidth;
        const sign = getComputedStyle(trackElement).direction === "rtl" ? -1 : 1;
        press.current = {
          x: event.clientX,
          offset: on ? travel : 0,
          travel,
          sign,
          pointer: event.pointerId,
          moved: false,
        };
        capturePointer(event.currentTarget, event.pointerId);
      }}
      onPointerMove={(event) => {
        const current = press.current;
        if (!current || current.pointer !== event.pointerId) return;
        if (readOnly || input.current?.matches(":disabled")) {
          endPress(event.pointerId);
          return;
        }
        const delta = (event.clientX - current.x) * current.sign;
        if (!current.moved && Math.abs(delta) < dragThreshold) return;
        if (!current.moved && track.current) {
          const offset = getComputedStyle(track.current).getPropertyValue("--metro-switch-offset").trim();
          if (offset.endsWith("px")) current.offset = Number(offset.slice(0, -2));
        }
        current.moved = true;
        // The thumb follows the finger from where it was (METRO.md §7.2: direct manipulation).
        setDrag(Math.min(current.travel, Math.max(0, current.offset + delta)));
      }}
      onPointerUp={(event) => {
        const current = press.current;
        if (!current || current.pointer !== event.pointerId) return;
        endPress(event.pointerId);
        if (!current.moved) return;
        suppressClick.current = true;
        const field = input.current;
        if (!field || readOnly || field.matches(":disabled")) return;
        const offset = current.offset + (event.clientX - current.x) * current.sign;
        const next = offset > current.travel / 2;
        if (next !== field.checked) field.click();
        field.focus({ preventScroll: true });
      }}
      onPointerCancel={(event) => endPress(event.pointerId)}
      onLostPointerCapture={(event) => endPress(event.pointerId)}
    >
      <input
        {...props}
        ref={attach}
        type="checkbox"
        role="switch"
        disabled={disabled}
        readOnly={readOnly}
        aria-readonly={readOnly ?? props["aria-readonly"]}
        {...(controlled ? { checked } : { defaultChecked })}
        onChange={(event) => {
          if (readOnly) return;
          onChange?.(event);
          if (!controlled) setInner(event.target.checked);
          onCheckedChange?.(event.target.checked);
        }}
        className={classes("metro-switch-input", className)}
      />
      <span className="metro-target metro-switch-control">
        {label && <span className="metro-field-label metro-switch-label">{label}</span>}
        <span className="metro-switch-content" aria-hidden="true">
          {on ? onLabel : offLabel}
        </span>
        <span ref={track} className="metro-switch-track" style={style} aria-hidden="true">
          <span className="metro-switch-fill" />
          <span ref={thumb} className="metro-switch-thumb" />
        </span>
      </span>
    </label>
  );
}
