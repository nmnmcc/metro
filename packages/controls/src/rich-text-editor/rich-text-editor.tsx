import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { classes, mergeRefs, useEvent } from "@nmnmcc/metro-core";
import type { MetroStyle } from "@nmnmcc/metro-core";
import { CLEAR_HISTORY_COMMAND, HISTORY_MERGE_TAG } from "lexical";
import type { LexicalEditor } from "lexical";
import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, ReactElement, Ref } from "react";

import { FieldFrame, present, useFieldIds } from "../field/field.js";
import type { FieldProps } from "../field/field.js";
import { FormatCommands, defaultLabels, useRichTextCommands } from "./editor-commands.js";
import type {
  AnyRichTextExtension,
  RichTextEditorCommands,
  RichTextEditorLabels,
  RichTextFormatState,
} from "./editor-commands.js";
import { createRichTextExtension, registerPlainPaste, registerSingleLine } from "./editor-setup.js";
import { emptyRichTextValue, isRichTextEmpty } from "./value.js";
import type { RichTextValue } from "./value.js";

export type { RichTextEditorLabels, RichTextFormat } from "./editor-commands.js";
export type { RichTextValue } from "./value.js";
export type {
  RichTextEditorCommands,
  RichTextFormatState,
  RichTextListType,
  RichTextTextFormat,
} from "./editor-commands.js";

export interface RichTextEditorProps
  extends
    FieldProps,
    Omit<ComponentPropsWithRef<"div">, "defaultValue" | "onChange" | "children" | "contentEditable" | "ref"> {
  /** The editable element (focus it, measure it). */
  ref?: Ref<HTMLDivElement>;
  /** The document (controlled). */
  value?: RichTextValue;
  /** The initial document (uncontrolled); a form reset restores it. */
  defaultValue?: RichTextValue;
  /** Runs with the new document after every edit (typing, formatting, paste, undo). */
  onValueChange?: (value: RichTextValue) => void;
  /** Shown while the document is empty. */
  placeholder?: string;
  /** Selectable and focusable, but not editable. */
  readOnly?: boolean;
  disabled?: boolean;
  /**
   * Paragraphs and line breaks are allowed (Enter starts a paragraph, Shift+Enter breaks a line). `true` by
   * default.
   */
  multiline?: boolean;
  /** Visible lines of a multi-line editor before it scrolls. The default is `3`. */
  rows?: number;
  /** Most visible lines before the editor scrolls; it grows with its content up to there. */
  maxRows?: number;
  /** Shows the command row with Bold, Italic and Underline toggles above the box. */
  toolbar?: boolean;
  labels?: Partial<RichTextEditorLabels>;
  /** Form field name: the form receives the document as JSON (empty when there is no text). */
  name?: string;
  /** Id of the form the editor belongs to, when it is not inside it. */
  form?: string;
  /** The form cannot be submitted while the document has no text. */
  required?: boolean;
  /** Class name for the outer field. `className` applies to the editable element. */
  fieldClassName?: string;
  /** Receives the underlying editor instance (commands, custom updates). */
  editorRef?: Ref<LexicalEditor>;
  /**
   * Receives commands for a toolbar outside the editor, such as an app bar: character formats, font, size,
   * color, highlight, lists, indent, links, inserted text, undo and redo.
   */
  commandsRef?: Ref<RichTextEditorCommands>;
  /** Runs when the formats at the selection change, so an outside toolbar can show pressed states. */
  onFormatsChange?: (formats: RichTextFormatState) => void;
  /**
   * Content beyond text, lists and links, such as `richTextTables`, `richTextImages` or `richTextMarkers(…)`. Read
   * once when the editor mounts; pass the same extensions to the conversion functions.
   */
  extensions?: readonly AnyRichTextExtension[];
  /**
   * The editor keeps its own undo history. `true` by default; read once when the editor mounts. With `false` the
   * app keeps the history (for example one that spans several editors): Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z and Ctrl+Y
   * reach `onKeyDown` without changing the text, and a new `value` replaces the document.
   */
  history?: boolean;
  /** Paste keeps only the text, without formatting, links or other content. */
  pastePlainText?: boolean;
}

/**
 * Metro rich text editor: a themed text box (2 px border, square corners) with a label, placeholder and inline
 * error, for formatted text. An app bar or flyout outside the editor drives it through `commandsRef` (formats,
 * font, size, color, highlight, lists, indent, links, undo) and follows the selection with `onFormatsChange`. Ctrl/Cmd+B, I and U toggle bold, italic and underline; Ctrl/Cmd+Z and
 * Ctrl/Cmd+Shift+Z (or Ctrl+Y) undo and redo; paste keeps basic formatting. `extensions` add content such as
 * tables, pictures and markers, with their own commands and state. The optional command row holds Bold /
 * Italic / Underline toggle buttons that follow the selection. The editor takes part in native forms (`name`,
 * `required`, reset) through a proxy field carrying the serialized document.
 */
export function RichTextEditor({
  value,
  defaultValue,
  readOnly = false,
  disabled = false,
  extensions: extensionList,
  history = true,
  ...props
}: RichTextEditorProps): ReactElement {
  const [extensions] = useState(() => extensionList ?? []);
  const [extension] = useState(() =>
    createRichTextExtension(value ?? defaultValue, !readOnly && !disabled, extensions, history),
  );
  return (
    <LexicalExtensionComposer extension={extension} contentEditable={null}>
      <EditorBody
        {...props}
        value={value}
        defaultValue={defaultValue}
        readOnly={readOnly}
        disabled={disabled}
        extensions={extensions}
      />
    </LexicalExtensionComposer>
  );
}

interface BodyProps extends Omit<
  RichTextEditorProps,
  "value" | "defaultValue" | "readOnly" | "disabled" | "extensions" | "history"
> {
  value: RichTextValue | undefined;
  defaultValue: RichTextValue | undefined;
  readOnly: boolean;
  disabled: boolean;
  extensions: readonly AnyRichTextExtension[];
}

function EditorBody({
  id,
  label,
  description,
  error,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  readOnly,
  disabled,
  multiline = true,
  rows = 3,
  maxRows,
  toolbar = false,
  labels,
  name,
  form,
  required = false,
  className,
  fieldClassName,
  style,
  autoCapitalize,
  editorRef,
  commandsRef,
  onFormatsChange,
  extensions,
  pastePlainText = false,
  ref,
  tabIndex,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  "aria-placeholder": ariaPlaceholder,
  ...props
}: BodyProps): ReactElement {
  const [editor] = useLexicalComposerContext();
  const editable = !readOnly && !disabled;
  const controlled = value !== undefined;
  const [snapshot, setSnapshot] = useState(() => {
    const initial = editor.getEditorState().toJSON();
    return { json: JSON.stringify(initial), empty: isRichTextEmpty(initial) };
  });
  const latest = useRef(snapshot.json);
  const [validationMessage, setValidationMessage] = useState("");
  const fieldError = present(error) ?? (editable && required ? validationMessage : undefined);
  const ids = useFieldIds(id, { label, description, error: fieldError }, describedBy);
  const proxy = useRef<HTMLInputElement>(null);
  const applying = useRef(false);

  useLayoutEffect(() => (editorRef ? mergeRefs(editorRef)(editor) : undefined), [editor, editorRef]);

  useLayoutEffect(() => {
    editor.setEditable(editable);
  }, [editor, editable]);

  useLayoutEffect(() => (pastePlainText ? registerPlainPaste(editor) : undefined), [editor, pastePlainText]);

  useRichTextCommands(commandsRef, onFormatsChange, extensions, pastePlainText);

  const emit = useEvent((next: RichTextValue) => onValueChange?.(next));

  const mirror = useEvent((next: RichTextValue, json: string): void => {
    const empty = isRichTextEmpty(next);
    latest.current = json;
    setSnapshot({ json, empty });
    if (!empty) setValidationMessage("");
  });

  const apply = useEvent((next: RichTextValue | undefined, previous: string) => {
    const valueToApply = next && next.root.children.length > 0 ? next : emptyRichTextValue();
    if (JSON.stringify(valueToApply) === previous) return;
    applying.current = true;
    try {
      const state = editor.parseEditorState(valueToApply);
      editor.setEditorState(state, { tag: HISTORY_MERGE_TAG });
    } finally {
      applying.current = false;
    }
    const applied = editor.getEditorState().toJSON();
    const json = JSON.stringify(applied);
    if (json !== latest.current) mirror(applied, json);
  });

  // Reconcile even when the parent keeps the old value after an edit.
  useLayoutEffect(() => {
    if (controlled) apply(value, snapshot.json);
  }, [controlled, value, snapshot.json, apply]);

  useLayoutEffect(
    () =>
      editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves }) => {
        if (applying.current || (dirtyElements.size === 0 && dirtyLeaves.size === 0)) return;
        const next = editorState.toJSON();
        const json = JSON.stringify(next);
        if (json === latest.current) return;
        mirror(next, json);
        emit(next);
      }),
    [editor, emit, mirror],
  );

  useLayoutEffect(() => (multiline ? undefined : registerSingleLine(editor)), [editor, multiline]);

  const reset = useEvent(() => {
    // Lexical's command signature requires a payload for a void command.
    // oxlint-disable-next-line unicorn/no-useless-undefined
    editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
    apply(controlled ? value : defaultValue, latest.current);
    setValidationMessage("");
  });

  // Native forms: reset restores the initial document.
  useLayoutEffect(() => {
    const root = proxy.current?.getRootNode();
    if (!root) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onReset = (event: Event): void => {
      const owner = proxy.current?.form;
      if (!owner || event.target !== owner) return;
      // A trusted reset can run microtasks before later handlers cancel the event.
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!event.defaultPrevented && proxy.current?.form === owner) reset();
      }, 0);
    };
    root.addEventListener("reset", onReset, true);
    return () => {
      clearTimeout(timer);
      root.removeEventListener("reset", onReset, true);
    };
  }, [reset]);

  const invalid = Boolean(fieldError) || ariaInvalid === true || ariaInvalid === "true";
  const boxStyle: MetroStyle = {
    "--metro-rich-text-editor-rows": multiline ? Math.min(rows, maxRows ?? rows) : 1,
    "--metro-rich-text-editor-max-rows": multiline ? maxRows : undefined,
  };
  const placeholderText = present(placeholder) === undefined ? ariaPlaceholder : placeholder;
  const placeholderProps = placeholderText
    ? {
        "aria-placeholder": placeholderText,
        placeholder: (
          <div className="metro-rich-text-editor-placeholder" aria-hidden="true">
            {placeholder}
          </div>
        ),
      }
    : {};

  return (
    <FieldFrame
      ids={ids}
      label={label}
      description={description}
      error={fieldError}
      disabled={disabled}
      labelAs="div"
      className={classes("metro-rich-text-editor", fieldClassName)}
    >
      {toolbar && (
        <FormatCommands controls={ids.control} labels={{ ...defaultLabels, ...labels }} disabled={!editable} />
      )}
      <div
        className="metro-rich-text-editor-box"
        data-multiline={multiline ? undefined : "false"}
        data-readonly={readOnly || undefined}
        data-disabled={disabled || undefined}
        data-invalid={invalid || undefined}
        style={boxStyle}
        onPointerDown={(event) => {
          // A press on the padding focuses the text, like a native text box.
          if (event.target === event.currentTarget && editable) {
            event.preventDefault();
            editor.focus();
          }
        }}
      >
        <ContentEditable
          {...props}
          {...placeholderProps}
          {...(autoCapitalize === undefined ? {} : { autoCapitalize })}
          ref={ref}
          id={ids.control}
          style={style}
          className={classes("metro-rich-text-editor-input", className)}
          aria-labelledby={ids.label ?? props["aria-labelledby"]}
          aria-describedby={ids.describedBy}
          aria-invalid={invalid || ariaInvalid}
          aria-multiline={multiline}
          aria-required={(editable && required) || undefined}
          aria-disabled={disabled || undefined}
          tabIndex={disabled ? -1 : (tabIndex ?? (readOnly ? 0 : undefined))}
        />
        <input
          ref={proxy}
          className="metro-rich-text-editor-proxy"
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          form={form}
          required={required}
          readOnly={readOnly}
          disabled={disabled}
          value={snapshot.empty ? "" : snapshot.json}
          onChange={() => {
            // The editor supplies the form value.
          }}
          onFocus={() => editor.focus()}
          onInvalid={(event) => {
            event.preventDefault();
            setValidationMessage(event.currentTarget.validationMessage);
            editor.focus();
          }}
        />
      </div>
    </FieldFrame>
  );
}
