import { classes, Icon, MetroPortal, useEvent } from "@nmnmcc/metro-core";
import { useEnterTransition } from "@nmnmcc/metro-motion";
import type { ReactElement, ReactNode, RefObject, SyntheticEvent } from "react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { IconButton } from "../icon-button/icon-button.js";
import { swivelRows, tiltPage } from "./picker-motion.js";
import type { PickerStrings } from "./picker-strings.js";

export interface PickerPageProps {
  open: boolean;
  /** Page title, shown in capitals at the top. */
  title: string;
  /** Leave without committing: Escape, the back gesture or the cancel command. */
  onCancel: () => void;
  /** Commit command. When given, the page shows the bottom bar with done and cancel. */
  onDone?: (() => void) | undefined;
  strings: PickerStrings;
  /** `tilt`: the page tilts up as one surface (date and time). `swivel`: the title and rows swivel in turn (lists). */
  motion: "tilt" | "swivel";
  children: ReactNode;
  className?: string | undefined;
  /** Receives focus once the page is open. */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  /** Called after the exit motion, when the page has left the screen. */
  onClosed?: (() => void) | undefined;
}

/** Rows that take part in the swivel: the title and every list row currently on screen, top to bottom. */
function swivelTargets(dialog: HTMLElement): Element[] {
  const view = dialog.getBoundingClientRect();
  return Array.from(dialog.querySelectorAll("[data-picker-swivel]")).filter((element) => {
    const bounds = element.getBoundingClientRect();
    return bounds.bottom > view.top && bounds.top < view.bottom;
  });
}

/**
 * Fits the page over the Metro surface that hosts it (the whole screen on a phone), so it covers the app
 * exactly even when the app runs inside a smaller frame.
 */
function fitToSurface(dialog: HTMLDialogElement): void {
  const surface = dialog.closest(".metro-provider");
  const bounds = surface?.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const top = Math.max(bounds?.top ?? 0, 0);
  const left = Math.max(bounds?.left ?? 0, 0);
  const bottom = Math.min(bounds?.bottom ?? height, height);
  const right = Math.min(bounds?.right ?? width, width);
  // Logical inset: measured from the right edge in right-to-left layouts.
  const start = getComputedStyle(dialog).direction === "rtl" ? width - right : left;
  dialog.style.setProperty("--metro-picker-page-top", `${top}px`);
  dialog.style.setProperty("--metro-picker-page-start", `${start}px`);
  dialog.style.setProperty("--metro-picker-page-width", `${Math.max(right - left, 0)}px`);
  dialog.style.setProperty("--metro-picker-page-height", `${Math.max(bottom - top, 0)}px`);
}

/**
 * The Metro phone full-screen picker page: a modal `<dialog>` over the whole app with the page title at the top,
 * the picker in the middle and, for pages that need an explicit commit, a bottom bar with round done (✓) and
 * cancel (✕) commands. Escape and the back gesture cancel. Focus moves into the page and returns to the field.
 */
export function PickerPage({
  open,
  title,
  onCancel,
  onDone,
  strings,
  motion,
  children,
  className,
  initialFocus,
  onClosed,
}: PickerPageProps): ReactElement | null {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  // The portal host appears after the first commit, so track the dialog element itself.
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [labels, setLabels] = useState(false);
  const closed = useEvent(() => onClosed?.());
  const animateEnter = useEnterTransition(open);
  const playback = useRef<AbortController | null>(null);
  const previous = useRef<{ open: boolean; motion: PickerPageProps["motion"] } | null>(null);

  useLayoutEffect(
    () => () => {
      playback.current?.abort();
      playback.current = null;
      previous.current = null;
    },
    [dialog],
  );

  useLayoutEffect(() => {
    if (!dialog || !present) return;
    if (previous.current?.open === open && previous.current.motion === motion) return;
    previous.current = { open, motion };
    const controller = new AbortController();
    const old = playback.current;
    playback.current = controller;
    if (open) {
      if (!dialog.open) {
        fitToSurface(dialog);
        dialog.showModal();
        initialFocus?.current?.focus({ preventScroll: true });
      }
      if (animateEnter) {
        if (motion === "tilt") void tiltPage(dialog, "in", controller.signal);
        else void swivelRows(swivelTargets(dialog), "in", controller.signal);
      }
    } else {
      const exit =
        motion === "tilt"
          ? tiltPage(dialog, "out", controller.signal)
          : swivelRows(swivelTargets(dialog), "out", controller.signal);
      void exit.then(() => {
        if (playback.current !== controller || controller.signal.aborted) return;
        dialog.close();
        setPresent(false);
        setLabels(false);
        closed();
      });
    }
    old?.abort();
  }, [animateEnter, dialog, open, present, motion, initialFocus, closed]);

  if (!present) return null;

  const cancel = (event: SyntheticEvent<HTMLDialogElement>): void => {
    // Escape / back: play the exit motion instead of vanishing.
    event.preventDefault();
    if (open) onCancel();
  };

  return (
    <MetroPortal>
      <dialog
        ref={setDialog}
        aria-labelledby={titleId}
        className={classes("metro-picker-page", onDone && "metro-picker-page--commands", className)}
        onCancel={cancel}
        onKeyDown={(event) => {
          // Escape is the back gesture: leave with the exit motion. Handling the key also covers environments
          // where no native close request is generated.
          if (event.key === "Escape" && !event.defaultPrevented) {
            event.preventDefault();
            if (open) onCancel();
          }
        }}
      >
        <h2 id={titleId} className="metro-picker-page-title" data-picker-swivel="">
          {title}
        </h2>
        <div className="metro-picker-page-content">{children}</div>
        {onDone && (
          <div className="metro-picker-page-bar" data-labels={labels ? "" : undefined}>
            <div className="metro-picker-page-commands">
              <IconButton icon="check" label={strings.done} showLabel={labels} disabled={!open} onClick={onDone} />
              <IconButton icon="close" label={strings.cancel} showLabel={labels} disabled={!open} onClick={onCancel} />
            </div>
            <button
              type="button"
              className="metro-picker-page-more"
              aria-label={strings.more}
              aria-expanded={labels}
              onClick={() => setLabels(!labels)}
            >
              <Icon name="more" />
            </button>
          </div>
        )}
      </dialog>
    </MetroPortal>
  );
}
