/** Text offsets on a page count the characters of its text nodes in document order. */
function textNodes(root: Node): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Text) nodes.push(node);
  }
  return nodes;
}

/** A live range over characters `start` to `end` of the page text inside `root`. */
export function rangeFor(root: Node, start: number, end: number): Range | null {
  if (start < 0 || end <= start) return null;
  const range = document.createRange();
  let offset = 0;
  let started = false;
  for (const node of textNodes(root)) {
    const length = node.data.length;
    if (!started && start < offset + length) {
      range.setStart(node, start - offset);
      started = true;
    }
    if (started && end <= offset + length) {
      range.setEnd(node, end - offset);
      return range;
    }
    offset += length;
  }
  return null;
}

function offsetOf(root: Node, container: Node, offset: number): number | null {
  if (!root.contains(container)) return null;
  const before = document.createRange();
  before.setStart(root, 0);
  before.setEnd(container, offset);
  return before.toString().length;
}

/** Character offsets of a range clipped to the page text inside `root`. */
export function offsetsFor(root: Node, range: Range): { start: number; end: number } | null {
  if (!range.intersectsNode(root)) return null;
  const clipped = range.cloneRange();
  if (!root.contains(range.startContainer)) clipped.setStart(root, 0);
  if (!root.contains(range.endContainer)) clipped.setEnd(root, root.childNodes.length);
  const start = offsetOf(root, clipped.startContainer, clipped.startOffset);
  const end = offsetOf(root, clipped.endContainer, clipped.endOffset);
  if (start === null || end === null || end <= start) return null;
  return { start, end };
}

/** The character offset under a viewport point, when the point is over the page text. */
export function offsetAtPoint(root: Node, x: number, y: number): number | null {
  const position = document.caretPositionFromPoint(x, y);
  if (!position) return null;
  return offsetOf(root, position.offsetNode, position.offset);
}

const supported = typeof CSS !== "undefined" && "highlights" in CSS;

/**
 * Paints ranges with `::highlight(name)` until the returned cleanup runs. Highlights leave the page DOM untouched,
 * so text offsets stay stable.
 */
export function paint(name: string, ranges: readonly Range[], priority = 0): () => void {
  if (!supported || ranges.length === 0) return () => {};
  let highlight = CSS.highlights.get(name);
  if (!highlight) {
    highlight = new Highlight();
    highlight.priority = priority;
    CSS.highlights.set(name, highlight);
  }
  for (const range of ranges) highlight.add(range);
  const target = highlight;
  return () => {
    for (const range of ranges) target.delete(range);
  };
}
