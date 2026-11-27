import type { ReactElement } from "react";
import { classes } from "../../internal/classes.js";
import type { ButtonProps } from "../button/button.js";
import { Button } from "../button/button.js";
import type { IconName } from "../icon/icon.js";
import { Icon } from "../icon/icon.js";

export interface IconButtonProps extends Omit<ButtonProps, "children" | "aria-label"> {
  icon: IconName;
  label: string;
  showLabel?: boolean;
}

export function IconButton({ icon, label, showLabel = false, className, ...props }: IconButtonProps): ReactElement {
  return (
    <Button
      {...props}
      variant={props.variant ?? "quiet"}
      aria-label={label}
      className={classes("metro-icon-button", showLabel && "metro-icon-button--labeled", className)}
    >
      <span className="metro-icon-button-glyph">
        <Icon name={icon} />
      </span>
      {showLabel && <span>{label}</span>}
    </Button>
  );
}
