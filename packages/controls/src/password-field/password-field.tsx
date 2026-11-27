import { Icon, classes, useMetroPlatform } from "@nmnmcc/metro-core";
import { useRef, useState } from "react";
import type { ChangeEvent, ComponentPropsWithRef, FocusEvent, KeyboardEvent, ReactElement } from "react";
import { FieldFrame, present, useFieldIds } from "../field/field.js";
import { useConstraintError, useFormReset } from "../field/form.js";
import type { FieldProps } from "../field/field.js";
import { capturePointer } from "../field/pointer.js";
import { useForwardedRef } from "../field/use-ref-callback.js";

export interface PasswordFieldProps
  extends FieldProps, Omit<ComponentPropsWithRef<"input">, "type" | "size" | "children"> {
  /**
   * Shows the reveal button (eye) at the inline end while the focused box has text. Defaults to `true`.
   */
  revealButton?: boolean;
  /** Accessible name of the reveal button. */
  revealButtonLabel?: string;
  /** Called with the new password whenever it changes. */
  onValueChange?: (value: string) => void;
  /** Class name for the outer field. `className` applies to the input element. */
  fieldClassName?: string;
}

/**
 * Metro password field: a masked text field. The reveal button shows the password in plain text only while it is
 * pressed and held (pointer, or Space / Enter held on the focused button) and masks it again on release; Alt+F8
 * held in the box does the same. While masked, the value stays inside the native password input.
 */
export function PasswordField({
  id,
  label,
  description,
  error,
  revealButton = true,
  revealButtonLabel = "Show password",
  value,
  defaultValue,
  onChange,
  onValueChange,
  onKeyDown,
  onKeyUp,
  disabled,
  readOnly,
  className,
  fieldClassName,
  ref,
  autoComplete = "current-password",
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: PasswordFieldProps): ReactElement {
  const platform = useMetroPlatform();
  const input = useRef<HTMLInputElement | null>(null);
  const attach = useForwardedRef(ref, input);
  const constraintError = useConstraintError(input);
  const shownError = present(error) ?? present(constraintError);
  const ids = useFieldIds(id, { label, description, error: shownError }, describedBy);
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [innerFilled, setInnerFilled] = useState(String(defaultValue ?? "").length > 0);
  const filled = value === undefined ? innerFilled : String(value).length > 0;
  useFormReset(input, (field) => setInnerFilled(field.value.length > 0));
  const showReveal = revealButton && filled && focused && !disabled;
  const shown = revealed && showReveal;

  const focusWithin = {
    onFocus: () => setFocused(true),
    onBlur: (event: FocusEvent<HTMLDivElement>) => {
      if (event.currentTarget.contains(event.relatedTarget)) return;
      setFocused(false);
      setRevealed(false);
    },
  };

  const hold = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) setRevealed(true);
  };
  const release = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    setRevealed(false);
  };

  return (
    <FieldFrame
      ids={ids}
      label={label}
      description={description}
      error={shownError}
      disabled={disabled}
      className={classes("metro-text-field", "metro-password-field", fieldClassName)}
    >
      <div
        className="metro-text-field-frame"
        data-invalid={shownError !== undefined || ariaInvalid ? true : undefined}
        data-platform={platform}
        {...focusWithin}
      >
        <input
          {...props}
          ref={attach}
          id={ids.control}
          type={shown ? "text" : "password"}
          value={value}
          defaultValue={defaultValue}
          disabled={disabled}
          readOnly={readOnly}
          autoComplete={autoComplete}
          spellCheck={false}
          autoCapitalize="off"
          aria-invalid={shownError === undefined ? ariaInvalid : true}
          aria-describedby={ids.describedBy}
          className={classes("metro-text-field-input", className)}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const next = event.target.value;
            setInnerFilled(next.length > 0);
            if (!next) setRevealed(false);
            onChange?.(event);
            onValueChange?.(next);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (!event.defaultPrevented && event.altKey && event.key === "F8" && revealButton) {
              event.preventDefault();
              setRevealed(true);
            }
          }}
          onKeyUp={(event) => {
            onKeyUp?.(event);
            if (event.key === "F8" || event.key === "Alt") setRevealed(false);
          }}
        />
        {showReveal && (
          <button
            type="button"
            aria-label={revealButtonLabel}
            aria-pressed={shown}
            aria-controls={ids.control}
            className="metro-text-field-button metro-password-field-reveal"
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              // Keep the caret in the box while the pointer holds the button.
              event.preventDefault();
              capturePointer(event.currentTarget, event.pointerId);
              setRevealed(true);
            }}
            onPointerUp={() => setRevealed(false)}
            onPointerCancel={() => setRevealed(false)}
            onLostPointerCapture={() => setRevealed(false)}
            onKeyDown={hold}
            onKeyUp={release}
            onBlur={() => setRevealed(false)}
            onContextMenu={(event) => event.preventDefault()}
          >
            <Icon name="reveal" />
          </button>
        )}
      </div>
    </FieldFrame>
  );
}
