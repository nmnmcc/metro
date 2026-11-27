import { Icon, classes, useMetroPlatform } from "@nmnmcc/metro-core";
import { bindHold } from "@ui-sdk/core";
import { PasswordInput, PasswordInputControl, PasswordInputToggle } from "@ui-sdk/react/password-input";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement } from "react";
import { FieldFrame, present, useFieldIds } from "../field/field.js";
import { useConstraintError } from "../field/form.js";
import type { FieldProps } from "../field/field.js";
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
  onBlur,
  disabled,
  readOnly,
  name,
  form,
  required,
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
  const invalid = shownError === undefined ? ariaInvalid : true;
  const ids = useFieldIds(id, { label, description, error: shownError }, describedBy);
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);
  const password = value === undefined ? undefined : String(value);
  const canReveal = revealButton && focused && !disabled && password !== "";
  if (revealed && !canReveal) setRevealed(false);

  const mask = useCallback(() => setRevealed(false), []);
  useEffect(() => {
    const view = input.current?.ownerDocument.defaultView;
    view?.addEventListener("blur", mask);
    return () => view?.removeEventListener("blur", mask);
  }, [mask]);

  const bindReveal = useCallback(
    (button: HTMLButtonElement | null) => {
      if (!button) return;
      return bindHold(button, {
        delay: 0,
        onPress({ input: source, event }) {
          // Keep the input's caret and soft keyboard during a pointer hold.
          if (source !== "keyboard") event.preventDefault();
          setRevealed(true);
        },
        onEnd: mask,
      });
    },
    [mask],
  );

  return (
    <FieldFrame
      ids={ids}
      label={label}
      description={description}
      error={shownError}
      disabled={disabled}
      className={classes("metro-text-field", "metro-password-field", fieldClassName)}
    >
      <PasswordInput
        {...(password === undefined ? {} : { value: password })}
        {...(defaultValue === undefined ? {} : { defaultValue: String(defaultValue) })}
        {...(name === undefined ? {} : { name })}
        {...(form === undefined ? {} : { form })}
        autoComplete={autoComplete}
        required={required ?? false}
        disabled={disabled ?? false}
        readOnly={readOnly ?? false}
        visible={revealed && canReveal}
        onVisibleChange={(next, details) => {
          // The SDK toggle responds to clicks. Metro shows the password only during a hold.
          if (!next && details.reason !== "toggle-press") mask();
        }}
        onValueChange={(next, details) => {
          if (!next) mask();
          if (details.reason !== "reset") onValueChange?.(next);
        }}
        className="metro-text-field-frame"
        data-invalid={invalid && invalid !== "false" ? true : undefined}
        data-platform={platform}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
      >
        {({ filled, disabled: inactive }) => (
          <>
            <PasswordInputControl
              render={<input {...props} />}
              ref={attach}
              id={ids.control}
              aria-invalid={invalid}
              aria-describedby={ids.describedBy}
              className={classes("metro-text-field-input", className)}
              onChange={onChange}
              onBlur={(event) => {
                mask();
                onBlur?.(event);
              }}
              onKeyDown={(event) => {
                onKeyDown?.(event);
                if (
                  !event.defaultPrevented &&
                  event.altKey &&
                  event.key === "F8" &&
                  canReveal &&
                  filled &&
                  !event.repeat
                ) {
                  event.preventDefault();
                  setRevealed(true);
                }
                if (event.key === "Escape") mask();
              }}
              onKeyUp={(event) => {
                onKeyUp?.(event);
                if (event.key === "F8" || event.key === "Alt") mask();
              }}
            />
            {canReveal && filled && !inactive && (
              <PasswordInputToggle
                ref={bindReveal}
                aria-label={revealButtonLabel}
                className="metro-text-field-button metro-password-field-reveal"
              >
                <Icon name="reveal" />
              </PasswordInputToggle>
            )}
          </>
        )}
      </PasswordInput>
    </FieldFrame>
  );
}
