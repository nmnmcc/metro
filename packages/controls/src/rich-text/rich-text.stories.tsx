import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { RichTextInlineUI } from "./inline-ui.js";
import { RichText } from "./rich-text.js";

/* Story fixtures, shared with the RichTextOverflow stories. */

export const articleParagraphs: readonly string[] = [
  "When the transit authority redrew its maps, it stopped thinking in pages. Every route became a single continuous strip that you pan with a finger, the stations laid out like headlines along a newspaper fold.",
  "Riders noticed first that nothing was hidden behind a menu. The next train, the platform and the walking time sat in the open, set in large light type, with the accent color reserved for whatever needed attention right now.",
  "Designers called it content before chrome. Commands waited in a bar at the bottom edge until somebody asked for them, and the screen gave its space back to the information people came for.",
  "Long reading worked the same way. An article flowed from one column into the next, each column sized to the space it had, so a story could wrap around a photograph and still read in one unbroken line of thought.",
  "Nobody had to learn a new gesture. Swipe toward the end of the line and the story continues; stop anywhere and the text holds still, ready to be selected, copied or shared with a friend.",
  "Years later the strips are still on the walls of the stations, printed on enamel. They read left to right, top to bottom, and they never once ask the traveller to scroll back up.",
];

/** The whole article as text: every paragraph, in order, without separators. */
export const articleText: string = articleParagraphs.join("");

/** The article as RichText children: paragraphs with bold, italic, underline and a link. */
export function Article({ onLinkClick }: { onLinkClick?: () => void }): ReactElement {
  const [first = "", second = "", third = "", ...rest] = articleParagraphs;
  const [bold, italic] = [around(second, "nothing was hidden behind a menu"), around(second, "large light type")];
  const [underline, link] = [around(third, "content before chrome"), around(third, "until somebody asked")];
  return (
    <>
      <p>{first}</p>
      <p>
        {second.slice(0, bold.start)}
        <strong>{second.slice(bold.start, bold.end)}</strong>
        {second.slice(bold.end, italic.start)}
        <em>{second.slice(italic.start, italic.end)}</em>
        {second.slice(italic.end)}
      </p>
      <p>
        {third.slice(0, underline.start)}
        <u>{third.slice(underline.start, underline.end)}</u>
        {third.slice(underline.end, link.start)}
        <a
          href="#commands"
          onClick={(event) => {
            event.preventDefault();
            onLinkClick?.();
          }}
        >
          {third.slice(link.start, link.end)}
        </a>
        {third.slice(link.end)}
      </p>
      {rest.map((text) => (
        <p key={text.slice(0, 16)}>{text}</p>
      ))}
    </>
  );
}

/** Offsets of `phrase` in `text` (the whole text when it is missing, so a typo shows up in the tests). */
function around(text: string, phrase: string): { start: number; end: number } {
  const start = text.indexOf(phrase);
  return start < 0 ? { start: 0, end: text.length } : { start, end: start + phrase.length };
}

/** Text as assistive technology reads it: everything except aria-hidden decoration (the drawn ellipsis). */
export function spokenText(element: Element): string {
  let text = "";
  const walk = (node: Node): void => {
    if (node instanceof Text) text += node.data;
    else if (node instanceof Element && node.getAttribute("aria-hidden") !== "true") {
      for (const child of node.childNodes) walk(child);
    }
  };
  walk(element);
  return text;
}

/** The element matching `selector` inside `parent`; fails the test when it is missing. */
function find(parent: ParentNode, selector: string): HTMLElement {
  const element = parent.querySelector(selector);
  if (!(element instanceof HTMLElement)) throw new TypeError(`Missing ${selector}`);
  return element;
}

/** A computed CSS length in px as a number. */
function px(value: string): number {
  return Number(value.replace(/px$/u, ""));
}

const meta = {
  title: "Controls/Rich text/RichText",
  component: RichText,
  excludeStories: ["Article", "articleParagraphs", "articleText", "spokenText"],
  args: {
    children: <Article />,
    textStyle: "body",
    selectable: true,
    textAlign: "start",
    maxLines: 0,
    trimming: "none",
  },
  argTypes: {
    textStyle: { control: "select", options: ["header", "subheader", "title", "subtitle", "body", "caption"] },
    textAlign: { control: "inline-radio", options: ["start", "center", "end", "justify"] },
    trimming: { control: "inline-radio", options: ["none", "clip", "ellipsis", "word-ellipsis"] },
  },
  parameters: { layout: "padded" },
  decorators: [(Story) => <div style={{ maxInlineSize: "34rem" }}>{Story()}</div>],
} satisfies Meta<typeof RichText>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { "aria-label": "Article" },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("link", { name: "until somebody asked" })).toHaveAttribute("href", "#commands");
    const root = find(canvasElement, ".metro-rich-text");
    await expect(spokenText(root)).toBe(articleText);
    await expect(getComputedStyle(find(root, ".metro-rich-text-content")).userSelect).not.toBe("none");
    await expect(root.querySelector("strong")).toHaveTextContent("nothing was hidden behind a");
  },
};

export const NotSelectable: Story = {
  args: { selectable: false },
  play: async ({ canvasElement }) => {
    const content = find(canvasElement, ".metro-rich-text-content");
    await expect(getComputedStyle(content).userSelect).toBe("none");
  },
};

export const IndentedAndJustified: Story = {
  args: { textIndent: 24, textAlign: "justify" },
  play: async ({ canvasElement }) => {
    const paragraph = find(canvasElement, ".metro-rich-text-content p");
    await expect(getComputedStyle(paragraph).textIndent).toBe("24px");
    await expect(getComputedStyle(paragraph).textAlign).toBe("justify");
  },
};

export const TitleStyle: Story = {
  args: { textStyle: "subheader", children: <p>Reading view</p> },
};

export const MaxLinesWithWordEllipsis: Story = {
  args: { maxLines: 3, trimming: "word-ellipsis", onTrimmedChange: fn(), onOverflowChange: fn() },
  play: async ({ args, canvasElement }) => {
    const root = find(canvasElement, ".metro-rich-text");
    await waitFor(() => expect(root).toHaveAttribute("data-trimmed"));
    await expect(args.onTrimmedChange).toHaveBeenLastCalledWith(true);
    await expect(args.onOverflowChange).toHaveBeenLastCalledWith(true);
    const ellipsis = find(root, ".metro-rich-text-ellipsis");
    await expect(ellipsis).toHaveTextContent("…");
    await expect(ellipsis).toHaveAttribute("aria-hidden", "true");
    // At most three lines are drawn, and the word before the ellipsis is whole.
    const visible = find(root, ".metro-rich-text-content > p");
    const lineHeight = px(getComputedStyle(visible).lineHeight);
    await expect(visible.getBoundingClientRect().height).toBeLessThanOrEqual(3 * lineHeight + 1);
    const shown = visible.textContent.replace("…", "");
    await expect(articleText.startsWith(shown)).toBe(true);
    // The cut falls on a word boundary: before a space or punctuation, or at the end of a paragraph.
    const paragraphEnds = articleParagraphs.map((_, index) => articleParagraphs.slice(0, index + 1).join("").length);
    await expect(paragraphEnds.includes(shown.length) || /[\s,.;]/u.test(articleText[shown.length] ?? "")).toBe(true);
    // The cut text stays available to assistive technology, exactly once.
    await expect(spokenText(root)).toBe(articleText);
  },
};

export const MaxLinesWholeLines: Story = {
  args: { maxLines: 2, trimming: "none" },
  play: async ({ canvasElement }) => {
    const root = find(canvasElement, ".metro-rich-text");
    await waitFor(() => expect(root).toHaveAttribute("data-overflowing"));
    await expect(root).not.toHaveAttribute("data-trimmed");
    await expect(root.querySelector(".metro-rich-text-ellipsis")).toBeNull();
    const visible = find(root, ".metro-rich-text-content > p");
    const lineHeight = px(getComputedStyle(visible).lineHeight);
    await expect(Math.round(visible.getBoundingClientRect().height / lineHeight)).toBe(2);
    await expect(spokenText(root)).toBe(articleText);
  },
};

export const CharacterEllipsisInFixedBox: Story = {
  args: { trimming: "ellipsis", style: { blockSize: "7.5rem" } },
  play: async ({ canvasElement }) => {
    const root = find(canvasElement, ".metro-rich-text");
    await waitFor(() => expect(root).toHaveAttribute("data-trimmed"));
    const content = find(root, ".metro-rich-text-content");
    const visible = [...content.children].filter(
      (child) => !(child instanceof HTMLElement && "metroRemainder" in child.dataset),
    );
    const bottom = Math.max(...visible.map((child) => child.getBoundingClientRect().bottom));
    await expect(bottom).toBeLessThanOrEqual(root.getBoundingClientRect().bottom + 0.5);
    await expect(spokenText(root)).toBe(articleText);
  },
};

export const UnwrappedParagraph: Story = {
  args: { wrap: false, style: { inlineSize: "10rem" }, children: <p>Rail service resumes on Monday morning.</p> },
  play: async ({ canvasElement }) => {
    const paragraph = find(canvasElement, ".metro-rich-text-content p");
    await expect(paragraph.getBoundingClientRect().height).toBeCloseTo(px(getComputedStyle(paragraph).lineHeight));
  },
};

export const UnwrappedTextWithEllipsis: Story = {
  args: { ...UnwrappedParagraph.args, trimming: "ellipsis" },
  play: async ({ canvasElement }) => {
    const root = find(canvasElement, ".metro-rich-text");
    await waitFor(() => expect(root).toHaveAttribute("data-trimmed"));
    const visible = find(root, ".metro-rich-text-content > p");
    await expect(visible).toHaveTextContent(/^Rail .+…$/u);
    await expect(visible.scrollWidth).toBeLessThanOrEqual(visible.clientWidth);
    await expect(spokenText(root)).toBe("Rail service resumes on Monday morning.");
  },
};

export const NoWholeWordFits: Story = {
  args: {
    maxLines: 1,
    trimming: "word-ellipsis",
    style: { inlineSize: "4ch" },
    children: <p>Extraordinary</p>,
  },
  play: async ({ canvasElement }) => {
    const root = find(canvasElement, ".metro-rich-text");
    await waitFor(() => expect(root).toHaveAttribute("data-trimmed"));
    await expect(find(root, ".metro-rich-text-ellipsis")).toBeVisible();
    await expect(spokenText(root)).toBe("Extraordinary");
  },
};

export const BlankLinesCountTowardsLimit: Story = {
  args: {
    maxLines: 2,
    children: (
      <p>
        First line
        <br />
        <br />
        Third line
      </p>
    ),
  },
  play: async ({ canvasElement }) => {
    const root = find(canvasElement, ".metro-rich-text");
    await waitFor(() => expect(root).toHaveAttribute("data-overflowing"));
    const paragraph = find(root, ".metro-rich-text-content > p");
    const lineHeight = px(getComputedStyle(paragraph).lineHeight);
    await expect(paragraph.getBoundingClientRect().height).toBeCloseTo(2 * lineHeight);
    await expect(paragraph).not.toHaveTextContent("Third line");
    await expect(spokenText(root)).toBe("First lineThird line");
  },
};

export const FlowStartsAfterHydration: Story = {
  tags: ["!dev", "!autodocs"],
  render: () => <div data-testid="rich-text-host" />,
  play: async ({ canvas }) => {
    const [{ createRoot, hydrateRoot }, { renderToString }] = await Promise.all([
      import("react-dom/client"),
      import("react-dom/server"),
    ]);
    const host = canvas.getByTestId("rich-text-host");
    const mount = fn();
    const article = (
      <RichText maxLines={1}>
        <p
          ref={(node) => {
            if (node) mount();
          }}
        >
          First line
          <br />
          Second line
        </p>
      </RichText>
    );
    host.innerHTML = renderToString(article);
    const serverText = find(host, ".metro-rich-text");
    await expect(serverText).toHaveTextContent("Second line");
    const recover = fn();
    const hydrated = hydrateRoot(host, article, { onRecoverableError: recover });
    try {
      await waitFor(() => expect(serverText).toHaveAttribute("data-overflowing"));
      await expect(host.firstElementChild).toBe(serverText);
      await expect(recover).not.toHaveBeenCalled();
    } finally {
      hydrated.unmount();
    }

    mount.mockClear();
    const client = createRoot(host);
    try {
      client.render(article);
      await waitFor(() => expect(host.firstElementChild).toHaveAttribute("data-overflowing"));
      await expect(mount).toHaveBeenCalledOnce();
    } finally {
      client.unmount();
    }
  },
};

export const Clip: Story = {
  args: { trimming: "clip", style: { blockSize: "5lh" } },
  play: async ({ canvasElement }) => {
    const root = find(canvasElement, ".metro-rich-text");
    await waitFor(() => expect(root).toHaveAttribute("data-clipped"));
    await expect(getComputedStyle(root).overflow).toBe("clip");
    await expect(spokenText(root)).toBe(articleText);
  },
};

/** Any overflow listener makes the text flow through the layout engine. */
function ignoreOverflow(): void {
  // The story only needs the flowing layout, not the overflow state.
}

function InlineUIDemo({ flowing }: { flowing: boolean }): ReactElement {
  const [count, setCount] = useState(0);
  return (
    <RichText {...(flowing ? { onOverflowChange: ignoreOverflow } : {})}>
      <p>
        Tap{" "}
        <RichTextInlineUI>
          <Button onClick={() => setCount((value) => value + 1)}>Add stop</Button>
        </RichTextInlineUI>{" "}
        to plan the route. Stops planned: <span data-testid="count">{count}</span>.
      </p>
    </RichText>
  );
}

export const InlineUI: Story = {
  render: () => <InlineUIDemo flowing={false} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Add stop" }));
    await expect(canvas.getByTestId("count")).toHaveTextContent("1");
  },
};

export const InlineUIWhileFlowing: Story = {
  render: () => <InlineUIDemo flowing />,
  play: async ({ canvasElement, canvas, userEvent }) => {
    // The control stays live React content inside the laid-out copy of the text.
    const button = await canvas.findByRole("button", { name: "Add stop" });
    await userEvent.click(button);
    await userEvent.click(button);
    await waitFor(() =>
      expect(canvasElement.querySelector(".metro-rich-text-content")).toHaveTextContent("Stops planned: 2."),
    );
    await expect(canvas.getAllByRole("button", { name: "Add stop" })).toHaveLength(1);
  },
};

export const InlineUIAfterTextLimit: Story = {
  args: { trimming: "word-ellipsis" },
  render: function Render({ trimming }) {
    const [expanded, setExpanded] = useState(false);
    const [count, setCount] = useState(0);
    return (
      <div className="sb-metro-stack" style={{ maxInlineSize: "14rem", justifyItems: "start" }}>
        <Button onClick={() => setExpanded((value) => !value)}>{expanded ? "Show preview" : "Read full route"}</Button>
        <RichText maxLines={expanded ? 0 : 1} trimming={trimming ?? "none"}>
          <p>Riders can use the shuttle service whenever the central station is closed for maintenance.</p>
          <p>
            <RichTextInlineUI>
              <Button onClick={() => setCount((value) => value + 1)}>Add stop</Button>
            </RichTextInlineUI>
          </p>
        </RichText>
        <Button>Continue reading</Button>
        <span data-testid="count">{count}</span>
      </div>
    );
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const read = canvas.getByRole("button", { name: "Read full route" });
    const text = canvasElement.querySelector(".metro-rich-text");
    await waitFor(() => expect(text).toHaveAttribute("data-trimmed"));
    await userEvent.click(read);
    canvas.getByRole("button", { name: "Show preview" }).focus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Add stop" })).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(canvas.getByTestId("count")).toHaveTextContent("1");
    await userEvent.click(canvas.getByRole("button", { name: "Show preview" }));
    await waitFor(() => expect(text).toHaveAttribute("data-trimmed"));
    const cutButton = text?.querySelector("button");
    if (!cutButton) throw new Error("Missing inline control");
    read.focus();
    cutButton.focus();
    await expect(read).toHaveFocus();
  },
};

export const InlineUIAfterClipping: Story = {
  ...InlineUIAfterTextLimit,
  args: { trimming: "clip" },
};

export const SelectionSurvivesReflow: Story = {
  args: { onOverflowChange: fn() },
  play: async ({ canvasElement }) => {
    const rich = canvasElement.querySelector<HTMLElement>(".metro-rich-text");
    const bold = rich?.querySelector("strong");
    const text = bold?.firstChild;
    const selection = canvasElement.ownerDocument.getSelection();
    if (!rich || !bold || !(text instanceof Text) || !selection) throw new Error("Missing article or selection");
    selection.setBaseAndExtent(text, 11, text, 0);
    await expect(selection.toString()).toBe("nothing was");
    rich.style.inlineSize = "14rem";
    await waitFor(() => expect(bold.isConnected).toBe(false));
    await expect(selection.toString()).toBe("nothing was");
    await expect(selection.anchorOffset).toBe(11);
    await expect(selection.focusOffset).toBe(0);
    selection.removeAllRanges();
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { maxLines: 4, trimming: "word-ellipsis" },
};
