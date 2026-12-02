/** A hyperlink in the rich text editor: an inline element around text, with its address as node state. */

import { $applyNodeReplacement, $getState, $getStateChange, $setState, ElementNode, createState } from "lexical";
import type { DOMConversionMap, EditorConfig, LexicalNode, SerializedElementNode } from "lexical";

const urlState = createState("url", {
  parse: (value: unknown): string => (typeof value === "string" ? value : ""),
});

/** Link addresses the editor keeps: web, mail, phone and relative addresses. Anything else becomes `about:blank`. */
export function safeUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed === "") return "about:blank";
  try {
    const { protocol } = new URL(trimmed, "https://relative.invalid/");
    return ["http:", "https:", "mailto:", "tel:"].includes(protocol) ? trimmed : "about:blank";
  } catch {
    return "about:blank";
  }
}

/** A hyperlink around text. Typing at either end goes outside it. */
export class LinkNode extends ElementNode {
  static override getType(): string {
    return "link";
  }

  static override clone(node: LinkNode): LinkNode {
    return new LinkNode(node.getKey());
  }

  static override importJSON(json: SerializedElementNode): LinkNode {
    return $createLinkNode("").updateFromJSON(json);
  }

  static override importDOM(): DOMConversionMap<HTMLAnchorElement> {
    return {
      a: () => ({
        conversion: (element) => {
          const href = element.getAttribute("href");
          return { node: href === null ? null : $createLinkNode(href) };
        },
        priority: 0,
      }),
    };
  }

  getUrl(): string {
    return $getState(this, urlState);
  }

  setUrl(url: string): this {
    return $setState(this, urlState, safeUrl(url));
  }

  override createDOM(config: EditorConfig): HTMLElement {
    const element = document.createElement("a");
    element.href = safeUrl(this.getUrl());
    element.rel = "noopener noreferrer";
    const className = config.theme.link;
    if (className) element.className = className;
    return element;
  }

  override updateDOM(previous: LinkNode, dom: HTMLElement): boolean {
    const change = $getStateChange(this, previous, urlState);
    if (change && dom instanceof HTMLAnchorElement) dom.href = safeUrl(change[0]);
    return false;
  }

  override isInline(): true {
    return true;
  }

  override extractWithChild(): boolean {
    return true;
  }

  override canBeEmpty(): false {
    return false;
  }

  override canInsertTextBefore(): false {
    return false;
  }

  override canInsertTextAfter(): false {
    return false;
  }
}

export function $createLinkNode(url: string): LinkNode {
  return $applyNodeReplacement(new LinkNode()).setUrl(url);
}

export function $isLinkNode(node: LexicalNode | null | undefined): node is LinkNode {
  return node instanceof LinkNode;
}
