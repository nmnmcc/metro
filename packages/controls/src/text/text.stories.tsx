import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { Text } from "./text.js";

const meta = {
  title: "Controls/Text/Text",
  component: Text,
  args: { children: "Pacific coast", textStyle: "body" },
  argTypes: {
    textStyle: { control: "inline-radio", options: ["header", "subheader", "title", "subtitle", "body", "caption"] },
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Text>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Body: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Pacific coast")).toHaveClass("metro-type--body");
  },
};

/** The type ramp; the element is chosen independently of the style. */
export const Ramp: Story = {
  render: () => (
    <div className="sb-metro-stack">
      <Text as="h1" textStyle="header">
        Library
      </Text>
      <Text as="h2" textStyle="subheader">
        Albums
      </Text>
      <Text as="h3" textStyle="title">
        Summer
      </Text>
      <Text as="p" textStyle="subtitle">
        24 photos
      </Text>
      <Text as="p">Taken along the coast in July.</Text>
      <Text as="p" textStyle="caption" muted>
        Updated yesterday
      </Text>
    </div>
  ),
  play: async ({ canvas }) => {
    const heading = canvas.getByRole("heading", { level: 1, name: "Library" });
    await expect(heading).toHaveClass("metro-type--header");
    await expect(heading.getBoundingClientRect().height).toBeGreaterThan(
      canvas.getByText("Taken along the coast in July.").getBoundingClientRect().height,
    );
    await expect(canvas.getByText("Updated yesterday")).toHaveClass("metro-muted");
  },
};

/** Text cut short keeps one line with an ellipsis and shows in full on focus. */
export const Truncate: Story = {
  args: {
    truncate: true,
    children: "A very long album title that does not fit on one line in a narrow column of the hub",
    style: { maxInlineSize: "12rem" },
  },
  play: async ({ canvasElement, userEvent }) => {
    const text = canvasElement.querySelector<HTMLElement>(".metro-text");
    if (!text) throw new Error("No text");
    const collapsed = text.getBoundingClientRect().height;
    await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
    await waitFor(() => expect(text).toHaveAttribute("tabindex", "0"));
    await userEvent.tab();
    await expect(text).toHaveFocus();
    await expect(text.getBoundingClientRect().height).toBeGreaterThan(collapsed);
  },
};

export const Hidden: Story = {
  tags: ["!dev", "!autodocs"],
  args: { truncate: true, hidden: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Pacific coast")).toHaveStyle({ display: "none" });
  },
};

const details = "Read the restoration history for this photograph from the summer album.";

/** Keyboard focus on a trailing action reveals the full passage and the action. */
export const FocusedAction: Story = {
  render: () => (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <Text as="p" truncate tabIndex={-1} style={{ maxInlineSize: "12rem" }}>
        {details} <Button>Album details</Button>
      </Text>
      <Button>Continue</Button>
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const text = canvas.getByText(details);
    const action = canvas.getByRole("button", { name: "Album details" });
    const collapsed = text.getBoundingClientRect().height;

    await userEvent.tab();
    await expect(action).toHaveFocus();
    expect(getComputedStyle(text).whiteSpace).toBe("normal");
    expect(text.getBoundingClientRect().height).toBeGreaterThan(collapsed);
    expect(text.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(action.getBoundingClientRect().bottom);

    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Continue" })).toHaveFocus();
    expect(getComputedStyle(text).whiteSpace).toBe("nowrap");
    expect(text.scrollLeft).toBe(0);
  },
};

const responsiveTitle = "Summer on the Pacific coast";

const ResizableColumn = (): ReactElement => {
  const [narrow, setNarrow] = useState(true);
  return (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <Button onClick={() => setNarrow(!narrow)}>{narrow ? "Widen column" : "Narrow column"}</Button>
      <Text truncate style={{ inlineSize: narrow ? "9rem" : "16rem", maxInlineSize: "100%" }}>
        {responsiveTitle}
      </Text>
      <Button>Open album</Button>
    </div>
  );
};

/** The keyboard stop follows whether the title fits as its column resizes. */
export const Resizing: Story = {
  render: () => <ResizableColumn />,
  play: async ({ canvas, userEvent }) => {
    const text = canvas.getByText(responsiveTitle);
    const resize = canvas.getByRole("button", { name: "Widen column" });
    await waitFor(() => expect(text).toHaveAttribute("tabindex", "0"));
    resize.focus();
    await userEvent.tab();
    await expect(text).toHaveFocus();

    await userEvent.click(resize);
    await waitFor(() => expect(text).not.toHaveAttribute("tabindex"));
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Open album" })).toHaveFocus();

    await userEvent.click(resize);
    await waitFor(() => expect(text).toHaveAttribute("tabindex", "0"));
  },
};

/** A styled native label still names and activates an external input. */
export const NativeLabel: Story = {
  render: () => (
    <div style={{ display: "grid", justifyItems: "start", gap: "var(--metro-subgrid)" }}>
      <Text as="label" htmlFor="album-title" textStyle="caption">
        Album title
      </Text>
      <input id="album-title" className="metro-target" type="text" />
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: "Album title" });
    await userEvent.click(canvas.getByText("Album title"));
    await expect(input).toHaveFocus();
  },
};
