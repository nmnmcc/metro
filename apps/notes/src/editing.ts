/*
 * Formatting for note containers. Each note is a rich text editor; the note that last had focus is the active one,
 * and the radial menu runs its commands on that note's own document, at the selection it last had.
 */

import { richTextExtensionState, richTextTables } from "@nmnmcc/metro-controls";
import type { RichTextEditorCommands, RichTextFormatState } from "@nmnmcc/metro-controls";
import { useSyncExternalStore } from "react";

import type { TagKind } from "./note-content.js";
import { noteTags } from "./note-content.js";

export type { TagKind } from "./note-content.js";

export type FormatName =
  | "bold"
  | "italic"
  | "underline"
  | "strikethrough"
  | "bullets"
  | "numbering"
  | "indent"
  | "outdent"
  | "clear";

export interface FormatState {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  readonly strikethrough: boolean;
  readonly bullets: boolean;
  readonly numbering: boolean;
  readonly inTable: boolean;
  readonly fontSize: number;
  readonly tag: TagKind | null;
}

const editorSelector = "[data-note-editor]";

interface ActiveNote {
  readonly id: string;
  readonly element: HTMLElement;
  readonly commands: RichTextEditorCommands;
}

let active: ActiveNote | null = null;
let formats: RichTextFormatState | null = null;
/** The last caret or selection inside the active note, for placing the radial menu and naming a link. */
let saved: Range | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Makes a note the one the radial menu edits. */
export function activateNote(id: string, element: HTMLElement, noteCommands: RichTextEditorCommands): void {
  if (active?.id !== id || active.element !== element) {
    active = { id, element, commands: noteCommands };
    saved = null;
  }
  formats = noteCommands.getFormats();
  rememberSelection();
  notify();
}

/** Takes the formats a note reports; only the active note's count. */
export function noteFormatsChanged(id: string, next: RichTextFormatState): void {
  if (active?.id !== id) return;
  formats = next;
  notify();
}

/** Keeps the last caret or selection inside the active note. */
export function rememberSelection(): void {
  const selection = document.getSelection();
  if (!active || !selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  if (active.element.contains(range.commonAncestorContainer)) saved = range.cloneRange();
}

export function forgetSelection(id?: string): void {
  if (id !== undefined && active?.id !== id) return;
  active = null;
  formats = null;
  saved = null;
  notify();
}

export function activeEditor(): HTMLElement | null {
  if (active && !active.element.isConnected) forgetSelection();
  return active?.element ?? null;
}

/** A command ran since the last change: its change is an undo step of its own rather than part of typing. */
let commanded = false;

function commands(): RichTextEditorCommands | null {
  const note = activeEditor() ? (active?.commands ?? null) : null;
  if (note) commanded = true;
  return note;
}

/** `true` once after a menu command, so the change it makes gets its own undo step. */
export function takeCommandChange(): boolean {
  const result = commanded;
  commanded = false;
  return result;
}

export function selectionRect(): DOMRect | null {
  const editor = activeEditor();
  if (!editor) return null;
  const rects = saved?.getClientRects();
  const rect = (rects ? Array.from(rects).at(-1) : undefined) ?? saved?.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0 && rect.x === 0 && rect.y === 0)) {
    const box = editor.getBoundingClientRect();
    return new DOMRect(box.x, box.y, 0, 24);
  }
  return rect;
}

/** Puts focus and the note's selection back in the note. Returns the editor, or `null` when there is none. */
export function restoreSelection(): HTMLElement | null {
  const editor = activeEditor();
  if (!editor) return null;
  active?.commands.focus();
  return editor;
}

export function format(name: FormatName): void {
  const note = commands();
  if (!note) return;
  switch (name) {
    case "bullets":
      note.toggleList("bullet");
      break;
    case "numbering":
      note.toggleList("number");
      break;
    case "indent":
      note.indent();
      break;
    case "outdent":
      note.outdent();
      break;
    case "clear":
      note.clearFormatting();
      break;
    case "bold":
    case "italic":
    case "underline":
    case "strikethrough":
      note.toggleFormat(name);
      break;
  }
}

export function setHighlight(color: string): void {
  commands()?.setHighlight(color === "transparent" ? null : color);
}

export function setFontColor(color: string): void {
  // Automatic text has no color of its own, so it follows the theme.
  commands()?.setFontColor(color === "currentColor" ? null : color);
}

export function setFontSize(points: number): void {
  commands()?.setFontSize(`${points}pt`);
}

/** Adds the tag to the paragraphs at the selection, or removes it when it is already there. `null` removes any tag. */
export function toggleTag(kind: TagKind | null): void {
  const tags = commands()?.extension(noteTags);
  if (kind === null) tags?.setMarker(null);
  else tags?.toggleMarker(kind);
}

/** The To Do shortcut: add a to-do box, then check it, then remove it. */
export function cycleTodo(): void {
  const note = commands();
  if (!note) return;
  const tags = note.extension(noteTags);
  const tag = richTextExtensionState(note.getFormats(), noteTags);
  if (tag?.kind !== "todo") tags.setMarker("todo");
  else if (tag.checked) tags.setMarker(null);
  else tags.setChecked(true);
}

/** Inserts a 2 × 2 table at the caret. */
export function insertTable(): void {
  commands()?.extension(richTextTables).insertTable(2, 2);
}

export function addTableRow(): void {
  commands()?.extension(richTextTables).insertRow("after");
}

export function addTableColumn(): void {
  commands()?.extension(richTextTables).insertColumn("after");
}

export function deleteTableRow(): void {
  commands()?.extension(richTextTables).deleteRow();
}

export function deleteTableColumn(): void {
  commands()?.extension(richTextTables).deleteColumn();
}

export function insertLink(address: string, text: string): void {
  const note = commands();
  if (!note) return;
  const url = /^[a-z][a-z0-9+.-]*:/iu.test(address) ? address : `https://${address}`;
  note.insertLink(url, text.trim() || selectedText() || address);
  note.focus();
}

export function selectedText(): string {
  return saved?.toString() ?? "";
}

export async function clipboard(command: "copy" | "cut"): Promise<void> {
  const note = commands();
  try {
    await (command === "copy" ? note?.copy() : note?.cut());
  } catch {
    // The browser refused to write to the clipboard.
  }
}

export async function paste(): Promise<void> {
  try {
    await commands()?.paste();
  } catch {
    // The browser refused to read the clipboard.
  }
}

const emptyState: FormatState = {
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  bullets: false,
  numbering: false,
  inTable: false,
  fontSize: 11,
  tag: null,
};

/** Font size in points from a CSS length; the note's own size (11 point) when there is none. */
function toPoints(size: string | null): number {
  const match = size === null ? null : /^([\d.]+)(pt|px)$/u.exec(size);
  if (!match) return 11;
  const value = Number(match[1]);
  return Math.round(match[2] === "px" ? (value * 72) / 96 : value);
}

function isTag(kind: string | undefined): kind is TagKind {
  return kind === "todo" || kind === "important" || kind === "question";
}

export function formatState(): FormatState {
  if (!activeEditor() || !formats) return emptyState;
  const tag = richTextExtensionState(formats, noteTags)?.kind;
  return {
    bold: formats.bold,
    italic: formats.italic,
    underline: formats.underline,
    strikethrough: formats.strikethrough,
    bullets: formats.list === "bullet",
    numbering: formats.list === "number",
    inTable: richTextExtensionState(formats, richTextTables) !== null,
    fontSize: toPoints(formats.fontSize),
    tag: isTag(tag) ? tag : null,
  };
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The formats at the active note's selection; re-renders when they change. */
export function useFormatState(): FormatState {
  useSyncExternalStore(
    subscribe,
    () => formats,
    () => formats,
  );
  return formatState();
}

/** `true` for the editable text of a note. */
export function isNoteEditor(element: Element | null): boolean {
  return element instanceof HTMLElement && element.matches(editorSelector);
}
