import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, userEvent, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { RichTextEditor } from "./rich-text-editor.js";
import { richTextFromHtml, richTextToHtml, richTextToPlainText } from "./value.js";

const meta = {
  title: "Controls/Rich text/RichTextEditor",
  component: RichTextEditor,
  args: { label: "Notes", placeholder: "Write a note", toolbar: true },
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ maxInlineSize: "28rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RichTextEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

function selectContents(editor: HTMLElement): void {
  const range = editor.ownerDocument.createRange();
  range.selectNodeContents(editor);
  const selection = editor.ownerDocument.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  fireEvent(editor.ownerDocument, new Event("selectionchange"));
}

function paste(editor: HTMLElement, text: string, html?: string): void {
  const data = new DataTransfer();
  data.setData("text/plain", text);
  if (html) data.setData("text/html", html);
  fireEvent(editor, new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
}

/** The command row formats the selection without moving keyboard focus into the editor. */
export const Formatting: Story = {
  render: (args) => <RichTextEditor {...args} defaultValue={richTextFromHtml("<p>First draft</p>")} />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Notes" });
    const bold = canvas.getByRole("button", { name: "Bold" });
    const italics = canvas.getByRole("button", { name: "Italic" });
    const underline = canvas.getByRole("button", { name: "Underline" });

    await userEvent.tab();
    await expect(bold).toHaveFocus();
    await userEvent.keyboard("{End}");
    await expect(underline).toHaveFocus();
    await userEvent.keyboard("{Home}");
    await expect(bold).toHaveFocus();
    await userEvent.tab();
    await expect(editor).toHaveFocus();
    selectContents(editor);
    await userEvent.tab({ shift: true });
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await waitFor(() => expect(italics).toHaveAttribute("aria-pressed", "true"));
    await expect(italics).toHaveFocus();
    await expect(editor.querySelector("em")).toHaveTextContent("First draft");

    await userEvent.tab();
    selectContents(editor);
    await userEvent.click(bold);
    await waitFor(() => expect(bold).toHaveAttribute("aria-pressed", "true"));
    await expect(editor).toHaveFocus();
    await expect(editor.querySelector("strong")).toHaveTextContent("First draft");

    const modifier = navigator.userAgent.includes("Macintosh") ? "Meta" : "Control";
    await userEvent.keyboard(`{${modifier}>}z{/${modifier}}`);
    await waitFor(() => expect(editor.querySelector("strong")).toBeNull());
    await userEvent.keyboard(`{${modifier}>}{Shift>}z{/Shift}{/${modifier}}`);
    await waitFor(() => expect(editor.querySelector("strong")).toHaveTextContent("First draft"));
  },
};

/** The external form receives the full edited document and can validate and discard the draft. */
export const Form: Story = {
  args: { name: "note", required: true },
  render: function Render(args) {
    const [submitted, setSubmitted] = useState("");
    const [keepDraft, setKeepDraft] = useState(false);
    return (
      <div className="sb-metro-stack">
        <RichTextEditor {...args} form="notes-form" />
        <form
          id="notes-form"
          className="sb-metro-actions"
          onReset={(event) => {
            if (keepDraft) event.preventDefault();
          }}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget).get("note");
            if (typeof data === "string") setSubmitted(data);
          }}
        >
          <Button type="submit">Save note</Button>
          <Button type="reset">Discard draft</Button>
          <Button type="button" onClick={() => setKeepDraft((previous) => !previous)}>
            {keepDraft ? "Allow discarding" : "Prevent discarding"}
          </Button>
        </form>
        <output aria-label="Saved note" style={{ overflowWrap: "anywhere" }}>
          {submitted}
        </output>
      </div>
    );
  },
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Notes" });
    const save = canvas.getByRole("button", { name: "Save note" });
    const discard = canvas.getByRole("button", { name: "Discard draft" });

    await userEvent.click(save);
    await waitFor(() => expect(editor).toHaveAttribute("aria-invalid", "true"));
    await expect(editor).toHaveAccessibleDescription(/\S/u);
    await expect(editor).toHaveFocus();

    paste(editor, "First");
    await waitFor(() => expect(editor).toHaveTextContent("First"));
    paste(editor, " draft");
    await waitFor(() => expect(editor).toHaveTextContent("First draft"));
    await expect(editor).not.toHaveAttribute("aria-invalid");
    await userEvent.click(save);
    await expect(canvas.getByRole("status", { name: "Saved note" })).toHaveTextContent('"text":"First draft"');

    await userEvent.click(canvas.getByRole("button", { name: "Prevent discarding" }));
    await userEvent.click(discard);
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    await expect(editor).toHaveTextContent("First draft");
    await userEvent.click(canvas.getByRole("button", { name: "Allow discarding" }));
    await userEvent.click(discard);
    await waitFor(() => expect(editor).toHaveTextContent(/^$/u));
    const placeholder = canvas.getByText("Write a note");
    await expect(placeholder).toBeVisible();
    await expect(placeholder.getBoundingClientRect().top).toBeCloseTo(editor.getBoundingClientRect().top);
  },
};

/** A controlled document accepts changes from its owner, including a replacement draft. */
export const Controlled: Story = {
  render: function Render(args) {
    const [value, setValue] = useState(() => richTextFromHtml("<p>Stored draft</p>"));
    const [locked, setLocked] = useState(false);
    return (
      <form className="sb-metro-stack">
        <RichTextEditor
          {...args}
          name="note"
          value={value}
          onValueChange={(next) => {
            if (!locked) setValue(next);
          }}
        />
        <div className="sb-metro-actions">
          <Button type="button" onClick={() => setLocked((previous) => !previous)}>
            Reject edits
          </Button>
          <Button type="button" onClick={() => setValue(richTextFromHtml("<p>New draft</p>"))}>
            Load next draft
          </Button>
          <Button type="reset">Reset form</Button>
        </div>
        <output aria-label="Current value">{richTextToPlainText(value)}</output>
      </form>
    );
  },
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Notes" });
    const value = canvas.getByRole("status", { name: "Current value" });

    await userEvent.click(editor);
    selectContents(editor);
    paste(editor, "Accepted draft");
    await waitFor(() => expect(value).toHaveTextContent("Accepted draft"));
    await expect(editor).toHaveTextContent("Accepted draft");

    await userEvent.click(canvas.getByRole("button", { name: "Reject edits" }));
    await userEvent.click(editor);
    selectContents(editor);
    paste(editor, "Rejected draft");
    await waitFor(() => expect(editor).toHaveTextContent("Accepted draft"));
    await expect(value).toHaveTextContent("Accepted draft");

    await userEvent.click(canvas.getByRole("button", { name: "Load next draft" }));
    await waitFor(() => expect(editor).toHaveTextContent("New draft"));
    await userEvent.click(canvas.getByRole("button", { name: "Reset form" }));
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    await expect(editor).toHaveTextContent("New draft");
    await expect(value).toHaveTextContent("New draft");
  },
};

/** Enter stays within a single line and formatted multi-line clipboard text is joined with spaces. */
export const SingleLine: Story = {
  args: { label: "Subject", multiline: false },
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Subject" });
    await userEvent.click(editor);
    await userEvent.keyboard("{Enter}{Shift>}{Enter}{/Shift}");
    paste(editor, "Alpha\nBravo\nCharlie", "<p><b>Alpha</b></p><p>Bravo<br>Charlie</p>");
    await waitFor(() => expect(editor).toHaveTextContent("Alpha Bravo Charlie"));
    await expect(editor).toHaveAttribute("aria-multiline", "false");
    await expect(editor.querySelector("strong")).toHaveTextContent("Alpha");
  },
};

export const SingleLineHeading: Story = {
  args: { label: "Subject", multiline: false },
  render: (args) => <RichTextEditor {...args} defaultValue={richTextFromHtml("<h1>Notes 筆記<sup>1</sup></h1>")} />,
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Subject" });
    const heading = canvas.getByRole("heading", { level: 1 });
    await heading.ownerDocument.fonts.ready;
    const range = heading.ownerDocument.createRange();
    range.selectNodeContents(heading);
    const text = range.getBoundingClientRect();
    const box = editor.getBoundingClientRect();
    await expect(getComputedStyle(heading).lineHeight).toBe("34px");
    await expect(text.top).toBeGreaterThanOrEqual(box.top);
    await expect(text.bottom).toBeLessThanOrEqual(box.bottom);
  },
};

export const SingleLineImportedBlocks: Story = {
  tags: ["!dev", "!autodocs"],
  args: { label: "Subject", multiline: false },
  render: (args) => (
    <RichTextEditor
      {...args}
      defaultValue={richTextFromHtml("<ul><li><b>Milk</b></li><li>Eggs</li></ul><p>Bread<br>Oil</p>")}
    />
  ),
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Subject" });
    await waitFor(() => expect(editor.textContent).toBe("Milk Eggs Bread Oil"));
    await expect(editor.querySelector("strong")).toHaveTextContent("Milk");
    await expect(editor.querySelector("ul, li, br")).toBeNull();
  },
};

/** HTML import collapses layout whitespace and retains no-break spaces, preformatted text, and list indents. */
export const ImportedFormatting: Story = {
  tags: ["!dev", "!autodocs"],
  render: (args) => {
    const value = richTextFromHtml(
      '<p>&nbsp;Read <a href="/notes"> the note </a> again</p><pre>  title  </pre><ul><li>Parent<ul><li>Child</li></ul> continues</li></ul>',
    );
    const roundTrip = richTextFromHtml(richTextToHtml(value));
    return (
      <div>
        <RichTextEditor {...args} defaultValue={roundTrip} />
        <output data-testid="exported-document">{richTextToHtml(roundTrip)}</output>
      </div>
    );
  },
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Notes" });
    await expect(editor.querySelector("p")?.textContent).toBe("\u00A0Read the note again");
    await expect(editor.querySelector("p + p")?.textContent).toBe("  title  ");
    await expect(editor.querySelector("li")).toHaveTextContent("Parent continues");
    await expect(canvas.getByTestId("exported-document")).toHaveTextContent('data-lexical-indent="1"');
  },
};

/** Read-only text stays in the tab order while disabled text and the editing commands are skipped. */
export const ReadOnlyAndDisabled: Story = {
  render: (args) => {
    const value = richTextFromHtml("<p>A saved note</p>");
    return (
      <div className="sb-metro-stack">
        <RichTextEditor {...args} label="Saved note" defaultValue={value} readOnly />
        <RichTextEditor {...args} label="Unavailable note" defaultValue={value} disabled />
      </div>
    );
  },
  play: async ({ canvas }) => {
    const readOnly = canvas.getByRole("textbox", { name: "Saved note" });
    const unavailable = canvas.getByRole("textbox", { name: "Unavailable note" });
    await userEvent.tab();
    await expect(readOnly).toHaveFocus();
    await expect(readOnly).toHaveAttribute("aria-readonly", "true");
    await expect(unavailable).toHaveAttribute("aria-disabled", "true");
    await expect(unavailable).toHaveAttribute("tabindex", "-1");
    await userEvent.keyboard("x");
    await expect(readOnly).toHaveTextContent("A saved note");
    await userEvent.tab();
    await expect(unavailable).not.toHaveFocus();
  },
};

/** The phone editor scrolls long content and mirrors the toolbar navigation in right-to-left layouts. */
export const Phone: Story = {
  args: { rows: 2, maxRows: 3 },
  globals: { locale: "ar", theme: "dark" },
  parameters: { platform: "phone" },
  render: (args) => (
    <RichTextEditor {...args} defaultValue={richTextFromHtml("<p>الأول</p><p>الثاني</p><p>الثالث</p><p>الرابع</p>")} />
  ),
  play: async ({ canvas }) => {
    const editor = canvas.getByRole("textbox", { name: "Notes" });
    const bold = canvas.getByRole("button", { name: "Bold" });
    await userEvent.tab();
    await expect(editor.closest(".sb-metro")).toHaveFocus();
    await userEvent.tab();
    await expect(bold).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(canvas.getByRole("button", { name: "Italic" })).toHaveFocus();
    await expect(editor.scrollHeight).toBeGreaterThan(editor.clientHeight);
    const style = getComputedStyle(editor);
    const cappedHeight =
      3 * Number(style.lineHeight.replace("px", "")) +
      Number(style.paddingBlockStart.replace("px", "")) +
      Number(style.paddingBlockEnd.replace("px", ""));
    await expect(editor.clientHeight).toBeCloseTo(cappedHeight, 0);
  },
};
