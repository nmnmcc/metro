import { HistoryExtension } from "@lexical/history";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import type { ContentEditableProps } from "@lexical/react/LexicalContentEditable";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { RichTextExtension } from "@lexical/rich-text";
import { mergeRegister } from "@lexical/utils";
import { Icon, classes, useEvent, useMetroDirection } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import {
  $addUpdateTag,
  $createTextNode,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  COMMAND_PRIORITY_HIGH,
  FORMAT_TEXT_COMMAND,
  HISTORY_MERGE_TAG,
  INSERT_LINE_BREAK_COMMAND,
  INSERT_PARAGRAPH_COMMAND,
  KEY_ENTER_COMMAND,
  LineBreakNode,
  RootNode,
  SKIP_SELECTION_FOCUS_TAG,
  defineExtension,
} from "lexical";
import type { LexicalEditor, TextFormatType } from "lexical";
import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef, CSSProperties, KeyboardEvent, ReactElement, Ref } from "react";
import { FieldFrame, useFieldIds } from "../field/field.js";
import type { FieldProps } from "../field/field.js";
import { ToggleButton } from "../toggle-button/toggle-button.js";
import { emptyRichTextValue, isRichTextEmpty, richTextNodes, richTextTheme } from "./value.js";
import type { RichTextValue } from "./value.js";

export type { RichTextValue } from "./value.js";

/** Formats the command row toggles. */
export type RichTextFormat = "bold" | "italic" | "underline";

/** Accessible names of the command row (localize them with the rest of the UI). */
export interface RichTextEditorLabels {
  toolbar: string;
  bold: string;
  italic: string;
  underline: string;
}

const defaultLabels: RichTextEditorLabels = {
  toolbar: "Formatting",
  bold: "Bold",
  italic: "Italic",
  underline: "Underline",
};
const FORMATS: readonly { format: RichTextFormat; icon: IconName }[] = [
  { format: "bold", icon: "bold" },
  { format: "italic", icon: "italic" },
  { format: "underline", icon: "underline" },
];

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
  /** Called with the new document after every edit (typing, formatting, paste, undo). */
  onValueChange?: (value: RichTextValue) => void;
  /** Shown while the document is empty. */
  placeholder?: string;
  /** Selectable and focusable, but not editable. */
  readOnly?: boolean;
  disabled?: boolean;
  /** Paragraphs and line breaks are allowed (Enter starts a paragraph, Shift+Enter breaks a line). Defaults to `true`. */
  multiline?: boolean;
  /** Visible lines of a multi-line editor before it scrolls. Defaults to `3`. */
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
}

/**
 * Metro rich text editor: the text box surface (light even in the dark theme, 2px border, square corners) with a
 * label, placeholder and inline error, for formatted text. Ctrl/Cmd+B, I and U toggle bold, italic and underline;
 * Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) undo and redo; paste keeps basic formatting. The optional command
 * row holds Bold / Italic / Underline toggle buttons that follow the selection. The editor takes part in native
 * forms (`name`, `required`, reset) through a proxy field carrying the serialized document.
 */
export function RichTextEditor({
  value,
  defaultValue,
  readOnly = false,
  disabled = false,
  ...props
}: RichTextEditorProps): ReactElement {
  const [extension] = useState(() => {
    const initial = value ?? defaultValue;
    return defineExtension({
      name: "@nmnmcc/metro-controls/rich-text-editor",
      namespace: "metro-rich-text-editor",
      nodes: [...richTextNodes],
      theme: richTextTheme,
      dependencies: [RichTextExtension, HistoryExtension],
      editable: !readOnly && !disabled,
      onError: (error: Error) => reportError(error),
      ...(initial && initial.root.children.length > 0 ? { $initialEditorState: JSON.stringify(initial) } : {}),
    });
  });
  return (
    <LexicalExtensionComposer extension={extension} contentEditable={null}>
      <EditorBody {...props} value={value} defaultValue={defaultValue} readOnly={readOnly} disabled={disabled} />
    </LexicalExtensionComposer>
  );
}

interface BodyProps extends Omit<RichTextEditorProps, "value" | "defaultValue" | "readOnly" | "disabled"> {
  value: RichTextValue | undefined;
  defaultValue: RichTextValue | undefined;
  readOnly: boolean;
  disabled: boolean;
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
  editorRef,
  ref,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: BodyProps): ReactElement {
  const [editor] = useLexicalComposerContext();
  const dir = useMetroDirection();
  const ids = useFieldIds(id, { label, description, error }, describedBy);
  const names = { ...defaultLabels, ...labels };
  const editable = !readOnly && !disabled;
  const controlled = value !== undefined;
  const serialized = useRef(JSON.stringify(editor.getEditorState().toJSON()));
  const [empty, setEmpty] = useState(() => isRichTextEmpty(editor.getEditorState().toJSON()));
  const [formats, setFormats] = useState<Record<RichTextFormat, boolean>>({
    bold: false,
    italic: false,
    underline: false,
  });
  const [invalidated, setInvalidated] = useState(false);
  const [revision, setRevision] = useState(0);
  const proxy = useRef<HTMLInputElement>(null);
  const applying = useRef(false);

  useLayoutEffect(() => {
    if (!editorRef) return;
    if (typeof editorRef === "function") return editorRef(editor) ?? undefined;
    editorRef.current = editor;
    return () => {
      editorRef.current = null;
    };
  }, [editor, editorRef]);

  useLayoutEffect(() => {
    editor.setEditable(editable);
  }, [editor, editable]);

  const emit = useEvent((next: RichTextValue) => {
    onValueChange?.(next);
    // Controlled: re-render so a parent that keeps the old value restores it.
    if (controlled) setRevision((count) => count + 1);
  });

  const apply = useEvent((next: RichTextValue | undefined) => {
    const json = next ? JSON.stringify(next) : "";
    if (json === serialized.current) return;
    applying.current = true;
    try {
      const state = editor.parseEditorState(next && next.root.children.length > 0 ? next : emptyRichTextValue());
      editor.setEditorState(state, { tag: HISTORY_MERGE_TAG });
    } finally {
      applying.current = false;
    }
    serialized.current = JSON.stringify(editor.getEditorState().toJSON());
    setEmpty(isRichTextEmpty(editor.getEditorState().toJSON()));
  });

  // Controlled value: bring the editor to the value the parent holds.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `revision` re-checks after every edit.
  useLayoutEffect(() => {
    if (controlled) apply(value);
  }, [controlled, value, revision, apply]);

  useLayoutEffect(
    () =>
      mergeRegister(
        editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves }) => {
          editorState.read(() => {
            const selection = $getSelection();
            if (!$isRangeSelection(selection)) return;
            const next = {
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
          if (dirtyElements.size === 0 && dirtyLeaves.size === 0) return;
          const next = editorState.toJSON();
          const json = JSON.stringify(next);
          setEmpty(isRichTextEmpty(next));
          if (json === serialized.current || applying.current) return;
          serialized.current = json;
          setInvalidated(false);
          emit(next);
        }),
      ),
    [editor, emit],
  );

  // Single-line editors: Enter does nothing, and pasted paragraphs and line breaks join with spaces.
  useLayoutEffect(() => {
    if (multiline) return;
    const block = (): boolean => true;
    return mergeRegister(
      editor.registerCommand(
        KEY_ENTER_COMMAND,
        (event) => {
          event?.preventDefault();
          return true;
        },
        COMMAND_PRIORITY_HIGH,
      ),
      editor.registerCommand(INSERT_PARAGRAPH_COMMAND, block, COMMAND_PRIORITY_HIGH),
      editor.registerCommand(INSERT_LINE_BREAK_COMMAND, block, COMMAND_PRIORITY_HIGH),
      editor.registerNodeTransform(LineBreakNode, (node) => {
        node.replace($createTextNode(" "));
      }),
      editor.registerNodeTransform(RootNode, (root) => {
        const [first, ...rest] = root.getChildren();
        if (!$isElementNode(first) || rest.length === 0) return;
        for (const block of rest) {
          if ($isElementNode(block)) first.append($createTextNode(" "), ...block.getChildren());
          block.remove();
        }
      }),
    );
  }, [editor, multiline]);

  // Native forms: reset restores the initial document.
  useLayoutEffect(() => {
    const owner = proxy.current?.form;
    if (!owner) return;
    const reset = (): void => {
      apply(defaultValue);
      setInvalidated(false);
    };
    owner.addEventListener("reset", reset);
    return () => owner.removeEventListener("reset", reset);
  }, [form, defaultValue, apply]);

  const toggle = (format: TextFormatType, keyboard: boolean): void => {
    if (!editable) return;
    if (keyboard) {
      // Keep focus on the command row (toolbar pattern) while formatting the editor's selection.
      editor.update(() => {
        $addUpdateTag(SKIP_SELECTION_FOCUS_TAG);
        editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);
      });
    } else {
      editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);
      editor.focus();
    }
  };

  const [active, setActive] = useState(0);
  const commands = useRef<(HTMLButtonElement | null)[]>([]);
  const onToolbarKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const back = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
    let next = active;
    if (event.key === forward) next = (active + 1) % FORMATS.length;
    else if (event.key === back) next = (active - 1 + FORMATS.length) % FORMATS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = FORMATS.length - 1;
    else return;
    event.preventDefault();
    setActive(next);
    commands.current[next]?.focus();
  };

  const invalid = Boolean(error) || invalidated || ariaInvalid === true || ariaInvalid === "true";
  const proxyValue = empty ? "" : serialized.current;

  return (
    <FieldFrame
      ids={ids}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
      labelAs="div"
      className={classes("metro-rich-text-editor", fieldClassName)}
    >
      {toolbar && (
        <div
          role="toolbar"
          aria-label={names.toolbar}
          aria-controls={ids.control}
          className="metro-rich-text-editor-commands"
          onKeyDown={onToolbarKey}
        >
          {FORMATS.map(({ format, icon }, index) => (
            <ToggleButton
              key={format}
              ref={(element) => {
                commands.current[index] = element;
              }}
              aria-label={names[format]}
              tabIndex={index === active ? 0 : -1}
              disabled={!editable}
              pressed={formats[format]}
              onPressedChange={() => undefined}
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
      )}
      <div
        className="metro-rich-text-editor-box"
        data-multiline={multiline ? undefined : "false"}
        data-readonly={readOnly || undefined}
        data-disabled={disabled || undefined}
        data-invalid={invalid || undefined}
        style={
          {
            "--metro-rich-text-editor-rows": multiline ? rows : 1,
            ...(maxRows
              ? { "--metro-rich-text-editor-max-height": `calc(${maxRows} * var(--metro-body-leading) + 0.625rem)` }
              : {}),
          } as CSSProperties
        }
        onPointerDown={(event) => {
          // A press on the padding focuses the text, like a native text box.
          if (event.target === event.currentTarget && editable) {
            event.preventDefault();
            editor.focus();
          }
        }}
      >
        <ContentEditable
          {...({
            ...props,
            ref,
            id: ids.control,
            style,
            className: classes("metro-rich-text-editor-input", className),
            "aria-labelledby": ids.label ?? props["aria-labelledby"],
            "aria-describedby": ids.describedBy,
            "aria-invalid": invalid || undefined,
            "aria-multiline": multiline,
            "aria-required": required || undefined,
            "aria-disabled": disabled || undefined,
            tabIndex: disabled ? -1 : readOnly ? 0 : undefined,
            ...(placeholder
              ? {
                  "aria-placeholder": placeholder,
                  placeholder: (
                    <div className="metro-rich-text-editor-placeholder" aria-hidden="true">
                      {placeholder}
                    </div>
                  ),
                }
              : {}),
          } as ContentEditableProps & { ref?: Ref<HTMLDivElement> | undefined })}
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
          disabled={disabled}
          value={proxyValue}
          onChange={() => undefined}
          onFocus={() => editor.focus()}
          onInvalid={() => setInvalidated(true)}
        />
      </div>
    </FieldFrame>
  );
}
