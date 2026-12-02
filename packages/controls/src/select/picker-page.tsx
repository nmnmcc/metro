import { classes, Icon, MetroPortal, useEvent } from "@nmnmcc/metro-core";
import { useEnterTransition } from "@nmnmcc/metro-motion";
import type { ReactElement, ReactNode, Ref, RefObject, SyntheticEvent } from "react";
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
  /** Date and time pages tilt in as one surface; list pages swivel in the title and each row in turn. */
  motion: "tilt" | "swivel";
  children: ReactNode;
  className?: string | undefined;
  /** Receives focus once the page is open. */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  /** Invoking field, including on platforms that do not focus it on pointer activation. */
  returnFocus?: RefObject<HTMLElement | null> | undefined;
  id?: string | undefined;
  /** Runs once the native page is visible, before its entrance motion. */
  onShown?: (() => void) | undefined;
  /** Runs after the exit motion, when the page has left the screen. */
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
function fitToSurface(dialog: HTMLDialogElement, surface: Element | null, view: Window): void {
  const bounds = surface?.getBoundingClientRect();
  const width = dialog.ownerDocument.documentElement.clientWidth;
  const height = view.innerHeight;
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
 * On phones, open the picker in a modal `<dialog>` that fills the app. Put the title at the top and picker in the
 * middle. If the choice needs confirmation, put round done (✓) and cancel (✕) buttons in the bottom app bar. Escape or
 * the Back gesture cancels. Move focus into the picker, then back to the field when it closes.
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
  returnFocus,
  id,
  onShown,
  onClosed,
}: PickerPageProps): ReactElement | null {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  // The portal host appears after the first commit, so track the dialog element itself.
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [labels, setLabels] = useState(false);
  const shown = useEvent(() => onShown?.());
  const closed = useEvent(() => onClosed?.());
  const animateEnter = useEnterTransition(open);
  const playback = useRef<AbortController | null>(null);
  const previous = useRef<{ open: boolean; motion: PickerPageProps["motion"] } | null>(null);

  useLayoutEffect(() => {
    const view = dialog?.ownerDocument.defaultView;
    if (!dialog || !view) return;
    const surface = dialog.closest(".metro-provider");
    const resize = (): void => fitToSurface(dialog, surface, view);
    resize();
    const observer = new ResizeObserver(resize);
    if (surface) observer.observe(surface);
    view.addEventListener("resize", resize);
    return () => {
      observer.disconnect();
      view.removeEventListener("resize", resize);
      playback.current?.abort();
      playback.current = null;
      previous.current = null;
    };
  }, [dialog]);

  useLayoutEffect(() => {
    if (!dialog || !present) return;
    if (previous.current?.open === open && previous.current.motion === motion) return;
    previous.current = { open, motion };
    const controller = new AbortController();
    const old = playback.current;
    playback.current = controller;
    if (open) {
      const opening = !dialog.open;
      if (opening) dialog.showModal();
      if (opening || !dialog.contains(dialog.ownerDocument.activeElement)) {
        initialFocus?.current?.focus({ preventScroll: true });
      }
      shown();
      if (animateEnter) {
        if (motion === "tilt") void tiltPage(dialog, "in", controller.signal);
        else void swivelRows(swivelTargets(dialog), "in", controller.signal);
      }
    } else {
      const exit = async (): Promise<void> => {
        if (motion === "tilt") await tiltPage(dialog, "out", controller.signal);
        else await swivelRows(swivelTargets(dialog), "out", controller.signal);
        if (playback.current !== controller || controller.signal.aborted) return;
        dialog.close();
        const target = returnFocus?.current;
        if (target && !target.matches(":disabled, [aria-disabled='true']")) target.focus({ preventScroll: true });
        setPresent(false);
        setLabels(false);
        closed();
      };
      void exit();
    }
    old?.abort();
  }, [animateEnter, dialog, open, present, motion, initialFocus, returnFocus, shown, closed]);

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
        id={id}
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
        <div className="metro-picker-page-content" inert={!open}>
          {children}
        </div>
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
              disabled={!open}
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

export interface PickerFieldProps {
  id: string;
  pageId: string;
  label?: ReactNode;
  /** The chosen value as text, or `""` when nothing is chosen. */
  text: string;
  placeholder?: string | undefined;
  open: boolean;
  disabled: boolean;
  required: boolean;
  invalid: boolean;
  ariaLabel?: string | undefined;
  ariaLabelledBy?: string | undefined;
  ariaDescribedBy?: string | undefined;
  buttonRef?: Ref<HTMLButtonElement> | undefined;
  onOpen: () => void;
}

/**
 * The closed phone date or time field: a subtle label over a bordered, full-width field that shows the value and
 * opens the picker page. It is a combobox whose popup is that page, so the label names it and its text is the value.
 */
export function PickerField({
  id,
  pageId,
  label,
  text,
  placeholder,
  open,
  disabled,
  required,
  invalid,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  buttonRef,
  onOpen,
}: PickerFieldProps): ReactElement {
  const labelId = `${id}-label`;
  const fieldId = `${id}-value`;
  const labelledBy = ariaLabelledBy ?? (label ? labelId : undefined);
  return (
    <>
      {label && (
        <label id={labelId} htmlFor={fieldId} className="metro-picker-field-label">
          {label}
        </label>
      )}
      <button
        ref={buttonRef}
        id={fieldId}
        type="button"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the popup is the full-screen picker page, which a native select cannot open
        role="combobox"
        className={classes("metro-target", "metro-picker-field", !text && "metro-picker-field--empty")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? pageId : undefined}
        aria-required={required || undefined}
        aria-labelledby={labelledBy}
        aria-label={labelledBy ? undefined : ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={onOpen}
      >
        {text || placeholder}
      </button>
    </>
  );
}
