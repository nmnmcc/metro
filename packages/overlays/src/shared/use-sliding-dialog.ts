import { startPanelMotion } from "@nmnmcc/metro-motion";
import { useRef } from "react";
import type { ComponentPropsWithoutRef, MouseEvent } from "react";

import { useModalMotion } from "./use-modal-motion.js";

interface SlidingDialogOptions {
  open: boolean;
  onDismiss: () => void;
  beforeOpen?: (dialog: HTMLDialogElement) => void;
  onExited?: () => void;
}

type SlidingDialogProps = Pick<
  ComponentPropsWithoutRef<"dialog">,
  "closedby" | "onCancel" | "onClose" | "onClick" | "onKeyDown" | "onPointerDown"
>;

function isBackdrop({ target, currentTarget, clientX, clientY }: MouseEvent<HTMLDialogElement>): boolean {
  if (target !== currentTarget) return false;
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
  return clientX < left || clientX > right || clientY < top || clientY > bottom;
}

/** Keeps the modal and its content present until the current exit finishes. */
export function useSlidingDialog(
  element: HTMLDialogElement | null,
  { open, onDismiss, beforeOpen, onExited }: SlidingDialogOptions,
): SlidingDialogProps {
  const backdropPress = useRef(false);
  const modal = useModalMotion(element, {
    open,
    onDismiss,
    ...(beforeOpen ? { beforeOpen } : {}),
    ...(onExited ? { onExited } : {}),
    play: (dialog, opening) => startPanelMotion(dialog, "end", opening),
  });

  return {
    ...modal,
    // Escape and system Back use cancel. Backdrop clicks use one path in every browser.
    closedby: "closerequest",
    onCancel(event) {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      if (open) onDismiss();
    },
    onKeyDown(event) {
      modal.onKeyDown?.(event);
      if (event.defaultPrevented || event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      if (open) onDismiss();
    },
    onPointerDown(event) {
      backdropPress.current = !event.defaultPrevented && event.button === 0 && isBackdrop(event);
    },
    onClick(event) {
      const beganOnBackdrop = backdropPress.current;
      backdropPress.current = false;
      if (open && beganOnBackdrop && !event.defaultPrevented && isBackdrop(event)) onDismiss();
    },
  };
}
