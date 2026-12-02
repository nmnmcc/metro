/**
 * Markers for the rich text editor: a small symbol at the start of a paragraph or list item that tags it, such
 * as a to-do box that can be checked, or a star for something important. The app names the kinds and their
 * accessible labels; the editor keeps one marker per block.
 */

import { mergeRegister } from "@lexical/utils";
import {
  $applyNodeReplacement,
  $getNearestNodeFromDOMNode,
  $getState,
  $getStateChange,
  $setState,
  DecoratorNode,
  SKIP_DOM_SELECTION_TAG,
  createState,
} from "lexical";
import type {
  DOMExportOutput,
  EditorConfig,
  EditorThemeClasses,
  ElementNode,
  LexicalEditor,
  LexicalNode,
  RangeSelection,
  SerializedLexicalNode,
} from "lexical";

import { defineRichTextExtension } from "./extension.js";
import type { RichTextExtension } from "./extension.js";
import { $blockOf, $selectedBlocks } from "./rich-text-commands.js";

/** One kind of marker. */
export interface RichTextMarkerKind {
  /** Accessible name, such as "To do". */
  readonly label: string;
  /** The marker is a check box: a click, or `setChecked`, checks and clears it. */
  readonly checkable?: boolean;
}

/** The marker of the block the selection starts in. */
export interface RichTextMarkerState {
  readonly kind: string;
  readonly checked: boolean;
}

/** Marker commands, from `commands.extension(markers)`. */
export interface RichTextMarkerCommands {
  /** Give the selected blocks a marker of `kind` (cleared), or remove their markers with `null`. */
  setMarker: (kind: string | null, checked?: boolean) => void;
  /** Add a marker of `kind` to the selected blocks, or remove it when the first block already has one. */
  toggleMarker: (kind: string) => void;
  /** Check or clear the check-box markers of the selected blocks. */
  setChecked: (checked: boolean) => void;
}

type MarkerKinds = Readonly<Record<string, RichTextMarkerKind>>;

const kindState = createState("kind", {
  parse: (value: unknown): string => (typeof value === "string" ? value : ""),
});

const checkedState = createState("checked", {
  parse: (value: unknown): boolean => value === true,
});

const markerClass = "metro-rich-text-editor-marker";

function kindsOf(config: EditorConfig): MarkerKinds {
  const theme: EditorThemeClasses = config.theme;
  const kinds: unknown = theme["markerKinds"];
  // `richTextMarkers` puts its kinds in the theme.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return typeof kinds === "object" && kinds !== null ? (kinds as MarkerKinds) : {};
}

function markerInfo(kinds: MarkerKinds, kind: string): RichTextMarkerKind {
  return Object.hasOwn(kinds, kind) ? (kinds[kind] ?? { label: kind }) : { label: kind };
}

function updateMarker(element: HTMLElement, kind: string, checked: boolean, info: RichTextMarkerKind): void {
  element.dataset["marker"] = kind;
  const checkbox = element.querySelector("input");
  if (checkbox) {
    checkbox.setAttribute("aria-label", info.label);
    checkbox.defaultChecked = checked;
    checkbox.checked = checked;
  } else {
    element.setAttribute("aria-label", info.label);
  }
}

/** A marker at the start of a block. Arrow keys pass over it; Backspace after it removes it. */
export class MarkerNode extends DecoratorNode<null> {
  static override getType(): string {
    return "marker";
  }

  static override clone(node: MarkerNode): MarkerNode {
    return new MarkerNode(node.getKey());
  }

  static override importJSON(json: SerializedLexicalNode): MarkerNode {
    return new MarkerNode().updateFromJSON(json);
  }

  getKind(): string {
    return $getState(this, kindState);
  }

  setKind(kind: string): this {
    return $setState(this, kindState, kind);
  }

  getChecked(): boolean {
    return $getState(this, checkedState);
  }

  setChecked(checked: boolean): this {
    return $setState(this, checkedState, checked);
  }

  override createDOM(config: EditorConfig, editor: LexicalEditor): HTMLElement {
    const element = document.createElement("span");
    element.className = markerClass;
    const info = markerInfo(kindsOf(config), this.getKind());
    if (info.checkable) {
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.disabled = !editor.isEditable();
      checkbox.addEventListener("keydown", (event) => {
        // Keep the editor's key handlers from editing text while the checkbox has focus.
        if (!event.ctrlKey && !event.metaKey && !event.altKey) event.stopPropagation();
      });
      element.append(checkbox);
    } else {
      element.setAttribute("role", "img");
    }
    updateMarker(element, this.getKind(), this.getChecked(), info);
    return element;
  }

  override updateDOM(previous: this, dom: HTMLElement, config: EditorConfig): boolean {
    const kind = $getStateChange(this, previous, kindState);
    if (!kind && !$getStateChange(this, previous, checkedState)) return false;
    const kinds = kindsOf(config);
    const info = markerInfo(kinds, this.getKind());
    if (kind && Boolean(info.checkable) !== Boolean(markerInfo(kinds, kind[1]).checkable)) return true;
    updateMarker(dom, this.getKind(), this.getChecked(), info);
    return false;
  }

  override exportDOM(editor: LexicalEditor): DOMExportOutput {
    const output = super.exportDOM(editor);
    if (!(output.element instanceof HTMLElement)) return output;
    const checkbox = output.element.querySelector("input");
    if (checkbox) {
      output.element.setAttribute("role", "checkbox");
      output.element.setAttribute("aria-label", checkbox.getAttribute("aria-label") ?? this.getKind());
      output.element.setAttribute("aria-checked", String(this.getChecked()));
      checkbox.remove();
    }
    return output;
  }

  override decorate(): null {
    return null;
  }

  override isInline(): true {
    return true;
  }

  override isKeyboardSelectable(): false {
    return false;
  }
}

export function $createMarkerNode(kind: string, checked = false): MarkerNode {
  return $applyNodeReplacement(new MarkerNode()).setKind(kind).setChecked(checked);
}

export function $isMarkerNode(node: LexicalNode | null | undefined): node is MarkerNode {
  return node instanceof MarkerNode;
}

function $markerOf(block: ElementNode | null): MarkerNode | null {
  const first = block?.getFirstChild();
  return $isMarkerNode(first) ? first : null;
}

function $setBlockMarker(selection: RangeSelection, kind: string | null, checked: boolean): void {
  for (const block of $selectedBlocks(selection)) {
    const existing = $markerOf(block);
    if (kind === null) {
      existing?.remove();
      continue;
    }
    if (existing) {
      existing.setKind(kind).setChecked(checked);
      continue;
    }
    const marker = $createMarkerNode(kind, checked);
    const caretAtStart =
      selection.isCollapsed() && selection.anchor.type === "element" && selection.anchor.getNode().is(block)
        ? selection.anchor.offset === 0
        : false;
    const first = block.getFirstChild();
    if (first) first.insertBefore(marker);
    else block.append(marker);
    if (caretAtStart || !first) marker.selectNext(0, 0);
  }
}

/**
 * Markers of the given kinds: pass the extension in `extensions`. A marker sits at the start of a paragraph or list
 * item; a check-box kind toggles on click or Space. Its element has the `metro-rich-text-editor-marker` class and a
 * `data-marker` attribute with the kind, and a check-box kind draws a check box; style the other kinds with an
 * icon. HTML imports from `span[data-marker]`.
 */
export function richTextMarkers(kinds: MarkerKinds): RichTextExtension<RichTextMarkerCommands, RichTextMarkerState> {
  return defineRichTextExtension<RichTextMarkerCommands, RichTextMarkerState>({
    name: "marker",
    nodes: [MarkerNode],
    theme: { markerKinds: kinds },
    register: (editor) => {
      const onChange = (event: Event): void => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement) || !target.closest(`.${markerClass}`) || !editor.isEditable()) return;
        editor.update(
          () => {
            const node = $getNearestNodeFromDOMNode(target);
            if ($isMarkerNode(node)) node.setChecked(target.checked);
          },
          { tag: SKIP_DOM_SELECTION_TAG },
        );
      };
      return mergeRegister(
        editor.registerRootListener((root) => {
          root?.addEventListener("change", onChange);
          return () => root?.removeEventListener("change", onChange);
        }),
        editor.registerEditableListener((editable) => {
          for (const checkbox of editor.getRootElement()?.querySelectorAll(`.${markerClass} > input`) ?? [])
            if (checkbox instanceof HTMLInputElement) checkbox.disabled = !editable;
        }),
      );
    },
    $importHtml: (element, context) => {
      const kind = element.dataset["marker"];
      if (kind === undefined || !Object.hasOwn(kinds, kind)) return false;
      const checked = element.getAttribute("aria-checked") === "true" || element.dataset["checked"] === "true";
      context.$appendInline($createMarkerNode(kind, checked));
      return true;
    },
    commands: ({ updateText }) => ({
      setMarker: (kind, checked = false) => updateText((selection) => $setBlockMarker(selection, kind, checked)),
      toggleMarker: (kind) =>
        updateText((selection) => {
          const current = $markerOf($blockOf(selection.anchor.getNode()));
          $setBlockMarker(selection, current?.getKind() === kind ? null : kind, false);
        }),
      setChecked: (checked) =>
        updateText((selection) => {
          for (const block of $selectedBlocks(selection)) {
            const marker = $markerOf(block);
            if (marker && kinds[marker.getKind()]?.checkable) marker.setChecked(checked);
          }
        }),
    }),
    $readState: (selection) => {
      const marker = $markerOf($blockOf(selection.anchor.getNode()));
      return marker ? { kind: marker.getKind(), checked: marker.getChecked() } : null;
    },
  });
}
