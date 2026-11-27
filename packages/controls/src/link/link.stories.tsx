import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Link } from "./link.js";

const meta = {
  title: "Controls/Buttons/Link",
  component: Link,
  args: { href: "#albums", children: "View all albums" },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Link>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Accent text; a real link, reachable with Tab and activated with Enter. */
export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole("link", { name: "View all albums" });
    await expect(link).toHaveAttribute("href", "#albums");
    await userEvent.tab();
    await expect(link).toHaveFocus();
    await expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
  },
};

/** Links that leave the app say so (METRO.md §6.1) and open safely. */
export const External: Story = {
  args: {
    href: "https://example.com",
    target: "_blank",
    children: "Artist website",
    externalLabel: "(opens in a new tab)",
  },
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: "Artist website (opens in a new tab)" });
    await expect(link).toHaveAttribute("rel", "noopener");
  },
};

export const Disabled: Story = {
  args: { "aria-disabled": true, href: undefined, children: "Unavailable" },
  play: async ({ canvas }) => {
    await expect(getComputedStyle(canvas.getByText("Unavailable")).pointerEvents).toBe("none");
  },
};
