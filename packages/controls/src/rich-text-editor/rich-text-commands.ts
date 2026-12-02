/**
 * Commands a toolbar outside the editor (an app bar, a flyout) runs on a `RichTextEditor`, and the formats at
 * the selection that it shows. Every command edits the editor's own document model.
 */

import {
  $getClipboardDataFromSelection,
  $insertDataTransferForPlainText,
  $insertDataTransferForRichText,
} from "@lexical/clipboard";
import { $getSelectionStyleValueForProperty, $patchStyleText } from "@lexical/selection";
import {
  $createTextNode,
  $getDOMTextNode,
  $getElementAndOffsetForPoint,
  $findMatchingParent,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isLineBreakNode,
  $isNodeSelection,
  $isRangeSelection,
  $isRootOrShadowRoot,
  $isTextNode,
  CUT_TAG,
  INDENT_CONTENT_COMMAND,
  OUTDENT_CONTENT_COMMAND,
  PASTE_TAG,
  REDO_COMMAND,
  SKIP_DOM_SELECTION_TAG,
  UNDO_COMMAND,
} from "lexical";
import type { BaseSelection, ElementNode, LexicalEditor, LexicalNode, RangeSelection, UpdateTag } from "lexical";

import type { AnyRichTextExtension, RichTextCommandContext, RichTextExtension } from "./extension.js";
import {
  $createLinkNode,
  $createListItemNode,
  $createListNode,
  $isLinkNode,
  $isListItemNode,
  $isListNode,
  $leaveList,
} from "./rich-text-nodes.js";
import type { ListItemNode, ListNode, RichTextListType } from "./rich-text-nodes.js";

export type { RichTextListType } from "./rich-text-nodes.js";

/** Character formats a command can toggle. */
export type RichTextTextFormat = "bold" | "italic" | "underline" | "strikethrough" | "subscript" | "superscript";

/** The formats at the selection, for pressed states and pickers in a toolbar. */
export interface RichTextFormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  subscript: boolean;
  superscript: boolean;
  /** A CSS font family, or `null` for the editor's font (or a mixed selection). */
  fontFamily: string | null;
  /** A CSS length such as `"20px"`, or `null` for the editor's size. */
  fontSize: string | null;
  /** A CSS color, or `null` for the theme's text color. */
  fontColor: string | null;
  /** The highlight's CSS color, or `null` for none. */
  highlight: string | null;
  /** The list the selection starts in. */
  list: RichTextListType | null;
  /** Indent level of the block the selection starts in. */
  indent: number;
  /** Address of the link at the selection. */
  link: string | null;
  /** The selection holds no characters. */
  collapsed: boolean;
  canUndo: boolean;
  canRedo: boolean;
  /**
   * The state of each extension at the selection, by extension name (`null` for none). Read one with
   * `richTextExtensionState(formats, extension)`.
   */
  extensions: Readonly<Record<string, unknown>>;
}

/** Commands on a `RichTextEditor`. They do not move focus; call `focus()` to send the user back to the text. */
export interface RichTextEditorCommands {
  /** Focus the text and restore the selection. */
  focus: () => void;
  /** Turn a character format on or off for the selection, or for the next characters typed at the caret. */
  toggleFormat: (format: RichTextTextFormat) => void;
  /** Set the font family; `null` returns to the editor's font. */
  setFontFamily: (family: string | null) => void;
  /** Set the font size as a CSS length such as `"20px"`; `null` returns to the editor's size. */
  setFontSize: (size: string | null) => void;
  /** Set the text color as a CSS color; `null` returns to the theme's text color. */
  setFontColor: (color: string | null) => void;
  /** Highlight with a CSS color; `null` removes the highlight. */
  setHighlight: (color: string | null) => void;
  /** Make the selected blocks a bulleted or numbered list, or turn them back into paragraphs. */
  toggleList: (type: RichTextListType) => void;
  indent: () => void;
  outdent: () => void;
  /** Link the selected text, change the link at the caret, or remove links with `null`. */
  setLink: (url: string | null) => void;
  /** Insert a link at the caret, showing `text` (the address when missing). */
  insertLink: (url: string, text?: string) => void;
  /** Insert plain text, such as an emoji, at the caret. */
  insertText: (text: string) => void;
  /** Remove character formats, fonts, colors and highlights from the selection. */
  clearFormatting: () => void;
  /** Copy the selection to the system clipboard, as formatted text and as plain text. */
  copy: () => Promise<void>;
  /** Copy the selection to the system clipboard and remove it. */
  cut: () => Promise<void>;
  /** Insert what the system clipboard holds at the caret (the browser may ask the user first). */
  paste: () => Promise<void>;
  undo: () => void;
  redo: () => void;
  /** The formats at the selection now. */
  getFormats: () => RichTextFormatState;
  /** The commands of an extension the editor was given in `extensions`. */
  extension: <Commands extends object>(extension: RichTextExtension<Commands>) => Commands;
}

/** An editor with nothing selected and no formats. */
export const emptyFormatState: RichTextFormatState = {
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  subscript: false,
  superscript: false,
  fontFamily: null,
  fontSize: null,
  fontColor: null,
  highlight: null,
  list: null,
  indent: 0,
  link: null,
  collapsed: true,
  canUndo: false,
  canRedo: false,
  extensions: {},
};

/** The block a node sits in: a list item, or an element at the top of the document or of a table cell. */
export function $blockOf(node: LexicalNode): ElementNode | null {
  for (let current: LexicalNode | null = node; current; current = current.getParent()) {
    if ($isListItemNode(current)) return current;
    const parent = current.getParent();
    if ($isElementNode(current) && !$isRootOrShadowRoot(current) && parent && $isRootOrShadowRoot(parent))
      return current;
  }
  return null;
}

/** A block of text (not a container of blocks, such as a table). */
function isTextBlock(block: ElementNode): boolean {
  return !$isListNode(block) && block.getChildren().every((child) => !$isElementNode(child) || child.isInline());
}

/** The blocks of text a selection touches, in document order. */
export function $selectedBlocks(selection: RangeSelection): ElementNode[] {
  const blocks = new Set<ElementNode>();
  for (const node of selection.getNodes()) {
    const block = $blockOf(node);
    if (block && isTextBlock(block)) blocks.add(block);
  }
  return [...blocks];
}

function $toggleList(selection: RangeSelection, type: RichTextListType): void {
  const blocks = $selectedBlocks(selection);
  if (
    blocks.every((block) => {
      const parent = block.getParent();
      return $isListItemNode(block) && $isListNode(parent) && parent.getListType() === type;
    })
  ) {
    for (const block of blocks) if ($isListItemNode(block)) $leaveList(block, false);
    return;
  }
  const lists = new Map<ListNode, ListItemNode[]>();
  for (const block of blocks) {
    const parent = block.getParent();
    if ($isListItemNode(block) && $isListNode(parent)) {
      if (parent.getListType() !== type) {
        const items = lists.get(parent);
        if (items) items.push(block);
        else lists.set(parent, [block]);
      }
      continue;
    }
    const item = $createListItemNode().setIndent(block.getIndent()).setFormat(block.getFormatType());
    item.append(...block.getChildren());
    const list = $createListNode(type);
    list.append(item);
    block.replace(list);
  }
  for (const [list, items] of lists) {
    if (list.getChildrenSize() === items.length) {
      list.setListType(type);
      continue;
    }
    const last = items.at(-1);
    const tail = last?.getNextSiblings() ?? [];
    const converted = $createListNode(type);
    list.insertAfter(converted);
    converted.append(...items);
    if (tail.length > 0) converted.insertAfter($createListNode(list.getListType()).append(...tail));
    if (list.getChildrenSize() === 0) list.remove();
  }
}

function $unwrap(link: ElementNode): void {
  for (const child of link.getChildren()) link.insertBefore(child);
  link.remove();
}

function linkOf(node: LexicalNode): ElementNode | null {
  return $findMatchingParent(node, $isLinkNode);
}

function $setLink(selection: RangeSelection, url: string | null): void {
  if (url === null) {
    const links = new Set<ElementNode>();
    for (const node of selection.getNodes()) {
      const link = linkOf(node);
      if (link) links.add(link);
    }
    for (const link of links) $unwrap(link);
    return;
  }
  if (selection.isCollapsed()) {
    const link = linkOf(selection.anchor.getNode());
    if ($isLinkNode(link)) link.setUrl(url);
    else selection.insertNodes([$createLinkNode(url).append($createTextNode(url))]);
    return;
  }
  let current: ElementNode | null = null;
  for (const node of selection.extract()) {
    const link = linkOf(node);
    if ($isLinkNode(link)) {
      link.setUrl(url);
      continue;
    }
    if (!$isTextNode(node) && !$isLineBreakNode(node)) continue;
    if (current && node.getPreviousSibling() === current) {
      current.append(node);
      continue;
    }
    current = $createLinkNode(url);
    node.insertBefore(current);
    current.append(node);
  }
}

function $clearFormatting(selection: RangeSelection): void {
  for (const node of selection.extract()) if ($isTextNode(node)) node.setFormat(0).setStyle("");
  selection.setFormat(0);
  selection.setStyle("");
}

/** Read the formats at the selection; `undefined` when the editor has no selection. */
export function $readFormats(
  history: { canUndo: boolean; canRedo: boolean },
  extensions: readonly AnyRichTextExtension[] = [],
): RichTextFormatState | undefined {
  const selection = $getSelection();
  if (!selection) return undefined;
  const text = $isRangeSelection(selection);
  const extensionStates = Object.fromEntries(
    extensions.map((extension) => [
      extension.name,
      (extension.$readSelectionState
        ? extension.$readSelectionState(selection)
        : text
          ? extension.$readState?.(selection)
          : null) ?? null,
    ]),
  );
  if (!text)
    return { ...emptyFormatState, ...history, collapsed: selection.isCollapsed(), extensions: extensionStates };
  const style = (property: string): string | null =>
    $getSelectionStyleValueForProperty(selection, property, "") || null;
  const anchor = selection.anchor.getNode();
  const block = $blockOf(anchor);
  const list = block?.getParent();
  const link = $findMatchingParent(anchor, $isLinkNode);
  return {
    bold: selection.hasFormat("bold"),
    italic: selection.hasFormat("italic"),
    underline: selection.hasFormat("underline"),
    strikethrough: selection.hasFormat("strikethrough"),
    subscript: selection.hasFormat("subscript"),
    superscript: selection.hasFormat("superscript"),
    fontFamily: style("font-family"),
    fontSize: style("font-size"),
    fontColor: style("color"),
    highlight: style("background-color"),
    list: $isListItemNode(block) && $isListNode(list) ? list.getListType() : null,
    indent: block?.getIndent() ?? 0,
    link: $isLinkNode(link) ? link.getUrl() : null,
    collapsed: selection.isCollapsed(),
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    extensions: extensionStates,
  };
}

const formatKeys: readonly (keyof RichTextFormatState)[] = [
  "bold",
  "italic",
  "underline",
  "strikethrough",
  "subscript",
  "superscript",
  "fontFamily",
  "fontSize",
  "fontColor",
  "highlight",
  "list",
  "indent",
  "link",
  "collapsed",
  "canUndo",
  "canRedo",
];

const clipboardTypes = ["text/html", "text/plain"] as const;

/** What the system clipboard holds, as a data transfer the editor's paste reads. */
async function readClipboard(): Promise<DataTransfer> {
  const transfer = new DataTransfer();
  try {
    const items = await navigator.clipboard.read();
    const entries = items.flatMap((item) =>
      clipboardTypes
        .filter((type) => item.types.includes(type))
        .map(async (type) => [type, await (await item.getType(type)).text()] as const),
    );
    for (const [type, data] of await Promise.all(entries)) transfer.setData(type, data);
  } catch {
    // Reading anything but text can be refused; fall back to the text.
    transfer.setData("text/plain", await navigator.clipboard.readText());
  }
  return transfer;
}

/** `true` when two format states show the same thing. */
export function sameFormats(a: RichTextFormatState, b: RichTextFormatState): boolean {
  return formatKeys.every((key) => a[key] === b[key]) && JSON.stringify(a.extensions) === JSON.stringify(b.extensions);
}

/** The page position of a selection point: a text node and offset, or an element and child index. */
function $domPoint(editor: LexicalEditor, node: LexicalNode, offset: number): [Node, number] | null {
  const [element, at] = $getElementAndOffsetForPoint(editor, node, offset);
  if (!$isTextNode(node)) return [element, at];
  const text = $getDOMTextNode(node, element, editor);
  return text ? [text, at] : null;
}

/** The editor's range selection as `setBaseAndExtent` arguments, or `null` without one. */
function domRange(editor: LexicalEditor): [Node, number, Node, number] | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;
  const anchor = $domPoint(editor, selection.anchor.getNode(), selection.anchor.offset);
  const focus = $domPoint(editor, selection.focus.getNode(), selection.focus.offset);
  return anchor && focus ? [...anchor, ...focus] : null;
}

/**
 * Commands bound to `editor`. Each one edits the selection the editor last had, so a toolbar outside the editor
 * works after focus has moved to it. The DOM selection is left alone unless the text has focus.
 */
export function createRichTextCommands(
  editor: LexicalEditor,
  getFormats: () => RichTextFormatState,
  options: { extensions?: readonly AnyRichTextExtension[]; plainPaste?: () => boolean } = {},
): RichTextEditorCommands {
  const update = (change: (selection: BaseSelection) => void, tag?: UpdateTag): void => {
    if (!editor.isEditable()) return;
    const root = editor.getRootElement();
    const focused = root?.contains(root.ownerDocument.activeElement) ?? false;
    const tags = focused ? [] : [SKIP_DOM_SELECTION_TAG];
    if (tag) tags.push(tag);
    editor.update(
      () => {
        if ($getSelection() === null) $getRoot().selectEnd();
        const selection = $getSelection();
        if (selection) change(selection);
      },
      { tag: tags },
    );
  };
  const run = (change: (selection: RangeSelection) => void): void =>
    update((selection) => {
      if (!$isRangeSelection(selection)) {
        const start = selection.getStartEndPoints()?.[0];
        if (start) start.getNode().selectStart();
        else $getRoot().selectEnd();
      }
      const range = $getSelection();
      if ($isRangeSelection(range)) change(range);
    });
  const context: RichTextCommandContext = { editor, update, updateText: run };
  const extensionCommands = new Map<AnyRichTextExtension, object>();
  for (const extension of options.extensions ?? [])
    extensionCommands.set(extension, extension.commands?.(context) ?? {});
  const copy = async (state = editor.getEditorState()): Promise<boolean> => {
    const data = state.read(() => $getClipboardDataFromSelection(), { editor });
    const text = data["text/plain"];
    const html = data["text/html"];
    if (!text && !html) return false;
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/plain": new Blob([text], { type: "text/plain" }),
        ...(html ? { "text/html": new Blob([html], { type: "text/html" }) } : {}),
      }),
    ]);
    return true;
  };
  const patch = (property: string, value: string | null): void =>
    run((selection) => $patchStyleText(selection, { [property]: value }));
  return {
    focus: () => {
      // The editor restores its selection, which moves focus only when the page selection changes. When focus
      // stays on a toolbar button, put the page caret where the editor's selection is and focus the text: the
      // selection and its pending formats then carry on.
      editor.focus();
      const root = editor.getRootElement();
      if (!root || root.contains(root.ownerDocument.activeElement)) return;
      const range = editor.read(() => domRange(editor));
      if (range) root.ownerDocument.getSelection()?.setBaseAndExtent(...range);
      root.focus({ preventScroll: true });
      editor.focus();
    },
    toggleFormat: (format) => run((selection) => selection.formatText(format)),
    setFontFamily: (family) => patch("font-family", family),
    setFontSize: (size) => patch("font-size", size),
    setFontColor: (color) => patch("color", color),
    setHighlight: (color) => patch("background-color", color),
    toggleList: (type) => run((selection) => $toggleList(selection, type)),
    indent: () =>
      run(() => {
        // oxlint-disable-next-line unicorn/no-useless-undefined -- The command takes a void payload.
        editor.dispatchCommand(INDENT_CONTENT_COMMAND, undefined);
      }),
    outdent: () =>
      run(() => {
        // oxlint-disable-next-line unicorn/no-useless-undefined -- The command takes a void payload.
        editor.dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined);
      }),
    setLink: (url) => run((selection) => $setLink(selection, url)),
    insertLink: (url, text) =>
      run((selection) => {
        const label = text === undefined || text === "" ? url : text;
        selection.insertNodes([$createLinkNode(url).append($createTextNode(label))]);
      }),
    insertText: (text) => run((selection) => selection.insertText(text)),
    clearFormatting: () => run($clearFormatting),
    copy: async () => {
      await copy();
    },
    cut: async () => {
      if (!editor.isEditable()) return;
      const state = editor.getEditorState();
      const copied = state.read(() => $getSelection());
      if (!($isRangeSelection(copied) || $isNodeSelection(copied)) || !(await copy(state))) return;
      update((selection) => {
        if (editor.getEditorState() !== state || !selection.is(copied)) return;
        if ($isRangeSelection(selection)) selection.removeText();
        else if ($isNodeSelection(selection)) for (const node of selection.getNodes()) node.remove();
      }, CUT_TAG);
    },
    paste: async () => {
      if (!editor.isEditable()) return;
      const transfer = await readClipboard();
      update((selection) => {
        if (options.plainPaste?.()) $insertDataTransferForPlainText(transfer, selection);
        else $insertDataTransferForRichText(transfer, selection, editor);
      }, PASTE_TAG);
    },
    undo: () => {
      // oxlint-disable-next-line unicorn/no-useless-undefined -- The command takes a void payload.
      if (editor.isEditable()) editor.dispatchCommand(UNDO_COMMAND, undefined);
    },
    redo: () => {
      // oxlint-disable-next-line unicorn/no-useless-undefined -- The command takes a void payload.
      if (editor.isEditable()) editor.dispatchCommand(REDO_COMMAND, undefined);
    },
    getFormats,
    extension: <Commands extends object>(extension: RichTextExtension<Commands>): Commands => {
      const commands = extensionCommands.get(extension);
      if (!commands) throw new Error(`The rich text editor has no "${extension.name}" extension.`);
      // The map holds what this extension's `commands` built.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      return commands as Commands;
    },
  };
}
