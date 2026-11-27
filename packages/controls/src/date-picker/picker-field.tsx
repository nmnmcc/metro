import { classes } from "@nmnmcc/metro-core";
import type { ReactElement, ReactNode, Ref } from "react";

export interface PickerFieldProps {
  id: string;
  label?: ReactNode;
  text: string;
  placeholder?: string | undefined;
  open: boolean;
  disabled: boolean;
  invalid: boolean;
  ariaLabel?: string | undefined;
  ariaLabelledBy?: string | undefined;
  ariaDescribedBy?: string | undefined;
  buttonRef?: Ref<HTMLButtonElement> | undefined;
  onOpen: () => void;
}

/** The closed phone date or time field: a subtle header over a bordered, full-width value button. */
export function PickerField({
  id,
  label,
  text,
  placeholder,
  open,
  disabled,
  invalid,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  buttonRef,
  onOpen,
}: PickerFieldProps): ReactElement {
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const fieldLabel = ariaLabelledBy ?? (label ? labelId : undefined);
  return (
    <>
      {label && (
        <span id={labelId} className="metro-picker-field-label">
          {label}
        </span>
      )}
      <button
        ref={buttonRef}
        id={valueId}
        type="button"
        className={classes("metro-target", "metro-picker-field", !text && "metro-picker-field--empty")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={fieldLabel ? `${fieldLabel} ${valueId}` : undefined}
        aria-label={fieldLabel ? undefined : [ariaLabel, text].filter(Boolean).join(" ") || undefined}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={onOpen}
      >
        {text || placeholder}
      </button>
    </>
  );
}
