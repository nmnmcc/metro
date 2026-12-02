import { Button, IconButton, TextField } from "@nmnmcc/metro";
import { useEffect } from "react";
import type { ReactElement, RefObject } from "react";

import { blocksOf, spanText } from "./documents.js";
import type { PaperDocument } from "./documents.js";
import { highlightColors } from "./store.js";
import type { DocState, HighlightColor } from "./store.js";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" });

export function formatBytes(bytes: number): string {
  const units = ["bytes", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(value)} ${units[unit] ?? ""}`;
}

/** Document properties, as shown by the Info command. */
export function DocumentInfo({ doc }: { doc: PaperDocument }): ReactElement {
  const rows: readonly (readonly [string, string])[] = [
    ["File name", doc.fileName],
    ["Title", doc.title],
    ["Author", doc.author],
    ["Subject", doc.subject],
    ["Pages", String(doc.pages.length)],
    ["Page size", doc.size.name],
    ["File size", formatBytes(doc.bytes)],
    ["Created", dateFormat.format(new Date(doc.created))],
    ["Modified", dateFormat.format(new Date(doc.modified))],
    ["Location", doc.folder],
  ];
  return (
    <dl className="reader-info">
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function pageHeading(doc: PaperDocument, page: number): string {
  const spec = doc.pages[page];
  if (!spec) return "";
  const blocks = blocksOf(spec);
  return (
    blocks.find((entry) => entry.role === "title" || entry.role === "heading" || entry.role === "masthead")?.text ??
    blocks.find((entry) => entry.text.trim())?.text.slice(0, 40) ??
    ""
  );
}

interface BookmarksProps {
  readonly doc: PaperDocument;
  readonly state: DocState;
  readonly page: number;
  readonly onToggle: () => void;
  readonly onGo: (page: number) => void;
  readonly onRemove: (page: number) => void;
}

export function Bookmarks({ doc, state, page, onToggle, onGo, onRemove }: BookmarksProps): ReactElement {
  const marked = state.bookmarks.includes(page);
  const sorted = state.bookmarks.toSorted((a, b) => a - b);
  return (
    <div className="reader-panel">
      <Button variant={marked ? "default" : "accent"} onClick={onToggle}>
        {marked ? `Remove bookmark from page ${page + 1}` : `Bookmark page ${page + 1}`}
      </Button>
      {sorted.length === 0 ? (
        <p className="reader-empty">Bookmarked pages appear here.</p>
      ) : (
        <ul className="reader-panel-list" aria-label="Bookmarks">
          {sorted.map((entry) => (
            <li key={entry}>
              <button type="button" className="reader-panel-entry metro-press" onClick={() => onGo(entry)}>
                <span className="reader-panel-page">Page {entry + 1}</span>
                <span className="reader-panel-text">{pageHeading(doc, entry)}</span>
              </button>
              <IconButton
                icon="close"
                label={`Remove bookmark from page ${entry + 1}`}
                onClick={() => onRemove(entry)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface AnnotationsProps {
  readonly doc: PaperDocument;
  readonly state: DocState;
  readonly onGo: (page: number, id: string) => void;
  readonly onRemoveHighlight: (id: string) => void;
}

export function Annotations({ doc, state, onGo, onRemoveHighlight }: AnnotationsProps): ReactElement {
  const notes = state.notes.toSorted((a, b) => a.page - b.page || a.start - b.start);
  const highlights = state.highlights.toSorted((a, b) => a.page - b.page || a.start - b.start);
  if (notes.length === 0 && highlights.length === 0) {
    return <p className="reader-empty">Select text on a page to highlight it or add a note.</p>;
  }
  return (
    <div className="reader-panel">
      {notes.length > 0 && (
        <section aria-labelledby="reader-notes-heading">
          <h3 id="reader-notes-heading" className="reader-panel-heading">
            Notes
          </h3>
          <ul className="reader-panel-list">
            {notes.map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  className="reader-panel-entry metro-press"
                  onClick={() => onGo(note.page, note.id)}
                >
                  <span className="reader-panel-page">Page {note.page + 1}</span>
                  <span className="reader-panel-text">{note.text || "Empty note"}</span>
                  <span className="reader-panel-quote">“{spanText(doc.pages[note.page], note.start, note.end)}”</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {highlights.length > 0 && (
        <section aria-labelledby="reader-highlights-heading">
          <h3 id="reader-highlights-heading" className="reader-panel-heading">
            Highlights
          </h3>
          <ul className="reader-panel-list">
            {highlights.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  className="reader-panel-entry metro-press"
                  onClick={() => onGo(entry.page, entry.id)}
                >
                  <span className="reader-panel-page">
                    <span className="reader-swatch" data-color={entry.color} /> Page {entry.page + 1}
                  </span>
                  <span className="reader-panel-text">{spanText(doc.pages[entry.page], entry.start, entry.end)}</span>
                </button>
                <IconButton icon="close" label="Remove highlight" onClick={() => onRemoveHighlight(entry.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const colorNames: Readonly<Record<HighlightColor, string>> = {
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
  pink: "Pink",
};

export function HighlightColors({
  value,
  onPick,
  onRemove,
}: {
  value: HighlightColor;
  onPick: (color: HighlightColor) => void;
  onRemove: () => void;
}): ReactElement {
  return (
    <div className="reader-panel">
      <fieldset className="reader-colors" aria-label="Highlight color">
        {highlightColors.map((color) => (
          <button
            key={color}
            type="button"
            className="reader-color metro-press"
            data-color={color}
            aria-pressed={value === color}
            onClick={() => onPick(color)}
          >
            <span className="reader-swatch" data-color={color} />
            {colorNames[color]}
          </button>
        ))}
      </fieldset>
      <Button onClick={onRemove}>Remove highlight</Button>
    </div>
  );
}

interface FindBarProps {
  readonly input: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  readonly query: string;
  readonly total: number;
  readonly index: number;
  readonly onQueryChange: (query: string) => void;
  readonly onStep: (delta: number) => void;
  readonly onClose: () => void;
}

/** The find band across the top of a document: query, match count, and previous and next match. */
export function FindBar({ input, query, total, index, onQueryChange, onStep, onClose }: FindBarProps): ReactElement {
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [input]);
  const status = query.trim() ? (total === 0 ? "No matches" : `${index + 1} of ${total}`) : "";
  return (
    <search
      className="reader-find"
      aria-label="Find in document"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <TextField
        ref={input}
        type="search"
        aria-label="Find"
        placeholder="Find"
        value={query}
        fieldClassName="reader-find-field"
        onValueChange={onQueryChange}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onStep(event.shiftKey ? -1 : 1);
          }
        }}
      />
      <output className="reader-find-status" aria-live="polite">
        {status}
      </output>
      <IconButton icon="previous" label="Previous match" disabled={total === 0} onClick={() => onStep(-1)} />
      <IconButton icon="next" label="Next match" disabled={total === 0} onClick={() => onStep(1)} />
      <IconButton icon="close" label="Close find" onClick={onClose} />
    </search>
  );
}
