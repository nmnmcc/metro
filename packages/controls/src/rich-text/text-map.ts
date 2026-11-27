import { OBJECT_REPLACEMENT, graphemeBoundaries } from "./flow-math.js";

/** Elements laid out as one unbreakable object: cloned whole and counted as one character. */
const ATOMIC =
  "br,img,svg,video,audio,canvas,iframe,object,embed,picture,math,input,button,select,textarea,meter,progress,[data-metro-inline-ui],[data-metro-atomic]";
/** Elements that never render content. */
const SKIPPED = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"]);

/** A half-open range of linear text offsets. */
export interface Span {
  readonly start: number;
  readonly end: number;
}

interface Piece extends Span {
  readonly clone: Node;
}

/** A cloned part of the source: the fragment plus the mapping from clones back to source offsets and nodes. */
export interface Slice {
  readonly document: Document;
  readonly fragment: DocumentFragment;
  /** Text nodes and atoms, in reading order. */
  readonly leaves: readonly Piece[];
  /** Clone → source node. */
  readonly sources: ReadonlyMap<Node, Node>;
  /** Offset range a clone covers. */
  rangeOf(clone: Node): Span | undefined;
  /** The leaf (clone text node or atom) holding `offset`, with the offset inside it. */
  leafAt(offset: number): { readonly node: Node; readonly offset: number } | null;
  /** Source offset of a DOM boundary point inside this slice (selection mapping), or `null`. */
  offsetOf(node: Node, offset: number): number | null;
}

/**
 * The linear text model of a RichText's source tree: every text node and atomic inline gets an offset range, so
 * a box's share of the content is one half-open offset range and can be cloned out of the tree at any grapheme.
 */
export interface TextMap {
  readonly text: string;
  /** Grapheme boundaries of `text`: the only offsets boxes break at. */
  readonly boundaries: Int32Array;
  readonly length: number;
  /**
   * Copy the span `[start, end)` from the source tree. Copy only the needed parts of parents split by a boundary.
   * A paragraph split into two boxes has one part with `data-metro-continues` and the other with
   * `data-metro-continued`. Drop empty parts and keep each `id` on the first part only, so no source content is
   * shown twice.
   */
  slice(start: number, end: number, document: Document): Slice;
}

function isAtom(node: Node, root: Node): node is Element {
  return node !== root && node instanceof Element && node.matches(ATOMIC);
}

function isInlineUI(node: Node): boolean {
  return node instanceof HTMLElement && node.dataset["metroInlineUi"] !== undefined;
}

/** Builds the linear text model of `root`. */
export function createTextMap(root: Node): TextMap {
  const spans = new Map<Node, Span>();
  const chunks: string[] = [];
  const cursor = { offset: 0 };
  const visit = (node: Node): void => {
    const start = cursor.offset;
    if (node instanceof Text) {
      chunks.push(node.data);
      cursor.offset += node.length;
    } else if (isAtom(node, root)) {
      chunks.push(OBJECT_REPLACEMENT);
      cursor.offset += 1;
    } else if (node instanceof Element) {
      if (!SKIPPED.has(node.tagName)) for (const child of node.childNodes) visit(child);
    } else {
      return;
    }
    spans.set(node, { start, end: cursor.offset });
  };
  visit(root);
  const text = chunks.join("");

  const clone = (node: Node, start: number, end: number, slice: SliceBuilder): Node | null => {
    const span = spans.get(node);
    if (!span) return null;
    if (node instanceof Text) {
      const from = Math.max(start, span.start);
      const to = Math.min(end, span.end);
      if (from >= to) return null;
      const copy = slice.document.createTextNode(node.data.slice(from - span.start, to - span.start));
      slice.record(copy, node, { start: from, end: to }, true);
      return copy;
    }
    if (isAtom(node, root) || span.start === span.end) {
      // Atoms (and empty elements) go with the box that starts at them. Inline UI is live React content in a
      // movable host, so only its placeholder is cloned; the engine moves the host in.
      if (span.start < start || span.start >= end) return null;
      const copy = node.cloneNode(!isInlineUI(node));
      slice.record(copy, node, span, span.end > span.start);
      return copy;
    }
    if (span.end <= start || span.start >= end) return null;
    const copy = node.cloneNode(false);
    if (!(copy instanceof HTMLElement || copy instanceof SVGElement)) return null;
    for (const child of node.childNodes) {
      const part = clone(child, start, end, slice);
      if (part) copy.append(part);
    }
    if (!copy.hasChildNodes()) return null;
    if (span.start < start) {
      copy.dataset["metroContinued"] = "";
      copy.removeAttribute("id");
    }
    if (span.end > end) copy.dataset["metroContinues"] = "";
    slice.record(copy, node, { start: Math.max(start, span.start), end: Math.min(end, span.end) }, false);
    return copy;
  };

  return {
    text,
    boundaries: graphemeBoundaries(text),
    length: text.length,
    slice: (start, end, document) => {
      const builder = createSliceBuilder(document);
      for (const child of root.childNodes) {
        const part = clone(child, start, end, builder);
        if (part) builder.fragment.append(part);
      }
      return builder;
    },
  };
}

interface SliceBuilder extends Slice {
  record(clone: Node, source: Node, span: Span, leaf: boolean): void;
}

function createSliceBuilder(document: Document): SliceBuilder {
  const leaves: Piece[] = [];
  const sources = new Map<Node, Node>();
  const ranges = new Map<Node, Span>();
  const firstStart = (node: Node): number | null => {
    const range = ranges.get(node);
    if (range) return range.start;
    for (const child of node.childNodes) {
      const start = firstStart(child);
      if (start !== null) return start;
    }
    return null;
  };
  return {
    document,
    fragment: document.createDocumentFragment(),
    leaves,
    sources,
    record: (clone, source, span, leaf) => {
      sources.set(clone, source);
      ranges.set(clone, span);
      if (leaf) leaves.push({ clone, start: span.start, end: span.end });
    },
    rangeOf: (clone) => ranges.get(clone),
    leafAt: (offset) => {
      let lo = 0;
      let hi = leaves.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >>> 1;
        const leaf = leaves[mid];
        if (!leaf) break;
        if (offset < leaf.start) hi = mid - 1;
        else if (offset >= leaf.end) lo = mid + 1;
        else return { node: leaf.clone, offset: offset - leaf.start };
      }
      return null;
    },
    offsetOf: (node, offset) => {
      const range = ranges.get(node);
      if (range && node instanceof Text) return range.start + offset;
      const child = node.childNodes[offset];
      const start = child ? firstStart(child) : null;
      if (start !== null) return start;
      const before = offset > 0 ? node.childNodes[offset - 1] : undefined;
      const previous = before ? ranges.get(before) : undefined;
      if (previous) return previous.end;
      if (!range) return null;
      return offset === 0 ? range.start : range.end;
    },
  };
}
