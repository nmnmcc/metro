import { HistoryExtension } from "@lexical/history";
import { RichTextExtension } from "@lexical/rich-text";
import { mergeRegister } from "@lexical/utils";
import {
  $createTextNode,
  $isElementNode,
  COMMAND_PRIORITY_HIGH,
  INSERT_LINE_BREAK_COMMAND,
  INSERT_PARAGRAPH_COMMAND,
  KEY_ENTER_COMMAND,
  LineBreakNode,
  RootNode,
  defineExtension,
} from "lexical";
import type { AnyLexicalExtension, LexicalEditor } from "lexical";
import { richTextNodes, richTextTheme } from "./value.js";
import type { RichTextValue } from "./value.js";

/** The editor definition: rich text editing (formatting shortcuts, paste) with undo history. */
export function createRichTextExtension(initial: RichTextValue | undefined, editable: boolean): AnyLexicalExtension {
  return defineExtension({
    name: "@nmnmcc/metro-controls/rich-text-editor",
    namespace: "metro-rich-text-editor",
    nodes: [...richTextNodes],
    theme: richTextTheme,
    dependencies: [RichTextExtension, HistoryExtension],
    editable,
    onError: (error: Error) => reportError(error),
    ...(initial && initial.root.children.length > 0 ? { $initialEditorState: JSON.stringify(initial) } : {}),
  });
}

const handled = (): boolean => true;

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
