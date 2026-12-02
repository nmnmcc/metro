import { $createHeadingNode, $createQuoteNode, HeadingNode, QuoteNode } from "@lexical/rich-text";
import type { HeadingTagType } from "@lexical/rich-text";
import {
  $createLineBreakNode,
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $isElementNode,
  $isLineBreakNode,
  $isTextNode,
  $setDirectionFromDOM,
  $setFormatFromDOM,
  IS_BOLD,
  IS_CODE,
  IS_ITALIC,
  IS_STRIKETHROUGH,
  IS_SUBSCRIPT,
  IS_SUPERSCRIPT,
  IS_UNDERLINE,
  createEditor,
  setNodeIndentFromDOM,
} from "lexical";
import type {
  ElementNode,
  EditorThemeClasses,
  LexicalEditor,
  LexicalNode,
  SerializedEditorState,
  SerializedElementNode,
  SerializedLexicalNode,
  SerializedTextNode,
} from "lexical";

import { extensionNodes, extensionTheme } from "./extension.js";
import type { AnyRichTextExtension, RichTextHtmlImport } from "./extension.js";
import {
  $createLinkNode,
  $createListItemNode,
  $createListNode,
  $isListItemNode,
  LinkNode,
  ListItemNode,
  ListNode,
} from "./rich-text-nodes.js";

/**
 * The document of a `RichTextEditor`: a plain, JSON-serializable object (the editor's serialized state). Store it
 * as is, or convert it with `richTextToHtml`, `richTextFromHtml` and `richTextToPlainText`.
 */
export type RichTextValue = SerializedEditorState;

/** Nodes the editor understands beyond the core's paragraphs and text: headings, quotes, lists and links. */
export const richTextNodes: readonly [
  typeof HeadingNode,
  typeof QuoteNode,
  typeof ListNode,
  typeof ListItemNode,
  typeof LinkNode,
] = [HeadingNode, QuoteNode, ListNode, ListItemNode, LinkNode];

/** Options of the conversion functions. */
export interface RichTextConversionOptions {
  /** The extensions of the editor the value belongs to, so their content converts too. */
  readonly extensions?: readonly AnyRichTextExtension[];
}

/** Theme classes of the editor surface (Metro text styles for bold, italic, underline …). */
export const richTextTheme: EditorThemeClasses & {
  paragraph: string;
  quote: string;
  list: { ul: string; ol: string; listitem: string };
  link: string;
  indent: string;
  text: Record<string, string>;
} = {
  paragraph: "metro-rich-text-editor-paragraph",
  quote: "metro-rich-text-editor-quote",
  list: {
    ul: "metro-rich-text-editor-list",
    ol: "metro-rich-text-editor-list",
    listitem: "metro-rich-text-editor-list-item",
  },
  link: "metro-rich-text-editor-link",
  indent: "metro-rich-text-editor-indent",
  text: {
    bold: "metro-rich-text-editor-bold",
    italic: "metro-rich-text-editor-italic",
    underline: "metro-rich-text-editor-underline",
    strikethrough: "metro-rich-text-editor-strikethrough",
    underlineStrikethrough: "metro-rich-text-editor-underline-strikethrough",
    subscript: "metro-rich-text-editor-subscript",
    superscript: "metro-rich-text-editor-superscript",
  },
};

interface Converters {
  editor?: LexicalEditor;
  next: WeakMap<AnyRichTextExtension, Converters>;
}

const converters: Converters = { next: new WeakMap() };

/** One off-screen editor per set of extensions for conversions (no root element: nothing renders). */
function converter(extensions: readonly AnyRichTextExtension[] = []): LexicalEditor {
  let entry = converters;
  for (const extension of extensions) {
    let next = entry.next.get(extension);
    if (!next) {
      next = { next: new WeakMap() };
      entry.next.set(extension, next);
    }
    entry = next;
  }
  entry.editor ??= createEditor({
    namespace: "metro-rich-text-editor",
    nodes: [...richTextNodes, ...extensionNodes(extensions)],
    theme: extensionTheme(richTextTheme, extensions),
    onError: (error) => {
      throw error;
    },
  });
  return entry.editor;
}

function load(editor: LexicalEditor, value: RichTextValue): boolean {
  if (value.root.children.length === 0) return false;
  editor.setEditorState(editor.parseEditorState(value));
  return true;
}

/** A value with one empty paragraph: what an empty editor holds. */
export function emptyRichTextValue(): RichTextValue {
  const editor = converter();
  editor.update(
    () => {
      $getRoot().clear().append($createParagraphNode());
    },
    { discrete: true },
  );
  return editor.getEditorState().toJSON();
}

function isSerializedElement(node: SerializedLexicalNode): node is SerializedElementNode {
  return "children" in node;
}

function isSerializedText(node: SerializedLexicalNode): node is SerializedTextNode {
  return node.type === "text";
}

/** Blocks that count as empty while they hold no text. */
const emptyBlocks = new Set(["paragraph", "heading", "quote", "list", "listitem", "link"]);

/** `true` when the value holds no text (and no line breaks or other content). */
export function isRichTextEmpty(value: RichTextValue | undefined): boolean {
  if (!value) return true;
  const stack: SerializedLexicalNode[] = [...value.root.children];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (isSerializedText(node) ? node.text !== "" : !emptyBlocks.has(node.type)) return false;
    if (isSerializedElement(node)) stack.push(...node.children);
  }
  return true;
}

/** The text of a value, one line per paragraph. */
export function richTextToPlainText(value: RichTextValue, options: RichTextConversionOptions = {}): string {
  const editor = converter(options.extensions);
  if (!load(editor, value)) return "";
  return editor.getEditorState().read(() => $getRoot().getTextContent());
}

/** Serializes a value to HTML (`p`, `h1`–`h6`, `blockquote`, `ul`, `ol`, `li`, `a`, `b`, `i`, `u`, `s`, `br`, styled `span`). */
export function richTextToHtml(value: RichTextValue, options: RichTextConversionOptions = {}): string {
  const editor = converter(options.extensions);
  if (!load(editor, value)) return "";
  return editor.getEditorState().read(
    () => {
      const container = document.createElement("div");
      for (const child of $getRoot().getChildren()) $appendHtml(editor, child, container);
      return container.innerHTML;
    },
    { editor },
  );
}

function $appendHtml(editor: LexicalEditor, node: LexicalNode, parent: ParentNode): void {
  const { element, after } = node.exportDOM(editor);
  if (!element) return;
  if ($isElementNode(node) && !(element instanceof Text))
    for (const child of node.getChildren()) $appendHtml(editor, child, element);
  const output = after ? after(element) : element;
  if (output) parent.append(output);
}

const BLOCKS = new Set([
  "P",
  "DIV",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
  "LI",
  "PRE",
  "SECTION",
  "ARTICLE",
  "HEADER",
  "FOOTER",
  "MAIN",
  "ASIDE",
  "NAV",
  "UL",
  "OL",
  "FIGURE",
  "FIGCAPTION",
  "TABLE",
  "TR",
]);
const SKIPPED = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT", "HEAD", "TITLE", "META", "LINK"]);
const PRESERVED_WHITESPACE = new Set(["pre", "pre-wrap", "break-spaces"]);

function formatOf(element: HTMLElement, inherited: number): number {
  let format = inherited;
  switch (element.tagName) {
    case "B":
    case "STRONG":
      format |= IS_BOLD;
      break;
    case "I":
    case "EM":
      format |= IS_ITALIC;
      break;
    case "U":
    case "INS":
      format |= IS_UNDERLINE;
      break;
    case "S":
    case "DEL":
    case "STRIKE":
      format |= IS_STRIKETHROUGH;
      break;
    case "CODE":
      format |= IS_CODE;
      break;
    case "SUB":
      format |= IS_SUBSCRIPT;
      break;
    case "SUP":
      format |= IS_SUPERSCRIPT;
      break;
  }
  const { fontWeight, fontStyle, textDecorationLine, textDecoration } = element.style;
  const weight = fontWeight === "" ? Number.NaN : Number(fontWeight);
  if (fontWeight === "bold" || weight >= 600) format |= IS_BOLD;
  if (fontWeight === "normal" || (weight > 0 && weight < 600)) format &= ~IS_BOLD;
  if (fontStyle === "italic" || fontStyle === "oblique") format |= IS_ITALIC;
  if (fontStyle === "normal") format &= ~IS_ITALIC;
  const decoration = textDecorationLine || textDecoration;
  if (decoration.includes("underline")) format |= IS_UNDERLINE;
  if (decoration.includes("line-through")) format |= IS_STRIKETHROUGH;
  return format;
}

const headingTags: ReadonlyMap<string, HeadingTagType> = new Map([
  ["H1", "h1"],
  ["H2", "h2"],
  ["H3", "h3"],
  ["H4", "h4"],
  ["H5", "h5"],
  ["H6", "h6"],
]);

function blockFor(element: HTMLElement): ElementNode {
  const heading = headingTags.get(element.tagName);
  const block = heading
    ? $createHeadingNode(heading)
    : element.tagName === "BLOCKQUOTE"
      ? $createQuoteNode()
      : $createParagraphNode();
  $applyBlockStyle(element, block);
  return block;
}

function $applyBlockStyle(element: HTMLElement, block: ElementNode, depth = 0): void {
  setNodeIndentFromDOM(element, block);
  if (block.getIndent() === 0 && depth > 0) block.setIndent(depth);
  $setDirectionFromDOM(block, element);
  $setFormatFromDOM(block, element);
}

/** Character styles kept from HTML: font, size, color and highlight. */
const STYLES = ["font-family", "font-size", "color", "background-color"] as const;

function styleOf(element: HTMLElement, inherited: Readonly<Record<string, string>>): Record<string, string> {
  const style = { ...inherited };
  if (element.tagName === "MARK") style["background-color"] = "yellow";
  const color = element.tagName === "FONT" ? element.getAttribute("color") : null;
  if (color && CSS.supports("color", color)) style["color"] = color;
  for (const property of STYLES) {
    const value = element.style.getPropertyValue(property);
    if (value !== "") style[property] = value;
  }
  return style;
}

function cssText(style: Readonly<Record<string, string>>): string {
  return Object.entries(style)
    .map(([property, value]) => `${property}: ${value};`)
    .join(" ");
}

function $importHtml(body: Element, extensions: readonly AnyRichTextExtension[]): LexicalNode[] {
  const blocks: LexicalNode[] = [];
  const preformattedBlocks = new Set<LexicalNode>();
  let current: ElementNode | null = null;
  // Lists: the open list types from outermost to innermost, and the list items go into.
  const lists: ("bullet" | "number")[] = [];
  let list: ListNode | null = null;
  // Inline content goes into an open link before the current block.
  let inline: ElementNode | null = null;
  let style: Record<string, string> = {};
  const open = (): ElementNode => {
    if (inline) return inline;
    current ??= $createParagraphNode();
    if (!blocks.includes(current) && !$isListItemNode(current)) blocks.push(current);
    return current;
  };
  const context: RichTextHtmlImport = {
    $appendInline: (node) => {
      open().append(node);
    },
    $appendBlock: (node) => {
      current = null;
      list = null;
      blocks.push(node);
    },
    $importBlocks: (element) => $importHtml(element, extensions),
  };
  const visitList = (element: HTMLElement, format: number): void => {
    const parent = $isListItemNode(current) ? current : null;
    lists.push(element.tagName === "OL" ? "number" : "bullet");
    current = null;
    for (const child of element.childNodes) visit(child, format, false);
    lists.pop();
    current = parent;
    if (lists.length === 0) list = null;
  };
  const visitItem = (element: HTMLElement, format: number): void => {
    const type = lists.at(-1) ?? "bullet";
    if (!list || list.getListType() !== type) {
      list = $createListNode(type);
      blocks.push(list);
    }
    const item = $createListItemNode();
    $applyBlockStyle(element, item, lists.length - 1);
    list.append(item);
    current = item;
    for (const child of element.childNodes) visit(child, format, false);
    current = null;
  };
  const visit = (node: Node, format: number, preformatted: boolean): void => {
    if (node instanceof Text) {
      let text = node.data;
      if (!preformatted) {
        text = text.replaceAll(/[\t\n\r\f ]+/gu, " ");
        if (text.startsWith(" ")) {
          const previous = inline?.isEmpty() ? inline.getPreviousSibling() : current?.getLastDescendant();
          const previousText = previous?.getTextContent() ?? "";
          if (!previous || $isLineBreakNode(previous) || previousText.endsWith(" ")) text = text.slice(1);
        }
      }
      if (text === "") return;
      const target = open();
      if (preformatted && current) preformattedBlocks.add(current);
      const parts = preformatted ? text.split(/\r?\n/u) : [text];
      parts.forEach((part, index) => {
        if (index > 0) target.append($createLineBreakNode());
        if (part !== "") target.append($createTextNode(part).setFormat(format).setStyle(cssText(style)));
      });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const element = node;
    if (SKIPPED.has(element.tagName)) return;
    if (extensions.some((extension) => extension.$importHtml?.(element, context) === true)) return;
    const whiteSpace = element.style.whiteSpace;
    const preserveWhitespace = whiteSpace
      ? PRESERVED_WHITESPACE.has(whiteSpace)
      : preformatted || element.tagName === "PRE";
    if (element.tagName === "BR") {
      open().append($createLineBreakNode());
      return;
    }
    if (element.tagName === "UL" || element.tagName === "OL") {
      visitList(element, format);
      return;
    }
    if (element.tagName === "LI" && lists.length > 0) {
      visitItem(element, format);
      return;
    }
    const inherited = style;
    style = styleOf(element, inherited);
    try {
      if (element.tagName === "A" && element.getAttribute("href") && !inline) {
        const link = $createLinkNode(element.getAttribute("href") ?? "");
        open().append(link);
        inline = link;
        for (const child of element.childNodes) visit(child, formatOf(element, format), preserveWhitespace);
        inline = null;
        if (link.getChildrenSize() === 0) link.remove();
        return;
      }
      visitElement(element, format, preserveWhitespace);
    } finally {
      style = inherited;
    }
  };
  const visitElement = (element: HTMLElement, format: number, preformatted: boolean): void => {
    // Paragraphs inside a list item stay part of the item.
    if (BLOCKS.has(element.tagName) && $isListItemNode(current)) {
      const ownFormat = formatOf(element, format);
      for (const child of element.childNodes) visit(child, ownFormat, preformatted);
      return;
    }
    if (BLOCKS.has(element.tagName)) {
      const container =
        element.tagName === "DIV" ||
        element.tagName === "UL" ||
        element.tagName === "OL" ||
        element.tagName === "TABLE";
      const hasBlocks = [...element.children].some((child) => BLOCKS.has(child.tagName));
      if (container || hasBlocks) {
        current = null;
        for (const child of element.childNodes) visit(child, format, preformatted);
        current = null;
        return;
      }
      current = blockFor(element);
      blocks.push(current);
      const ownFormat = formatOf(element, format);
      for (const child of element.childNodes) visit(child, ownFormat, preformatted);
      current = null;
      return;
    }
    const ownFormat = formatOf(element, format);
    for (const child of element.childNodes) visit(child, ownFormat, preformatted);
  };
  for (const child of body.childNodes) visit(child, 0, false);
  for (const block of blocks) {
    // Drop trailing collapsible spaces at the end of each block.
    if (preformattedBlocks.has(block)) continue;
    const last = $isElementNode(block) ? block.getLastDescendant() : null;
    if ($isTextNode(last)) {
      const text = last.getTextContent();
      const trimmed = text.replace(/ +$/u, "");
      if (trimmed === "") last.remove();
      else if (trimmed !== text) last.setTextContent(trimmed);
    }
  }
  return blocks;
}

/**
 * Parses HTML (for example pasted or stored markup) into a value. Paragraphs, headings, quotes, lists, links,
 * line breaks, bold / italic / underline / strikethrough / code / sub / superscript (as tags or inline styles),
 * font family, size, color and highlight (`mark` or a background color) are kept, and so is what the given
 * extensions import; everything else becomes plain paragraphs and text. Parsing is inert: no script runs and
 * nothing loads.
 */
export function richTextFromHtml(html: string, options: RichTextConversionOptions = {}): RichTextValue {
  const parsed = Document.parseHTMLUnsafe(html);
  const extensions = options.extensions ?? [];
  const editor = converter(extensions);
  editor.update(
    () => {
      const blocks = $importHtml(parsed.body, extensions);
      const root = $getRoot().clear();
      if (blocks.length === 0) root.append($createParagraphNode());
      else root.append(...blocks);
    },
    { discrete: true },
  );
  return editor.getEditorState().toJSON();
}
