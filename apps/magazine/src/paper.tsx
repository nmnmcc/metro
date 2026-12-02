import { classes } from "@nmnmcc/metro";
import type { MetroStyle } from "@nmnmcc/metro";
import type { ReactElement, ReactNode } from "react";

import type { BlockRole, PageSpec, PaperDocument } from "./documents.js";

export interface PaperProps {
  readonly doc: PaperDocument;
  readonly index: number;
  /** Puts a node at a character offset of the page text, such as a note marker. */
  readonly markers?: ReadonlyMap<number, ReactNode>;
  readonly bookmarked?: boolean;
  readonly className?: string;
  readonly textRef?: (element: HTMLDivElement | null) => void;
}

const tags: Readonly<Record<BlockRole, "h2" | "h3" | "p" | "div" | "span">> = {
  masthead: "p",
  issue: "p",
  coverline: "p",
  kicker: "p",
  title: "h2",
  standfirst: "p",
  byline: "p",
  heading: "h3",
  para: "p",
  quote: "p",
  caption: "p",
  "entry-number": "span",
  "entry-title": "p",
  "entry-summary": "p",
  running: "p",
  pagenum: "p",
  cell: "div",
  line: "p",
};

function segments(text: string, offset: number, markers: ReadonlyMap<number, ReactNode> | undefined): ReactNode {
  if (!markers || markers.size === 0) return text;
  const cuts = [...markers.keys()].filter((at) => at >= offset && at < offset + text.length).toSorted((a, b) => a - b);
  if (cuts.length === 0) return text;
  const parts: ReactNode[] = [];
  let from = 0;
  for (const at of cuts) {
    const local = at - offset;
    if (local > from) parts.push(text.slice(from, local));
    parts.push(
      <span key={at} className="reader-note-markers">
        {markers.get(at)}
      </span>,
    );
    from = local;
  }
  parts.push(text.slice(from));
  return parts;
}

function renderRegions(page: PageSpec, markers: ReadonlyMap<number, ReactNode> | undefined): ReactNode {
  let offset = 0;
  return page.regions.map((part) => (
    <div key={part.area} className={`paper-region paper-area-${part.area}`}>
      {part.blocks.map((block, order) => {
        const Tag = tags[block.role];
        const content = segments(block.text, offset, markers);
        offset += block.text.length;
        return (
          // Blocks are fixed page content and never reorder.
          // oxlint-disable-next-line react/no-array-index-key
          <Tag key={order} className={`paper-${block.role}`}>
            {content}
          </Tag>
        );
      })}
    </div>
  ));
}

/** One fixed-size sheet of a document at its natural size (scale it with a transform). */
export function Paper({
  doc,
  index,
  markers,
  bookmarked = false,
  className,
  textRef,
}: PaperProps): ReactElement | null {
  const page = doc.pages[index];
  if (!page) return null;
  const style: MetroStyle = { "--paper-width": `${doc.size.width}px`, "--paper-height": `${doc.size.height}px` };
  return (
    <div className={classes("paper", `paper--${page.layout}`, className)} style={style} data-page-index={index}>
      {page.photo && (
        <img className="paper-photo" src={page.photo.src} alt={page.photo.alt} draggable={false} decoding="async" />
      )}
      <div ref={textRef} className="paper-text">
        {renderRegions(page, markers)}
      </div>
      {bookmarked && <span className="paper-ribbon" aria-hidden="true" />}
    </div>
  );
}
