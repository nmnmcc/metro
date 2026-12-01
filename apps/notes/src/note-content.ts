import {
  emptyRichTextValue,
  richTextFromHtml,
  richTextImages,
  richTextMarkers,
  richTextTables,
  richTextToPlainText,
} from "@nmnmcc/metro-controls";
import type { AnyRichTextExtension, RichTextValue } from "@nmnmcc/metro-controls";

/** Tags a paragraph can carry: a to-do box, a star, a question mark. */
export type TagKind = "todo" | "important" | "question";

export const noteTags = richTextMarkers({
  todo: { label: "To do", checkable: true },
  important: { label: "Important" },
  question: { label: "Question" },
});

/** What a note holds beyond formatted text and lists: tables, pictures and tags. */
export const noteExtensions: readonly AnyRichTextExtension[] = [richTextTables, richTextImages, noteTags];

/** The content of a new, empty note. */
export function emptyNote(): RichTextValue {
  return emptyRichTextValue();
}

const legacyTag = /\bnotes-tag--(todo|important|question)\b/u;

/**
 * Note content from HTML. Notes saved before the editor kept its own document stored HTML, with tags as
 * `span.notes-tag--…` elements; those become tags again.
 */
export function noteFromHtml(html: string): RichTextValue {
  const parsed = Document.parseHTMLUnsafe(html);
  for (const element of parsed.body.querySelectorAll<HTMLElement>("span.notes-tag")) {
    const kind = legacyTag.exec(element.className)?.[1];
    if (kind) element.dataset["marker"] = kind;
  }
  return richTextFromHtml(parsed.body.innerHTML, { extensions: noteExtensions });
}

const texts = new WeakMap<RichTextValue, string>();

/** The text of a note, for search and page previews. */
export function noteText(content: RichTextValue): string {
  let text = texts.get(content);
  if (text === undefined) {
    text = richTextToPlainText(content, { extensions: noteExtensions });
    texts.set(content, text);
  }
  return text;
}

/** Nodes that are only structure around text: a note of them and blank text is empty. */
const structure = new Set(["root", "paragraph", "text", "linebreak", "list", "listitem", "heading", "quote", "link"]);

/** `true` when a note has no text and nothing else (a table, a picture or a tag keeps it). */
export function isBlankNote(content: RichTextValue): boolean {
  const stack: unknown[] = [content.root];
  for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
    if (typeof node !== "object" || node === null) continue;
    const { type, text, children } = node as { type?: unknown; text?: unknown; children?: unknown };
    if (typeof type !== "string" || !structure.has(type)) return false;
    if (typeof text === "string" && text.trim() !== "") return false;
    if (Array.isArray(children)) stack.push(...(children as unknown[]));
  }
  return true;
}
