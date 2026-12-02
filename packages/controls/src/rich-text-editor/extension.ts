/**
 * Extensions add content to a `RichTextEditor` beyond text, lists and links: their own block and inline nodes
 * (tables, pictures, markers …), the behavior that keeps them well formed, how they come in from HTML, the
 * commands an outside toolbar runs on them, and the state at the selection that the toolbar shows.
 */

import type {
  AnyLexicalExtensionArgument,
  BaseSelection,
  EditorThemeClasses,
  Klass,
  LexicalEditor,
  LexicalNode,
  RangeSelection,
} from "lexical";

/** What an HTML importer can do with an element it takes. Call these inside the importer only. */
export interface RichTextHtmlImport {
  /** Add an inline node (a picture, a marker) to the paragraph being built, opening one when needed. */
  readonly $appendInline: (node: LexicalNode) => void;
  /** End the paragraph being built and add a block (a table) after it. */
  readonly $appendBlock: (node: LexicalNode) => void;
  /** Import the content of an element as blocks, for a container such as a table cell. */
  readonly $importBlocks: (element: Element) => LexicalNode[];
}

/** What extension commands use to change the document. */
export interface RichTextCommandContext {
  readonly editor: LexicalEditor;
  /**
   * Run an edit at the selection the editor last had (the end of the document when it had none). The page
   * selection is left alone while focus is outside the text, so a toolbar keeps focus.
   */
  readonly update: (change: (selection: BaseSelection) => void) => void;
  /** Like `update`, for edits that need a text selection: other selections become a caret at their start. */
  readonly updateText: (change: (selection: RangeSelection) => void) => void;
}

/**
 * Content an editor understands beyond text, lists and links. Build one with `defineRichTextExtension`, pass it in
 * the editor's `extensions` and in the conversion functions' options, run its commands with
 * `commands.extension(extension)`, and read its state with `richTextExtensionState(formats, extension)`.
 */
export interface RichTextExtension<Commands extends object = object, State = unknown> {
  /** Unique among the extensions of one editor; it keys the extension's state in `RichTextFormatState`. */
  readonly name: string;
  /** Node classes of the content. List every class the document can hold, including those of `dependencies`. */
  readonly nodes?: readonly Klass<LexicalNode>[];
  /** Classes and settings the nodes read from the editor theme when they create their elements. */
  readonly theme?: EditorThemeClasses;
  /** Editor extensions the content builds on (keyboard and selection behavior). */
  readonly dependencies?: readonly AnyLexicalExtensionArgument[];
  /** Registers transforms, commands and listeners on a live editor. Returns the unregister function. */
  readonly register?: (editor: LexicalEditor) => () => void;
  /**
   * Takes an HTML element (pasted or stored markup) and adds nodes for it through `context`. Returns `true` when it
   * handled the element; the element's children are then not visited.
   */
  readonly $importHtml?: (element: HTMLElement, context: RichTextHtmlImport) => boolean;
  /** Commands an outside toolbar runs, built once per editor. */
  readonly commands?: (context: RichTextCommandContext) => Commands;
  /** The extension's state at a text selection, or `null` for none. Keep it to plain JSON values. */
  readonly $readState?: (selection: RangeSelection) => State | null;
  /** The extension's state at any selection, including a set of nodes or table cells. */
  readonly $readSelectionState?: (selection: BaseSelection) => State | null;
}

/** Any extension, whatever its commands and state. */
export type AnyRichTextExtension = RichTextExtension;

/** Declares an extension, inferring its command and state types. */
export function defineRichTextExtension<Commands extends object = object, State = unknown>(
  extension: RichTextExtension<Commands, State>,
): RichTextExtension<Commands, State> {
  return extension;
}

/** The state of `extension` at the selection, from formats an editor reported; `null` when it has none. */
export function richTextExtensionState<State>(
  formats: { readonly extensions: Readonly<Record<string, unknown>> },
  extension: RichTextExtension<object, State>,
): State | null {
  // The editor stores each extension's state under its name, as its `$readState` returned it.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return (formats.extensions[extension.name] as State | undefined) ?? null;
}

/** The node classes of a set of extensions. */
export function extensionNodes(extensions: readonly AnyRichTextExtension[]): Klass<LexicalNode>[] {
  return extensions.flatMap((extension) => extension.nodes ?? []);
}

/** The editor theme with every extension's additions. */
export function extensionTheme<Theme extends EditorThemeClasses>(
  base: Theme,
  extensions: readonly AnyRichTextExtension[],
): Theme {
  const theme: Theme = { ...base };
  for (const extension of extensions) Object.assign(theme, extension.theme);
  return theme;
}
