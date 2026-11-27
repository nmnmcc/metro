import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";
import { useId } from "react";
import { classes } from "../../internal/classes.js";
import { Icon } from "../icon/icon.js";
import { Text } from "../text/text.js";

export interface TextFieldProps extends Omit<ComponentPropsWithRef<"input">, "size"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

export function TextField({ label, hint, error, id, className, ...props }: TextFieldProps): ReactElement {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div className={classes("metro-field", className)}>
      <label htmlFor={inputId} className="metro-field-label">
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        className="metro-target metro-input"
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={classes(props["aria-describedby"], hintId, errorId) || undefined}
      />
      {hint && (
        <Text id={hintId} roleStyle="supporting" className="metro-muted">
          {hint}
        </Text>
      )}
      <span className="metro-field-error" aria-live="polite">
        {error && (
          <span id={errorId}>
            <Icon name="warning" />
            {error}
          </span>
        )}
      </span>
    </div>
  );
}
