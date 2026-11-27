import * as dialog from "@zag-js/dialog";
import * as progress from "@zag-js/progress";
import * as tabs from "@zag-js/tabs";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { MouseEventHandler, ReactElement, ReactNode, RefObject } from "react";
import { Button, Icon, IconButton, Link, MetroPortal, classes, useMetroDirection } from "./foundation.js";
import type { IconName } from "./foundation.js";
import { Tooltip } from "./overlays.js";

interface AppBarCommandBase {
  id: string;
  label: string;
  icon: IconName;
}

export type AppBarCommand = AppBarCommandBase & (
  | { href: string; onClick?: MouseEventHandler<HTMLAnchorElement>; onAction?: never; disabled?: never; keepOpen?: never }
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
  edge, label, closeLabel, commands, selection = [], create, status, open, onOpenChange, canvasRef,
  edgeGestures = false, reserveSpace = false, focusOnOpen = true, restoreFocusTo, className,
}: AppBarProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const service = useMachine(dialog.machine, {
    id, dir, open, modal: false, trapFocus: false, preventScroll: false, closeOnInteractOutside: true,
    initialFocusEl: () => focusOnOpen ? close.current : false,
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
    const resize = (): void => { provider.style.setProperty(property, `${panel.offsetHeight}px`); };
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
      const distance = edge === "top"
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
    const cancel = (): void => { start = undefined; };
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
    const content = <><span className="metro-icon-button-glyph"><Icon name={command.icon} /></span><span>{command.label}</span></>;
    if (command.href !== undefined) {
      return (
        <Link key={command.id} href={command.href} className="metro-bar-command" onClick={(event) => {
          if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) setOpen(false);
          command.onClick?.(event);
        }}>{content}</Link>
      );
    }
    return (
      <Button key={command.id} variant="quiet" className="metro-bar-command" disabled={command.disabled} onClick={() => {
        if (!command.keepOpen) setOpen(false);
        command.onAction();
      }}>{content}</Button>
    );
  }

  return (
    <>
      <Tooltip label={label} triggerId={control.id} trigger={(hint) => (
        <IconButton {...mergeProps(hint, control)} id={control.id} ref={trigger} icon={edge === "top" ? "menu" : "more"} label={label}
          className={className ?? "metro-app-bar-trigger"} onClick={(event) => {
            origin.current = event.currentTarget;
            control.onClick?.(event);
            hint.onClick?.(event);
          }} />
      )} />
      <MetroPortal>
        <div {...api.getContentProps()} ref={contentRef} aria-label={label} inert={!api.open} data-edge={edge}
          data-reserve={reserveSpace || undefined} className="metro-overlay metro-app-bar">
          <div className="metro-bar-start">
            {selection.map(commandElement)}
            {status && <span role="status" className="metro-bar-status">{status}</span>}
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

export interface TabItem {
  value: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface TabsProps extends Omit<tabs.Props, "id" | "dir"> {
  label: string;
  items: readonly TabItem[];
}

export function Tabs({ label, items, ...props }: TabsProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(tabs.machine, {
    ...props, id, dir, defaultValue: props.defaultValue ?? items.find((item) => !item.disabled)?.value,
    orientation: props.orientation ?? "horizontal", activationMode: props.activationMode ?? "automatic",
    loopFocus: props.loopFocus ?? true,
  });
  const api = tabs.connect(service, normalizeProps);

  return (
    <div {...api.getRootProps()} className="metro-tabs">
      <div {...api.getListProps()} aria-label={label} className="metro-tab-list">
        {items.map(({ value, label: text, disabled }) => (
          <Button {...api.getTriggerProps({ value, disabled })} variant="quiet" key={value} className="metro-tab">
            {text}
          </Button>
        ))}
      </div>
      <div className="metro-tab-panels">
        {items.map(({ value, content }) => (
          <div {...api.getContentProps({ value })} inert={api.value !== value} key={value} className="metro-tab-panel">
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}

export interface NoticeProps {
  open?: boolean;
  children: ReactNode;
  kind?: "error" | "warning" | "info" | "success";
  action?: ReactNode;
  close?: { label: string; onClose: () => void };
  className?: string;
}

export function Notice({ kind = "info", children, action, close, className, open = true }: NoticeProps): ReactElement {
  return (
    <div data-kind={kind} hidden={!open} inert={!open} className={classes("metro-notice", className)}>
      <div className="metro-notice-message" role={kind === "error" ? "alert" : "status"}>
        <Icon name={kind === "error" || kind === "warning" ? "warning" : kind === "success" ? "check" : "info"} />
        <div>{children}</div>
      </div>
      {(action || close) && <div className="metro-notice-actions">
        {action}{close && <Button variant="quiet" onClick={close.onClose}>{close.label}</Button>}
      </div>}
    </div>
  );
}

export interface ProgressProps {
  label: string;
  value: number | null;
  max?: number;
  locale?: string;
  blocking?: boolean;
  cancel?: { label: string; onCancel: () => void };
}

export function Progress({ label, value, max = 100, locale, blocking = false, cancel }: ProgressProps): ReactElement {
  const id = useId();
  const dir = useMetroDirection();
  const service = useMachine(progress.machine, { id, dir, value, max, locale });
  const api = progress.connect(service, normalizeProps);
  const labelProps = api.getLabelProps();

  return (
    <div {...api.getRootProps()} className="metro-progress">
      <div role="status" {...labelProps}>{label}</div>
      {blocking && api.indeterminate ? (
        <svg {...api.getCircleProps()} aria-label={label} aria-labelledby={labelProps.id} className="metro-progress-ring">
          <circle {...api.getCircleTrackProps()} />
          <circle {...api.getCircleRangeProps()} />
        </svg>
      ) : (
        <div {...api.getTrackProps()} aria-label={label} aria-labelledby={labelProps.id} className="metro-progress-track">
          <div {...api.getRangeProps()} className="metro-progress-range" />
        </div>
      )}
      {cancel && <Button onClick={cancel.onCancel}>{cancel.label}</Button>}
    </div>
  );
}

export type TaskState<Result> =
  | { status: "idle" }
  | { status: "running"; visible: boolean; value: number | null }
  | { status: "success"; result: Result }
  | { status: "failure"; error: unknown }
  | { status: "canceled" };

export interface TaskContext {
  signal: AbortSignal;
  report: (value: number | null) => void;
}

export interface TaskController<Result> {
  state: TaskState<Result>;
  run: (operation: (context: TaskContext) => Promise<Result>) => Promise<void>;
  cancel: () => void;
  reset: () => void;
}

export function useTask<Result>(delayMs = 500): TaskController<Result> {
  const [state, setState] = useState<TaskState<Result>>({ status: "idle" });
  const active = useRef<{ controller: AbortController; timer: ReturnType<typeof setTimeout> } | null>(null);

  function stop(): void {
    const attempt = active.current;
    active.current = null;
    if (attempt) {
      clearTimeout(attempt.timer);
      attempt.controller.abort();
    }
  }

  useEffect(() => stop, []);

  async function run(operation: (context: TaskContext) => Promise<Result>): Promise<void> {
    stop();
    const controller = new AbortController();
    const isCurrent = (): boolean => active.current?.controller === controller;
    setState({ status: "running", visible: delayMs <= 0, value: null });
    const timer = setTimeout(() => {
      if (isCurrent()) setState((current) => current.status === "running" ? { ...current, visible: true } : current);
    }, delayMs);
    active.current = { controller, timer };
    try {
      const result = await operation({
        signal: controller.signal,
        report: (value) => {
          if (isCurrent()) setState((current) => current.status === "running" ? { ...current, value } : current);
        },
      });
      if (isCurrent()) setState({ status: "success", result });
    } catch (error: unknown) {
      if (isCurrent()) setState({ status: "failure", error });
    } finally {
      clearTimeout(timer);
      if (isCurrent()) active.current = null;
    }
  }

  return {
    state, run,
    cancel: () => {
      if (!active.current) return;
      stop();
      setState({ status: "canceled" });
    },
    reset: () => {
      stop();
      setState({ status: "idle" });
    },
  };
}
