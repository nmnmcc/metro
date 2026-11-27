import { classes, useMetroPlatform } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { curves, startMotion, useMotionChange } from "@nmnmcc/metro-motion";
import { useMemo, useRef, useState } from "react";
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
  const [drag, setDragState] = useState<number | null>(null);
  const position = useMemo(() => ({ on, drag }), [on, drag]);
  useMotionChange(track, position, (element, next, previous) => {
    if (next.drag !== null) return;
    const rest = (enabled: boolean): string => (enabled ? "var(--metro-switch-travel)" : "0px");
    const duration = Number.parseFloat(getComputedStyle(element).getPropertyValue("--metro-switch-duration")) || 100;
    return startMotion(
      element,
      [
        { "--metro-switch-offset": previous.drag === null ? rest(previous.on) : `${previous.drag}px` },
        { "--metro-switch-offset": rest(next.on) },
      ],
      { duration, easing: curves.decelerate },
    );
  });
  const dragOffset = useRef<number | null>(null);
  const setDrag = (offset: number | null): void => {
    dragOffset.current = offset;
    setDragState(offset);
  };

  useFormReset(input, (field) => {
    if (field instanceof HTMLInputElement) setInner(field.checked);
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
        // A drag commits on release; the click that follows it must not toggle again.
        if (!suppressClick.current || event.target === input.current) return;
        suppressClick.current = false;
        event.preventDefault();
      }}
      onPointerDown={(event) => {
        suppressClick.current = false;
        if (disabled || event.button !== 0 || !event.isPrimary) return;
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
        const delta = (event.clientX - current.x) * current.sign;
        if (!current.moved && Math.abs(delta) < dragThreshold) return;
        if (!current.moved && track.current) {
          const offset = Number.parseFloat(getComputedStyle(track.current).getPropertyValue("--metro-switch-offset"));
          if (Number.isFinite(offset)) current.offset = offset;
        }
        current.moved = true;
        // The thumb follows the finger from where it was (METRO.md §7.2: direct manipulation).
        setDrag(Math.min(current.travel, Math.max(0, current.offset + delta)));
      }}
      onPointerUp={(event) => {
        const current = press.current;
        press.current = null;
        if (!current?.moved || current.pointer !== event.pointerId) return;
        const offset = dragOffset.current ?? (on ? current.travel : 0);
        setDrag(null);
        const next = offset > current.travel / 2;
        if (next !== on) input.current?.click();
        suppressClick.current = true;
        input.current?.focus({ preventScroll: true });
      }}
      onPointerCancel={() => {
        press.current = null;
        setDrag(null);
      }}
    >
      <input
        {...props}
        ref={attach}
        type="checkbox"
        role="switch"
        disabled={disabled}
        {...(controlled ? { checked } : { defaultChecked })}
        onChange={(event) => {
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
