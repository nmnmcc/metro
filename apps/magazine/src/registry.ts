import { library } from "./documents.js";
import type { PaperDocument } from "./documents.js";

const local = new Map<string, PaperDocument>();

/** A built-in document, or a file opened from the device in this session. */
export function findDocument(id: string): PaperDocument | undefined {
  return library.find((doc) => doc.id === id) ?? local.get(id);
}

export function addLocalDocument(doc: PaperDocument): void {
  local.set(doc.id, doc);
}
