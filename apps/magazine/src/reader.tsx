import {
  AppBar,
  AppBarButton,
  AppBarMenuItem,
  ContextMenu,
  FlipView,
  Flyout,
  IconButton,
  Menu,
  MenuCheckboxItem,
  MenuItem,
  MenuSeparator,
  SemanticZoom,
  useCharms,
  useEvent,
  useMetroDirection,
  useMetroPlatform,
  usePrefersReducedMotion,
  useSize,
  useToasts,
} from "@nmnmcc/metro";
import type { ContextMenuAnchor, MetroStyle } from "@nmnmcc/metro";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactElement } from "react";
import { flushSync } from "react-dom";

import { findMatches } from "./documents.js";
import type { PaperDocument, TextMatch } from "./documents.js";
import { Annotations, Bookmarks, DocumentInfo, FindBar, HighlightColors } from "./panels.js";
import { Paper } from "./paper.js";
import { docState, newId, setOptions, updateDoc, useReaderData } from "./store.js";
import type { Highlight, HighlightColor, Note, Rotation, TextSpan, ViewMode } from "./store.js";
import { offsetAtPoint, offsetsFor, rangeFor } from "./text-ranges.js";
import { LivePage, Thumbnail, frameFor } from "./viewer.js";

import paperStyles from "./paper.css?inline";

type Zoom = "auto" | "width" | "page" | number;

type Anchor =
  | {
      readonly kind: "point";
      readonly page: number;
      readonly fx: number;
      readonly fy: number;
      readonly x: number;
      readonly y: number;
    }
  | { readonly kind: "ratio"; readonly rx: number; readonly ry: number }
  | { readonly kind: "page" };

interface SelectionMenu {
  readonly span: TextSpan;
  readonly text: string;
  readonly anchor: ContextMenuAnchor;
  readonly highlighted: string | null;
}

const maxScale = 5;
const zoomStep = 1.25;
const noHighlights: readonly Highlight[] = [];
const noNotes: readonly Note[] = [];
const noMatches: readonly TextMatch[] = [];
const editable = "input, textarea, select, [contenteditable]";
const overlay = "dialog, [popover], [role='menu']";
const viewNames: readonly (readonly [ViewMode, string])[] = [
  ["one", "One page"],
  ["two", "Two pages"],
  ["continuous", "Continuous"],
];

function spreadsFor(view: ViewMode, count: number): readonly (readonly number[])[] {
  if (view !== "two") return Array.from({ length: count }, (_, index) => [index]);
  const spreads: number[][] = [[0]];
  for (let index = 1; index < count; index += 2) spreads.push(index + 1 < count ? [index, index + 1] : [index]);
  return spreads;
}

function byPage<T extends { readonly page: number }>(entries: readonly T[]): ReadonlyMap<number, readonly T[]> {
  const map = new Map<number, T[]>();
  for (const entry of entries) map.set(entry.page, [...(map.get(entry.page) ?? []), entry]);
  return map;
}

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

async function imageDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load the document image");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read the document image"));
    });
    reader.addEventListener("error", () =>
      reject(new Error("Could not read the document image", { cause: reader.error })),
    );
    reader.readAsDataURL(blob);
  });
}

function scrollFromLeft(element: HTMLElement): number {
  return (
    element.scrollLeft + (getComputedStyle(element).direction === "rtl" ? element.scrollWidth - element.clientWidth : 0)
  );
}

function scrollToLeft(element: HTMLElement, offset: number): void {
  element.scrollLeft += offset - scrollFromLeft(element);
}

function turnRight(rotation: Rotation): Rotation {
  switch (rotation) {
    case 0:
      return 90;
    case 90:
      return 180;
    case 180:
      return 270;
    case 270:
      return 0;
  }
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const overlaps = (a: TextSpan, b: TextSpan): boolean => a.page === b.page && a.start < b.end && b.start < a.end;

export interface ReaderProps {
  readonly doc: PaperDocument;
  readonly openDocs: readonly PaperDocument[];
  readonly onSwitch: (id: string) => void;
  readonly onClose: (id: string) => void;
  readonly onBrowse: () => void;
}

/** The document view: pages on a dark surround, with find, zoom, views, annotations and the app bars. */
export function Reader({ doc, openDocs, onSwitch, onClose, onBrowse }: ReaderProps): ReactElement {
  const { data } = useReaderData();
  const state = docState(data, doc.id);
  const { options } = data;
  const phone = useMetroPlatform() === "phone";
  const rtl = useMetroDirection() === "rtl";
  const reduced = usePrefersReducedMotion();
  const toasts = useToasts();
  const zoomRoot = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLElement>(null);
  const flip = useRef<HTMLDivElement>(null);
  const printRoot = useRef<HTMLDivElement>(null);
  const findInput = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const pending = useRef<Anchor | null>(null);
  const picked = useRef<number | null>(null);
  const barsAtPress = useRef(false);
  const size = useSize(zoomRoot);
  const scrollSize = useSize(scroller);
  const count = doc.pages.length;
  const narrow = phone || (size.width > 0 && size.width < 500);
  const view: ViewMode = narrow ? "continuous" : (state.view ?? options.defaultView);
  const { rotation } = state;

  const [zoom, setZoom] = useState<Zoom>("auto");
  const [page, setPage] = useState(() => Math.min(state.page, count - 1));
  const [zoomedOut, setZoomedOut] = useState(false);
  const [barsOpen, setBarsOpen] = useState(false);
  const [find, setFind] = useState<{ readonly query: string; readonly index: number } | null>(null);
  const [menu, setMenu] = useState<SelectionMenu | null>(null);
  const [openNote, setOpenNote] = useState<string | null>(null);
  const [picker, setPicker] = useState<{ readonly id: string; readonly x: number; readonly y: number } | null>(null);
  /** The point the user tapped on a highlight; the color picker opens below it. */
  const [point, setPoint] = useState<HTMLSpanElement | null>(null);
  const [printing, setPrinting] = useState(false);

  const turned = rotation % 180 !== 0;
  const pageWidth = turned ? doc.size.height : doc.size.width;
  const pageHeight = turned ? doc.size.width : doc.size.height;
  const pad = narrow ? 8 : 40;
  const gap = narrow ? 8 : 20;
  const spreadGap = 8;
  const columns = view === "two" ? 2 : 1;
  const width = view === "continuous" && scrollSize.width > 0 ? scrollSize.width : size.width;
  const available = Math.max(1, width - 2 * pad - (columns - 1) * spreadGap);
  const fitWidth = Math.max(0.05, available / (pageWidth * columns));
  const fitPage = Math.min(fitWidth, Math.max(0.05, (size.height - 2 * pad) / pageHeight));
  const auto = view === "continuous" ? (narrow ? fitWidth : Math.min(fitWidth, 1)) : fitPage;
  const minScale = Math.min(fitPage, auto);
  const resolveZoom = (value: Zoom): number =>
    value === "auto"
      ? auto
      : value === "width"
        ? fitWidth
        : value === "page"
          ? fitPage
          : clamp(value, minScale, maxScale);
  const scale = resolveZoom(zoom);
  const atMin = scale <= minScale * 1.001;
  const frame = frameFor(doc, scale, rotation);
  const unit = frame.height + gap;
  const ready = size.width > 0;

  const spreads = useMemo(() => spreadsFor(view, count), [view, count]);
  const spreadIndex = Math.max(
    0,
    spreads.findIndex((spread) => spread.includes(page)),
  );
  const pageIds = useMemo(() => doc.pages.map((_, index) => `page-${index}`), [doc]);

  const matches = useMemo(() => (find ? findMatches(doc, find.query) : []), [doc, find]);
  const current = find && matches.length > 0 ? (matches[find.index % matches.length] ?? null) : null;
  const matchesByPage = useMemo(() => byPage(matches), [matches]);
  const highlightsByPage = useMemo(() => byPage(state.highlights), [state.highlights]);
  const notesByPage = useMemo(() => byPage(state.notes), [state.notes]);

  const visibleSpread = (): HTMLElement | null =>
    flip.current?.querySelector<HTMLElement>(".metro-flip-view-item:not([inert]) .reader-spread-scroll") ?? null;

  const focusCanvas = useEvent(() => {
    const canvas =
      view === "continuous" ? scroller.current : flip.current?.querySelector<HTMLElement>(".metro-flip-view-scroller");
    canvas?.focus({ preventScroll: true });
  });

  const capture = useEvent((at?: { x: number; y: number }): Anchor => {
    const element = view === "continuous" ? scroller.current : visibleSpread();
    if (!element) return { kind: "page" };
    const box = element.getBoundingClientRect();
    const leftEdge = box.left + element.clientLeft;
    const x = (at?.x ?? leftEdge + element.clientWidth / 2) - leftEdge;
    const y = (at?.y ?? box.top + element.clientHeight / 2) - box.top;
    if (view !== "continuous") {
      return {
        kind: "ratio",
        rx: (scrollFromLeft(element) + x) / Math.max(1, element.scrollWidth),
        ry: (element.scrollTop + y) / Math.max(1, element.scrollHeight),
      };
    }
    const top = element.scrollTop + y - pad;
    const index = clamp(Math.floor(top / unit), 0, count - 1);
    const track = Math.max(element.clientWidth, frame.width + 2 * pad);
    const left = (track - frame.width) / 2;
    return {
      kind: "point",
      page: index,
      fy: clamp((top - index * unit) / frame.height, 0, 1),
      fx: (scrollFromLeft(element) + x - left) / frame.width,
      x,
      y,
    };
  });

  const applyZoom = useEvent((next: Zoom, at?: { x: number; y: number }) => {
    pending.current = resolveZoom(next) === scale ? null : capture(at);
    setZoom(next);
  });

  const zoomBy = useEvent((factor: number, at?: { x: number; y: number }) => {
    applyZoom(clamp(scale * factor, minScale, maxScale), at);
  });

  const goTo = useEvent((target: number, smooth = false) => {
    const next = clamp(target, 0, count - 1);
    setPage(next);
    if (view === "continuous") {
      scroller.current?.scrollTo({ top: next * unit, behavior: smooth && !reduced ? "smooth" : "instant" });
    }
  });

  const place = useEvent((geometry: string) => {
    const anchor = pending.current;
    pending.current = null;
    if (!geometry) return;
    if (view === "continuous") {
      const element = scroller.current;
      if (!element) return;
      if (anchor?.kind === "point") {
        const track = Math.max(element.clientWidth, frame.width + 2 * pad);
        element.scrollTop = pad + anchor.page * unit + anchor.fy * frame.height - anchor.y;
        scrollToLeft(element, (track - frame.width) / 2 + anchor.fx * frame.width - anchor.x);
      } else if (anchor?.kind === "page" || anchor === null) {
        element.scrollTop = page * unit;
      }
      return;
    }
    const element = visibleSpread();
    if (!element) return;
    if (anchor?.kind === "ratio") {
      scrollToLeft(element, anchor.rx * element.scrollWidth - element.clientWidth / 2);
      element.scrollTop = anchor.ry * element.scrollHeight - element.clientHeight / 2;
    }
  });

  // Only geometry changes re-place the view; scrolling sets the page, not the other way round.
  const geometry = ready ? `${view} ${scale} ${rotation}` : "";
  useLayoutEffect(() => place(geometry), [geometry, place]);

  useEffect(() => {
    const element = scroller.current;
    if (!element || view !== "continuous") return;
    let frameId = 0;
    const scrolled = (): void => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        const end = element.scrollHeight - element.clientHeight;
        const index =
          end > 0 && element.scrollTop >= end - 1
            ? count - 1
            : clamp(Math.floor((element.scrollTop + element.clientHeight * 0.35 - pad + gap / 2) / unit), 0, count - 1);
        setPage(index);
      });
    };
    element.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      cancelAnimationFrame(frameId);
      element.removeEventListener("scroll", scrolled);
    };
  }, [view, unit, pad, gap, count]);

  useEffect(() => {
    updateDoc(doc.id, (entry) => (entry.page === page ? entry : { ...entry, page }));
  }, [doc.id, page]);

  // Coming back from the page overview: open the picked page.
  useLayoutEffect(() => {
    if (zoomedOut || picked.current === null) return;
    const target = picked.current;
    picked.current = null;
    goTo(target);
  }, [zoomedOut, goTo]);

  // Ctrl + wheel and pinch zoom the pages; past the smallest size they hand over to the page overview.
  const wheelZoom = useEvent((event: WheelEvent) => {
    if (zoomedOut || !event.ctrlKey || event.deltaY === 0 || (event.deltaY > 0 && atMin)) return;
    event.preventDefault();
    event.stopPropagation();
    const step = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 33 : event.deltaY;
    zoomBy(Math.exp(-clamp(step, -120, 120) * 0.0022), { x: event.clientX, y: event.clientY });
  });
  const getScale = useEvent(() => scale);
  const pinchZoom = useEvent((next: number, at: { x: number; y: number }) => {
    if (zoomedOut) return false;
    if (next < minScale * 0.8) {
      setZoomedOut(true);
      return false;
    }
    applyZoom(clamp(next, minScale, maxScale), at);
    return true;
  });
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    let pinch: { distance: number; scale: number } | null = null;
    let frameId = 0;
    const distance = (touches: TouchList): number => {
      const [a, b] = [touches[0], touches[1]];
      return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
    };
    const start = (event: TouchEvent): void => {
      cancelAnimationFrame(frameId);
      pinch = event.touches.length === 2 ? { distance: distance(event.touches), scale: getScale() } : null;
    };
    const move = (event: TouchEvent): void => {
      if (!pinch || event.touches.length !== 2) return;
      event.preventDefault();
      const [a, b] = [event.touches[0], event.touches[1]];
      if (!a || !b) return;
      const next = (pinch.scale * distance(event.touches)) / Math.max(1, pinch.distance);
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        if (!pinchZoom(next, { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })) pinch = null;
      });
    };
    const end = (event: TouchEvent): void => {
      if (event.touches.length < 2) pinch = null;
    };
    element.addEventListener("wheel", wheelZoom, { passive: false });
    element.addEventListener("touchstart", start, { passive: true });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", end);
    element.addEventListener("touchcancel", end);
    return () => {
      cancelAnimationFrame(frameId);
      element.removeEventListener("wheel", wheelZoom);
      element.removeEventListener("touchstart", start);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", end);
      element.removeEventListener("touchcancel", end);
    };
  }, [wheelZoom, getScale, pinchZoom]);

  const readSelection = useEvent((): SelectionMenu | null => {
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    const node = range.startContainer;
    const element = node instanceof Element ? node : node.parentElement;
    const paper = element?.closest<HTMLElement>(".reader-page .paper");
    const root = paper?.querySelector(".paper-text");
    if (!paper || !root) return null;
    const offsets = offsetsFor(root, range);
    if (!offsets) return null;
    const span = { page: Number(paper.dataset["pageIndex"]), ...offsets };
    const box = range.getBoundingClientRect();
    return {
      span,
      text: selection.toString(),
      anchor: { x: box.left, y: box.top, width: box.width, height: box.height },
      highlighted: state.highlights.find((entry) => overlaps(entry, span))?.id ?? null,
    };
  });

  const showSelectionMenu = useEvent(() => {
    const selection = readSelection();
    if (selection) setMenu(selection);
    return selection !== null;
  });

  const openFind = useEvent((query?: string) => {
    if (query === undefined && find) {
      findInput.current?.focus();
      findInput.current?.select();
      return;
    }
    setBarsOpen(false);
    setZoomedOut(false);
    setFind((previous) => {
      const text = query ?? previous?.query ?? "";
      const found = findMatches(doc, text);
      const index = Math.max(
        0,
        found.findIndex((match) => match.page >= page),
      );
      return { query: text, index };
    });
  });

  const stepFind = useEvent((delta: number) => {
    if (!find || matches.length === 0) return;
    const index = (find.index + delta + matches.length) % matches.length;
    setFind({ ...find, index });
    const match = matches[index];
    if (match) goTo(match.page);
  });

  const follow = useEvent((match: TextMatch | null): (() => void) | undefined => {
    if (!match) return;
    if (match.page !== page) goTo(match.page);
    const frameId = requestAnimationFrame(() => {
      const root = stage.current?.querySelector(`[data-metro-anchor="page-${match.page}"] .paper-text`);
      const range = root ? rangeFor(root, match.start, match.end) : null;
      const container = view === "continuous" ? scroller.current : visibleSpread();
      if (!range || !container) return;
      const box = range.getBoundingClientRect();
      const bounds = container.getBoundingClientRect();
      const margin = 96;
      if (box.top < bounds.top + margin || box.bottom > bounds.bottom - margin) {
        container.scrollBy({ top: box.top - bounds.top - bounds.height / 2 });
      }
      if (box.left < bounds.left || box.right > bounds.right) {
        container.scrollBy({ left: box.left - bounds.left - bounds.width / 2 });
      }
    });
    return () => cancelAnimationFrame(frameId);
  });

  useEffect(() => follow(current), [current, follow]);

  const rotate = (): void => {
    pending.current = { kind: "page" };
    updateDoc(doc.id, (entry) => ({ ...entry, rotation: turnRight(entry.rotation) }));
  };

  const changeView = (next: ViewMode): void => {
    pending.current = { kind: "page" };
    setZoom("auto");
    updateDoc(doc.id, (entry) => ({ ...entry, view: next }));
  };

  const toggleBookmark = (target = page): void =>
    updateDoc(doc.id, (entry) => ({
      ...entry,
      bookmarks: entry.bookmarks.includes(target)
        ? entry.bookmarks.filter((value) => value !== target)
        : [...entry.bookmarks, target],
    }));

  const addHighlight = (span: TextSpan, color: HighlightColor): void =>
    updateDoc(doc.id, (entry) => ({
      ...entry,
      highlights: [
        ...entry.highlights.filter((existing) => !overlaps(existing, span)),
        { id: newId("highlight"), ...span, color },
      ],
    }));

  const removeHighlight = (id: string): void =>
    updateDoc(doc.id, (entry) => ({ ...entry, highlights: entry.highlights.filter((existing) => existing.id !== id) }));

  const addNote = (span: TextSpan): void => {
    const id = newId("note");
    updateDoc(doc.id, (entry) => ({
      ...entry,
      notes: [...entry.notes, { id, ...span, text: "", created: Date.now() }],
    }));
    setOpenNote(id);
  };

  const changeNote = useEvent((id: string, text: string) =>
    updateDoc(doc.id, (entry) => ({
      ...entry,
      notes: entry.notes.map((note) => (note.id === id ? { ...note, text } : note)),
    })),
  );

  const deleteNote = useEvent((id: string) =>
    updateDoc(doc.id, (entry) => ({ ...entry, notes: entry.notes.filter((note) => note.id !== id) })),
  );

  const selectNote = useEvent((id: string | null) => setOpenNote(id));

  const renderAll = async (): Promise<string> => {
    flushSync(() => setPrinting(true));
    const copy = printRoot.current?.cloneNode(true);
    flushSync(() => setPrinting(false));
    if (!(copy instanceof HTMLElement)) return "";
    const sources = new Map<string, Promise<string>>();
    await Promise.all(
      Array.from(copy.querySelectorAll("img"), async (image) => {
        const url = image.src;
        const source = sources.get(url) ?? imageDataUrl(url);
        sources.set(url, source);
        image.src = await source;
      }),
    );
    return copy.innerHTML;
  };

  const saveAs = async (): Promise<void> => {
    try {
      const pages = await renderAll();
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title><style>${paperStyles}body{margin:0;background:#3a3a3a}.reader-print-sheet{inline-size:max-content;margin:24px auto}</style></head><body>${pages}</body></html>`;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      link.download = `${doc.title}.html`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      toasts.show({ title: "Could not save the document" });
    }
  };

  useEffect(() => {
    const before = (): void => flushSync(() => setPrinting(true));
    const after = (): void => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  useCharms({
    search: { placeholder: `Find in ${doc.title}`, onSearch: (query) => openFind(query) },
    share: {
      data: () => {
        const text = document.getSelection()?.toString().trim();
        return { title: doc.title, text: text !== undefined && text.length > 0 ? text : doc.subject };
      },
    },
    devices: { print: true },
  });

  const keyDown = useEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(overlay)) return;
    const editing = Boolean(target?.closest(editable) && !target.closest(".reader-find"));
    if (editing) return;
    const command = event.ctrlKey || event.metaKey;
    if (command && !event.altKey) {
      const key = event.key.toLowerCase();
      if (key === "f") {
        event.preventDefault();
        openFind();
      } else if (key === "=" || key === "+") {
        event.preventDefault();
        if (zoomedOut) setZoomedOut(false);
        else zoomBy(zoomStep);
      } else if (key === "-" || key === "_") {
        event.preventDefault();
        if (zoomedOut) return;
        if (atMin) setZoomedOut(true);
        else zoomBy(1 / zoomStep);
      } else if (key === "0") {
        event.preventDefault();
        applyZoom("auto");
      }
      return;
    }
    if (event.key === "F3") {
      event.preventDefault();
      if (find) stepFind(event.shiftKey ? -1 : 1);
      else openFind();
      return;
    }
    if (zoomedOut || target?.closest(`${editable}, .metro-app-bar`)) return;
    if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
      if (showSelectionMenu()) event.preventDefault();
      return;
    }
    if (event.altKey || event.shiftKey) return;
    const last = view === "continuous" ? count - 1 : (spreads.at(-1)?.[0] ?? 0);
    const step = view === "two" ? (spreads[spreadIndex + 1]?.[0] ?? page) : page + 1;
    const back = view === "two" ? (spreads[spreadIndex - 1]?.[0] ?? 0) : page - 1;
    const wide =
      view === "continuous" && (scroller.current?.scrollWidth ?? 0) > (scroller.current?.clientWidth ?? 0) + 1;
    const moves: Record<string, number | undefined> = {
      PageDown: step,
      PageUp: back,
      Home: 0,
      End: last,
      ...(wide ? {} : { ArrowRight: rtl ? back : step, ArrowLeft: rtl ? step : back }),
      ...(view === "continuous" ? {} : { ArrowDown: step, ArrowUp: back }),
    };
    const destination = moves[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    goTo(destination, true);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent): void => keyDown(event);
    const press = (event: PointerEvent): void => {
      if (event.button === 2) barsAtPress.current = barsOpen;
    };
    window.addEventListener("keydown", listener);
    window.addEventListener("pointerdown", press, { capture: true });
    return () => {
      window.removeEventListener("keydown", listener);
      window.removeEventListener("pointerdown", press, { capture: true });
    };
  }, [keyDown, barsOpen]);

  // The scroller takes focus so arrow keys and Space scroll the pages.
  useEffect(() => {
    if (!ready || document.activeElement !== document.body) return;
    const canvas =
      view === "continuous" ? scroller.current : flip.current?.querySelector<HTMLElement>(".metro-flip-view-scroller");
    canvas?.focus({ preventScroll: true });
  }, [ready, view]);

  const pointerUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (
      event.button !== 0 ||
      !(event.target instanceof Element) ||
      event.target.closest(`button, a, ${editable}, ${overlay}`)
    )
      return;
    const { clientX, clientY } = event;
    const target = event.target;
    window.setTimeout(() => {
      if (!target.isConnected) return;
      if (showSelectionMenu()) return;
      const paper = target.closest<HTMLElement>(".reader-page .paper");
      const root = paper?.querySelector(".paper-text");
      if (!paper || !root) return;
      const offset = offsetAtPoint(root, clientX, clientY);
      const index = Number(paper.dataset["pageIndex"]);
      const hit =
        offset === null
          ? undefined
          : state.highlights.find((entry) => entry.page === index && entry.start <= offset && offset < entry.end);
      if (hit) setPicker({ id: hit.id, x: clientX, y: clientY });
    }, 0);
  };

  const contextMenu = (event: ReactMouseEvent<HTMLDivElement>): void => {
    if (!(event.target instanceof Element) || event.target.closest("button, a, input, textarea")) return;
    event.preventDefault();
    if (showSelectionMenu()) return;
    setBarsOpen(!barsAtPress.current);
  };

  const renderPage = (index: number): ReactElement => (
    <LivePage
      key={`page-${index}`}
      doc={doc}
      index={index}
      frame={frame}
      highlights={highlightsByPage.get(index) ?? noHighlights}
      notes={notesByPage.get(index) ?? noNotes}
      matches={matchesByPage.get(index) ?? noMatches}
      current={current?.page === index ? current : null}
      bookmarked={state.bookmarks.includes(index)}
      openNote={openNote}
      onOpenNote={selectNote}
      onNoteChange={changeNote}
      onNoteDelete={deleteNote}
    />
  );

  const thumbWidth = narrow ? 120 : 150;
  const trackStyle: MetroStyle = { padding: pad, gap, "--track-width": `${frame.width + 2 * pad}px` };
  const overview = (
    <div className="reader-overview" data-axis={view === "continuous" ? "vertical" : "horizontal"}>
      {pageIds.map((id, index) => (
        <button
          key={id}
          type="button"
          data-metro-anchor={id}
          className="reader-thumb"
          aria-label={`Page ${index + 1}`}
          aria-current={index === page ? "page" : undefined}
          onClick={() => {
            picked.current = index;
          }}
        >
          <Thumbnail
            doc={doc}
            index={index}
            width={thumbWidth}
            rotation={rotation}
            bookmarked={state.bookmarks.includes(index)}
          />
          <span className="reader-thumb-label">{index + 1}</span>
        </button>
      ))}
    </div>
  );

  const spread = spreads[spreadIndex] ?? [page];
  const position =
    spread.length > 1 ? `${(spread[0] ?? 0) + 1}–${(spread[1] ?? 0) + 1} / ${count}` : `${page + 1} / ${count}`;
  const pickedHighlight = picker ? state.highlights.find((entry) => entry.id === picker.id) : undefined;
  const viewMenu = (
    <Menu key="view" trigger={<AppBarButton icon="document" label="View" keepOpen />}>
      {viewNames.map(([value, label]) => (
        <MenuCheckboxItem key={value} checked={view === value} onCheckedChange={() => changeView(value)}>
          {label}
        </MenuCheckboxItem>
      ))}
      <MenuSeparator />
      <MenuItem onClick={() => applyZoom("width")}>Fit width</MenuItem>
      <MenuItem onClick={() => applyZoom("page")}>Fit page</MenuItem>
    </Menu>
  );

  return (
    <main
      className="reader"
      data-shadows={options.shadows || undefined}
      data-narrow={narrow || undefined}
      data-printing={printing || undefined}
    >
      <title>{`${doc.title} - Reader`}</title>
      {/* The document fills the screen, so its name is a heading for assistive technology only. */}
      <h1 className="metro-visually-hidden">{doc.title}</h1>
      {find && (
        <FindBar
          input={findInput}
          query={find.query}
          total={matches.length}
          index={matches.length > 0 ? find.index % matches.length : 0}
          onQueryChange={(query) => openFind(query)}
          onStep={stepFind}
          onClose={() => {
            setFind(null);
            focusCanvas();
          }}
        />
      )}
      <SemanticZoom
        ref={zoomRoot}
        className="reader-zoom"
        label={`Pages of ${doc.title}`}
        zoomedOut={zoomedOut}
        onZoomedOutChange={setZoomedOut}
        locked={!zoomedOut && !atMin}
        zoomOutLabel="Show all pages"
        zoomFactor={0.6}
        axis={view === "continuous" ? "vertical" : "responsive"}
        overview={overview}
        onKeyDown={(event) => {
          if (!zoomedOut && (event.key === "=" || event.key === "+")) {
            keyDown(event.nativeEvent);
            if (event.nativeEvent.defaultPrevented) event.preventDefault();
          }
        }}
      >
        <div ref={stage} className="reader-stage" onPointerUp={pointerUp} onContextMenu={contextMenu}>
          {view === "continuous" ? (
            <section
              ref={scroller}
              className="reader-scroller"
              aria-label={`${doc.title}, page ${page + 1} of ${count}`}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users scroll the document
              tabIndex={0}
            >
              <div className="reader-track" style={trackStyle}>
                {pageIds.map((_, index) => renderPage(index))}
              </div>
            </section>
          ) : (
            <FlipView
              ref={flip}
              className="reader-flip"
              label={`${doc.title}, ${position}`}
              items={spreads}
              getKey={(entry) => entry.join("-")}
              value={spreadIndex}
              onValueChange={(index) => setPage(spreads[index]?.[0] ?? 0)}
              transition="slide"
              overscan={1}
              positionLabel={(index) => {
                const pages = spreads[index - 1] ?? [];
                return pages.length > 1
                  ? `Pages ${(pages[0] ?? 0) + 1} and ${(pages[1] ?? 0) + 1} of ${count}`
                  : `Page ${(pages[0] ?? 0) + 1} of ${count}`;
              }}
              renderItem={(entry) => (
                <div className="reader-spread-scroll">
                  <div className="reader-spread" style={{ padding: pad, gap: spreadGap }} data-metro-no-swipe="">
                    {entry.map((index) => renderPage(index))}
                  </div>
                </div>
              )}
            />
          )}
        </div>
      </SemanticZoom>
      <div key={page} className="reader-page-number" hidden={zoomedOut} aria-hidden="true">
        {position}
      </div>
      <div className="metro-visually-hidden" aria-live="polite" aria-atomic="true">
        {view === "continuous" && !zoomedOut ? `Page ${page + 1} of ${count}` : ""}
      </div>
      <ContextMenu
        label="Selected text"
        open={menu !== null}
        onOpenChange={(open) => {
          if (!open) setMenu(null);
        }}
        anchor={menu?.anchor}
        items={
          <>
            <MenuItem
              onClick={() => {
                if (menu) void navigator.clipboard.writeText(menu.text).catch(() => null);
              }}
            >
              Copy
            </MenuItem>
            {menu?.highlighted ? (
              <MenuItem
                onClick={() => {
                  if (menu.highlighted) removeHighlight(menu.highlighted);
                  document.getSelection()?.removeAllRanges();
                }}
              >
                Remove highlight
              </MenuItem>
            ) : (
              <MenuItem
                onClick={() => {
                  if (menu) addHighlight(menu.span, options.highlight);
                  document.getSelection()?.removeAllRanges();
                }}
              >
                Highlight
              </MenuItem>
            )}
            <MenuItem
              onClick={() => {
                if (menu) addNote(menu.span);
                document.getSelection()?.removeAllRanges();
              }}
            >
              Add a note
            </MenuItem>
          </>
        }
      />
      {picker && (
        <span
          ref={setPoint}
          className="reader-point"
          style={{ insetInlineStart: rtl ? `calc(100vi - ${picker.x}px - 1px)` : picker.x, insetBlockStart: picker.y }}
        />
      )}
      <Flyout
        title="Highlight"
        placement="bottom"
        open={pickedHighlight !== undefined}
        onOpenChange={(open) => {
          if (!open) setPicker(null);
        }}
        anchor={point}
      >
        {(close) =>
          pickedHighlight && (
            <HighlightColors
              value={pickedHighlight.color}
              onPick={(color) => {
                setOptions({ highlight: color });
                updateDoc(doc.id, (entry) => ({
                  ...entry,
                  highlights: entry.highlights.map((item) =>
                    item.id === pickedHighlight.id ? { ...item, color } : item,
                  ),
                }));
                close();
              }}
              onRemove={() => {
                removeHighlight(pickedHighlight.id);
                close();
              }}
            />
          )
        }
      </Flyout>
      {!phone && (
        <AppBar
          edge="top"
          label="Open files"
          trigger={false}
          open={barsOpen}
          onOpenChange={setBarsOpen}
          className="reader-top-bar"
          create={<AppBarButton icon="add" label="Open" onClick={onBrowse} />}
        >
          <ul className="reader-tabs" aria-label="Open files">
            {openDocs.map((entry) => {
              const saved = docState(data, entry.id);
              const here = entry.id === doc.id;
              return (
                <li key={entry.id} className="reader-tab" data-current={here || undefined}>
                  <button
                    type="button"
                    className="reader-tab-open metro-press"
                    aria-current={here ? "page" : undefined}
                    onClick={() => {
                      setBarsOpen(false);
                      if (!here) onSwitch(entry.id);
                    }}
                  >
                    <span className="reader-tab-thumb">
                      <Thumbnail
                        doc={entry}
                        index={here ? page : Math.min(saved.page, entry.pages.length - 1)}
                        width={96}
                        rotation={saved.rotation}
                      />
                    </span>
                    <span className="reader-tab-name">{entry.title}</span>
                  </button>
                  <IconButton
                    icon="close"
                    label={`Close ${entry.title}`}
                    className="reader-tab-close"
                    onClick={() => onClose(entry.id)}
                  />
                </li>
              );
            })}
          </ul>
        </AppBar>
      )}
      <AppBar
        label="Document commands"
        triggerLabel="Show commands"
        triggerPlacement="corner"
        moreLabel="More"
        open={barsOpen}
        onOpenChange={setBarsOpen}
        start={<AppBarButton icon="search" label="Find" onClick={() => openFind()} />}
      >
        {!narrow && viewMenu}
        <AppBarButton key="rotate" icon="rotate" label="Rotate" keepOpen onClick={rotate} />
        <Flyout
          key="info"
          title="Info"
          className="reader-flyout"
          trigger={<AppBarButton icon="info" label="Info" keepOpen />}
        >
          <DocumentInfo doc={doc} />
        </Flyout>
        <Flyout
          key="bookmarks"
          title="Bookmarks"
          className="reader-flyout"
          trigger={<AppBarButton icon="bookmark" label="Bookmarks" keepOpen />}
        >
          {(close) => (
            <Bookmarks
              doc={doc}
              state={state}
              page={page}
              onToggle={() => toggleBookmark()}
              onGo={(target) => {
                close();
                setBarsOpen(false);
                goTo(target);
              }}
              onRemove={toggleBookmark}
            />
          )}
        </Flyout>
        <Flyout
          key="notes"
          title="Notes"
          className="reader-flyout"
          trigger={<AppBarButton icon="comment" label="Notes" keepOpen />}
        >
          {(close) => (
            <Annotations
              doc={doc}
              state={state}
              onGo={(target, id) => {
                close();
                setBarsOpen(false);
                goTo(target);
                if (id.startsWith("note")) setOpenNote(id);
              }}
              onRemoveHighlight={removeHighlight}
            />
          )}
        </Flyout>
        <AppBarMenuItem key="save" label="Save as" onClick={() => void saveAs()} />
        <AppBarMenuItem key="print" label="Print" onClick={() => window.print()} />
        {phone && <AppBarMenuItem key="open" label="Open" onClick={onBrowse} />}
        <AppBarMenuItem key="close" label="Close file" onClick={() => onClose(doc.id)} />
      </AppBar>
      {printing && (
        <div ref={printRoot} className="reader-print" aria-hidden="true">
          {pageIds.map((id, index) => (
            <div key={id} className="reader-print-sheet">
              <Paper doc={doc} index={index} />
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
