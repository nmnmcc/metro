import { $createTableSelectionFrom, $findTableNode, $isTableCellNode } from "@lexical/table";
import { Icon } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { $getNearestNodeFromDOMNode, $setSelection, getNearestEditorFromDOMNode } from "lexical";
import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { expect, fireEvent, fn, userEvent, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import {
  RichTextEditor,
  richTextExtensionState,
  richTextFromHtml,
  richTextImages,
  richTextMarkers,
  richTextTables,
  richTextToHtml,
  richTextToPlainText,
} from "../groups/text.js";
import type { RichTextEditorCommands, RichTextFormatState } from "../groups/text.js";
import { ToggleButton } from "../toggle-button/toggle-button.js";

const markers = richTextMarkers({
  todo: { label: "To do", checkable: true },
  important: { label: "Important" },
});

const extensions = [richTextTables, richTextImages, markers];

const picture =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='80'%3E%3Crect width='120' height='80' fill='%230078d7'/%3E%3C/svg%3E";

const meta = {
  title: "Controls/Rich text/RichTextEditor extensions",
  component: RichTextEditor,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "`extensions` add content beyond text, lists and links. `richTextTables` holds tables whose cells take any block, with commands to add and remove rows and columns; `richTextImages` holds inline pictures; `richTextMarkers(kinds)` tags blocks with markers such as a to-do box. Run an extension's commands with `commands.extension(extension)` and read where the selection is with `richTextExtensionState(formats, extension)`. Build your own with `defineRichTextExtension`.",
      },
    },
  },
} satisfies Meta<typeof RichTextEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

interface Command {
  readonly label: string;
  readonly icon: IconName;
  readonly pressed?: (formats: RichTextFormatState) => boolean;
  readonly disabled?: (formats: RichTextFormatState) => boolean;
  readonly run: (commands: RichTextEditorCommands, formats: RichTextFormatState) => void;
}

const outsideTable = (formats: RichTextFormatState): boolean =>
  richTextExtensionState(formats, richTextTables) === null;

const commandList: readonly Command[] = [
  { label: "Insert table", icon: "table", run: (c) => c.extension(richTextTables).insertTable(2, 2) },
  { label: "Add row", icon: "add", disabled: outsideTable, run: (c) => c.extension(richTextTables).insertRow() },
  {
    label: "Add column",
    icon: "add",
    disabled: outsideTable,
    run: (c) => c.extension(richTextTables).insertColumn(),
  },
  {
    label: "Delete row",
    icon: "remove",
    disabled: outsideTable,
    run: (c) => c.extension(richTextTables).deleteRow(),
  },
  {
    label: "Delete column",
    icon: "remove",
    disabled: outsideTable,
    run: (c) => c.extension(richTextTables).deleteColumn(),
  },
  {
    label: "To do",
    icon: "check",
    pressed: (f) => richTextExtensionState(f, markers)?.kind === "todo",
    run: (c) => c.extension(markers).toggleMarker("todo"),
  },
  {
    label: "Important",
    icon: "star",
    pressed: (f) => richTextExtensionState(f, markers)?.kind === "important",
    run: (c) => c.extension(markers).toggleMarker("important"),
  },
  {
    label: "Picture",
    icon: "image",
    run: (c) => c.extension(richTextImages).insertImage({ src: picture, alt: "Blue rectangle", width: 120 }),
  },
];

function describeTable(formats: RichTextFormatState | null): string {
  const table = formats ? richTextExtensionState(formats, richTextTables) : null;
  return table
    ? `Row ${table.row + 1} of ${table.rows}, column ${table.column + 1} of ${table.columns}`
    : "Not in a table";
}

function ExtensionToolbar(): ReactElement {
  const commands = useRef<RichTextEditorCommands>(null);
  const [formats, setFormats] = useState<RichTextFormatState | null>(null);
  return (
    <div style={{ display: "grid", gap: 20, maxInlineSize: "36rem" }}>
      <div role="toolbar" aria-label="Insert" style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {commandList.map((command) =>
          command.pressed ? (
            <ToggleButton
              key={command.label}
              aria-label={command.label}
              pressed={formats ? command.pressed(formats) : false}
              onClick={() => {
                const current = commands.current;
                if (current) command.run(current, current.getFormats());
              }}
            >
              <Icon name={command.icon} />
            </ToggleButton>
          ) : (
            <Button
              key={command.label}
              disabled={formats && command.disabled ? command.disabled(formats) : false}
              onClick={() => {
                const current = commands.current;
                if (current) command.run(current, current.getFormats());
              }}
            >
              {command.label}
            </Button>
          ),
        )}
      </div>
      <RichTextEditor
        label="Notes"
        rows={6}
        extensions={extensions}
        commandsRef={commands}
        onFormatsChange={setFormats}
      />
      <output data-testid="table-state">{describeTable(formats)}</output>
    </div>
  );
}

function cell(editor: HTMLElement, index: number): HTMLTableCellElement {
  const found = Array.from(editor.querySelectorAll("td")).at(index);
  if (!found) throw new Error(`Expected table cell ${index}.`);
  return found;
}

/** Tables: insert one, type across cells with Tab, then add and remove rows and columns from outside the editor. */
export const Tables: Story = {
  render: () => <ExtensionToolbar />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Notes" });
    const press = (name: string): Promise<void> => userEvent.click(canvas.getByRole("button", { name }));
    const state = canvas.getByTestId("table-state");
    await userEvent.click(editor);
    await userEvent.keyboard("Shopping");
    await press("Insert table");
    await waitFor(() => expect(editor.querySelectorAll("td")).toHaveLength(4));
    await waitFor(() => expect(state).toHaveTextContent("Row 1 of 2, column 1 of 2"));

    await userEvent.click(cell(editor, 0));
    await userEvent.keyboard("Milk{Tab}2");
    await waitFor(() => expect(editor.querySelectorAll("td")[1]).toHaveTextContent("2"));
    await expect(editor.querySelectorAll("td")[0]).toHaveTextContent("Milk");
    await waitFor(() => expect(state).toHaveTextContent("Row 1 of 2, column 2 of 2"));

    await press("Add row");
    await waitFor(() => expect(editor.querySelectorAll("tr")).toHaveLength(3));
    await press("Add column");
    await waitFor(() => expect(editor.querySelectorAll("tr:first-child td")).toHaveLength(3));
    await waitFor(() => expect(state).toHaveTextContent(/^Row 1 of 3, column \d of 3$/u));
    await press("Delete column");
    await waitFor(() => expect(editor.querySelectorAll("tr:first-child td")).toHaveLength(2));
    await press("Delete row");
    await waitFor(() => expect(editor.querySelectorAll("tr")).toHaveLength(2));
    await expect(editor.querySelectorAll("td")[0]).toHaveTextContent("");

    // Backspace at the start of a cell stays in the cell: the grid keeps its shape.
    await userEvent.click(cell(editor, 3));
    await userEvent.keyboard("{Backspace}{Backspace}");
    await expect(editor.querySelectorAll("td")).toHaveLength(4);
    await expect(editor.querySelector("p")).toHaveTextContent("Shopping");

    await expect(state).toHaveTextContent("Row 2 of 2, column 2 of 2");
    const lexical = getNearestEditorFromDOMNode(editor);
    if (!lexical) throw new Error("Expected the Lexical editor.");
    lexical.update(() => {
      const first = $getNearestNodeFromDOMNode(cell(editor, 0));
      const last = $getNearestNodeFromDOMNode(cell(editor, 3));
      if (!$isTableCellNode(first) || !$isTableCellNode(last)) throw new Error("Expected table cells.");
      const table = $findTableNode(first);
      if (!table) throw new Error("Expected a table.");
      $setSelection($createTableSelectionFrom(table, first, last));
    });
    await waitFor(() => expect(state).toHaveTextContent("Row 1 of 2, column 1 of 2"));
  },
};

/** Markers: toggle a to-do box and a star on the paragraph at the caret; a click on the box checks it. */
export const Markers: Story = {
  render: () => <ExtensionToolbar />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Notes" });
    const todo = canvas.getByRole("button", { name: "To do" });
    await userEvent.click(editor);
    await userEvent.keyboard("Call the plumber");
    await userEvent.click(todo);
    const box = await waitFor(() => canvas.getByRole("checkbox", { name: "To do" }));
    await expect(box).not.toBeChecked();
    await expect(todo).toHaveAttribute("aria-pressed", "true");
    await expect(editor.querySelector("p")?.firstElementChild).toContainElement(box);

    await userEvent.click(box);
    await expect(box).toBeChecked();
    await userEvent.click(editor);
    await userEvent.tab();
    await expect(box).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(box).not.toBeChecked();
    await expect(box).toHaveFocus();
    await expect(editor).toHaveTextContent("Call the plumber");

    await userEvent.click(canvas.getByRole("button", { name: "Important" }));
    await waitFor(() => expect(canvas.queryByRole("checkbox", { name: "To do" })).toBeNull());
    await expect(canvas.getByRole("img", { name: "Important" })).toHaveAttribute("data-marker", "important");
    await userEvent.click(canvas.getByRole("button", { name: "Important" }));
    await waitFor(() => expect(editor.querySelector("[data-marker]")).toBeNull());
    await expect(editor).toHaveTextContent("Call the plumber");
  },
};

/** Pictures: insert one at the caret; a click selects it and Backspace removes it. */
export const Pictures: Story = {
  render: () => <ExtensionToolbar />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Notes" });
    await userEvent.click(editor);
    await userEvent.keyboard("Before ");
    await userEvent.click(canvas.getByRole("button", { name: "Picture" }));
    const image = await waitFor(() => canvas.getByRole("img", { name: "Blue rectangle" }));
    await expect(image.style.inlineSize).toBe("120px");
    await userEvent.click(image);
    await waitFor(() => expect(image.parentElement).toHaveAttribute("data-selected"));
    await userEvent.keyboard("{Backspace}");
    await waitFor(() => expect(canvas.queryByRole("img", { name: "Blue rectangle" })).toBeNull());
    await expect(editor).toHaveTextContent("Before");

    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", `<p><img src="${picture}" alt="Pasted image" width="90"></p>`);
    fireEvent(editor, new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }));
    const pasted = await waitFor(() => canvas.getByRole("img", { name: "Pasted image" }));
    await expect(pasted.style.inlineSize).toBe("90px");
  },
};

/** Tables, pictures and markers come in from HTML and go back out, given the same extensions. */
export const HtmlRoundTrip: Story = {
  render: () => {
    const value = richTextFromHtml(
      `<p><span data-marker="todo" aria-checked="true"></span>Pack</p><table><tr><th>Day</th><th>Place</th></tr><tr><td>Friday</td><td><p>Coast</p></td></tr></table><p>View <img src="${picture}" alt="Sea" width="40"> <img src="javascript:alert(1)" alt="Unsafe"></p>`,
      { extensions },
    );
    return (
      <div>
        <RichTextEditor label="Imported" defaultValue={value} extensions={extensions} readOnly />
        <output data-testid="html">{richTextToHtml(value, { extensions })}</output>
        <output data-testid="text">{richTextToPlainText(value, { extensions })}</output>
      </div>
    );
  },
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Imported" });
    await expect(canvas.getByRole("checkbox", { name: "To do" })).toBeChecked();
    await expect(canvas.getByRole("checkbox", { name: "To do" })).toBeDisabled();
    await expect(editor.querySelectorAll("tr")).toHaveLength(2);
    await expect(editor.querySelectorAll("th")).toHaveLength(2);
    await expect(editor.querySelectorAll("td")[1]).toHaveTextContent("Coast");
    await expect(canvas.getByRole("img", { name: "Sea" })).toHaveAttribute("src", picture);
    await expect(canvas.queryByRole("img", { name: "Unsafe" })).toBeNull();
    const html = canvas.getByTestId("html").textContent;
    await expect(html).toContain("<table");
    await expect(html).toContain('data-marker="todo"');
    await expect(html).toContain("<img");
    await expect(html).not.toContain("javascript:");
    await expect(canvas.getByTestId("text")).toHaveTextContent("Pack");
    await expect(canvas.getByTestId("text")).toHaveTextContent("Coast");
  },
};

/**
 * `history={false}` leaves undo to the app, for a history that spans several editors: Ctrl/Cmd+Z reaches
 * `onKeyDown` and the text stays as it is. `pastePlainText` keeps only the text of a paste.
 */
export const AppHistory: Story = {
  args: { label: "Draft", history: false, pastePlainText: true, onKeyDown: fn() },
  play: async ({ canvas, args }) => {
    const editor = canvas.getByRole("textbox", { name: "Draft" });
    await userEvent.click(editor);
    await userEvent.keyboard("Kept");
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(editor).toHaveTextContent("Kept");
    await expect(args.onKeyDown).toHaveBeenCalledWith(expect.objectContaining({ key: "z" }));
  },
};
