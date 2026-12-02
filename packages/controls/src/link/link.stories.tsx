import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";

import { Button } from "../button/button.js";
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
    await expect(getComputedStyle(link).outlineStyle).toBe("dotted");
    const { width, height } = link.getBoundingClientRect();
    await expect(width).toBeGreaterThanOrEqual(48);
    await expect(height).toBeGreaterThanOrEqual(48);
    const activation = fn((event: MouseEvent) => event.preventDefault());
    link.addEventListener("click", activation);
    try {
      await userEvent.keyboard("[Space]");
      await expect(activation).not.toHaveBeenCalled();
      await userEvent.keyboard("[Enter]");
      await expect(activation).toHaveBeenCalledTimes(1);
    } finally {
      link.removeEventListener("click", activation);
    }
  },
};

/** Links that leave the app say so and open safely. */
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
  args: { "aria-disabled": "true", href: "#unavailable", children: "Unavailable", onClick: fn(), onAuxClick: fn() },
  render: (args) => (
    <div className="sb-metro-actions">
      <Button>Before</Button>
      <Link {...args} />
      <Button>After</Button>
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const link = canvas.getByRole("link", { name: "Unavailable" });
    await expect(link).toHaveAttribute("aria-disabled", "true");
    await expect(link).not.toHaveAttribute("href");
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Before" })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "After" })).toHaveFocus();
    const ancestor = link.parentElement;
    const ancestorActivation = fn();
    ancestor?.addEventListener("click", ancestorActivation);
    try {
      await userEvent.click(link);
      await expect(args.onClick).not.toHaveBeenCalled();
      await expect(ancestorActivation).not.toHaveBeenCalled();
      await fireEvent(link, new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }));
      await expect(args.onAuxClick).not.toHaveBeenCalled();
    } finally {
      ancestor?.removeEventListener("click", ancestorActivation);
    }
  },
};
