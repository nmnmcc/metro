import { useEvent } from "@nmnmcc/metro-core";
import { createMotionController, useEnterTransition } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { bindPanel } from "@ui-sdk/core";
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

function hasTabStop(element: HTMLElement): boolean {
  if (element.tabIndex >= 0) return true;
  if (element.hasAttribute("tabindex")) return false;
  // Browsers include editing hosts in native Tab order even though their tabIndex is -1.
  return (
    element.matches("details > summary:first-of-type") ||
    (element.isContentEditable && !element.parentElement?.isContentEditable)
  );
}

function modalTabStops(dialog: HTMLDialogElement, backwards: boolean): HTMLElement[] {
  const stops = Array.from(dialog.querySelectorAll<HTMLElement>(tabStops))
    .filter(
      (element) =>
        hasTabStop(element) &&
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
    event.nativeEvent.isComposing ||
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

type Opening = "mount" | "instant" | "animate";

interface ModalPresence {
  open: boolean;
  exiting: boolean;
  opening: Opening;
  /** Where focus was inside the modal when its exit began. */
  focus: HTMLElement | null;
  notify: (() => void) | null;
}

/**
 * Keeps the native modal open until its exit ends. UI SDK's panel binding owns presence: it writes the entry and exit
 * state attributes, waits for the Metro keyframes started in the same task, and reports the end of the latest exit.
 */
export function useModalMotion(
  element: HTMLDialogElement | null,
  { open, play, onDismiss, beforeOpen, onOpened, onExited }: ModalMotionOptions,
): Pick<ComponentPropsWithoutRef<"dialog">, "onClose" | "onKeyDown"> {
  const animateEnter = useEnterTransition(open);
  const previous = useRef<boolean | null>(null);
  const [controller] = useState(createMotionController);
  const state = useRef<ModalPresence>({ open: false, exiting: false, opening: "mount", focus: null, notify: null });
  const animate = useEvent(play);
  const prepare = useEvent((dialog: HTMLDialogElement) => beforeOpen?.(dialog));
  const opened = useEvent((dialog: HTMLDialogElement) => onOpened?.(dialog));
  const exited = useEvent((dialog: HTMLDialogElement) => onExited?.(dialog));

  useLayoutEffect(() => {
    if (!element) return;
    const panel = state.current;
    const unbind = bindPanel(element, {
      size() {},
      isOpen: () => panel.open,
      isExiting: () => panel.exiting,
      isFindable: () => false,
      opening: () => panel.opening,
      reveal() {},
      // The rest of the page is inert until the modal closes, so focus returns in `onExited`.
      trigger() {},
      subscribe(listener) {
        panel.notify = listener;
        return () => {
          panel.notify = null;
        };
      },
      settled() {},
      exited() {
        if (!panel.exiting) return;
        panel.exiting = false;
        controller.cancel();
        element.close();
        exited(element);
      },
    });
    return () => {
      unbind();
      previous.current = null;
      Object.assign(panel, { open: false, exiting: false, opening: "mount", focus: null });
      controller.cancel();
      // Removing an open dialog directly bypasses the browser's returning focus.
      if (element.open) element.close();
    };
  }, [element, controller, exited]);

  useLayoutEffect(() => {
    const panel = state.current;
    const wasOpen = previous.current;
    if (!element?.isConnected || wasOpen === open) return;
    previous.current = open;
    if (open) {
      // The binding releases the exit's `inert` first, so the modal can take focus as it opens.
      Object.assign(panel, { open: true, exiting: false, opening: animateEnter ? "animate" : "mount" });
      panel.notify?.();
      if (!element.open) {
        prepare(element);
        element.showModal();
        opened(element);
      } else if (panel.focus?.isConnected && !element.contains(element.ownerDocument.activeElement)) {
        // The exit made the modal inert, which dropped focus; reopening keeps the place the user left.
        panel.focus.focus({ preventScroll: true });
      }
      panel.focus = null;
      if (animateEnter) controller.replace(animate(element, true));
    } else if (element.open) {
      const active = element.ownerDocument.activeElement;
      panel.focus = active instanceof HTMLElement && element.contains(active) ? active : null;
      // Start the exit before the binding reads the running animations.
      controller.replace(animate(element, false));
      Object.assign(panel, { open: false, exiting: true });
      panel.notify?.();
    } else if (wasOpen) {
      exited(element);
    }
  }, [animateEnter, element, open, animate, prepare, opened, exited, controller]);

  return {
    onKeyDown: handleModalTab,
    onClose(event) {
      const dialog = event.currentTarget;
      if (event.target !== dialog || dialog.open) return;
      const panel = state.current;
      const exiting = panel.exiting;
      controller.cancel();
      Object.assign(panel, { open: false, exiting: false, focus: null });
      panel.notify?.();
      if (open) onDismiss();
      else if (exiting) exited(dialog);
    },
  };
}
