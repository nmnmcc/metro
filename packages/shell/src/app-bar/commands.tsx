import { Icon, classes, useControllableState } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import { useContext } from "react";
import type { ComponentPropsWithRef, MouseEvent, ReactElement } from "react";
import { CommandContext } from "./command-context.js";
import type { CommandHost } from "./command-context.js";

/** A command icon: a Metro icon name or any element (an SVG, an image). */
export type CommandIcon = IconName | ReactElement;

interface CommandBaseProps extends Omit<ComponentPropsWithRef<"button">, "children" | "onClick"> {
  /** Accessible name and visible label. Phone bars show it in lowercase. */
  label: string;
  /** Hides the label and narrows the button. The default is the bar's setting. */
  compact?: boolean;
  /** Keeps a light-dismiss bar open after the command runs (Select all and similar commands). */
  keepOpen?: boolean;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
}

export interface AppBarButtonProps extends CommandBaseProps {
  icon: CommandIcon;
  /** Renders a link (navigation commands in a top bar). */
  href?: string;
}

export interface AppBarToggleButtonProps extends CommandBaseProps {
  icon: CommandIcon;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

function glyph(icon: CommandIcon): ReactElement {
  return typeof icon === "string" ? <Icon name={icon} /> : icon;
}

interface RenderOptions {
  host: CommandHost;
  label: string;
  icon: CommandIcon | undefined;
  compact: boolean | undefined;
  disabled: boolean | undefined;
  keepOpen: boolean;
  checked: boolean | undefined;
  href: string | undefined;
  className: string | undefined;
  activate: (event: MouseEvent<HTMLElement>) => void;
  rest: Omit<ComponentPropsWithRef<"button">, "children" | "onClick">;
}

function renderCommand({
  host,
  label,
  icon,
  compact,
  disabled,
  keepOpen,
  checked,
  href,
  className,
  activate,
  rest,
}: RenderOptions): ReactElement {
  const toggle = checked !== undefined;
  const onClick = (event: MouseEvent<HTMLElement>): void => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    activate(event);
    if (!event.defaultPrevented) host.invoked(keepOpen);
  };
  const linkAttrs = {
    href,
    id: rest.id,
    "aria-current": rest["aria-current"],
    "aria-disabled": disabled ? true : undefined,
    tabIndex: disabled ? -1 : rest.tabIndex,
  };
  if (host.mode === "menu") {
    const shared = {
      className: classes("metro-target", "metro-app-bar-menu-item", className),
      tabIndex: -1,
      onClick,
    };
    const content = (
      <>
        <span className="metro-app-bar-menu-check" aria-hidden="true">
          {checked && <Icon name="check" />}
        </span>
        <span>{label}</span>
      </>
    );
    return href === undefined ? (
      <button
        {...rest}
        {...shared}
        type="button"
        role={toggle ? "menuitemcheckbox" : "menuitem"}
        aria-checked={toggle ? checked : undefined}
        disabled={disabled}
      >
        {content}
      </button>
    ) : (
      <a {...linkAttrs} {...shared} role="menuitem">
        {content}
      </a>
    );
  }
  if (host.mode === "phone-menu" || (icon === undefined && host.mode !== "measure")) {
    const shared = { className: classes("metro-target", "metro-app-bar-phone-item", className), onClick };
    return href === undefined ? (
      <button {...rest} {...shared} type="button" aria-pressed={toggle ? checked : undefined} disabled={disabled}>
        {label}
      </button>
    ) : (
      <a {...shared} {...linkAttrs}>
        {label}
      </a>
    );
  }
  const isCompact = host.mode === "phone" ? false : (compact ?? host.compact);
  const inner = (
    <>
      <span className="metro-app-bar-button-glyph">{icon !== undefined && glyph(icon)}</span>
      <span className="metro-app-bar-button-label">{label}</span>
    </>
  );
  const shared = {
    "data-compact": isCompact || undefined,
    className: classes("metro-target", "metro-app-bar-button", className),
  };
  if (host.mode === "measure") return <span {...shared}>{inner}</span>;
  if (href !== undefined) {
    return (
      <a {...shared} {...linkAttrs} onClick={onClick}>
        {inner}
      </a>
    );
  }
  return (
    <button
      {...rest}
      {...shared}
      type="button"
      aria-pressed={toggle ? checked : undefined}
      disabled={disabled}
      onClick={onClick}
    >
      {inner}
    </button>
  );
}

/**
 * An app bar command: a icon in a round outline above a short label. In the "…" menu it becomes a text item; on
 * phones the label shows in lowercase while the bar is expanded. Runs `onClick`, then closes a light-dismiss bar
 * unless `keepOpen` is set.
 */
export function AppBarButton({
  icon,
  label,
  compact,
  keepOpen = false,
  href,
  disabled,
  onClick,
  className,
  ...rest
}: AppBarButtonProps): ReactElement {
  return renderCommand({
    host: useContext(CommandContext),
    label,
    icon,
    compact,
    disabled,
    keepOpen,
    checked: undefined,
    href,
    className,
    activate: (event) => onClick?.(event),
    rest,
  });
}

/**
 * An app bar command with an on/off state. On fills the icon circle; exposed as `aria-pressed` in the bar and
 * `menuitemcheckbox` in the "…" menu. Keeps the bar open by default so several toggles can be set.
 */
export function AppBarToggleButton({
  icon,
  label,
  compact,
  keepOpen = true,
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled,
  onClick,
  className,
  ...rest
}: AppBarToggleButtonProps): ReactElement {
  const [on, setOn] = useControllableState({ value: checked, defaultValue: defaultChecked, onChange: onCheckedChange });
  return renderCommand({
    host: useContext(CommandContext),
    label,
    icon,
    compact,
    disabled,
    keepOpen,
    checked: on,
    href: undefined,
    className,
    activate: (event) => {
      onClick?.(event);
      if (!event.defaultPrevented) setOn(!on);
    },
    rest,
  });
}

export interface AppBarSeparatorProps extends ComponentPropsWithRef<"hr"> {}

/** A rule between groups of commands: vertical in the bar, horizontal in the "…" menu, absent on phones. */
export function AppBarSeparator({ className, ...props }: AppBarSeparatorProps): ReactElement | null {
  const host = useContext(CommandContext);
  if (host.mode === "phone" || host.mode === "phone-menu") return null;
  if (host.mode === "measure") return <span className={classes("metro-app-bar-separator", className)} />;
  return (
    <hr
      {...props}
      aria-orientation={host.mode === "menu" ? "horizontal" : "vertical"}
      className={classes("metro-app-bar-separator", className)}
    />
  );
}

export interface AppBarMenuItemProps extends Omit<CommandBaseProps, "compact"> {
  /** Renders a link instead of a button. */
  href?: string;
}

/**
 * A text-only command that always lives in the bar's "…" menu (shown in lowercase on phones). Use it for
 * less frequent commands such as settings or "about".
 */
export function AppBarMenuItem({
  label,
  keepOpen = false,
  href,
  disabled,
  onClick,
  className,
  ...rest
}: AppBarMenuItemProps): ReactElement {
  const host = useContext(CommandContext);
  return renderCommand({
    host: host.mode === "bar" || host.mode === "phone" ? { ...host, mode: "phone-menu" } : host,
    label,
    icon: undefined,
    compact: undefined,
    disabled,
    keepOpen,
    checked: undefined,
    href,
    className,
    activate: (event) => onClick?.(event),
    rest,
  });
}
