import { Button, Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { Flyout } from "./flyout.js";

const meta = {
  title: "Overlays/Flyout",
  component: Flyout,
  args: {
    title: "Delete this album?",
    placement: "top",
    onOpenChange: fn(),
    trigger: (props) => <Button {...props}>Delete album</Button>,
    children: <Text>The 24 photos stay in your collection.</Text>,
  },
  argTypes: { placement: { control: "inline-radio", options: ["top", "bottom", "start", "end", "full"] } },
  parameters: { layout: "centered", controls: { exclude: ["trigger", "children"] } },
  decorators: [
    (Story) => (
      <div style={{ display: "grid", placeItems: "center", minBlockSize: "24rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Flyout>;

export default meta;
type Story = StoryObj<typeof meta>;

const onDelete = fn();

/** Opens from its button, takes focus, and closes on Esc with focus back on the button. */
export const Default: Story = {
  play: async ({ args, canvas, step }) => {
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    await step("Click opens the flyout above the button", async () => {
      await userEvent.click(trigger);
      const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
      await waitFor(() => expect(flyout).toBeVisible());
      await waitFor(() => expect(flyout).toHaveFocus());
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      const anchor = trigger.getBoundingClientRect();
      await waitFor(() => expect(flyout.getBoundingClientRect().bottom).toBeLessThanOrEqual(anchor.top));
      await expect(args.onOpenChange).toHaveBeenLastCalledWith(true);
    });
    await step("Esc closes it and returns focus", async () => {
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(canvas.getByRole("dialog", { hidden: true })).not.toBeVisible());
      await waitFor(() => expect(trigger).toHaveFocus());
      await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
    });
  },
};

/** A one-shot command closes the flyout as soon as it runs (METRO.md §5). */
export const Confirmation: Story = {
  args: {
    children: (close) => (
      <>
        <Text>The 24 photos stay in your collection.</Text>
        <Button
          variant="accent"
          style={{ marginBlockStart: "1.25rem" }}
          onClick={() => {
            onDelete();
            close();
          }}
        >
          Delete
        </Button>
      </>
    ),
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    await userEvent.click(trigger);
    const confirm = await canvas.findByRole("button", { name: "Delete" });
    await waitFor(() => expect(confirm).toHaveFocus());
    await userEvent.click(confirm);
    await expect(onDelete).toHaveBeenCalledOnce();
    await waitFor(() => expect(canvas.getByRole("dialog", { hidden: true })).not.toBeVisible());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Clicks the page with real (trusted) input, which native light dismiss requires. Unavailable outside the test runner. */
async function clickPage(element: Element): Promise<boolean> {
  try {
    const { userEvent: trusted } = await import("vitest/browser");
    await trusted.click(element, { position: { x: 4, y: 4 } });
    return true;
  } catch {
    return false;
  }
}

/** Tapping outside closes the flyout (light dismiss). */
export const LightDismiss: Story = {
  args: { placement: "bottom" },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Delete album" }));
    const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
    await waitFor(() => expect(flyout).toBeVisible());
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    await waitFor(() =>
      expect(flyout.getBoundingClientRect().top).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().bottom),
    );
    if (await clickPage(canvasElement)) await waitFor(() => expect(flyout).not.toBeVisible());
  },
};

/** Opens beside the trigger at the end edge; it mirrors in right-to-left layouts. */
export const End: Story = { args: { placement: "end" } };

/** Centered in the window. */
export const Full: Story = {
  args: { placement: "full", defaultOpen: true },
  play: async ({ canvas }) => {
    const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
    expect(flyout.getAnimations()).toHaveLength(0);
    await expect(flyout).toBeVisible();
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole("dialog", { name: "Delete this album?" })).toBeVisible());
  },
};
