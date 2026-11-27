import { useEvent } from "@nmnmcc/metro-core";
import { createMotionController, useEnterTransition } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithoutRef, KeyboardEvent } from "react";

interface ModalMotionOptions {
  open: boolean;
  play: (dialog: HTMLDialogElement, open: boolean) => MotionPlayback;
  onDismiss: () => void;
  beforeOpen?: (dialog: HTMLDialogElement) => void;
  onOpened?: (dialog: HTMLDialogElement) => void;
  onExited?: (dialog: HTMLDialogElement) => void;
}

const tabStops = "a[href], area[href], button, input, select, textarea, iframe, summary, [contenteditable], [tabindex]";

function namedRadio(element: HTMLElement): element is HTMLInputElement {
  return element instanceof HTMLInputElement && element.type === "radio" && element.name !== "";
}

function modalTabStops(dialog: HTMLDialogElement, backwards: boolean): HTMLElement[] {
  const stops = Array.from(dialog.querySelectorAll<HTMLElement>(tabStops))
    .filter(
      (element) =>
        (element.tabIndex >= 0 ||
          (element.matches("details > summary:first-of-type") && !element.hasAttribute("tabindex"))) &&
        !element.matches(":disabled, input[type='hidden']") &&
        !element.closest("[inert]") &&
        element.checkVisibility({ visibilityProperty: true }),
    )
    .toSorted(
      (a, b) =>
        (a.tabIndex > 0 ? a.tabIndex : Number.MAX_SAFE_INTEGER) -
        (b.tabIndex > 0 ? b.tabIndex : Number.MAX_SAFE_INTEGER),
    );
  const ordered = backwards ? stops.toReversed() : stops;
  const groups = new Map<HTMLFormElement | null, Map<string, HTMLInputElement>>();
  for (const stop of ordered) {
    if (!namedRadio(stop)) continue;
    const group = groups.get(stop.form) ?? new Map<string, HTMLInputElement>();
    if (stop.checked || !group.has(stop.name)) group.set(stop.name, stop);
    groups.set(stop.form, group);
  }
  return ordered.filter((stop) => !namedRadio(stop) || groups.get(stop.form)?.get(stop.name) === stop);
}

function handleModalTab(event: KeyboardEvent<HTMLDialogElement>): void {
  const dialog = event.currentTarget;
  const target = event.target;
  if (
    event.defaultPrevented ||
    event.key !== "Tab" ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    !dialog.open ||
    !(target instanceof HTMLElement)
  )
    return;
  if (target.closest("dialog") !== dialog || target.closest(":popover-open")) return;

  // WebKit can move focus to the browser chrome before it reaches the last button.
  const stops = modalTabStops(dialog, event.shiftKey);
  const current = stops.findIndex(
    (stop) =>
      stop === target ||
      (namedRadio(stop) && namedRadio(target) && stop.form === target.form && stop.name === target.name),
  );
  const direction = event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  const next =
    current < 0 ? stops.find((stop) => (target.compareDocumentPosition(stop) & direction) !== 0) : stops[current + 1];
  event.preventDefault();
  (next ?? stops[0])?.focus();
}

/** Keeps the native modal present until the current exit reaches its end. */
export function useModalMotion(
  element: HTMLDialogElement | null,
  { open, play, onDismiss, beforeOpen, onOpened, onExited }: ModalMotionOptions,
): Pick<ComponentPropsWithoutRef<"dialog">, "onClose" | "onKeyDown"> {
  const animateEnter = useEnterTransition(open);
  const previous = useRef<boolean | null>(null);
  const [controller] = useState(createMotionController);
  const animate = useEvent(play);
  const prepare = useEvent((dialog: HTMLDialogElement) => beforeOpen?.(dialog));
  const opened = useEvent((dialog: HTMLDialogElement) => onOpened?.(dialog));
  const exited = useEvent((dialog: HTMLDialogElement) => onExited?.(dialog));

  useLayoutEffect(
    () => () => {
      previous.current = null;
      controller.cancel();
      // Removing an open dialog directly bypasses the browser's focus restoration.
      if (element?.open) element.close();
    },
    [element, controller],
  );

  useLayoutEffect(() => {
    const wasOpen = previous.current;
    if (!element?.isConnected || wasOpen === open) return;
    previous.current = open;
    if (open) {
      if (!element.open) {
        prepare(element);
        element.showModal();
        opened(element);
      }
      if (animateEnter) controller.replace(animate(element, true));
    } else if (element.open) {
      controller.replace(animate(element, false), () => {
        element.close();
        controller.cancel();
        exited(element);
      });
    } else if (wasOpen) {
      exited(element);
    }
  }, [animateEnter, element, open, animate, prepare, opened, exited, controller]);

  return {
    onKeyDown: handleModalTab,
    onClose(event) {
      const dialog = event.currentTarget;
      if (event.target !== dialog || dialog.open) return;
      const active = controller.current;
      controller.cancel();
      if (open) onDismiss();
      else if (active) exited(dialog);
    },
  };
}
