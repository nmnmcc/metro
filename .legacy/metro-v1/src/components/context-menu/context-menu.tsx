import * as menu from "@zag-js/menu";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import type { ReactElement, ReactNode } from "react";
import { useId, useRef } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import type { ButtonProps } from "../button/button.js";
import type { CommandMenuProps } from "../command-menu/command-menu.js";
import type { MenuCommand } from "../command-menu/menu-popup.js";
import { MenuPopup } from "../command-menu/menu-popup.js";
import { IconButton } from "../icon-button/icon-button.js";
import { Tooltip } from "../tooltip/tooltip.js";

type ContextCommands = readonly [MenuCommand, MenuCommand?, MenuCommand?, MenuCommand?, MenuCommand?];

export interface ContextMenuProps extends Omit<CommandMenuProps, "trigger" | "commands"> {
  /** Up to five commands. */
  commands: ContextCommands;
  children: ReactNode;
  triggerProps?: Omit<ButtonProps, "children">;
}

export function ContextMenu({ label, commands, children, triggerProps }: ContextMenuProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const commandList = commands.slice(0, 5).filter((command) => command !== undefined);
  const service = useMachine(menu.machine, {
    id,
    dir,
    positioning: { placement: "bottom-start", gutter: 5 },
    finalFocusEl: () => triggerRef.current,
    onSelect: ({ value }) => commandList.find((command) => command.id === value)?.onSelect(),
  });
  const api = menu.connect(service, normalizeProps);
  const contextTrigger = api.getContextTriggerProps();
  const { onPointerDown, onPointerUp, onPointerCancel, onContextMenu } = contextTrigger;
  const control = api.getTriggerProps();
  const prefersNativeContext = (target: EventTarget): boolean =>
    target instanceof Element &&
    target.closest("input, textarea, [contenteditable], [data-metro-native-context]") !== null;

  return (
    <div
      {...contextTrigger}
      className="metro-context"
      onContextMenu={(event) => {
        if (!event.defaultPrevented && !prefersNativeContext(event.target)) onContextMenu?.(event);
      }}
      onPointerDown={(event) => {
        if (!event.defaultPrevented && !prefersNativeContext(event.target)) onPointerDown?.(event);
      }}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={(event) => {
        if (event.defaultPrevented || prefersNativeContext(event.target)) return;
        if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
        event.preventDefault();
        if (event.target instanceof HTMLElement) {
          const bounds = event.target.getBoundingClientRect();
          event.target.dispatchEvent(
            new MouseEvent("contextmenu", {
              bubbles: true,
              cancelable: true,
              button: 2,
              clientX: dir === "rtl" ? bounds.right : bounds.left,
              clientY: bounds.bottom,
            }),
          );
        }
      }}
    >
      {children}
      <Tooltip
        label={label}
        triggerId={control.id}
        trigger={(hint) => (
          <IconButton
            {...mergeProps(hint, control, triggerProps ?? {})}
            id={control.id}
            ref={triggerRef}
            icon="more"
            label={label}
          />
        )}
      />
      <MenuPopup api={api} label={label} commands={commandList} />
    </div>
  );
}
