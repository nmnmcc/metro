import {
  boundaryIndex,
  countLines,
  lineStart,
  lookahead,
  searchFit,
  trimTrailingSpace,
  wordEndBoundaries,
} from "./flow-math.js";
import type { LineRect } from "./flow-math.js";
import { inlineHosts } from "./inline-host.js";
import { resolveRegion, subscribeRegions } from "./registry.js";
import type { OverflowState, RichTextRegion } from "./registry.js";
import { createTextMap } from "./text-map.js";
import type { Slice, TextMap } from "./text-map.js";

/**
 * How the end of the chain is cut when content is left over: `none` ends at the last whole line, `clip` cuts icons
 * at the box edge, `ellipsis` and `word-ellipsis` cut at a grapheme or word boundary and draw "…".
 */
export type TextTrimming = "none" | "clip" | "ellipsis" | "word-ellipsis";

export interface FlowOptions {
  /** Line limit of the RichText's own box (`0`: none). */
  readonly maxLines: number;
  readonly trimming: TextTrimming;
  readonly regions: readonly RichTextRegion[];
  /** Everything else that changes the layout (text style, alignment, theme …); a new value re-flows. */
  readonly signature: string;
}

/** A box of the chain: the RichText's own box or a region. */
export interface FlowBox {
  readonly root: HTMLElement;
  readonly content: HTMLElement;
  readonly maxLines: number;
  report(state: OverflowState): void;
}

/** Inherited text properties a RichText passes to its overflow regions (regions have no text formatting of their own). */
const TYPOGRAPHY = [
  "color",
  "direction",
  "font-family",
  "font-feature-settings",
  "font-kerning",
  "font-size",
  "font-stretch",
  "font-style",
  "font-variant",
  "font-variation-settings",
  "font-weight",
  "hyphens",
  "letter-spacing",
  "line-height",
  "overflow-wrap",
  "tab-size",
  "text-align",
  "text-rendering",
  "text-transform",
  "user-select",
  "-webkit-user-select",
  "white-space",
  "word-break",
  "word-spacing",
  "--metro-rich-text-indent",
  "--metro-rich-text-selection",
];
const COPIED_ATTRIBUTES = ["data-text-align", "data-selectable"];
const FOCUSABLE = "a[href],button,input,select,textarea,[tabindex],[contenteditable]";
const EPSILON = 0.5;

/** A computed length in px (computed padding is always resolved to px). */
function px(value: string): number {
  return Number(value.replace(/px$/u, "")) || 0;
}

/** Sets or clears a boolean `data-*` state attribute. */
function flag(element: HTMLElement, name: string, on: boolean): void {
  if (on) element.dataset[name] = "";
  else delete element.dataset[name];
}

export interface TextFlow {
  /** Flows the source through the chain now. */
  layout(): void;
  /** Applies new options and schedules a re-flow after all region refs commit. */
  update(options: FlowOptions): void;
  /** Re-flows before the next paint (microtask), coalescing bursts of changes. */
  schedule(): void;
  dispose(): void;
}

interface Focus {
  readonly element: Element;
  readonly source: Node | null;
}

interface TextSelection {
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly backward: boolean;
}

/**
 * The linked-overflow engine behind `RichText` `regions`: magazine layout across boxes of any size and position.
 *
 * CSS multi-column only makes equal columns inside one box and CSS has no standard way to flow text between
 * separate boxes, so the engine fragments the content itself with the Range and Intl APIs. The RichText's children
 * render (live, through a React portal) into a detached source element. Each box in the chain — the RichText's own
 * box, then every region in order — receives a clone of one offset range of that source. A box's range ends where
 * the browser itself wraps the last line that fits: a galloping binary search over grapheme offsets finds the
 * longest prefix that fits, then the icon boxes of a look-ahead layout locate the start of the line holding the
 * first grapheme that does not. Boxes can differ in width, height, padding and position.
 *
 * Every source node appears in exactly one box (split ancestors are shallow copies, `id`s stay on the first part),
 * so assistive technology reads the text once, in chain order; `aria-flowto` links each box to the next. Copy maps
 * the selection back to source offsets, so text that crosses boxes copies as one passage, and clicks on cloned
 * links run the source element's React handlers.
 */
export function createTextFlow(source: HTMLElement, owner: FlowBox, initial: FlowOptions): TextFlow {
  const document = owner.root.ownerDocument;
  const view = document.defaultView ?? window;
  const slices = new Map<HTMLElement, Slice[]>();
  const sizes = new WeakMap<Element, string>();
  const listening = new Set<HTMLElement>();
  const cleanups: (() => void)[] = [];
  const state = {
    options: initial,
    map: null as TextMap | null,
    chain: [] as FlowBox[],
    pending: false,
    frame: 0,
    hint: 64,
    laying: false,
    disposed: false,
  };

  const mapOf = (): TextMap => {
    if (!state.map) throw new Error("RichText: layout before the text map was built");
    return state.map;
  };

  const linesOf = (box: FlowBox): number => (box === owner ? state.options.maxLines : box.maxLines);

  const trimsInlineOverflow = (box: FlowBox): boolean =>
    box === state.chain.at(-1) &&
    (state.options.trimming === "ellipsis" || state.options.trimming === "word-ellipsis") &&
    owner.root.dataset["wrap"] === "false";

  const contentOf = (node: Node | null): HTMLElement | null =>
    state.chain.find((box) => node !== null && box.content.contains(node))?.content ?? null;

  const resolveChain = (): FlowBox[] => {
    const chain: FlowBox[] = [owner];
    const seen = new Set<HTMLElement>([owner.root]);
    for (const region of state.options.regions) {
      const next = resolveRegion(region, owner.root);
      if (!next || seen.has(next.root)) continue;
      seen.add(next.root);
      chain.push(next);
    }
    return chain;
  };

  const prepare = (box: FlowBox): void => {
    if (box === owner) return;
    // Regions show the RichText's content, so they take its text formatting.
    const style = getComputedStyle(owner.content);
    for (const property of TYPOGRAPHY) {
      box.content.style.setProperty(property, style.getPropertyValue(property));
    }
    for (const name of COPIED_ATTRIBUTES) {
      const value = owner.content.getAttribute(name);
      if (value === null) box.content.removeAttribute(name);
      else box.content.setAttribute(name, value);
    }
    const lang = owner.root.closest("[lang]")?.getAttribute("lang");
    const inheritedLang = box.root.closest("[lang]")?.getAttribute("lang");
    if (lang === inheritedLang) box.content.removeAttribute("lang");
    else box.content.lang = lang ?? "";
  };

  const release = (box: FlowBox): void => {
    box.content.removeEventListener("click", forwardClick);
    listening.delete(box.content);
    box.content.replaceChildren();
    slices.delete(box.content);
    box.root.removeAttribute("aria-flowto");
    for (const name of ["overflowing", "trimmed", "clipped"]) flag(box.root, name, false);
    if (box !== owner) {
      for (const property of TYPOGRAPHY) box.content.style.removeProperty(property);
      box.content.removeAttribute("lang");
    }
    box.report({ overflowing: false, trimmed: false });
  };

  /** Puts `[start, end)` into the box (with inline UI hosts attached) and returns the slice. */
  const render = (box: FlowBox, start: number, end: number, ellipsis = false): Slice => {
    const slice = mapOf().slice(start, end, document);
    if (ellipsis) appendEllipsis(slice);
    box.content.style.removeProperty("max-block-size");
    box.content.style.removeProperty("overflow");
    box.content.replaceChildren(slice.fragment);
    attachHosts(slice);
    return slice;
  };

  /** Ratio of rendered (transformed) size to layout size, so client rects and client sizes compare. */
  const scaleOf = (box: FlowBox): number =>
    box.root.offsetHeight > 0 ? box.root.getBoundingClientRect().height / box.root.offsetHeight : 1;

  const fits = (box: FlowBox, start: number, end: number, ellipsis = false): boolean => {
    const slice = render(box, start, end, ellipsis);
    if ((ellipsis || trimsInlineOverflow(box)) && box.content.scrollWidth > box.content.clientWidth) return false;
    const style = getComputedStyle(box.root);
    const padding = px(style.paddingBlockStart) + px(style.paddingBlockEnd);
    const height = (box.root.clientHeight - padding) * scaleOf(box);
    if (box.content.getBoundingClientRect().height > height + EPSILON) return false;
    const limit = linesOf(box);
    return limit <= 0 || countLines(sliceRects(slice)) <= limit;
  };

  /** End offset of the content that fits `box` from `start`, at a line boundary of the browser's own layout. */
  const fill = (box: FlowBox, start: number): number => {
    const map = mapOf();
    if (start >= map.length) return map.length;
    if (!box.root.isConnected || box.root.getClientRects().length === 0) return start;
    if (fits(box, start, map.length)) return map.length;
    const bounds = map.boundaries;
    let limit = bounds.length - 2;
    // The break found below comes from a look-ahead layout. Formatting around the break (an inline element closing
    // or opening there) can lay the final slice out one line taller, so the result is measured again; when it does
    // not fit, the search repeats below that break until the real layout fits.
    for (;;) {
      const end = fillBelow(box, start, limit);
      if (end <= start || fits(box, start, end)) return end;
      limit = boundaryIndex(bounds, end) - 1;
    }
  };

  /** One pass of `fill`: the line-start break of the longest prefix that fits, searching boundaries ≤ `limit`. */
  const fillBelow = (box: FlowBox, start: number, limit: number): number => {
    const map = mapOf();
    const bounds = map.boundaries;
    const first = boundaryIndex(bounds, start);
    if (limit <= first) return start;
    const fit = searchFit(first, limit, (index) => fits(box, start, bounds[index] ?? map.length), state.hint);
    state.hint = Math.max(16, fit - first);
    if (fit === first) return start;
    const end = bounds[fit] ?? start;
    if (trimsInlineOverflow(box)) return end;
    // Lay out the rest of the word after `end` and find where the browser started the line holding `end`.
    const probe = render(box, start, Math.max(bounds[fit + 1] ?? map.length, lookahead(map.text, end)));
    const positions = bounds.subarray(first, Math.min(bounds.length, fit + 16));
    const range = document.createRange();
    return lineStart(positions, end, (position) => graphemeRect(probe, range, position, bounds, map.text));
  };

  /** Ends the chain: cuts the last box per `trimming`, keeping the cut text available to assistive technology. */
  const finishLast = (box: FlowBox, start: number, end: number): boolean => {
    const map = mapOf();
    const { trimming } = state.options;
    if (trimming === "clip") {
      // Pixel-level clipping: lay out everything and let the box clip partial lines.
      render(box, start, end);
      const height = box.content.getBoundingClientRect().height / scaleOf(box);
      const slice = render(box, start, map.length);
      flag(box.root, "clipped", true);
      if (linesOf(box) > 0) {
        box.content.style.setProperty("max-block-size", `${height}px`);
        box.content.style.setProperty("overflow", "clip");
      }
      for (const clone of slice.sources.keys()) {
        const range = slice.rangeOf(clone);
        if (clone instanceof HTMLElement && range && range.start >= end) deactivateCutControl(clone);
      }
      slices.set(box.content, [slice]);
      return true;
    }
    const visibleEnd = trimming === "none" ? end : ellipsisEnd(box, start, end, trimming);
    const showEllipsis = trimming !== "none" && (visibleEnd > start || fits(box, start, start, true));
    const visible = render(box, start, visibleEnd, showEllipsis);
    // The rest stays in the reading order for assistive technology, visually hidden: read exactly once.
    const rest = map.slice(visibleEnd, map.length, document);
    const hidden = document.createElement("div");
    hidden.className = "metro-visually-hidden";
    hidden.dataset["metroRemainder"] = "";
    hidden.append(rest.fragment);
    for (const element of hidden.querySelectorAll<HTMLElement>(`[data-metro-inline-ui],${FOCUSABLE}`)) {
      deactivateCutControl(element);
    }
    box.content.append(hidden);
    attachHosts(rest);
    slices.set(box.content, [visible, rest]);
    return trimming !== "none";
  };

  /** Longest prefix that fits together with a drawn "…", cut at a grapheme or at the end of a word. */
  const ellipsisEnd = (box: FlowBox, start: number, end: number, trimming: "ellipsis" | "word-ellipsis"): number => {
    const map = mapOf();
    const candidates = trimming === "word-ellipsis" ? wordEndBoundaries(map.text) : map.boundaries;
    const lo = boundaryIndex(candidates, start);
    const above = boundaryIndex(candidates, end + 1);
    const hi = above - 1;
    if (hi < lo) return start;
    const at = (index: number): number => trimTrailingSpace(map.text, start, candidates[index] ?? start);
    const fit = searchFit(lo, hi, (index) => fits(box, start, at(index), true), 8);
    const result = at(fit);
    return fits(box, start, result, true) ? result : start;
  };

  const placeHosts = (): void => {
    for (const parts of slices.values()) for (const slice of parts) attachHosts(slice);
  };

  const returnHosts = (): void => {
    for (const placeholder of source.querySelectorAll("[data-metro-inline-ui]")) {
      const host = inlineHosts.get(placeholder);
      if (host && host.parentNode !== placeholder) placeholder.append(host);
    }
  };

  const resize = new view.ResizeObserver((entries) => {
    const changed = entries.reduce((any, entry) => {
      const border = entry.borderBoxSize[0];
      const size = border
        ? `${border.inlineSize}x${border.blockSize}`
        : `${entry.contentRect.width}x${entry.contentRect.height}`;
      const differs = sizes.get(entry.target) !== size;
      sizes.set(entry.target, size);
      return any || differs;
    }, false);
    // Defer to the next frame: re-flowing inside the observer callback could resize observed boxes again.
    if (changed && !state.laying) scheduleFrame();
  });

  const observe = (): void => {
    resize.disconnect();
    for (const box of state.chain) {
      resize.observe(box.root);
      resize.observe(box.content);
    }
    for (const placeholder of source.querySelectorAll("[data-metro-inline-ui]")) {
      const host = inlineHosts.get(placeholder);
      if (host) resize.observe(host);
    }
  };

  const captureFocus = (): Focus | null => {
    const active = document.activeElement;
    const content = contentOf(active);
    if (!active || !content) return null;
    if (active.closest(".metro-rich-text-inline-ui-host")) return { element: active, source: null };
    for (const slice of slices.get(content) ?? []) {
      const origin = slice.sources.get(active);
      if (origin) return { element: active, source: origin };
    }
    return null;
  };

  const restoreFocus = (focus: Focus | null): void => {
    if (!focus) return;
    if (!focus.source) {
      if (
        focus.element instanceof HTMLElement &&
        focus.element.isConnected &&
        focus.element !== document.activeElement
      ) {
        focus.element.focus({ preventScroll: true });
      }
      return;
    }
    for (const parts of slices.values()) {
      for (const slice of parts) {
        for (const [clone, origin] of slice.sources) {
          if (origin === focus.source && clone instanceof HTMLElement) {
            clone.focus({ preventScroll: true });
            return;
          }
        }
      }
    }
  };

  const captureSelection = (): TextSelection | null => {
    const selection = document.getSelection();
    if (!state.map || !selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0);
    const start = offsetOf(range.startContainer, range.startOffset);
    const end = offsetOf(range.endContainer, range.endOffset);
    if (start === null || end === null || start >= end) return null;
    const backward = range.endContainer === selection.anchorNode && range.endOffset === selection.anchorOffset;
    return { text: state.map.text, start, end, backward };
  };

  const selectionPoint = (offset: number, end: boolean): { node: Node; offset: number } | undefined => {
    for (const parts of slices.values()) {
      for (const slice of parts) {
        const leaf = slice.leafAt(end ? offset - 1 : offset);
        if (!leaf) continue;
        const { node } = leaf;
        if (node instanceof Text) return { node, offset: leaf.offset + Number(end) };
        const parent = node.parentNode;
        if (parent) {
          const index = [...parent.childNodes].findIndex((child) => child === node);
          return { node: parent, offset: index + Number(end) };
        }
      }
    }
    return undefined;
  };

  const restoreSelection = (saved: TextSelection | null): void => {
    // Offsets still refer to the same text after layout changes.
    if (!saved || saved.text !== state.map?.text) return;
    const start = selectionPoint(saved.start, false);
    const end = selectionPoint(saved.end, true);
    if (!start || !end) return;
    const [anchor, focus] = saved.backward ? [end, start] : [start, end];
    document.getSelection()?.setBaseAndExtent(anchor.node, anchor.offset, focus.node, focus.offset);
  };

  const run = (): void => {
    const focus = captureFocus();
    const selection = captureSelection();
    const chain = resolveChain();
    for (const box of state.chain) if (!chain.includes(box)) release(box);
    state.chain = chain;
    for (const box of chain) {
      prepare(box);
      if (!listening.has(box.content)) {
        box.content.addEventListener("click", forwardClick);
        listening.add(box.content);
      }
    }
    const map = createTextMap(source);
    state.map = map;
    chain.reduce((start, box, index) => {
      const last = index === chain.length - 1;
      flag(box.root, "clipped", false);
      const end = fill(box, start);
      const overflowing = end < map.length;
      const trimmed = last && overflowing ? finishLast(box, start, end) : false;
      if (!(last && overflowing)) slices.set(box.content, [render(box, start, end)]);
      flag(box.root, "overflowing", overflowing);
      flag(box.root, "trimmed", trimmed);
      const next = chain[index + 1];
      if (next) box.root.setAttribute("aria-flowto", next.root.id);
      else box.root.removeAttribute("aria-flowto");
      box.report({ overflowing, trimmed });
      return end;
    }, 0);
    placeHosts();
    restoreFocus(focus);
    restoreSelection(selection);
    observe();
  };

  const layout = (): void => {
    if (state.disposed || !owner.root.isConnected) return;
    state.laying = true;
    try {
      run();
    } finally {
      state.laying = false;
    }
  };

  const schedule = (): void => {
    if (state.pending || state.disposed) return;
    state.pending = true;
    queueMicrotask(() => {
      state.pending = false;
      layout();
    });
  };

  const scheduleFrame = (): void => {
    if (state.frame || state.disposed) return;
    state.frame = view.requestAnimationFrame(() => {
      state.frame = 0;
      layout();
    });
  };

  /** Source offset of a selection boundary inside one of the chain's boxes. */
  const offsetOf = (node: Node, offset: number): number | null => {
    const content = contentOf(node);
    if (!content) return null;
    for (const slice of slices.get(content) ?? []) {
      const result = slice.offsetOf(node, offset);
      if (result !== null) return result;
    }
    return null;
  };

  const copy = (event: ClipboardEvent): void => {
    const { map } = state;
    const selection = document.getSelection();
    if (!map || !selection || selection.rangeCount === 0 || selection.isCollapsed || !event.clipboardData) return;
    const range = selection.getRangeAt(0);
    const start = offsetOf(range.startContainer, range.startOffset);
    const end = offsetOf(range.endContainer, range.endOffset);
    if (start === null || end === null || end <= start) return;
    // One passage in source order: a paragraph split across boxes copies as one paragraph.
    const slice = map.slice(start, end, document);
    const holder = document.createElement("div");
    holder.className = "metro-rich-text-content metro-rich-text-clipboard";
    holder.append(slice.fragment);
    for (const element of holder.querySelectorAll<HTMLElement>("[data-metro-continued],[data-metro-continues]")) {
      flag(element, "metroContinued", false);
      flag(element, "metroContinues", false);
    }
    owner.root.append(holder);
    const text = holder.innerText;
    const html = holder.innerHTML;
    holder.remove();
    event.clipboardData.setData("text/plain", text);
    event.clipboardData.setData("text/html", html);
    event.preventDefault();
  };

  /** Runs the source element's handlers for a click on its clone (cloned links are inert copies). */
  function forwardClick(event: MouseEvent): void {
    const { target } = event;
    if (!(target instanceof Node)) return;
    const content = contentOf(target);
    if (!content || (target instanceof Element && target.closest(".metro-rich-text-inline-ui-host"))) return;
    const parts = slices.get(content) ?? [];
    const originOf = (node: Node): Node | undefined =>
      parts.map((slice) => slice.sources.get(node)).find((found) => found instanceof Element);
    for (let node: Node | null = target; node && node !== content; node = node.parentNode) {
      const origin = originOf(node);
      if (origin) {
        const forwarded = new MouseEvent(event.type, event);
        origin.dispatchEvent(forwarded);
        if (forwarded.defaultPrevented) event.preventDefault();
        return;
      }
    }
  }

  const mutations = new view.MutationObserver((records) => {
    if (records.some((record) => !isHostMove(record))) schedule();
  });
  mutations.observe(source, { subtree: true, childList: true, characterData: true, attributes: true });
  document.addEventListener("copy", copy);
  const { fonts } = document;
  fonts.addEventListener("loadingdone", schedule);
  void fonts.ready.then(schedule);
  cleanups.push(
    () => document.removeEventListener("copy", copy),
    () => fonts.removeEventListener("loadingdone", schedule),
    subscribeRegions(schedule),
  );

  return {
    layout,
    schedule,
    update: (options) => {
      const previous = state.options;
      state.options = options;
      const same =
        previous.signature === options.signature &&
        previous.maxLines === options.maxLines &&
        previous.trimming === options.trimming &&
        previous.regions.length === options.regions.length &&
        previous.regions.every((region, index) => region === options.regions[index]);
      if (!same || state.chain.length === 0) schedule();
    },
    dispose: () => {
      state.disposed = true;
      if (state.frame) view.cancelAnimationFrame(state.frame);
      resize.disconnect();
      mutations.disconnect();
      for (const cleanup of cleanups) cleanup();
      for (const box of state.chain) release(box);
      state.chain = [];
      returnHosts();
    },
  };
}

function isHostMove(record: MutationRecord): boolean {
  const { target } = record;
  if (record.type !== "childList" || !(target instanceof HTMLElement) || target.dataset["metroInlineUi"] === undefined)
    return false;
  const host = inlineHosts.get(target);
  return [...record.addedNodes, ...record.removedNodes].every((node) => node === host);
}

function attachHosts(slice: Slice): void {
  for (const { clone } of slice.leaves) {
    if (!(clone instanceof HTMLElement) || clone.dataset["metroInlineUi"] === undefined) continue;
    const source = slice.sources.get(clone);
    const host = source instanceof Element ? inlineHosts.get(source) : undefined;
    if (host && host.parentNode !== clone) clone.append(host);
  }
}

function deactivateCutControl(element: HTMLElement): void {
  // The live inline UI and its own descendants enter the clone after it is laid out.
  if (element.dataset["metroInlineUi"] !== undefined) element.inert = true;
  else if (element.matches(FOCUSABLE)) element.setAttribute("tabindex", "-1");
}

function appendEllipsis(slice: Slice): void {
  const ellipsis = slice.document.createElement("span");
  ellipsis.className = "metro-rich-text-ellipsis";
  ellipsis.setAttribute("aria-hidden", "true");
  ellipsis.textContent = "\u2026";
  const last = slice.leaves.findLast(({ clone }) => clone instanceof Text && clone.parentNode !== null);
  if (last) last.clone.parentNode?.insertBefore(ellipsis, last.clone.nextSibling);
  else (slice.fragment.lastElementChild ?? slice.fragment).append(ellipsis);
}

function* sliceRects(slice: Slice): Generator<LineRect> {
  const range = slice.document.createRange();
  for (const { clone } of slice.leaves) {
    if (clone instanceof Text) {
      range.selectNodeContents(clone);
      yield* range.getClientRects();
    } else if (clone instanceof Element) {
      yield clone.getBoundingClientRect();
    }
  }
}

function graphemeRect(slice: Slice, range: Range, position: number, bounds: Int32Array, text: string): LineRect | null {
  const leaf = slice.leafAt(position);
  if (!leaf) return null;
  const { node } = leaf;
  if (!(node instanceof Text)) {
    if (!(node instanceof Element)) return null;
    const rect = node.getBoundingClientRect();
    return rect.height > 0 ? rect : null;
  }
  const next = bounds[boundaryIndex(bounds, position + 1)] ?? position + 1;
  if (/^\s+$/u.test(text.slice(position, next))) return null;
  range.setStart(node, leaf.offset);
  range.setEnd(node, Math.min(node.length, leaf.offset + (next - position)));
  for (const rect of range.getClientRects()) if (rect.height > 0) return rect;
  return null;
}
