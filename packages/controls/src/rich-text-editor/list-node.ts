/** A bulleted or numbered list in the rich text editor. Its items are `ListItemNode`s; the type is node state. */

import { $applyNodeReplacement, $getState, $getStateChange, $setState, ElementNode, createState } from "lexical";
import type { EditorConfig, LexicalNode, SerializedElementNode } from "lexical";

/** Bulleted or numbered. */
export type RichTextListType = "bullet" | "number";

const listTypeState = createState("listType", {
  parse: (value: unknown): RichTextListType => (value === "number" ? "number" : "bullet"),
});

/** A bulleted (`ul`) or numbered (`ol`) list of `ListItemNode`s. */
export class ListNode extends ElementNode {
  static override getType(): string {
    return "list";
  }

  static override clone(node: ListNode): ListNode {
    return new ListNode(node.getKey());
  }

  static override importJSON(json: SerializedElementNode): ListNode {
    return $createListNode().updateFromJSON(json);
  }

  getListType(): RichTextListType {
    return $getState(this, listTypeState);
  }

  setListType(type: RichTextListType): this {
    return $setState(this, listTypeState, type);
  }

  override createDOM(config: EditorConfig): HTMLElement {
    const element = document.createElement(this.getListType() === "number" ? "ol" : "ul");
    const className = this.getListType() === "number" ? config.theme.list?.ol : config.theme.list?.ul;
    if (className) element.className = className;
    return element;
  }

  override updateDOM(previous: ListNode): boolean {
    // The previous version holds the old type; read both versions directly.
    return $getStateChange(this, previous, listTypeState) !== null;
  }

  override canBeEmpty(): boolean {
    return false;
  }

  override canIndent(): boolean {
    return false;
  }
}

export function $createListNode(type: RichTextListType = "bullet"): ListNode {
  return $applyNodeReplacement(new ListNode()).setListType(type);
}

export function $isListNode(node: LexicalNode | null | undefined): node is ListNode {
  return node instanceof ListNode;
}
