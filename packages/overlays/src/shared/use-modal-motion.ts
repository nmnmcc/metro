import { useEvent } from "@nmnmcc/metro-core";
import { createMotionController, useEnterTransition } from "@nmnmcc/metro-motion";
import type { MotionPlayback } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithoutRef } from "react";

interface ModalMotionOptions {
  open: boolean;
  play: (dialog: HTMLDialogElement, open: boolean) => MotionPlayback;
  onDismiss: () => void;
  beforeOpen?: (dialog: HTMLDialogElement) => void;
  onOpened?: (dialog: HTMLDialogElement) => void;
  onExited?: (dialog: HTMLDialogElement) => void;
}

/** Keeps the native modal present until the current exit reaches its end. */
export function useModalMotion(
  element: HTMLDialogElement | null,
  { open, play, onDismiss, beforeOpen, onOpened, onExited }: ModalMotionOptions,
): Pick<ComponentPropsWithoutRef<"dialog">, "onClose"> {
  const animateEnter = useEnterTransition(open);
  const previous = useRef<boolean | null>(null);
  const [controller] = useState(createMotionController);
  const animate = useEvent(play);
  const prepare = useEvent((dialog: HTMLDialogElement) => beforeOpen?.(dialog));
  const opened = useEvent((dialog: HTMLDialogElement) => onOpened?.(dialog));
  const exited = useEvent((dialog: HTMLDialogElement) => onExited?.(dialog));

  useLayoutEffect(() => () => {
    previous.current = null;
    controller.cancel();
  }, [element, controller]);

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
