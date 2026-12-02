import { Button, Flyout, Icon, TextField } from "@nmnmcc/metro";
import type { MetroStyle } from "@nmnmcc/metro";
import { useLayoutEffect, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import type { PaperDocument, TextMatch } from "./documents.js";
import { Paper } from "./paper.js";
import type { Highlight, Note, Rotation } from "./store.js";
import { paint, rangeFor } from "./text-ranges.js";

export interface Frame {
  /** Page box on screen after rotation and scale. */
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly rotation: Rotation;
}

/** Positions a page sheet inside a box of the rotated, scaled page size. */
function Sheet({
  doc,
  frame,
  zoomed = false,
  children,
}: {
  doc: PaperDocument;
  frame: Frame;
  zoomed?: boolean;
  children: ReactNode;
}): ReactElement {
  // Thumbnails shrink their layout box with `zoom`, so the full-size sheet never overlaps nearby text.
  const style: MetroStyle = {
    "--sheet-width": `${doc.size.width}px`,
    "--sheet-height": `${doc.size.height}px`,
    ...(zoomed
      ? { zoom: frame.scale, transform: `translate(-50%, -50%) rotate(${frame.rotation}deg)` }
      : { transform: `translate(-50%, -50%) rotate(${frame.rotation}deg) scale(${frame.scale})` }),
  };
  return (
    <div className="reader-sheet" style={style}>
      {children}
    </div>
  );
}

export function frameFor(doc: PaperDocument, scale: number, rotation: Rotation): Frame {
  const turned = rotation % 180 !== 0;
  return {
    width: (turned ? doc.size.height : doc.size.width) * scale,
    height: (turned ? doc.size.width : doc.size.height) * scale,
    scale,
    rotation,
  };
}

/** A small, inert copy of a page for lists, tabs and the page overview. */
export function Thumbnail({
  doc,
  index,
  width,
  rotation = 0,
  bookmarked = false,
}: {
  doc: PaperDocument;
  index: number;
  width: number;
  rotation?: Rotation;
  bookmarked?: boolean;
}): ReactElement {
  const turned = rotation % 180 !== 0;
  const frame = frameFor(doc, width / (turned ? doc.size.height : doc.size.width), rotation);
  return (
    <span
      className="reader-thumbnail"
      style={{ inlineSize: frame.width, blockSize: frame.height }}
      aria-hidden="true"
      inert
    >
      <Sheet doc={doc} frame={frame} zoomed>
        <Paper doc={doc} index={index} bookmarked={bookmarked} />
      </Sheet>
    </span>
  );
}

interface NoteMarkerProps {
  readonly note: Note;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onChange: (text: string) => void;
  readonly onDelete: () => void;
}

function NoteMarker({ note, open, onOpenChange, onChange, onDelete }: NoteMarkerProps): ReactElement {
  const created = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(note.created);
  return (
    <Flyout
      title="Note"
      placement="end"
      open={open}
      onOpenChange={onOpenChange}
      className="reader-note-flyout"
      trigger={
        <button
          type="button"
          className="reader-note-marker"
          aria-label={note.text ? `Note: ${note.text}` : "Empty note"}
        >
          <Icon name="comment" />
        </button>
      }
    >
      {(close) => (
        <>
          <TextField
            label={`Added ${created}`}
            multiline
            rows={4}
            value={note.text}
            placeholder="Type a note"
            onValueChange={onChange}
          />
          <div className="reader-flyout-actions">
            <Button
              onClick={() => {
                close();
                onDelete();
              }}
            >
              Delete note
            </Button>
          </div>
        </>
      )}
    </Flyout>
  );
}

export interface LivePageProps {
  readonly doc: PaperDocument;
  readonly index: number;
  readonly frame: Frame;
  readonly highlights: readonly Highlight[];
  readonly notes: readonly Note[];
  readonly matches: readonly TextMatch[];
  readonly current: TextMatch | null;
  readonly bookmarked: boolean;
  readonly openNote: string | null;
  readonly onOpenNote: (id: string | null) => void;
  readonly onNoteChange: (id: string, text: string) => void;
  readonly onNoteDelete: (id: string) => void;
}

/** A page of the open document: selectable text, painted highlights and find matches, and note markers. */
export function LivePage({
  doc,
  index,
  frame,
  highlights,
  notes,
  matches,
  current,
  bookmarked,
  openNote,
  onOpenNote,
  onNoteChange,
  onNoteDelete,
}: LivePageProps): ReactElement {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!root) return;
    const ranges = (spans: readonly { start: number; end: number }[]): Range[] =>
      spans.flatMap((span) => {
        const range = rangeFor(root, span.start, span.end);
        return range ? [range] : [];
      });
    const cleanups = [
      ...(["yellow", "green", "blue", "pink"] as const).map((color) =>
        paint(`reader-${color}`, ranges(highlights.filter((entry) => entry.color === color))),
      ),
      paint("reader-noted", ranges(notes), 1),
      paint("reader-match", ranges(matches), 2),
      paint("reader-match-current", ranges(current ? [current] : []), 3),
    ];
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, [root, highlights, notes, matches, current]);

  const markers = useMemo(() => {
    const positions = new Map<number, ReactElement[]>();
    for (const note of notes) {
      const marker = (
        <NoteMarker
          key={note.id}
          note={note}
          open={openNote === note.id}
          onOpenChange={(open) => onOpenNote(open ? note.id : null)}
          onChange={(text) => onNoteChange(note.id, text)}
          onDelete={() => onNoteDelete(note.id)}
        />
      );
      const group = positions.get(note.start);
      if (group) group.push(marker);
      else positions.set(note.start, [marker]);
    }
    return positions;
  }, [notes, openNote, onOpenNote, onNoteChange, onNoteDelete]);

  return (
    <section
      className="reader-page"
      data-metro-anchor={`page-${index}`}
      aria-label={`Page ${index + 1} of ${doc.pages.length}`}
      tabIndex={-1}
      style={{ inlineSize: frame.width, blockSize: frame.height }}
    >
      <Sheet doc={doc} frame={frame}>
        <Paper doc={doc} index={index} markers={markers} bookmarked={bookmarked} textRef={setRoot} />
      </Sheet>
    </section>
  );
}
