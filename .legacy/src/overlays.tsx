import * as dialog from "@zag-js/dialog";
import * as menu from "@zag-js/menu";
import * as popover from "@zag-js/popover";
import * as tooltip from "@zag-js/tooltip";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import type { PropTypes } from "@zag-js/react";
import { useId, useRef } from "react";
import type { ReactElement, ReactNode } from "react";
import { Button, Icon, IconButton, MetroPortal, MetroPortalScope, Text, useMetroDirection } from "./foundation.js";
import type { ButtonProps, IconName } from "./foundation.js";

type Trigger<Props> = (props: Props) => ReactElement;

export interface TooltipProps {
  label: string;
  triggerId?: string | undefined;
  trigger: Trigger<ReturnType<tooltip.Api<PropTypes>["getTriggerProps"]>>;
}

export function Tooltip({ label, triggerId, trigger }: TooltipProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(tooltip.machine, { id, dir, ids: { trigger: triggerId }, openDelay: 350, closeDelay: 100 });
  const api = tooltip.connect(service, normalizeProps);

  return (
    <>
      {trigger(api.getTriggerProps())}
      <MetroPortal>
        <div {...api.getPositionerProps()} className="metro-positioner metro-tooltip-positioner">
          <div {...api.getContentProps()} inert={!api.open} className="metro-overlay metro-tooltip">{label}</div>
        </div>
      </MetroPortal>
    </>
  );
}

export interface MessageDialogProps extends Omit<dialog.Props, "id" | "dir" | "modal" | "trapFocus" | "preventScroll" | "aria-label"> {
  title: ReactNode;
  description?: ReactNode;
  closeLabel: string;
  trigger?: Trigger<ReturnType<dialog.Api<PropTypes>["getTriggerProps"]>>;
  children?: ReactNode | ((close: () => void) => ReactNode);
}

export function MessageDialog({ title, description, closeLabel, trigger, children, ...props }: MessageDialogProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const closeButton = useRef<HTMLButtonElement>(null);
  const service = useMachine(dialog.machine, {
    ...props, id, dir, modal: true, trapFocus: true, preventScroll: true,
    closeOnInteractOutside: props.closeOnInteractOutside ?? false, closeOnEscape: props.closeOnEscape ?? true,
    restoreFocus: props.restoreFocus ?? true, role: props.role ?? "dialog",
    initialFocusEl: props.initialFocusEl ?? (() => closeButton.current),
  });
  const api = dialog.connect(service, normalizeProps);

  return (
    <>
      {trigger?.(api.getTriggerProps())}
      <MetroPortal>
        <div {...api.getBackdropProps()} className="metro-overlay metro-dialog-backdrop" />
        <div {...api.getPositionerProps()} className="metro-dialog-positioner">
          <div {...api.getContentProps()} inert={!api.open} className="metro-overlay metro-dialog">
            <MetroPortalScope>
              <Text {...api.getTitleProps()} as="h2" roleStyle="section-title">{title}</Text>
              {description && <Text {...api.getDescriptionProps()} as="p">{description}</Text>}
              <div className="metro-dialog-actions">
                {typeof children === "function" ? children(() => api.setOpen(false)) : children}
                <Button {...api.getCloseTriggerProps()} ref={closeButton}>{closeLabel}</Button>
              </div>
            </MetroPortalScope>
          </div>
        </div>
      </MetroPortal>
    </>
  );
}

export interface FlyoutProps extends Omit<popover.Props, "id" | "dir" | "modal" | "portalled"> {
  title: ReactNode;
  description?: ReactNode;
  closeLabel: string;
  trigger: Trigger<ReturnType<popover.Api<PropTypes>["getTriggerProps"]>>;
  children: ReactNode | ((close: () => void) => ReactNode);
}

export function Flyout({ title, description, closeLabel, trigger, children, ...props }: FlyoutProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(popover.machine, {
    ...props, id, dir, modal: false, portalled: true,
    positioning: { placement: "bottom-start", gutter: 5, ...props.positioning },
    closeOnInteractOutside: props.closeOnInteractOutside ?? true, closeOnEscape: props.closeOnEscape ?? true,
    autoFocus: props.autoFocus ?? true, restoreFocus: props.restoreFocus ?? true,
  });
  const api = popover.connect(service, normalizeProps);

  return (
    <>
      {trigger(api.getTriggerProps())}
      <MetroPortal>
        <div {...api.getPositionerProps()} className="metro-positioner">
          <div {...api.getContentProps()} inert={!api.open} className="metro-overlay metro-popup metro-flyout">
            <header className="metro-flyout-header">
              <Text {...api.getTitleProps()} as="h2" roleStyle="item-title">{title}</Text>
              <IconButton {...api.getCloseTriggerProps()} icon="close" label={closeLabel} title={closeLabel} />
            </header>
            {description && <Text {...api.getDescriptionProps()} as="p">{description}</Text>}
            {typeof children === "function" ? children(() => api.setOpen(false)) : children}
          </div>
        </div>
      </MetroPortal>
    </>
  );
}

export interface MenuCommand {
  id: string;
  label: string;
  icon?: IconName;
  disabled?: boolean;
  onSelect: () => void;
}

interface MenuPopupProps {
  api: menu.Api<PropTypes>;
  label: string;
  commands: readonly MenuCommand[];
}

function MenuPopup({ api, label, commands }: MenuPopupProps): ReactElement {
  return (
    <MetroPortal>
      <div {...api.getPositionerProps()} className="metro-positioner">
        <div {...api.getContentProps()} aria-label={label} inert={!api.open} className="metro-overlay metro-popup metro-menu">
          {commands.map((command) => (
            <div {...api.getItemProps({ value: command.id, valueText: command.label, disabled: command.disabled })}
              key={command.id} className="metro-target metro-menu-item">
              {command.icon && <Icon name={command.icon} />}
              <span>{command.label}</span>
            </div>
          ))}
        </div>
      </div>
    </MetroPortal>
  );
}

export interface CommandMenuProps {
  label: string;
  commands: readonly MenuCommand[];
  trigger?: Trigger<ReturnType<menu.Api<PropTypes>["getTriggerProps"]>>;
}

export function CommandMenu({ label, commands, trigger }: CommandMenuProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(menu.machine, {
    id, dir, positioning: { placement: "bottom-start", gutter: 5 },
    onSelect: ({ value }) => commands.find((command) => command.id === value)?.onSelect(),
  });
  const api = menu.connect(service, normalizeProps);

  return (
    <>
      {trigger ? trigger(api.getTriggerProps()) : <Button {...api.getTriggerProps()}>{label}<Icon name="down" /></Button>}
      <MenuPopup api={api} label={label} commands={commands} />
    </>
  );
}

type ContextCommands = readonly [MenuCommand, MenuCommand?, MenuCommand?, MenuCommand?, MenuCommand?];

export interface ContextMenuProps extends Omit<CommandMenuProps, "trigger" | "commands"> {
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
    id, dir, positioning: { placement: "bottom-start", gutter: 5 },
    finalFocusEl: () => triggerRef.current,
    onSelect: ({ value }) => commandList.find((command) => command.id === value)?.onSelect(),
  });
  const api = menu.connect(service, normalizeProps);
  const contextTrigger = api.getContextTriggerProps();
  const { onPointerDown, onPointerUp, onPointerCancel, onContextMenu } = contextTrigger;
  const control = api.getTriggerProps();
  const useNativeContext = (target: EventTarget): boolean =>
    target instanceof Element && target.closest("input, textarea, [contenteditable], [data-metro-native-context]") !== null;

  return (
    <div {...contextTrigger} className="metro-context" onContextMenu={(event) => {
      if (!event.defaultPrevented && !useNativeContext(event.target)) onContextMenu?.(event);
    }} onPointerDown={(event) => {
      if (!event.defaultPrevented && !useNativeContext(event.target)) onPointerDown?.(event);
    }} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onKeyDown={(event) => {
      if (event.defaultPrevented || useNativeContext(event.target)) return;
      if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
      event.preventDefault();
      if (event.target instanceof HTMLElement) {
        const bounds = event.target.getBoundingClientRect();
        event.target.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true, cancelable: true, button: 2,
          clientX: dir === "rtl" ? bounds.right : bounds.left, clientY: bounds.bottom,
        }));
      }
    }}>
      {children}
      <Tooltip label={label} triggerId={control.id} trigger={(hint) => (
        <IconButton {...mergeProps(hint, control, triggerProps ?? {})} id={control.id}
          ref={triggerRef} icon="more" label={label} />
      )} />
      <MenuPopup api={api} label={label} commands={commandList} />
    </div>
  );
}
