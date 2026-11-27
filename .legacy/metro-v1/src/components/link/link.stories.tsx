import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Link } from "./link.js";

const meta = {
  title: "Foundation/Link",
  component: Link,
  args: { href: "#albums", children: "Albums" },
} satisfies Meta<typeof Link>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const External: Story = {
  args: { href: "https://zagjs.com", target: "_blank", children: "Zag.js", externalLabel: "(opens in a new tab)" },
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "Zag.js (opens in a new tab)" });
    await expect(link).toHaveAttribute("rel", "noopener");
  },
};
