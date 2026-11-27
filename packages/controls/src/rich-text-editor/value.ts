import { $createHeadingNode, $createQuoteNode, HeadingNode, QuoteNode } from "@lexical/rich-text";
import type { HeadingTagType } from "@lexical/rich-text";
import {
  $createLineBreakNode,
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $isElementNode,
  $isTextNode,
  IS_BOLD,
  IS_CODE,
  IS_ITALIC,
  IS_STRIKETHROUGH,
  IS_SUBSCRIPT,
  IS_SUPERSCRIPT,
  IS_UNDERLINE,
  createEditor,
} from "lexical";
import type { ElementNode, LexicalEditor, LexicalNode, SerializedEditorState } from "lexical";

/**
 * The document of a `RichTextEditor`: a plain, JSON-serializable object (the editor's serialized state). Store it
 * as is, or convert it with `richTextToHtml`, `richTextFromHtml` and `richTextToPlainText`.
 */
export type RichTextValue = SerializedEditorState;

/** Block nodes the editor understands (paragraphs come with the core). */
export const richTextNodes: readonly [typeof HeadingNode, typeof QuoteNode] = [HeadingNode, QuoteNode];

/** Theme classes of the editor surface (Metro text styles for bold, italic, underline …). */
export const richTextTheme: {
  paragraph: string;
  quote: string;
  text: Record<string, string>;
} = {
  paragraph: "metro-rich-text-editor-paragraph",
  quote: "metro-rich-text-editor-quote",
  text: {
    bold: "metro-rich-text-editor-bold",
    italic: "metro-rich-text-editor-italic",
    underline: "metro-rich-text-editor-underline",
    strikethrough: "metro-rich-text-editor-strikethrough",
    underlineStrikethrough: "metro-rich-text-editor-underline-strikethrough",
  },
};

const conversion: { editor?: LexicalEditor } = {};

/** One off-screen editor for conversions (no root element: nothing renders). */
function converter(): LexicalEditor {
  conversion.editor ??= createEditor({
    namespace: "metro-rich-text-editor",
    nodes: [...richTextNodes],
    theme: richTextTheme,
    onError: (error) => {
      throw error;
    },
  });
  return conversion.editor;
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

/** `true` when the value holds no text (and no line breaks or other content). */
export function isRichTextEmpty(value: RichTextValue | undefined): boolean {
  if (!value) return true;
  const stack: unknown[] = [...value.root.children];
  while (stack.length > 0) {
    const node = stack.pop() as { type?: string; text?: string; children?: unknown[] };
    if (
      node.type === "text"
        ? (node.text ?? "") !== ""
        : node.type !== "paragraph" && node.type !== "heading" && node.type !== "quote"
    )
      return false;
    if (node.children) stack.push(...node.children);
  }
  return true;
}

/** The text of a value, one line per paragraph. */
export function richTextToPlainText(value: RichTextValue): string {
  const editor = converter();
  if (!load(editor, value)) return "";
  return editor.getEditorState().read(() => $getRoot().getTextContent());
}

/** Serializes a value to HTML (`p`, `h1`–`h6`, `blockquote`, `b`, `i`, `u`, `s`, `br`). */
export function richTextToHtml(value: RichTextValue): string {
  const editor = converter();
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

function $appendHtml(editor: LexicalEditor, node: LexicalNode, parent: Node): void {
  const { element, after } = node.exportDOM(editor);
  if (!element) return;
  if ($isElementNode(node)) for (const child of node.getChildren()) $appendHtml(editor, child, element);
  const output = after ? after(element as HTMLElement) : element;
  if (output) parent.appendChild(output);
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
  const weight = Number.parseInt(fontWeight, 10);
  if (fontWeight === "bold" || weight >= 600) format |= IS_BOLD;
  if (fontWeight === "normal" || (weight > 0 && weight < 600)) format &= ~IS_BOLD;
  if (fontStyle === "italic" || fontStyle === "oblique") format |= IS_ITALIC;
  if (fontStyle === "normal") format &= ~IS_ITALIC;
  const decoration = textDecorationLine || textDecoration;
  if (decoration.includes("underline")) format |= IS_UNDERLINE;
  if (decoration.includes("line-through")) format |= IS_STRIKETHROUGH;
  return format;
}

function blockFor(element: HTMLElement): ElementNode {
  const tag = element.tagName.toLowerCase();
  if (/^h[1-6]$/.test(tag)) return $createHeadingNode(tag as HeadingTagType);
  if (tag === "blockquote") return $createQuoteNode();
  return $createParagraphNode();
}

function $importHtml(body: HTMLElement): ElementNode[] {
  const blocks: ElementNode[] = [];
  let current: ElementNode | null = null;
  const open = (): ElementNode => {
    current ??= $createParagraphNode();
    if (!blocks.includes(current)) blocks.push(current);
    return current;
  };
  const visit = (node: Node, format: number, preformatted: boolean): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      let text = (node as Text).data;
      if (!preformatted) {
        text = text.replace(/[\t\n\r\f ]+/g, " ");
        if (text === " " && (!current || current.getTextContent().endsWith(" ") || current.getChildrenSize() === 0))
          return;
        if (!current || current.getChildrenSize() === 0) text = text.trimStart();
      }
      if (text === "") return;
      const parts = preformatted ? text.split(/\r?\n/) : [text];
      parts.forEach((part, index) => {
        if (index > 0) open().append($createLineBreakNode());
        if (part !== "") open().append($createTextNode(part).setFormat(format));
      });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as HTMLElement;
    if (SKIPPED.has(element.tagName)) return;
    if (element.tagName === "BR") {
      open().append($createLineBreakNode());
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
        for (const child of element.childNodes) visit(child, format, preformatted || element.tagName === "PRE");
        current = null;
        return;
      }
      current = blockFor(element);
      blocks.push(current);
      const ownFormat = formatOf(element, format);
      for (const child of element.childNodes) visit(child, ownFormat, preformatted || element.tagName === "PRE");
      current = null;
      return;
    }
    const ownFormat = formatOf(element, format);
    for (const child of element.childNodes) visit(child, ownFormat, preformatted);
  };
  for (const child of body.childNodes) visit(child, 0, false);
  for (const block of blocks) {
    // Drop trailing collapsible spaces at the end of each block.
    const last = block.getLastChild();
    if ($isTextNode(last)) {
      const text = last.getTextContent();
      const trimmed = text.replace(/ +$/, "");
      if (trimmed === "") last.remove();
      else if (trimmed !== text) last.setTextContent(trimmed);
    }
  }
  return blocks;
}

/**
 * Parses HTML (for example pasted or stored markup) into a value. Paragraphs, headings, quotes, line breaks and
 * bold / italic / underline / strikethrough / code / sub / superscript (as tags or inline styles) are kept;
 * everything else becomes plain paragraphs and text. Parsing is inert: no script runs and nothing loads.
 */
export function richTextFromHtml(html: string): RichTextValue {
  const parsed = Document.parseHTMLUnsafe(html);
  const editor = converter();
  editor.update(
    () => {
      const blocks = $importHtml(parsed.body);
      const root = $getRoot().clear();
      if (blocks.length === 0) root.append($createParagraphNode());
      else root.append(...blocks);
    },
    { discrete: true },
  );
  return editor.getEditorState().toJSON();
}
