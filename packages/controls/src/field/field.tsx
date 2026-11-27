import { Icon, classes } from "@nmnmcc/metro-core";
import { useId } from "react";
import type { ReactElement, ReactNode } from "react";

/** Props shared by every Metro input with a label above it and inline error text (METRO.md §6.2). */
export interface FieldProps {
  /** Text above the control. Names the control. */
  label?: ReactNode;
  /** Supporting text below the control. */
  description?: ReactNode;
  /** Inline error for a local problem the user can fix: say how to fix it; remove it once fixed (METRO.md §6.2). */
  error?: ReactNode;
}

/** `node`, or `undefined` when it renders nothing (`null`, `false`, `""`): for optional texts such as errors. */
export function present(node: ReactNode): ReactNode {
  return node === null || node === false || node === "" ? undefined : node;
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
  const descriptionId = description ? `${control}-description` : undefined;
  const errorId = error ? `${control}-error` : undefined;
  return {
    control,
    label: label ? `${control}-label` : undefined,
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
      {label &&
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
      {description && (
        <span id={ids.description} className="metro-field-description">
          {description}
        </span>
      )}
      <span className="metro-field-error" aria-live="polite">
        {error && (
          <span id={ids.error} className="metro-field-error-text">
            <Icon name="warning" />
            <span>{error}</span>
          </span>
        )}
      </span>
    </div>
  );
}
