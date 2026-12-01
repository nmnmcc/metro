import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Icon } from "./icon.js";
import { iconNames } from "./paths.js";

const meta = {
  title: "Core/Icon",
  component: Icon,
  args: { name: "share" },
  argTypes: { name: { control: "select", options: iconNames } },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Metro names each [Remix Icon](https://remixicon.com) icon for what it means. Arrows and other icons with a direction mirror in right-to-left layouts. Icons are decorative by default. Use `label`, `aria-label`, or `aria-labelledby` to name one.",
      },
    },
  },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const glyph = canvasElement.querySelector(".metro-icon");
    await expect(glyph).toBeVisible();
    await expect(glyph).toHaveAttribute("aria-hidden", "true");
    await expect(canvas.queryByRole("img")).not.toBeInTheDocument();
    await expect(glyph?.getAnimations()).toHaveLength(0);
  },
};

export const Labelled: Story = {
  args: { name: "warning", label: "Warning" },
  render: (args) => (
    <div>
      <Icon {...args} />
      <Icon name="image" aria-label="Photo" />
      <span id="icon-location-label">Current location</span>
      <Icon name="location" aria-labelledby="icon-location-label" />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Warning" })).toBeVisible();
    await expect(canvas.getByRole("img", { name: "Photo" })).toBeVisible();
    await expect(canvas.getByRole("img", { name: "Current location" })).toBeVisible();
  },
};

export const Directionality: Story = {
  render: () => (
    <div dir="rtl">
      <section aria-label="Left to right" dir="ltr">
        <Icon name="back" label="Back" />
      </section>
      <section aria-label="Right to left" dir="rtl">
        <Icon name="back" label="Back" />
        <Icon name="camera" label="Camera" />
      </section>
    </div>
  ),
  play: async ({ canvas }) => {
    const ltr = canvas.getByRole("region", { name: "Left to right" });
    const rtl = canvas.getByRole("region", { name: "Right to left" });
    const ltrBack = within(ltr).getByRole("img", { name: "Back" });
    const rtlBack = within(rtl).getByRole("img", { name: "Back" });
    const rtlCamera = within(rtl).getByRole("img", { name: "Camera" });

    await expect(getComputedStyle(ltrBack).scale).toBe("none");
    await expect(getComputedStyle(rtlBack).scale).toBe("-1 1");
    await expect(getComputedStyle(rtlCamera).scale).toBe("none");
  },
};

export const Gallery: Story = {
  render: () => (
    <ul
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(7.5rem, 1fr))",
        gap: 20,
        padding: 0,
        margin: 0,
      }}
    >
      {iconNames.map((name) => (
        <li
          key={name}
          style={{ display: "grid", justifyItems: "center", gap: 5, listStyle: "none", textAlign: "center" }}
        >
          <Icon name={name} />
          <span className="metro-type--caption">{name}</span>
        </li>
      ))}
    </ul>
  ),
};
