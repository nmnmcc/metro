import { Icon, useMetroDirection } from "@nmnmcc/metro-core";
import { RadialMenu } from "@nmnmcc/metro-overlays";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";

import {
  activeEditor,
  rememberSelection,
  restoreSelection,
  selectedText,
  selectionRect,
  useFormatState,
} from "./editing.js";
import { Glyph } from "./glyphs.js";
import { fontColors, highlightColors } from "./model.js";
import type { InkRingActions } from "./rings.js";
import { inkRing, textRing } from "./rings.js";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface NotesRadialProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Where the user asked for the menu (a right-click); otherwise it sits beside the caret. */
  readonly at: Point | null;
  readonly ink: InkRingActions;
  readonly showButton: boolean;
  readonly pageRef: RefObject<HTMLElement | null>;
  readonly fallbackRef: RefObject<HTMLElement | null>;
  readonly canRedo: boolean;
  readonly redo: () => void;
  readonly onInsertPicture: () => void;
  readonly onInsertLink: (text: string) => void;
}

/** The radial menu wired to the notes: formatting beside the caret, or ink tools at the page corner while drawing. */
export function NotesRadial({
  open,
  onOpenChange,
  at,
  ink,
  showButton,
  pageRef,
  fallbackRef,
  canRedo,
  redo,
  onInsertPicture,
  onInsertLink,
}: NotesRadialProps): ReactElement | null {
  const rtl = useMetroDirection() === "rtl";
  const drawing = ink.tool !== "type";
  const [caret, setCaret] = useState<Point | null>(null);
  const [noteActive, setNoteActive] = useState(false);
  const [corner, setCorner] = useState<Point | null>(null);
  const [highlight, setHighlight] = useState(highlightColors[0]?.value ?? "#ffff00");
  const [fontColor, setFontColor] = useState(fontColors[1]?.value ?? "#d13438");
  const openRef = useRef(open);
  const formats = useFormatState();

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const update = (): void => {
      const active = document.activeElement;
      const inNote = active instanceof HTMLElement && active.matches("[data-note-editor]");
      const inRadial = active instanceof HTMLElement && active.closest(".metro-radial-menu") !== null;
      if (inNote) rememberSelection();
      if (!inNote && !inRadial) {
        if (!openRef.current) setNoteActive(false);
        return;
      }
      setNoteActive(true);
      if (inRadial || openRef.current) return;
      const rect = selectionRect();
      const frame = activeEditor()?.closest(".note-frame")?.getBoundingClientRect();
      if (!rect || !frame) return;
      setCaret({ x: Math.round(rtl ? frame.right + 30 : frame.left - 30), y: Math.round(rect.top + rect.height / 2) });
    };
    document.addEventListener("selectionchange", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      document.removeEventListener("selectionchange", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [rtl]);

  useLayoutEffect(() => {
    if (!drawing) return;
    const place = (): void => {
      const box = pageRef.current?.getBoundingClientRect();
      if (box) setCorner({ x: Math.round(rtl ? box.left + 64 : box.right - 64), y: Math.round(box.top + 150) });
    };
    place();
    const observer = new ResizeObserver(place);
    if (pageRef.current) observer.observe(pageRef.current);
    return () => observer.disconnect();
  }, [drawing, rtl, pageRef]);

  const items = drawing
    ? inkRing(ink)
    : textRing({
        state: formats,
        highlight,
        onHighlight: setHighlight,
        fontColor,
        onFontColor: setFontColor,
        canUndo: ink.canUndo,
        canRedo,
        undo: ink.undo,
        redo,
        insertPicture: onInsertPicture,
        insertLink: () => onInsertLink(selectedText()),
      });

  let anchor: Point | null = null;
  if (drawing) anchor = corner;
  else if (open) anchor = at ?? caret;
  else if (noteActive && showButton) anchor = caret;
  if (!anchor) return null;

  return (
    <RadialMenu
      items={items}
      label={drawing ? "Drawing menu" : "Radial menu"}
      anchor={anchor}
      open={open}
      onOpenChange={onOpenChange}
      icon={drawing ? <Icon name="pen" /> : <Glyph name="notebook" />}
      onReturnFocus={() => {
        if (drawing || !restoreSelection()) fallbackRef.current?.focus();
      }}
    />
  );
}
