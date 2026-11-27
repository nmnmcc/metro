import * as dialog from "@zag-js/dialog";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import type { MouseEventHandler, ReactElement, ReactNode, RefObject } from "react";
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { useMetroDirection } from "../../internal/environment.js";
import { MetroPortal } from "../../internal/portal.js";
import { Button } from "../button/button.js";
import type { IconName } from "../icon/icon.js";
import { Icon } from "../icon/icon.js";
import { IconButton } from "../icon-button/icon-button.js";
import { Link } from "../link/link.js";
import { Tooltip } from "../tooltip/tooltip.js";

interface AppBarCommandBase {
  id: string;
  label: string;
  icon: IconName;
}

export type AppBarCommand = AppBarCommandBase &
  (
    | {
        href: string;
        onClick?: MouseEventHandler<HTMLAnchorElement>;
        onAction?: never;
        disabled?: never;
        keepOpen?: never;
      }
    | { onAction: () => void; disabled?: boolean; keepOpen?: boolean; href?: never; onClick?: never }
  );

export interface AppBarProps {
  edge: "top" | "bottom";
  label: string;
  closeLabel: string;
  selection?: readonly AppBarCommand[];
  commands: readonly AppBarCommand[];
  create?: Omit<Extract<AppBarCommand, { onAction: () => void }>, "icon">;
  status?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  canvasRef?: RefObject<HTMLElement | null>;
  edgeGestures?: boolean;
  reserveSpace?: boolean;
  focusOnOpen?: boolean;
  restoreFocusTo?: () => HTMLElement | null;
  className?: string;
}

export function AppBar({
  edge,
  label,
  closeLabel,
  commands,
  selection = [],
  create,
  status,
  open,
  onOpenChange,
  canvasRef,
  edgeGestures = false,
  reserveSpace = false,
  focusOnOpen = true,
  restoreFocusTo,
  className,
}: AppBarProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const service = useMachine(dialog.machine, {
    id,
    dir,
    open,
    modal: false,
    trapFocus: false,
    preventScroll: false,
    closeOnInteractOutside: true,
    initialFocusEl: () => (focusOnOpen ? close.current : false),
    finalFocusEl: () => {
      const target = restoreFocusTo?.() ?? origin.current;
      return target?.isConnected && !target.matches(":disabled") ? target : trigger.current;
    },
    onOpenChange: ({ open: next }) => onOpenChange?.(next),
  });
  const api = dialog.connect(service, normalizeProps);
  const setOpen = api.setOpen;
  const control = api.getTriggerProps();

  useLayoutEffect(() => {
    const panel = contentRef.current;
    const provider = panel?.closest<HTMLElement>(".metro-provider");
    if (!panel || !provider || !reserveSpace || !api.open) return;
    const property = `--metro-bar-${edge}-inset`;
    const resize = (): void => {
      provider.style.setProperty(property, `${panel.offsetHeight}px`);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(panel);
    resize();
    return () => {
      observer.disconnect();
      provider.style.removeProperty(property);
    };
  }, [api.open, edge, reserveSpace]);

  useEffect(() => {
    const canvas = canvasRef?.current;
    if (!canvas) return;

    let start: { x: number; y: number; id: number } | undefined;
    const openFromCanvas = (): void => {
      origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(true);
    };
    const context = (event: MouseEvent): void => {
      if (event.defaultPrevented || event.target !== canvas) return;
      event.preventDefault();
      openFromCanvas();
    };
    const down = (event: PointerEvent): void => {
      if (event.pointerType !== "touch" || !event.isPrimary) return;
      const viewport = window.visualViewport;
      const distance =
        edge === "top"
          ? event.clientY - (viewport?.offsetTop ?? 0)
          : (viewport?.height ?? window.innerHeight) + (viewport?.offsetTop ?? 0) - event.clientY;
      if (distance >= 0 && distance <= 18) start = { x: event.clientX, y: event.clientY, id: event.pointerId };
    };
    const up = (event: PointerEvent): void => {
      if (event.pointerId !== start?.id) return;
      const movement = (event.clientY - start.y) * (edge === "top" ? 1 : -1);
      if (movement >= 45 && Math.abs(event.clientX - start.x) < movement) openFromCanvas();
      start = undefined;
    };
    const cancel = (): void => {
      start = undefined;
    };
    canvas.addEventListener("contextmenu", context);
    if (edgeGestures) {
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", cancel);
    }
    return () => {
      canvas.removeEventListener("contextmenu", context);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
    };
  }, [canvasRef, edge, edgeGestures, setOpen]);

  function commandElement(command: AppBarCommand): ReactElement {
    const content = (
      <>
        <span className="metro-icon-button-glyph">
          <Icon name={command.icon} />
        </span>
        <span>{command.label}</span>
      </>
    );
    if (command.href !== undefined) {
      return (
        <Link
          key={command.id}
          href={command.href}
          className="metro-bar-command"
          onClick={(event) => {
            if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) setOpen(false);
            command.onClick?.(event);
          }}
        >
          {content}
        </Link>
      );
    }
    return (
      <Button
        key={command.id}
        variant="quiet"
        className="metro-bar-command"
        disabled={command.disabled}
        onClick={() => {
          if (!command.keepOpen) setOpen(false);
          command.onAction();
        }}
      >
        {content}
      </Button>
    );
  }

  return (
    <>
      <Tooltip
        label={label}
        triggerId={control.id}
        trigger={(hint) => (
          <IconButton
            {...mergeProps(hint, control)}
            id={control.id}
            ref={trigger}
            icon={edge === "top" ? "menu" : "more"}
            label={label}
            className={className ?? "metro-app-bar-trigger"}
            onClick={(event) => {
              origin.current = event.currentTarget;
              control.onClick?.(event);
              hint.onClick?.(event);
            }}
          />
        )}
      />
      <MetroPortal>
        <div
          {...api.getContentProps()}
          ref={contentRef}
          aria-label={label}
          inert={!api.open}
          data-edge={edge}
          data-reserve={reserveSpace || undefined}
          className="metro-overlay metro-app-bar"
        >
          <div className="metro-bar-start">
            {selection.map(commandElement)}
            {status && (
              <span role="status" className="metro-bar-status">
                {status}
              </span>
            )}
          </div>
          <div className="metro-bar-end">
            <IconButton {...api.getCloseTriggerProps()} ref={close} icon="close" label={closeLabel} showLabel />
            {commands.map(commandElement)}
            {create && commandElement({ ...create, icon: "add" })}
          </div>
        </div>
      </MetroPortal>
    </>
  );
}
