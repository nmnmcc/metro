import { RichTextEditor } from "@nmnmcc/metro-controls";
import type { RichTextEditorCommands, RichTextValue } from "@nmnmcc/metro-controls";
import { useMetroDirection } from "@nmnmcc/metro-core";
import { useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactElement, ReactNode } from "react";

import { activateNote, cycleTodo, forgetSelection, noteFormatsChanged, rememberSelection } from "./editing.js";
import type { PageItem, PictureItem, TextItem } from "./model.js";
import { photoLabels, photoUrl } from "./model.js";
import { isBlankNote, noteExtensions } from "./note-content.js";

export interface Geometry {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

interface FrameProps {
  readonly item: PageItem;
  readonly flow: boolean;
  readonly label: string;
  readonly minWidth: number;
  readonly onGeometry: (geometry: Geometry, done: boolean) => void;
  readonly onDelete: () => void;
  readonly children: ReactNode;
  readonly className: string;
}

interface Drag {
  readonly id: number;
  readonly mode: "move" | "resize";
  readonly x: number;
  readonly y: number;
  readonly start: Geometry;
}

/** The container around a note or picture: a bar to move it on top and a handle to resize it at the end edge. */
function Frame({ item, flow, label, minWidth, onGeometry, onDelete, children, className }: FrameProps): ReactElement {
  const rtl = useMetroDirection() === "rtl";
  const drag = useRef<Drag | null>(null);
  const [live, setLive] = useState<Geometry | null>(null);
  const geometry = live ?? item;

  function next(event: PointerEvent<HTMLElement>, state: Drag): Geometry {
    const dx = (event.clientX - state.x) * (rtl ? -1 : 1);
    const dy = event.clientY - state.y;
    if (state.mode === "move") {
      return {
        ...state.start,
        x: Math.max(0, Math.round(state.start.x + dx)),
        y: Math.max(0, Math.round(state.start.y + dy)),
      };
    }
    return { ...state.start, width: Math.max(minWidth, Math.round(state.start.width + dx)) };
  }

  function begin(event: PointerEvent<HTMLElement>, mode: Drag["mode"]): void {
    if (flow || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id: event.pointerId,
      mode,
      x: event.clientX,
      y: event.clientY,
      start: { x: item.x, y: item.y, width: item.width },
    };
  }

  function move(event: PointerEvent<HTMLElement>): void {
    const state = drag.current;
    if (state?.id !== event.pointerId) return;
    setLive(next(event, state));
  }

  function end(event: PointerEvent<HTMLElement>): void {
    const state = drag.current;
    if (state?.id !== event.pointerId) return;
    drag.current = null;
    setLive(null);
    const result = next(event, state);
    if (result.x !== item.x || result.y !== item.y || result.width !== item.width) onGeometry(result, true);
  }

  function keys(event: KeyboardEvent<HTMLElement>, mode: Drag["mode"]): void {
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      onDelete();
      return;
    }
    if (flow) return;
    const amount = event.shiftKey ? 50 : 10;
    const inline = rtl ? -1 : 1;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-amount * inline, 0],
      ArrowRight: [amount * inline, 0],
      ArrowUp: [0, -amount],
      ArrowDown: [0, amount],
    };
    const change = delta[event.key];
    if (!change) return;
    event.preventDefault();
    if (mode === "move") {
      onGeometry({ x: Math.max(0, item.x + change[0]), y: Math.max(0, item.y + change[1]), width: item.width }, false);
    } else if (change[0] !== 0) {
      onGeometry({ x: item.x, y: item.y, width: Math.max(minWidth, item.width + change[0]) }, false);
    }
  }

  const style = flow
    ? undefined
    : ({
        insetInlineStart: `${geometry.x}px`,
        insetBlockStart: `${geometry.y}px`,
        inlineSize: `${geometry.width}px`,
      } satisfies CSSProperties);

  return (
    <div
      className={`note-frame ${className}`}
      style={style}
      data-item={item.id}
      data-dragging={live ? true : undefined}
    >
      <button
        type="button"
        className="note-grip"
        aria-label={`Move ${label}`}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Delete"
        onPointerDown={(event) => begin(event, "move")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={() => {
          drag.current = null;
          setLive(null);
        }}
        onKeyDown={(event) => keys(event, "move")}
      >
        <span className="note-grip-dots" aria-hidden="true" />
      </button>
      {children}
      {!flow && (
        <button
          type="button"
          className="note-resize"
          aria-label={`Resize ${label}`}
          aria-keyshortcuts="ArrowLeft ArrowRight"
          onPointerDown={(event) => begin(event, "resize")}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={() => {
            drag.current = null;
            setLive(null);
          }}
          onKeyDown={(event) => keys(event, "resize")}
        />
      )}
    </div>
  );
}

export interface NoteBoxProps {
  readonly item: TextItem;
  readonly flow: boolean;
  readonly focusOnMount: boolean;
  readonly onContent: (content: RichTextValue) => void;
  readonly onGeometry: (geometry: Geometry, done: boolean) => void;
  readonly onDelete: () => void;
  readonly onEmptyBlur: () => void;
  readonly onRadial: (point: { x: number; y: number } | null) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
}

export function NoteBox({
  item,
  flow,
  focusOnMount,
  onContent,
  onGeometry,
  onDelete,
  onEmptyBlur,
  onRadial,
  onUndo,
  onRedo,
}: NoteBoxProps): ReactElement {
  const editor = useRef<HTMLDivElement>(null);
  const commands = useRef<RichTextEditorCommands>(null);
  const content = useRef(item.content);
  useLayoutEffect(() => {
    content.current = item.content;
  }, [item.content]);

  useLayoutEffect(() => {
    if (focusOnMount) commands.current?.focus();
  }, [focusOnMount]);

  useLayoutEffect(() => () => forgetSelection(item.id), [item.id]);

  function activate(): void {
    const element = editor.current;
    if (element && commands.current) activateNote(item.id, element, commands.current);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key === "1") {
      event.preventDefault();
      cycleTodo();
    } else if (mod && !event.shiftKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      onUndo();
    } else if (mod && (event.key.toLowerCase() === "y" || (event.shiftKey && event.key.toLowerCase() === "z"))) {
      event.preventDefault();
      onRedo();
    } else if ((event.shiftKey && event.key === "F10") || event.key === "ContextMenu") {
      event.preventDefault();
      rememberSelection();
      onRadial(null);
    }
  }

  return (
    <Frame
      item={item}
      flow={flow}
      label="note"
      minWidth={120}
      onGeometry={onGeometry}
      onDelete={onDelete}
      className="note-frame--text"
    >
      <RichTextEditor
        ref={editor}
        fieldClassName="note-editor"
        className="note-text"
        aria-label="Note"
        value={item.content}
        onValueChange={(next) => {
          content.current = next;
          onContent(next);
        }}
        extensions={noteExtensions}
        history={false}
        pastePlainText
        rows={1}
        commandsRef={commands}
        onFormatsChange={(formats) => noteFormatsChanged(item.id, formats)}
        spellCheck
        data-note-editor={item.id}
        onFocus={activate}
        onKeyDown={handleKeyDown}
        onBlur={(event) => {
          if (!isBlankNote(content.current) || event.currentTarget.contains(event.relatedTarget)) return;
          const next = event.relatedTarget;
          if (!(next instanceof Element && next.closest(".metro-radial-menu"))) onEmptyBlur();
        }}
        onClick={(event) => {
          const link = event.target instanceof Element ? event.target.closest("a") : null;
          if (link && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            window.open(link.href, "_blank", "noopener");
          }
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          rememberSelection();
          onRadial({ x: event.clientX, y: event.clientY });
        }}
      />
    </Frame>
  );
}

export interface PictureBoxProps {
  readonly item: PictureItem;
  readonly flow: boolean;
  readonly onGeometry: (geometry: Geometry, done: boolean) => void;
  readonly onDelete: () => void;
}

export function PictureBox({ item, flow, onGeometry, onDelete }: PictureBoxProps): ReactElement {
  return (
    <Frame
      item={item}
      flow={flow}
      label="picture"
      minWidth={80}
      onGeometry={onGeometry}
      onDelete={onDelete}
      className="note-frame--picture"
    >
      <img className="note-picture" src={photoUrl(item.photo)} alt={photoLabels[item.photo]} draggable={false} />
    </Frame>
  );
}
