import { Notice } from "@nmnmcc/metro-controls";
import { useMetroDirection, useSize } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { enterContent, enterPage } from "@nmnmcc/metro-motion";
import { useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent, ReactElement, ReactNode, RefObject } from "react";

import { activeEditor, insertTable, takeCommandChange } from "./editing.js";
import { hitsStroke, InkLayer } from "./ink.js";
import type { NotePage, PageItem, PhotoName, Stroke } from "./model.js";
import { newId, textItem } from "./model.js";
import { NoteBox, PictureBox } from "./note-box.js";
import type { Geometry } from "./note-box.js";
import type { InkTool } from "./rings.js";

export type { InkTool } from "./rings.js";
import type { PageChangeOptions, SaveStatus } from "./store.js";

export interface InkSettings {
  readonly tool: InkTool;
  readonly penColor: string;
  readonly highlighterColor: string;
  readonly width: number;
  readonly penDraws: boolean;
}

export interface PageViewProps {
  readonly page: NotePage;
  readonly sectionColor: string;
  readonly flow: boolean;
  /** Slide in as a new screen (narrow windows) instead of replacing content within the page. */
  readonly enterAsScreen: boolean;
  readonly warning: string | null;
  readonly status: SaveStatus;
  readonly ink: InkSettings;
  readonly leading: ReactNode;
  readonly surfaceRef: RefObject<HTMLDivElement | null>;
  readonly titleRef: RefObject<HTMLInputElement | null>;
  readonly change: (recipe: (page: NotePage) => NotePage, options?: PageChangeOptions) => void;
  readonly onRadial: (point: { x: number; y: number } | null) => void;
  readonly undo: () => void;
  readonly redo: () => void;
}

const dateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

const statusText: Record<SaveStatus, string> = {
  saved: "Saved",
  saving: "Saving…",
  unsaved: "Not saved: storage is full",
  unreadable: "Not saved: notebooks couldn't be read",
};

function surfaceSize(page: NotePage, flow: boolean): { width: number; height: number } {
  let width = 1200;
  let height = flow ? 0 : 900;
  if (!flow) {
    for (const item of page.items) {
      width = Math.max(width, item.x + item.width + 400);
      height = Math.max(height, item.y + 600);
    }
  }
  for (const stroke of page.ink) {
    for (let index = 0; index + 1 < stroke.points.length; index += 2) {
      width = Math.max(width, (stroke.points[index] ?? 0) + (flow ? 0 : 200));
      height = Math.max(height, (stroke.points[index + 1] ?? 0) + (flow ? stroke.width / 2 : 200));
    }
  }
  return { width, height };
}

function freeSpot(page: NotePage): { x: number; y: number } {
  const bottom = page.items.reduce((lowest, item) => Math.max(lowest, item.y + 160), 0);
  return { x: 0, y: page.items.length === 0 ? 0 : bottom };
}

const tableHtml = "<table><tr><td></td><td></td></tr><tr><td></td><td></td></tr></table><p></p>";

function lowestEdge(page: NotePage): number {
  return page.items.reduce(
    (bottom, item) => Math.max(bottom, item.y + (item.kind === "picture" ? item.width * 0.75 : 160)),
    0,
  );
}

/** Adds a picture below the note being edited, or below everything on the page. */
export function withPicture(page: NotePage, photo: PhotoName): NotePage {
  const editor = activeEditor();
  const owner = page.items.find((item) => item.id === editor?.dataset["noteEditor"]);
  const height = editor?.closest<HTMLElement>(".note-frame")?.offsetHeight ?? 0;
  const x = owner?.x ?? 0;
  let y = 0;
  if (owner) y = owner.y + height + 20;
  else if (page.items.length > 0) y = lowestEdge(page) + 20;
  return { ...page, items: [...page.items, { id: newId("picture"), kind: "picture", x, y, width: 320, photo }] };
}

/** Inserts a table at the caret, or returns the page with a new note that holds a table. */
export function withTable(page: NotePage): NotePage {
  if (activeEditor()) {
    insertTable();
    return page;
  }
  const y = page.items.length === 0 ? 0 : lowestEdge(page) + 20;
  return { ...page, items: [...page.items, textItem(0, y, 360, tableHtml)] };
}

function replaceItem(page: NotePage, id: string, recipe: (item: PageItem) => PageItem): NotePage {
  return { ...page, items: page.items.map((item) => (item.id === id ? recipe(item) : item)) };
}

export function PageView({
  page,
  sectionColor,
  flow,
  enterAsScreen,
  warning,
  status,
  ink,
  leading,
  surfaceRef,
  titleRef,
  change,
  onRadial,
  undo,
  redo,
}: PageViewProps): ReactElement {
  const rtl = useMetroDirection() === "rtl";
  const surfaceWidth = useSize(surfaceRef).width;
  const [focusItem, setFocusItem] = useState<string | null>(null);
  const [live, setLive] = useState<Stroke | null>(null);
  const drawing = useRef<{ id: number; erasing: boolean; stroke: Stroke } | null>(null);
  const article = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = article.current;
    if (!element) return;
    const controller = new AbortController();
    void (enterAsScreen ? enterPage : enterContent)([element], { signal: controller.signal });
    return () => controller.abort();
  }, [enterAsScreen]);
  const size = surfaceSize(page, flow);
  const created = new Date(page.created);
  const drawMode = ink.tool !== "type";
  const sectionStyle: MetroStyle = { "--section": sectionColor };

  function point(event: PointerEvent<HTMLElement>): { x: number; y: number; scale: number } {
    const box = event.currentTarget.getBoundingClientRect();
    const x = rtl ? box.right - event.clientX : event.clientX - box.left;
    const scale = flow && box.width > 0 ? size.width / box.width : 1;
    return {
      x: Math.min(size.width, Math.max(0, Math.round(x * scale))),
      y: Math.max(0, Math.round((event.clientY - box.top) * scale)),
      scale,
    };
  }

  function addNote(x: number, y: number): void {
    const item = textItem(Math.max(0, x - 8), Math.max(0, y - 14), 360);
    change((current) => ({ ...current, items: [...current.items, item] }), { history: false });
    setFocusItem(item.id);
  }

  function erase(x: number, y: number, radius: number): void {
    change(
      (current) => {
        const kept = current.ink.filter((stroke) => !hitsStroke(stroke, x, y, radius));
        return kept.length === current.ink.length ? current : { ...current, ink: kept };
      },
      { coalesce: "erase" },
    );
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>): void {
    const pen = event.pointerType === "pen" && ink.penDraws;
    const eraserButton = event.pointerType === "pen" && (event.buttons & 32) !== 0;
    if (drawing.current || (event.button !== 0 && !eraserButton) || (!drawMode && !pen)) return;
    if (!drawMode && event.target instanceof Element && event.target.closest(".note-grip, .note-resize")) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y, scale } = point(event);
    const tool = drawMode ? ink.tool : "pen";
    if (tool === "eraser" || eraserButton) {
      drawing.current = {
        id: event.pointerId,
        erasing: true,
        stroke: { id: "", color: "", width: 0, highlighter: false, points: [] },
      };
      erase(x, y, 8 * scale);
      return;
    }
    const highlighter = tool === "highlighter";
    const stroke: Stroke = {
      id: newId("ink"),
      color: highlighter ? ink.highlighterColor : ink.penColor,
      width: (highlighter ? Math.max(10, ink.width * 4) : ink.width) * scale,
      highlighter,
      points: [x, y],
    };
    drawing.current = { id: event.pointerId, erasing: false, stroke };
    setLive(stroke);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>): void {
    const state = drawing.current;
    if (state?.id !== event.pointerId) return;
    const { x, y, scale } = point(event);
    if (state.erasing) {
      erase(x, y, 8 * scale);
      return;
    }
    const stroke = { ...state.stroke, points: [...state.stroke.points, x, y] };
    drawing.current = { ...state, stroke };
    setLive(stroke);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>): void {
    const state = drawing.current;
    if (state?.id !== event.pointerId) return;
    drawing.current = null;
    setLive(null);
    if (!state.erasing) change((current) => ({ ...current, ink: [...current.ink, state.stroke] }));
  }

  function handleClick(event: MouseEvent<HTMLDivElement>): void {
    if (drawMode || event.target !== event.currentTarget) return;
    if (flow) {
      addBelow();
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const x = rtl ? box.right - event.clientX : event.clientX - box.left;
    addNote(Math.round(x), Math.round(event.clientY - box.top));
  }

  function addBelow(): void {
    const spot = freeSpot(page);
    addNote(spot.x + 8, spot.y + 14);
  }

  function geometry(id: string, next: Geometry, done: boolean): void {
    change(
      (current) => replaceItem(current, id, (item) => ({ ...item, ...next })),
      done ? {} : { coalesce: `move-${id}` },
    );
  }

  function remove(id: string): void {
    change((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }));
  }

  return (
    <article ref={article} className="page" aria-label={page.title.trim() || "Untitled page"} style={sectionStyle}>
      <Notice kind="warning" open={warning !== null} className="notes-warning">
        {warning}
      </Notice>
      <div className="page-scroll" data-flow={flow ? true : undefined}>
        <header className="page-head">
          {leading}
          <div className="page-heading">
            <input
              ref={titleRef}
              className="page-title"
              aria-label="Page title"
              placeholder="Untitled page"
              value={page.title}
              onChange={(event) => {
                const title = event.target.value;
                change((current) => ({ ...current, title }), { coalesce: "title" });
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  const first = page.items.find((item) => item.kind === "text");
                  if (first)
                    document.querySelector<HTMLElement>(`[data-note-editor="${CSS.escape(first.id)}"]`)?.focus();
                  else addNote(8, 14);
                }
              }}
            />
            <p className="page-date">
              <time dateTime={created.toISOString()}>{dateFormat.format(created)}</time>
              <time dateTime={created.toISOString()}>{timeFormat.format(created)}</time>
            </p>
          </div>
          <output className="page-status" data-status={status}>
            {statusText[status]}
          </output>
        </header>
        <button type="button" className="page-add-note" onClick={addBelow}>
          Add a note
        </button>
        <div
          ref={surfaceRef}
          className="page-surface"
          data-tool={ink.tool}
          style={
            flow
              ? { minBlockSize: `max(50dvb, ${(size.height * surfaceWidth) / size.width}px)` }
              : { inlineSize: `${size.width}px`, blockSize: `${size.height}px` }
          }
          onClick={handleClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onLostPointerCapture={(event) => {
            if (drawing.current?.id !== event.pointerId) return;
            drawing.current = null;
            setLive(null);
          }}
        >
          {page.items.map((item) =>
            item.kind === "text" ? (
              <NoteBox
                key={item.id}
                item={item}
                flow={flow}
                focusOnMount={focusItem === item.id}
                onContent={(content) =>
                  change(
                    (current) => replaceItem(current, item.id, (entry) => ({ ...entry, content })),
                    takeCommandChange() ? {} : { coalesce: `type-${item.id}` },
                  )
                }
                onGeometry={(next, done) => geometry(item.id, next, done)}
                onDelete={() => remove(item.id)}
                onEmptyBlur={() => {
                  setFocusItem(null);
                  change((current) => ({ ...current, items: current.items.filter((entry) => entry.id !== item.id) }), {
                    history: false,
                  });
                }}
                onRadial={onRadial}
                onUndo={undo}
                onRedo={redo}
              />
            ) : (
              <PictureBox
                key={item.id}
                item={item}
                flow={flow}
                onGeometry={(next, done) => geometry(item.id, next, done)}
                onDelete={() => remove(item.id)}
              />
            ),
          )}
          <InkLayer
            strokes={page.ink}
            live={live}
            width={size.width}
            height={flow ? Math.max(size.height, 1) : size.height}
            fit={flow}
          />
          {page.items.length === 0 && page.ink.length === 0 && (
            <p className="page-empty" aria-hidden="true">
              Click anywhere to start typing.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
