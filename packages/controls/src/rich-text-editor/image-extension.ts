/**
 * Pictures for the rich text editor: an inline image in the text, with its address, text alternative and an
 * optional width. A click selects a picture, and Backspace or Delete removes the selected one.
 */

import { mergeRegister } from "@lexical/utils";
import {
  $applyNodeReplacement,
  $createNodeSelection,
  $getNearestNodeFromDOMNode,
  $getSelection,
  $getState,
  $getStateChange,
  $insertNodes,
  $isNodeSelection,
  $setSelection,
  $setState,
  COMMAND_PRIORITY_EDITOR,
  DecoratorNode,
  KEY_BACKSPACE_COMMAND,
  KEY_DELETE_COMMAND,
  createState,
} from "lexical";
import type { DOMConversionMap, DOMExportOutput, LexicalEditor, LexicalNode, SerializedLexicalNode } from "lexical";

import { defineRichTextExtension } from "./extension.js";
import type { RichTextExtension } from "./extension.js";

/** A picture to insert. */
export interface RichTextImage {
  /** The picture's address: web, `data:image/…` and `blob:` addresses are kept. */
  readonly src: string;
  /** Text alternative; empty for a decorative picture. */
  readonly alt: string;
  /** Width in CSS pixels; the picture never grows wider than the text. */
  readonly width?: number;
}

/** Picture commands, from `commands.extension(richTextImages)`. */
export interface RichTextImageCommands {
  /** Insert a picture at the caret, replacing the selection. */
  insertImage: (image: RichTextImage) => void;
}

/** Picture addresses the editor keeps: web, relative, `data:image/…` and `blob:` addresses; anything else is dropped. */
export function safeImageUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed === "") return "";
  if (/^data:image\/(?:png|gif|jpeg|webp|avif|svg\+xml)[;,]/iu.test(trimmed)) return trimmed;
  try {
    const { protocol } = new URL(trimmed, "https://relative.invalid/");
    return ["http:", "https:", "blob:"].includes(protocol) ? trimmed : "";
  } catch {
    return "";
  }
}

const srcState = createState("src", {
  parse: (value: unknown): string => (typeof value === "string" ? safeImageUrl(value) : ""),
});
const altState = createState("alt", {
  parse: (value: unknown): string => (typeof value === "string" ? value : ""),
});
const parseWidth = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
const widthState = createState("width", {
  parse: parseWidth,
});

const imageClass = "metro-rich-text-editor-image";

function draw(image: HTMLImageElement, src: string, alt: string, width: number | null): void {
  if (src === "") image.removeAttribute("src");
  else image.src = src;
  image.alt = alt;
  if (width === null) image.style.removeProperty("inline-size");
  else image.style.inlineSize = `${width}px`;
}

/** An inline picture. */
export class ImageNode extends DecoratorNode<null> {
  static override getType(): string {
    return "image";
  }

  static override clone(node: ImageNode): ImageNode {
    return new ImageNode(node.getKey());
  }

  static override importJSON(json: SerializedLexicalNode): ImageNode {
    return new ImageNode().updateFromJSON(json);
  }

  static override importDOM(): DOMConversionMap<HTMLImageElement> {
    return {
      img: () => ({ conversion: (element) => ({ node: $imageFromElement(element) }), priority: 0 }),
    };
  }

  getSrc(): string {
    return $getState(this, srcState);
  }

  getAlt(): string {
    return $getState(this, altState);
  }

  getWidth(): number | null {
    return $getState(this, widthState);
  }

  setImage({ src, alt, width }: RichTextImage): this {
    return $setState(
      $setState($setState(this, srcState, safeImageUrl(src)), altState, alt),
      widthState,
      parseWidth(width),
    );
  }

  override createDOM(): HTMLElement {
    const element = document.createElement("span");
    element.className = imageClass;
    const image = document.createElement("img");
    image.draggable = false;
    draw(image, this.getSrc(), this.getAlt(), this.getWidth());
    element.append(image);
    return element;
  }

  override updateDOM(previous: this, dom: HTMLElement): boolean {
    const changed =
      $getStateChange(this, previous, srcState) ??
      $getStateChange(this, previous, altState) ??
      $getStateChange(this, previous, widthState);
    const image = dom.querySelector("img");
    if (changed && image) draw(image, this.getSrc(), this.getAlt(), this.getWidth());
    return false;
  }

  override exportDOM(): DOMExportOutput {
    const image = document.createElement("img");
    draw(image, this.getSrc(), this.getAlt(), null);
    const width = this.getWidth();
    if (width !== null) image.width = width;
    return { element: image };
  }

  override getTextContent(): string {
    return this.getAlt();
  }

  override decorate(): null {
    return null;
  }

  override isInline(): true {
    return true;
  }
}

export function $createImageNode(image: RichTextImage): ImageNode {
  return $applyNodeReplacement(new ImageNode()).setImage(image);
}

export function $isImageNode(node: LexicalNode | null | undefined): node is ImageNode {
  return node instanceof ImageNode;
}

function $imageFromElement(element: HTMLImageElement): ImageNode | null {
  const src = safeImageUrl(element.getAttribute("src") ?? "");
  if (src === "") return null;
  const width = parseWidth(Number(element.getAttribute("width")));
  return $createImageNode({ src, alt: element.alt, ...(width === null ? {} : { width }) });
}

/** Marks the selected pictures with `data-selected`, so they show their selection. */
function showSelection(editor: LexicalEditor): void {
  const root = editor.getRootElement();
  if (!root) return;
  const selected = editor.getEditorState().read(() => {
    const selection = $getSelection();
    return $isNodeSelection(selection) ? selection.getNodes().filter($isImageNode) : [];
  });
  const elements = new Set(selected.map((node) => editor.getElementByKey(node.getKey())));
  for (const element of root.querySelectorAll<HTMLElement>(`.${imageClass}`))
    element.toggleAttribute("data-selected", elements.has(element));
}

function $removeSelectedImages(event: KeyboardEvent | null): boolean {
  const selection = $getSelection();
  if (!$isNodeSelection(selection)) return false;
  const images = selection.getNodes().filter($isImageNode);
  if (images.length === 0) return false;
  event?.preventDefault();
  const [first] = images;
  first?.selectPrevious();
  for (const image of images) image.remove();
  return true;
}

/**
 * Pictures: pass it in `extensions`. A picture is an inline element with the `metro-rich-text-editor-image` class
 * around an `img`; HTML imports from `img`. A click selects the picture, and Backspace or Delete removes it.
 */
export const richTextImages: RichTextExtension<RichTextImageCommands, never> = defineRichTextExtension<
  RichTextImageCommands,
  never
>({
  name: "image",
  nodes: [ImageNode],
  register: (editor) => {
    const onClick = (event: MouseEvent): void => {
      const target = event.target instanceof Element ? event.target.closest(`.${imageClass}`) : null;
      if (!target || !editor.isEditable()) return;
      editor.update(() => {
        const node = $getNearestNodeFromDOMNode(target);
        if (!$isImageNode(node)) return;
        const selection = $createNodeSelection();
        selection.add(node.getKey());
        $setSelection(selection);
      });
    };
    return mergeRegister(
      editor.registerRootListener((root) => {
        root?.addEventListener("click", onClick);
        return () => root?.removeEventListener("click", onClick);
      }),
      editor.registerUpdateListener(() => showSelection(editor)),
      editor.registerCommand(KEY_BACKSPACE_COMMAND, $removeSelectedImages, COMMAND_PRIORITY_EDITOR),
      editor.registerCommand(KEY_DELETE_COMMAND, $removeSelectedImages, COMMAND_PRIORITY_EDITOR),
    );
  },
  $importHtml: (element, context) => {
    if (!(element instanceof HTMLImageElement)) return false;
    const node = $imageFromElement(element);
    if (node) context.$appendInline(node);
    return true;
  },
  commands: ({ update }) => ({
    insertImage: (image) => {
      if (safeImageUrl(image.src) === "") return;
      update(() => {
        $insertNodes([$createImageNode(image)]);
      });
    },
  }),
});
