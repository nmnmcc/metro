import { Icon } from "@nmnmcc/metro-core";
import type { IconName } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { expect, fireEvent, userEvent, waitFor } from "storybook/test";

import { ToggleButton } from "../toggle-button/toggle-button.js";
import { RichTextEditor } from "./rich-text-editor.js";
import type { RichTextEditorCommands, RichTextFormatState } from "./rich-text-editor.js";
import { richTextFromHtml, richTextToHtml } from "./value.js";
import type { RichTextValue } from "./value.js";

const meta = {
  title: "Controls/Rich text/RichTextEditor commands",
  component: RichTextEditor,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "An app bar or flyout outside the editor runs commands through `commandsRef` and shows pressed states from `onFormatsChange`. Commands edit the editor's own document, so undo, forms and the value format work as for typing.",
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
  readonly run: (commands: RichTextEditorCommands, formats: RichTextFormatState) => void;
}

const commandList: readonly Command[] = [
  { label: "Bold", icon: "bold", pressed: (f) => f.bold, run: (c) => c.toggleFormat("bold") },
  {
    label: "Strikethrough",
    icon: "strikethrough",
    pressed: (f) => f.strikethrough,
    run: (c) => c.toggleFormat("strikethrough"),
  },
  {
    label: "Highlight",
    icon: "highlight",
    pressed: (f) => f.highlight !== null,
    run: (c, f) => c.setHighlight(f.highlight ? null : "yellow"),
  },
  {
    label: "Red text",
    icon: "font-color",
    pressed: (f) => f.fontColor !== null,
    run: (c, f) => c.setFontColor(f.fontColor ? null : "rgb(176, 20, 29)"),
  },
  {
    label: "Larger text",
    icon: "font",
    pressed: (f) => f.fontSize !== null,
    run: (c, f) => c.setFontSize(f.fontSize ? null : "24px"),
  },
  {
    label: "Bulleted list",
    icon: "bulleted-list",
    pressed: (f) => f.list === "bullet",
    run: (c) => c.toggleList("bullet"),
  },
  {
    label: "Numbered list",
    icon: "numbered-list",
    pressed: (f) => f.list === "number",
    run: (c) => c.toggleList("number"),
  },
  { label: "Indent", icon: "indent", run: (c) => c.indent() },
  { label: "Outdent", icon: "outdent", run: (c) => c.outdent() },
  {
    label: "Link",
    icon: "link",
    pressed: (f) => f.link !== null,
    run: (c, f) => c.setLink(f.link ? null : "https://example.com/"),
  },
  { label: "Undo", icon: "undo", run: (c) => c.undo() },
];

function OutsideToolbar({
  refocus = false,
  defaultValue,
}: {
  refocus?: boolean;
  defaultValue?: RichTextValue;
}): ReactElement {
  const commands = useRef<RichTextEditorCommands>(null);
  const [formats, setFormats] = useState<RichTextFormatState | null>(null);
  return (
    <div style={{ display: "grid", gap: 20, maxInlineSize: "32rem" }}>
      <div role="toolbar" aria-label="Message formatting" style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {commandList.map((command) => (
          <ToggleButton
            key={command.label}
            aria-label={command.label}
            pressed={formats && command.pressed ? command.pressed(formats) : false}
            disabled={command.label === "Undo" && !formats?.canUndo}
            onClick={() => {
              const current = commands.current;
              if (!current) return;
              command.run(current, current.getFormats());
              if (refocus) current.focus();
            }}
          >
            <Icon name={command.icon} />
          </ToggleButton>
        ))}
      </div>
      <RichTextEditor
        label="Message"
        {...(defaultValue === undefined ? {} : { defaultValue })}
        commandsRef={commands}
        onFormatsChange={setFormats}
      />
    </div>
  );
}

function selectText(element: HTMLElement): void {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  const selection = element.ownerDocument.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  fireEvent(element.ownerDocument, new Event("selectionchange"));
}

/** A toolbar outside the editor formats the selection, makes lists and links, and undoes. */
export const OutsideCommands: Story = {
  render: () => <OutsideToolbar />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Message" });
    const press = (name: string): Promise<void> => userEvent.click(canvas.getByRole("button", { name }));
    await userEvent.click(editor);
    await userEvent.keyboard("Hello Metro");
    selectText(editor);

    await press("Strikethrough");
    await waitFor(() => expect(editor.querySelector(".metro-rich-text-editor-strikethrough")).not.toBeNull());
    await expect(canvas.getByRole("button", { name: "Strikethrough" })).toHaveAttribute("aria-pressed", "true");

    await press("Highlight");
    await press("Red text");
    await press("Larger text");
    const styled = editor.querySelector<HTMLElement>("[style]");
    await expect(styled?.style.backgroundColor).toBe("yellow");
    await expect(styled?.style.color).toBe("rgb(176, 20, 29)");
    await expect(styled?.style.fontSize).toBe("24px");

    await press("Bulleted list");
    await waitFor(() => expect(editor.querySelector("ul > li")).toHaveTextContent("Hello Metro"));
    await press("Numbered list");
    await waitFor(() => expect(editor.querySelector("ol > li")).not.toBeNull());
    await press("Indent");
    await waitFor(() => expect(editor.querySelector("li")?.style.paddingInlineStart).not.toBe(""));
    await press("Outdent");
    await press("Numbered list");
    await waitFor(() => expect(editor.querySelector("ol, ul")).toBeNull());

    await press("Link");
    const link = await waitFor(() => {
      const anchor = editor.querySelector("a");
      if (!anchor) throw new Error("Expected a link.");
      return anchor;
    });
    await expect(link).toHaveAttribute("href", "https://example.com/");
    await expect(canvas.getByRole("button", { name: "Link" })).toHaveAttribute("aria-pressed", "true");

    await press("Undo");
    await waitFor(() => expect(editor.querySelector("a")).toBeNull());
  },
};

/** `focus()` from a toolbar button hands focus and the caret back to the text, so typing goes on where it was. */
export const FocusReturns: Story = {
  render: () => <OutsideToolbar refocus />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Message" });
    await userEvent.click(editor);
    await userEvent.keyboard("Hello ");
    await userEvent.click(canvas.getByRole("button", { name: "Bold" }));
    await waitFor(() => expect(editor).toHaveFocus());
    await userEvent.keyboard("Metro");
    await waitFor(() => expect(editor.querySelector(".metro-rich-text-editor-bold")).toHaveTextContent("Metro"));
    await expect(editor).toHaveTextContent("Hello Metro");
  },
};

/** Lists, links, colors and highlights survive a round trip through HTML. */
export const HtmlRoundTrip: Story = {
  render: () => {
    const value = richTextFromHtml(
      '<ul><li>Milk</li><li><p>Eggs</p></li></ul><ol><li>One</li></ol><p><a href="https://example.com/">Site</a> <mark>marked</mark> <span style="color: rgb(0, 128, 0)">green</span></p><p><a href="javascript:alert(1)">unsafe</a></p>',
    );
    return (
      <div>
        <RichTextEditor label="Imported" defaultValue={value} />
        <output data-testid="html">{richTextToHtml(value)}</output>
      </div>
    );
  },
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Imported" });
    await expect(editor.querySelectorAll("ul > li")).toHaveLength(2);
    await expect(editor.querySelectorAll("ol > li")).toHaveLength(1);
    await expect(editor.querySelector("a")).toHaveAttribute("href", "https://example.com/");
    await expect(editor.querySelector<HTMLElement>("[style*='background-color']")).toHaveTextContent("marked");
    await expect(editor.querySelectorAll("a")[1]).toHaveAttribute("href", "about:blank");
    const html = canvas.getByTestId("html").textContent;
    await expect(html).toContain("<ul");
    await expect(html).toContain('href="https://example.com/"');
    await expect(html).not.toContain("javascript:");
  },
};

/** Enter adds a list item; Enter on an empty item, or Backspace at its start, leaves the list. */
export const ListKeys: Story = {
  render: () => <OutsideToolbar />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Message" });
    await userEvent.click(editor);
    await userEvent.click(canvas.getByRole("button", { name: "Bulleted list" }));
    await userEvent.click(editor);
    await userEvent.keyboard("Milk{Enter}Eggs{Enter}");
    await waitFor(() => expect(editor.querySelectorAll("li")).toHaveLength(3));
    await userEvent.keyboard("{Enter}Done");
    await waitFor(() => expect(editor.querySelectorAll("li")).toHaveLength(2));
    await expect(editor.querySelector("ul + p")).toHaveTextContent("Done");
    await expect(canvas.getByRole("button", { name: "Bulleted list" })).toHaveAttribute("aria-pressed", "false");
  },
};

/** Changing the list style affects only the selected items. Selecting the whole list can remove that style. */
export const ListSelection: Story = {
  render: () => <OutsideToolbar defaultValue={richTextFromHtml("<ul><li>Milk</li><li>Eggs</li><li>Bread</li></ul>")} />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Message" });
    const bullets = canvas.getByRole("button", { name: "Bulleted list" });
    const numbers = canvas.getByRole("button", { name: "Numbered list" });
    await userEvent.click(canvas.getByText("Eggs"));
    await userEvent.click(numbers);
    await waitFor(() => expect(editor.querySelector("ul + ol + ul")).toHaveTextContent("Bread"));
    await expect(editor.querySelector("ol")).toHaveTextContent(/^Eggs$/u);
    await expect(editor.querySelector("ul")).toHaveTextContent(/^Milk$/u);

    await userEvent.click(bullets);
    await waitFor(() => expect(editor.querySelectorAll("ul")).toHaveLength(1));
    await expect(editor.querySelectorAll("ul > li")).toHaveLength(3);
    await userEvent.click(canvas.getByText("Eggs"));
    selectText(editor);
    await userEvent.click(bullets);
    await waitFor(() => expect(editor.querySelectorAll("ul > li")).toHaveLength(0));
    await expect(Array.from(editor.querySelectorAll("p"), (paragraph) => paragraph.textContent)).toEqual([
      "Milk",
      "Eggs",
      "Bread",
    ]);
  },
};

/** Pasting preserves links, and copying part of a link keeps its address in the rich clipboard data. */
export const ClipboardLinks: Story = {
  render: () => <RichTextEditor label="Message" />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Message" });
    await userEvent.click(editor);
    const pasted = new DataTransfer();
    pasted.setData("text/plain", "Read about Metro");
    pasted.setData("text/html", '<p>Read about <a href="https://example.com/metro">Metro</a></p>');
    fireEvent(editor, new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: pasted }));
    const link = await canvas.findByRole("link", { name: "Metro" });
    await expect(link).toHaveAttribute("href", "https://example.com/metro");

    const text = link.querySelector("[data-lexical-text]")?.firstChild;
    if (!text) throw new Error("Expected a text node inside the link.");
    const document = editor.ownerDocument;
    document.getSelection()?.setBaseAndExtent(text, 0, text, 3);
    fireEvent(document, new Event("selectionchange"));
    const copied = new DataTransfer();
    fireEvent(editor, new ClipboardEvent("copy", { bubbles: true, cancelable: true, clipboardData: copied }));
    await waitFor(() => expect(copied.getData("text/plain")).toBe("Met"));
    await expect(copied.getData("text/html")).toContain('href="https://example.com/metro"');
  },
};
