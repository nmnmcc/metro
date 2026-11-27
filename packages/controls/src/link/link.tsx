import { Icon, classes } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, MouseEvent, ReactElement } from "react";

export interface LinkProps extends ComponentPropsWithRef<"a"> {
  /** Accessible suffix for links that leave the app, for example, "(opens in a new tab)". Adds an external icon. */
  externalLabel?: string;
}

function preventActivation(event: MouseEvent<HTMLAnchorElement>): void {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Borderless text link in the accent color. A real anchor, so open-in-new-tab and other browser behaviors work;
 * `aria-disabled` keeps the link visible and keeps it from running. `@nmnmcc/metro-router` gives a typed variant.
 */
export function Link({
  "aria-disabled": ariaDisabled,
  className,
  children,
  externalLabel,
  href,
  onAuxClickCapture,
  onClickCapture,
  rel,
  role,
  target,
  ...props
}: LinkProps): ReactElement {
  const disabled = ariaDisabled === true || ariaDisabled === "true";
  return (
    <a
      {...props}
      aria-disabled={ariaDisabled}
      href={disabled ? undefined : href}
      role={role ?? (disabled ? "link" : undefined)}
      target={disabled ? undefined : target}
      rel={disabled ? undefined : (rel ?? (target === "_blank" ? "noopener" : undefined))}
      onClickCapture={disabled ? preventActivation : onClickCapture}
      onAuxClickCapture={disabled ? preventActivation : onAuxClickCapture}
      className={classes("metro-target", "metro-link", className)}
    >
      {children}
      {externalLabel && (
        <>
          <Icon name="external" />
          <span className="metro-visually-hidden"> {externalLabel}</span>
        </>
      )}
    </a>
  );
}
