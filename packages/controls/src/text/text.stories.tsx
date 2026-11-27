import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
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
    <div style={{ display: "grid", gap: "1.25rem" }}>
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

/** Truncated text keeps one line with an ellipsis and shows in full on focus (METRO.md §3.1). */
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
    await userEvent.tab();
    await expect(text).toHaveFocus();
    await expect(text.getBoundingClientRect().height).toBeGreaterThan(collapsed);
  },
};
