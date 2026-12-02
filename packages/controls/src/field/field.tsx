import { Icon, classes } from "@nmnmcc/metro-core";
import { useId } from "react";
import type { ReactElement, ReactNode } from "react";

/** Props shared by every Metro input with a label above it and inline error text. */
export interface FieldProps {
  /** Use this text above the control as its accessible name. */
  label?: ReactNode;
  /** Supporting text below the control. */
  description?: ReactNode;
  /** Show what the user can do to fix this field. Clear the error when the value is valid. */
  error?: ReactNode;
}

/** `node`, or `undefined` for empty optional text. */
export function present(node: ReactNode): ReactNode {
  return node === null || typeof node === "boolean" || node === "" ? undefined : node;
}

export interface FieldIds {
  control: string;
  label: string | undefined;
  description: string | undefined;
  error: string | undefined;
  /** `aria-describedby` value for the control. */
  describedBy: string | undefined;
}

/** Stable ids for a field's control, label, description and error. */
export function useFieldIds(
  id: string | undefined,
  { label, description, error }: FieldProps,
  extra?: string,
): FieldIds {
  const fallback = useId();
  const control = id ?? fallback;
  const descriptionId = present(description) === undefined ? undefined : `${control}-description`;
  const errorId = present(error) === undefined ? undefined : `${control}-error`;
  return {
    control,
    label: present(label) === undefined ? undefined : `${control}-label`,
    description: descriptionId,
    error: errorId,
    describedBy: classes(extra, descriptionId, errorId) || undefined,
  };
}

export interface FieldFrameProps extends FieldProps {
  ids: FieldIds;
  className?: string | undefined;
  disabled?: boolean | undefined;
  /** Render the label as a `<label for>` (native inputs) or a plain element referenced by `aria-labelledby`. */
  labelAs?: "label" | "div";
  children: ReactNode;
  [data: `data-${string}`]: string | boolean | undefined;
}

/** Label, control, supporting text and live inline error, stacked on the 5 px subgrid. */
export function FieldFrame({
  ids,
  label,
  description,
  error,
  className,
  disabled,
  labelAs = "label",
  children,
  ...data
}: FieldFrameProps): ReactElement {
  return (
    <div {...data} className={classes("metro-field", className)} data-disabled={disabled ? true : undefined}>
      {ids.label !== undefined &&
        (labelAs === "label" ? (
          <label id={ids.label} htmlFor={ids.control} className="metro-field-label">
            {label}
          </label>
        ) : (
          <div id={ids.label} className="metro-field-label">
            {label}
          </div>
        ))}
      {children}
      {ids.description !== undefined && (
        <span id={ids.description} className="metro-field-description">
          {description}
        </span>
      )}
      <span className="metro-field-error" aria-live="polite">
        {ids.error !== undefined && (
          <span id={ids.error} className="metro-field-error-text">
            <Icon name="warning" />
            <span>{error}</span>
          </span>
        )}
      </span>
    </div>
  );
}
