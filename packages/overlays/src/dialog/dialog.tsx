import { Button } from "@nmnmcc/metro-controls";
import {
  MetroPortal,
  MetroPortalScope,
  classes,
  mergeRefs,
  useControllableState,
  useEvent,
  useMetroPlatform,
} from "@nmnmcc/metro-core";
import { durations, groupMotion, startMotion, startSwivelMotion } from "@nmnmcc/metro-motion";
import { useId, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef, KeyboardEvent, MouseEvent, ReactElement, ReactNode } from "react";

import { domId } from "../shared/dom.js";
import { renderTrigger } from "../shared/trigger.js";
import type { OverlayTrigger } from "../shared/trigger.js";
import { useDialogScreen } from "../shared/use-dialog-screen.js";
import { useModalMotion } from "../shared/use-modal-motion.js";

/** A button at the foot of a dialog. */
export interface DialogAction {
  /** A verb that names the action ("Delete", "Try again"). */
  readonly label: string;
  /** Runs when the user picks the action; the dialog then closes. */
  readonly onAction?: (() => void) | undefined;
  readonly disabled?: boolean | undefined;
}

/** One to three actions. Phones show at most two. */
export type DialogActions =
  | readonly [DialogAction]
  | readonly [DialogAction, DialogAction]
  | readonly [DialogAction, DialogAction, DialogAction];

/** Position of an action in `actions`. */
export type DialogActionIndex = 0 | 1 | 2;

/** Props the optional trigger receives. Spread them on a `<button>`. */
export interface DialogTriggerProps {
  readonly "aria-haspopup": "dialog";
  readonly "aria-expanded": boolean;
  readonly onClick: (event?: MouseEvent<HTMLElement>) => void;
}

export interface DialogProps extends Omit<
  ComponentPropsWithRef<"dialog">,
  "title" | "open" | "children" | "role" | "onCancel"
> {
  /** States the problem or the question in a few words. */
  title?: ReactNode;
  /** The message: what happened, how to fix it, what the user can do. */
  children: ReactNode;
  /** One to three actions (two on phones). The default is a single action labeled `closeLabel`. */
  actions?: DialogActions | undefined;
  /** The action Enter runs and the one drawn in the accent color. The default is the first. */
  defaultAction?: DialogActionIndex | undefined;
  /**
   * The action Esc (and Back on phones) runs. Initial focus starts on it so a stray key press cannot confirm a
   * dangerous action. The default is the only action when there is one; with several, Esc has no effect unless
   * set.
   */
  cancelAction?: DialogActionIndex | undefined;
  /** Label of the automatic action when `actions` is left out. The default is "Close". */
  closeLabel?: string | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** `alertdialog` for errors and confirmations that interrupt the user; `dialog` (the default) otherwise. */
  role?: "dialog" | "alertdialog" | undefined;
  /** A button that opens the dialog: an element that receives the trigger props, or a function that renders one. */
  trigger?: OverlayTrigger<DialogTriggerProps> | undefined;
}

function assertActions(
  actions: DialogActions,
  phone: boolean,
  defaultAction: number,
  cancelAction: number | undefined,
): void {
  const limit = phone ? 2 : 3;
  if (actions.length > limit)
    throw new RangeError(`Dialog shows at most ${limit} actions on this form factor; received ${actions.length}.`);
  for (const [name, index] of [
    ["defaultAction", defaultAction],
    ["cancelAction", cancelAction],
  ] as const) {
    if (index !== undefined && index >= actions.length)
      throw new RangeError(`${name} ${index} does not name one of the ${actions.length} actions.`);
  }
}

/**
 * Use this modal message when work needs to wait for the user’s choice. The page behind it dims and becomes inert.
 * Focus stays inside and returns to its earlier place on close.
 *
 * - Desktop uses a full-width band centered vertically. The title and message sit in a centered column with
 *   actions at its end. Enter runs the default action and Esc runs Cancel.
 * - Phone uses a band at the top in the chrome color with a large title and half-width buttons. It turns around
 *   the horizontal axis on entry and exit. Back (Esc) runs Cancel.
 */
export function Dialog({
  title,
  children,
  actions: actionsProp,
  defaultAction = 0,
  cancelAction: cancelProp,
  closeLabel = "Close",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  role = "dialog",
  trigger,
  id,
  ref,
  className,
  style,
  onKeyDown,
  onClose,
  ...props
}: DialogProps): ReactElement {
  const reactId = useId();
  const platform = useMetroPlatform();
  const phone = platform === "phone";
  const actions: DialogActions = actionsProp ?? [{ label: closeLabel }];
  const cancelAction = cancelProp ?? (actions.length === 1 ? 0 : undefined);
  assertActions(actions, phone, defaultAction, cancelAction);

  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const [element, setElement] = useState<HTMLDialogElement | null>(null);
  const origin = useRef<HTMLElement | null>(null);
  const message = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const mergedRef = useMemo(() => mergeRefs<HTMLDialogElement>(ref, setElement), [ref]);
  const titleId = domId(reactId, "title");
  const messageId = domId(reactId, "message");
  const messageNamesDialog = !title && !props["aria-label"] && !props["aria-labelledby"];
  const safeAction = cancelAction ?? (role === "alertdialog" ? undefined : defaultAction);
  const focusMessage = safeAction === undefined || actions[safeAction]?.disabled === true;

  const openFromTrigger = useEvent((event?: MouseEvent<HTMLElement>) => {
    if (event && !open) origin.current = event.currentTarget;
    setOpen(true);
  });
  const invoke = useEvent((index: number) => {
    const action = actions[index];
    if (!open || !action || action.disabled) return;
    action.onAction?.();
    setOpen(false);
  });

  useDialogScreen(element, true, open);
  const modal = useModalMotion(element, {
    open,
    onDismiss: () => setOpen(false),
    beforeOpen(dialog) {
      const active = dialog.ownerDocument.activeElement;
      if (origin.current === null && active instanceof HTMLElement) origin.current = active;
    },
    onOpened() {
      const target = focusMessage ? message.current : buttons.current[safeAction];
      target?.focus();
    },
    onExited() {
      if (origin.current?.isConnected) origin.current.focus({ preventScroll: true });
      origin.current = null;
    },
    play(dialog, opening) {
      const frames = [{ opacity: opening ? 0 : 1 }, { opacity: opening ? 1 : 0 }];
      const timing = {
        duration: opening ? durations.standard : durations.quick,
        fill: opening ? "none" : "forwards",
      } as const;
      return groupMotion([
        startMotion(dialog, frames, timing, { pseudoElement: "::backdrop" }),
        phone ? startSwivelMotion(dialog, opening) : startMotion(dialog, frames, timing),
      ]);
    },
  });

  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>): void => {
    onKeyDown?.(event);
    modal.onKeyDown?.(event);
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (open && cancelAction !== undefined) invoke(cancelAction);
      return;
    }
    if (event.key !== "Enter" || event.target === message.current) return;
    if (
      (event.target instanceof Element && event.target.closest("button, a, input, select, textarea, summary")) ||
      (event.target instanceof HTMLElement && event.target.isContentEditable)
    )
      return;
    event.preventDefault();
    invoke(defaultAction);
  };

  return (
    <>
      {renderTrigger(trigger, {
        "aria-haspopup": "dialog",
        "aria-expanded": open,
        onClick: openFromTrigger,
      })}
      <MetroPortal>
        <dialog
          aria-labelledby={messageNamesDialog ? messageId : title ? titleId : undefined}
          aria-describedby={messageNamesDialog ? undefined : messageId}
          {...props}
          ref={mergedRef}
          id={id}
          role={role}
          aria-modal="true"
          closedby={cancelAction === undefined ? "none" : "closerequest"}
          onCancel={(event) => {
            if (event.target !== event.currentTarget) return;
            event.preventDefault();
            if (open && cancelAction !== undefined) invoke(cancelAction);
          }}
          onClose={(event) => {
            if (event.target !== event.currentTarget) return;
            onClose?.(event);
            modal.onClose?.(event);
          }}
          data-platform={platform}
          className={classes("metro-dialog", className)}
          style={style}
          onKeyDown={handleKeyDown}
        >
          <div className="metro-dialog-column">
            {title && (
              <h2 id={titleId} className="metro-dialog-title">
                {title}
              </h2>
            )}
            <div ref={message} id={messageId} className="metro-dialog-message" tabIndex={-1}>
              <MetroPortalScope>{children}</MetroPortalScope>
            </div>
            <div className="metro-dialog-actions" data-count={actions.length}>
              {actions.map((action, index) => (
                <Button
                  key={action.label}
                  ref={(node) => {
                    buttons.current[index] = node;
                  }}
                  variant={!phone && index === defaultAction ? "accent" : "default"}
                  disabled={action.disabled}
                  className="metro-dialog-action"
                  onClick={() => invoke(index)}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          </div>
        </dialog>
      </MetroPortal>
    </>
  );
}

export type AlertDialogProps = Omit<DialogProps, "role">;

/** A `Dialog` with the `alertdialog` role: an error or confirmation that interrupts the user. */
export function AlertDialog(props: AlertDialogProps): ReactElement {
  return <Dialog {...props} role="alertdialog" />;
}
