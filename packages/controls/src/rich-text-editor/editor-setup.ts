import { $insertDataTransferForPlainText } from "@lexical/clipboard";
import { HistoryExtension } from "@lexical/history";
import { RichTextExtension } from "@lexical/rich-text";
import { mergeRegister } from "@lexical/utils";
import {
  $createTextNode,
  $getSelection,
  $isElementNode,
  COMMAND_PRIORITY_HIGH,
  INSERT_LINE_BREAK_COMMAND,
  INSERT_PARAGRAPH_COMMAND,
  KEY_ENTER_COMMAND,
  LineBreakNode,
  PASTE_COMMAND,
  RootNode,
  configExtension,
  defineExtension,
} from "lexical";
import type { AnyLexicalExtension, LexicalEditor } from "lexical";

import { extensionNodes, extensionTheme } from "./extension.js";
import type { AnyRichTextExtension } from "./extension.js";
import { $normalizeList, $normalizeListItem, ListItemNode, ListNode } from "./rich-text-nodes.js";
import { richTextNodes, richTextTheme } from "./value.js";
import type { RichTextValue } from "./value.js";

/**
 * The editor definition: rich text editing (formatting shortcuts, paste), lists and links, with undo history, and
 * the content of the given extensions.
 */
export function createRichTextExtension(
  initial: RichTextValue | undefined,
  editable: boolean,
  extensions: readonly AnyRichTextExtension[] = [],
  history = true,
): AnyLexicalExtension {
  return defineExtension({
    name: "@nmnmcc/metro-controls/rich-text-editor",
    namespace: "metro-rich-text-editor",
    nodes: [...richTextNodes, ...extensionNodes(extensions)],
    theme: extensionTheme(richTextTheme, extensions),
    dependencies: [
      RichTextExtension,
      configExtension(HistoryExtension, { disabled: !history }),
      ...extensions.flatMap((extension) => extension.dependencies ?? []),
    ],
    editable,
    register: (editor) =>
      mergeRegister(
        editor.registerNodeTransform(ListNode, $normalizeList),
        editor.registerNodeTransform(ListItemNode, $normalizeListItem),
        ...extensions.flatMap((extension) => (extension.register ? [extension.register(editor)] : [])),
      ),
    onError: (error: Error) => reportError(error),
    ...(initial && initial.root.children.length > 0 ? { $initialEditorState: JSON.stringify(initial) } : {}),
  });
}

const handled = (): boolean => true;

/** Paste keeps only the text: line breaks stay, formatting and other content do not. Returns the unregister function. */
export function registerPlainPaste(editor: LexicalEditor): () => void {
  return editor.registerCommand(
    PASTE_COMMAND,
    (event) => {
      const data = "clipboardData" in event ? event.clipboardData : null;
      const selection = $getSelection();
      if (!data || !selection) return false;
      event.preventDefault();
      editor.update(() => {
        const current = $getSelection();
        if (current) $insertDataTransferForPlainText(data, current);
      });
      return true;
    },
    COMMAND_PRIORITY_HIGH,
  );
}

/**
 * Single-line editing: Enter has no effect, and paragraphs and line breaks that arrive by paste or by a value join
 * into one line with spaces. Returns the unregister function.
 */
export function registerSingleLine(editor: LexicalEditor): () => void {
  return mergeRegister(
    editor.registerCommand(
      KEY_ENTER_COMMAND,
      (event) => {
        event?.preventDefault();
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    ),
    editor.registerCommand(INSERT_PARAGRAPH_COMMAND, handled, COMMAND_PRIORITY_HIGH),
    editor.registerCommand(INSERT_LINE_BREAK_COMMAND, handled, COMMAND_PRIORITY_HIGH),
    editor.registerNodeTransform(LineBreakNode, (node) => {
      node.replace($createTextNode(" "));
    }),
    editor.registerNodeTransform(RootNode, (root) => {
      const [first, ...rest] = root.getChildren();
      if (!$isElementNode(first) || rest.length === 0) return;
      for (const node of rest) {
        if ($isElementNode(node)) first.append($createTextNode(" "), ...node.getChildren());
        node.remove();
      }
    }),
  );
}
