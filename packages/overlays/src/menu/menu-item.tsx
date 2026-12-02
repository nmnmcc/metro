import { Icon, classes, useControllableState } from "@nmnmcc/metro-core";
import type { ComponentPropsWithRef, MouseEvent, ReactElement } from "react";

import { useMenuContext } from "./menu-context.js";

export type MenuItemProps = Omit<ComponentPropsWithRef<"button">, "role" | "type">;

/**
 * A command in a `Menu` or `ContextMenu`. `onClick` runs the command; the menu then closes unless the handler
 * calls `event.preventDefault()`. A disabled item stays visible and is skipped by the keyboard.
 */
export function MenuItem({
  disabled,
  "aria-disabled": ariaDisabled,
  onClick,
  className,
  ...props
}: MenuItemProps): ReactElement {
  const menu = useMenuContext();
  return (
    <button
      tabIndex={-1}
      {...props}
      type="button"
      role="menuitem"
      aria-disabled={disabled ? true : ariaDisabled}
      className={classes("metro-menu-item", className)}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (event.currentTarget.getAttribute("aria-disabled") === "true") return;
        onClick?.(event);
        if (!event.defaultPrevented) menu.close();
      }}
    />
  );
}

export interface MenuCheckboxItemProps extends Omit<
  ComponentPropsWithRef<"button">,
  "role" | "type" | "defaultChecked" | "onChange"
> {
  checked?: boolean | undefined;
  defaultChecked?: boolean | undefined;
  onCheckedChange?: ((checked: boolean) => void) | undefined;
}

/**
 * A menu item that turns an option on or off, shown with a check mark when on. When a menu has checkbox items,
 * every item's label is indented by the check mark's width so labels stay aligned.
 */
export function MenuCheckboxItem({
  checked: checkedProp,
  defaultChecked = false,
  onCheckedChange,
  disabled,
  "aria-disabled": ariaDisabled,
  onClick,
  className,
  children,
  ...props
}: MenuCheckboxItemProps): ReactElement {
  const menu = useMenuContext();
  const [checked, setChecked] = useControllableState({
    value: checkedProp,
    defaultValue: defaultChecked,
    onChange: onCheckedChange,
  });
  return (
    <button
      tabIndex={-1}
      {...props}
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      aria-disabled={disabled ? true : ariaDisabled}
      className={classes("metro-menu-item", "metro-menu-item--checkbox", className)}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (event.currentTarget.getAttribute("aria-disabled") === "true") return;
        onClick?.(event);
        if (event.defaultPrevented) return;
        setChecked(!checked);
        menu.close();
      }}
    >
      <Icon name="check" className="metro-menu-item-check" />
      <span className="metro-menu-item-label">{children}</span>
    </button>
  );
}

export type MenuSeparatorProps = Omit<ComponentPropsWithRef<"hr">, "children">;

/** A thin rule between groups of menu items. */
export function MenuSeparator({ className, ...props }: MenuSeparatorProps): ReactElement {
  return <hr {...props} className={classes("metro-menu-separator", className)} />;
}
