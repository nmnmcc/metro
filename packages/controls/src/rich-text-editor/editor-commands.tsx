import { HistoryExtension } from "@lexical/history";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useExtensionSignalValue } from "@lexical/react/useExtensionSignalValue";
import { Icon, useEvent, useMetroDirection } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import { $getRoot, $getSelection, $isRangeSelection, FORMAT_TEXT_COMMAND, SKIP_DOM_SELECTION_TAG } from "lexical";
import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactElement, Ref } from "react";

import { ToggleButton } from "../toggle-button/toggle-button.js";
import type { AnyRichTextExtension } from "./extension.js";

export type { AnyRichTextExtension } from "./extension.js";
import { $readFormats, createRichTextCommands, emptyFormatState, sameFormats } from "./rich-text-commands.js";
import type { RichTextEditorCommands, RichTextFormatState } from "./rich-text-commands.js";

export type {
  RichTextEditorCommands,
  RichTextFormatState,
  RichTextListType,
  RichTextTextFormat,
} from "./rich-text-commands.js";

/** Formats the command row toggles. */
export type RichTextFormat = "bold" | "italic" | "underline";

/** Accessible names of the command row (localize them with the rest of the UI). */
export interface RichTextEditorLabels {
  toolbar: string;
  bold: string;
  italic: string;
  underline: string;
}

export const defaultLabels: RichTextEditorLabels = {
  toolbar: "Formatting",
  bold: "Bold",
  italic: "Italic",
  underline: "Underline",
};

const FORMATS: readonly { readonly format: RichTextFormat; readonly icon: IconName }[] = [
  { format: "bold", icon: "bold" },
  { format: "italic", icon: "italic" },
  { format: "underline", icon: "underline" },
];

type Formats = Readonly<Record<RichTextFormat, boolean>>;

/**
 * The command row above a rich text editor: Bold, Italic and Underline toggle buttons that show the format at
 * the selection. It is one tab stop (toolbar pattern): arrow keys, Home and End move between the buttons. A
 * pointer press keeps focus in the text; keyboard activation keeps focus on the button.
 */
export function FormatCommands({
  controls,
  labels,
  disabled,
}: {
  controls: string;
  labels: RichTextEditorLabels;
  disabled: boolean;
}): ReactElement {
  const [editor] = useLexicalComposerContext();
  const dir = useMetroDirection();
  const [formats, setFormats] = useState<Formats>({ bold: false, italic: false, underline: false });
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useLayoutEffect(
    () =>
      editor.registerUpdateListener(({ editorState }) => {
        editorState.read(() => {
          const selection = $getSelection();
          if (!$isRangeSelection(selection)) return;
          const next: Formats = {
            bold: selection.hasFormat("bold"),
            italic: selection.hasFormat("italic"),
            underline: selection.hasFormat("underline"),
          };
          setFormats((previous) =>
            previous.bold === next.bold && previous.italic === next.italic && previous.underline === next.underline
              ? previous
              : next,
          );
        });
      }),
    [editor],
  );

  const toggle = (format: RichTextFormat, keyboard: boolean): void => {
    editor.update(
      () => {
        if (!$isRangeSelection($getSelection())) $getRoot().selectEnd();
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);
      },
      keyboard ? { tag: SKIP_DOM_SELECTION_TAG } : undefined,
    );
    if (!keyboard && editor.getRootElement()?.ownerDocument.activeElement !== editor.getRootElement()) editor.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const back = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
    const last = FORMATS.length - 1;
    const moves: Readonly<Record<string, number>> = {
      [forward]: active === last ? 0 : active + 1,
      [back]: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    buttons.current[next]?.focus();
  };

  return (
    <div
      role="toolbar"
      tabIndex={-1}
      aria-label={labels.toolbar}
      aria-controls={controls}
      className="metro-rich-text-editor-commands"
      onKeyDown={onKeyDown}
    >
      {FORMATS.map(({ format, icon }, index) => (
        <ToggleButton
          key={format}
          ref={(element) => {
            buttons.current[index] = element;
          }}
          aria-label={labels[format]}
          tabIndex={index === active ? 0 : -1}
          disabled={disabled}
          pressed={formats[format]}
          onPointerDown={(event) => event.preventDefault()}
          onFocus={() => setActive(index)}
          onClick={(event) => {
            event.preventDefault();
            toggle(format, event.detail === 0);
          }}
          className="metro-rich-text-editor-command"
        >
          <Icon name={icon} />
        </ToggleButton>
      ))}
    </div>
  );
}

/**
 * Hands the editor's commands to `commandsRef` and reports the formats at the selection to `onFormatsChange`
 * after every change of the document, the selection or the undo history.
 */
export function useRichTextCommands(
  commandsRef: Ref<RichTextEditorCommands> | undefined,
  onFormatsChange: ((formats: RichTextFormatState) => void) | undefined,
  extensions: readonly AnyRichTextExtension[],
  plainPaste: boolean,
): void {
  const [editor] = useLexicalComposerContext();
  const canUndo = useExtensionSignalValue(HistoryExtension, "canUndo");
  const canRedo = useExtensionSignalValue(HistoryExtension, "canRedo");
  const formats = useRef<RichTextFormatState>(emptyFormatState);
  const history = useRef({ canUndo, canRedo });
  const plain = useRef(plainPaste);
  useLayoutEffect(() => {
    plain.current = plainPaste;
  }, [plainPaste]);
  const publish = useEvent(() => {
    const read = editor.getEditorState().read(() => $readFormats(history.current, extensions), { editor });
    const next = read ?? { ...formats.current, ...history.current };
    if (sameFormats(next, formats.current)) return;
    formats.current = next;
    onFormatsChange?.(next);
  });
  useLayoutEffect(() => {
    history.current = { canUndo, canRedo };
    publish();
  }, [canUndo, canRedo, publish]);
  useLayoutEffect(() => editor.registerUpdateListener(() => publish()), [editor, publish]);
  useImperativeHandle(
    commandsRef,
    () => createRichTextCommands(editor, () => formats.current, { extensions, plainPaste: () => plain.current }),
    [editor, extensions],
  );
}
