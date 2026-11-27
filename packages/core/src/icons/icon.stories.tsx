import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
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
          "Semantic Metro glyph names mapped to [Remix Icon](https://remixicon.com). Directional glyphs mirror in RTL; icons are decorative unless `label` is set.",
      },
    },
  },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Labelled: Story = {
  args: { name: "warning", label: "Warning" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Warning" })).toBeVisible();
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
