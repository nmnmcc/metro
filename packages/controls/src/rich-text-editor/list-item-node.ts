/** An item of a list in the rich text editor. Its indent is its nesting level. */

import { $applyNodeReplacement, $createParagraphNode, $isElementNode, ElementNode } from "lexical";
import type { EditorConfig, LexicalNode, RangeSelection, SerializedElementNode } from "lexical";

import { $createListNode, $isListNode } from "./list-node.js";
import type { ListNode } from "./list-node.js";

/** One item of a list. Enter on an empty item and Backspace at its start leave the list. */
export class ListItemNode extends ElementNode {
  static override getType(): string {
    return "listitem";
  }

  static override clone(node: ListItemNode): ListItemNode {
    return new ListItemNode(node.getKey());
  }

  static override importJSON(json: SerializedElementNode): ListItemNode {
    return $createListItemNode().updateFromJSON(json);
  }

  override createDOM(config: EditorConfig): HTMLElement {
    const element = document.createElement("li");
    const className = config.theme.list?.listitem;
    if (className) element.className = className;
    return element;
  }

  override updateDOM(): boolean {
    return false;
  }

  override insertNewAfter(_selection: RangeSelection, restoreSelection = true): LexicalNode | null {
    if (this.getTextContentSize() === 0 && this.getChildrenSize() === 0) return $leaveList(this);
    const item = $createListItemNode().setIndent(this.getIndent()).setFormat(this.getFormatType());
    this.insertAfter(item, restoreSelection);
    return item;
  }

  override collapseAtStart(): boolean {
    if (this.getIndent() > 0) {
      this.setIndent(this.getIndent() - 1);
      return true;
    }
    $leaveList(this);
    return true;
  }
}

/**
 * Turns a list item into a paragraph after its list, splitting the list in two when the item was in the
 * middle. Returns the paragraph with the item's children; with `select`, the caret moves to its start.
 */
export function $leaveList(item: ListItemNode, select = true): LexicalNode {
  const list = item.getParent();
  const paragraph = $createParagraphNode().setFormat(item.getFormatType());
  paragraph.append(...item.getChildren());
  if (!$isListNode(list)) {
    item.replace(paragraph);
    if (select) paragraph.selectStart();
    return paragraph;
  }
  const after = item.getNextSiblings();
  if (after.length > 0) {
    const rest = $createListNode(list.getListType());
    rest.append(...after);
    list.insertAfter(rest);
  }
  list.insertAfter(paragraph);
  item.remove();
  if (list.getChildrenSize() === 0) list.remove();
  if (select) paragraph.selectStart();
  return paragraph;
}

export function $createListItemNode(): ListItemNode {
  return $applyNodeReplacement(new ListItemNode());
}

export function $isListItemNode(node: LexicalNode | null | undefined): node is ListItemNode {
  return node instanceof ListItemNode;
}

export function $normalizeListItem(item: ListItemNode): void {
  if ($isListNode(item.getParent())) return;
  const list = $createListNode();
  item.replace(list);
  list.append(item);
}

/**
 * Keeps lists well formed: items outside a list get one, lists of the same type next to each other join, and
 * anything other than an item inside a list becomes an item.
 */
export function $normalizeList(list: ListNode): void {
  for (const child of list.getChildren()) {
    if ($isListItemNode(child)) continue;
    const item = $createListItemNode();
    if ($isElementNode(child) && !child.isInline()) {
      item.append(...child.getChildren());
      child.replace(item);
    } else {
      child.replace(item);
      item.append(child);
    }
  }
  const previous = list.getPreviousSibling();
  if ($isListNode(previous) && previous.getListType() === list.getListType()) {
    previous.append(...list.getChildren());
    list.remove();
    return;
  }
  const next = list.getNextSibling();
  if ($isListNode(next) && next.getListType() === list.getListType()) {
    list.append(...next.getChildren());
    next.remove();
  }
}
