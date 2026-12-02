import { Button, Text, TextField } from "@nmnmcc/metro-controls";
import { MetroProvider } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, type ReactElement, useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor } from "storybook/test";

import { Flyout } from "./flyout.js";
import type { FlyoutProps } from "./flyout.js";

const meta = {
  title: "Overlays/Flyout",
  component: Flyout,
  args: {
    title: "Delete this album?",
    placement: "top",
    onOpenChange: fn(),
    trigger: ((props) => <Button {...props}>Delete album</Button>) as ComponentProps<typeof Flyout>["trigger"],
    children: <Text>The 24 photos stay in your collection.</Text>,
  },
  argTypes: { placement: { control: "inline-radio", options: ["top", "bottom", "start", "end", "full"] } },
  parameters: { layout: "fullscreen", controls: { exclude: ["trigger", "children"] } },
  decorators: [
    (Story) => (
      <div style={{ display: "grid", placeItems: "center", minBlockSize: "min(24rem, 65dvh)" }}>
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
    await step("Mount leaves the flyout closed and idle", () => {
      const flyout = canvas.getByRole("dialog", { hidden: true });
      expect(flyout).not.toBeVisible();
      expect(flyout.getAnimations()).toHaveLength(0);
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });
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

/** Escape closes the flyout even before the browser dispatches its queued toggle notification. */
export const InterruptedOpening: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    const flyout = canvas.getByRole("dialog", { hidden: true });
    const toggled = fn();
    flyout.addEventListener("toggle", toggled, { once: true });

    trigger.focus();
    trigger.click();
    expect(flyout.matches(":popover-open")).toBe(true);
    expect(toggled).not.toHaveBeenCalled();
    fireEvent.keyDown(flyout, { key: "Escape" });
    expect(flyout.matches(":popover-open")).toBe(false);

    await waitFor(() => expect(flyout).not.toBeVisible());
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  },
};

/** An immediate reopening wins over an Escape that starts an exit. */
export const InterruptedClosing: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    await userEvent.click(trigger);
    const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));

    const toggled = fn();
    flyout.addEventListener("toggle", toggled, { once: true });
    fireEvent.keyDown(flyout, { key: "Escape" });
    trigger.click();
    await waitFor(() => expect(toggled).toHaveBeenCalled());
    expect(flyout.matches(":popover-open")).toBe(true);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(flyout).toHaveFocus();
  },
};

/** Closing returns focus to the invoker even when the pointer left focus on another control. */
export const PointerFocus: Story = {
  render: (args) => (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <TextField label="Filter albums" />
      <Flyout {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const filter = canvas.getByRole("textbox", { name: "Filter albums" });
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    filter.focus();
    // Native button activation can leave focus on the previously focused field, as pointer input does in WebKit.
    trigger.click();
    const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
    await waitFor(() => expect(flyout).toHaveFocus());
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(flyout).not.toBeVisible());
    expect(trigger).toHaveFocus();
  },
};

/** A controlled flyout requests changes and waits for its owner to update its open state. */
export const Controlled: Story = {
  args: { open: false },
  play: async ({ args, canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    const flyout = canvas.getByRole("dialog", { hidden: true });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(args.onOpenChange).toHaveBeenCalledOnce());
    expect(args.onOpenChange).toHaveBeenLastCalledWith(true);
    expect(flyout.matches(":popover-open")).toBe(false);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  },
};

/** A one-shot command closes the flyout as soon as it runs. */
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

/** Moving focus into the flyout skips unavailable controls. */
export const FirstAvailableAction: Story = {
  args: {
    children: (
      <>
        <div hidden>
          <Button>Hidden action</Button>
        </div>
        <fieldset disabled>
          <Button>Disabled action</Button>
        </fieldset>
        <Button>Keep album</Button>
      </>
    ),
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const action = await canvas.findByRole("button", { name: "Keep album" });
    await waitFor(() => expect(action).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Clicks the page with real (trusted) input, which native light dismiss requires. Unavailable outside the test runner. */
async function clickPage(element: Element): Promise<boolean> {
  const browser = await import("vitest/browser").catch(() => null);
  if (!browser) return false;
  await browser.userEvent.click(element, { position: { x: 4, y: 4 } });
  return true;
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

/** Native light dismiss requests a change when the owner controls the state. */
export const ControlledDismiss: Story = {
  args: { open: true },
  play: async ({ args, canvas, canvasElement }) => {
    const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    if (await clickPage(canvasElement)) {
      await waitFor(() => expect(args.onOpenChange).toHaveBeenCalledOnce());
      expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
      await waitFor(() => expect(flyout.matches(":popover-open")).toBe(true));
      expect(trigger).toHaveAttribute("aria-expanded", "true");
    }
  },
};

/** Opens beside the trigger at the end edge; it mirrors in right-to-left layouts. */
export const End: Story = { args: { placement: "end" } };

/** The logical end edge is left of the anchor in right-to-left layouts. */
export const RightToLeft: Story = {
  args: { placement: "end" },
  globals: { locale: "ar" },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    trigger.focus();
    await userEvent.keyboard(" ");
    const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
    await waitFor(() => {
      expect(flyout).toHaveFocus();
      expect(flyout.getBoundingClientRect().right).toBeLessThanOrEqual(trigger.getBoundingClientRect().left);
    });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(flyout).not.toBeVisible());
    expect(trigger).toHaveFocus();
  },
};

/** Keeps long content anchored and follows keyboard focus to a field beyond the visible area. */
export const Scrollable: Story = {
  args: {
    title: "Album details",
    trigger: (props) => <Button {...props}>Show details</Button>,
    children: (close) => (
      <>
        <div style={{ minBlockSize: "90dvh", display: "grid", alignContent: "start", gap: "1.25rem" }}>
          <TextField label="Album name" />
          <Text>All 24 photos remain in your collection.</Text>
        </div>
        <div style={{ display: "grid", gap: "1.25rem" }}>
          <TextField label="Album description" />
          <Button onClick={close}>Done</Button>
        </div>
      </>
    ),
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show details" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const flyout = await canvas.findByRole("dialog", { name: "Album details" });
    await waitFor(() => {
      const panel = flyout.getBoundingClientRect();
      const anchor = trigger.getBoundingClientRect();
      expect(panel.bottom <= anchor.top || panel.top >= anchor.bottom).toBe(true);
      expect(panel.top).toBeGreaterThanOrEqual(0);
      expect(panel.bottom).toBeLessThanOrEqual(window.innerHeight);
      expect(flyout.scrollHeight).toBeGreaterThan(flyout.clientHeight);
      expect(canvas.getByRole("textbox", { name: "Album name" })).toHaveFocus();
    });
    const description = canvas.getByRole("textbox", { name: "Album description" });
    expect(description.getBoundingClientRect().top).toBeGreaterThan(flyout.getBoundingClientRect().bottom);
    const browser = await import("vitest/browser").catch(() => null);
    await (browser?.userEvent ?? userEvent).tab();
    await waitFor(() => {
      expect(description).toHaveFocus();
      expect(description.getBoundingClientRect().bottom).toBeLessThanOrEqual(flyout.getBoundingClientRect().bottom);
    });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(flyout).not.toBeVisible());
    expect(trigger).toHaveFocus();
  },
};

/** Centered in the window. */
export const Full: Story = {
  args: { placement: "full", defaultOpen: true },
  play: async ({ canvas }) => {
    const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
    expect(flyout.getAnimations()).toHaveLength(0);
    await expect(flyout).toBeVisible();
    await waitFor(() => expect(flyout).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(flyout).not.toBeVisible());
    expect(canvas.getByRole("button", { name: "Delete album" })).toHaveFocus();
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole("dialog", { name: "Delete this album?" })).toBeVisible());
  },
};

/** Resolves a theme token in the palette and platform of `scope`, as a computed color. */
function tokenColor(scope: Element, token: string): string {
  const probe = scope.ownerDocument.createElement("span");
  probe.style.backgroundColor = `var(${token})`;
  scope.append(probe);
  const color = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return color;
}

function ThemeExample({ args, platform }: { args: FlyoutProps; platform: "desktop" | "phone" }): ReactElement {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  return (
    <MetroProvider theme={theme} platform={platform} style={{ minBlockSize: 0 }}>
      <Flyout {...args}>
        <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
          <Button onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}>Switch theme</Button>
          <TextField label="Album name" />
        </div>
      </Flyout>
    </MetroProvider>
  );
}

/** Portaled surfaces and their fields repaint while open and keep the current draft. */
export const ThemeSwitch: Story = {
  render: (args, { parameters }) => (
    <ThemeExample args={args} platform={parameters["platform"] === "phone" ? "phone" : "desktop"} />
  ),
  play: async ({ canvas, userEvent: user }) => {
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    await user.click(trigger);
    const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
    const input = canvas.getByRole("textbox", { name: "Album name" });
    const frame = input.closest(".metro-text-field-frame");
    if (!frame) throw new Error("Expected the input frame.");

    const forcedColors = matchMedia("(forced-colors: active)").matches;
    await expect(getComputedStyle(flyout).colorScheme).toBe("dark");
    if (!forcedColors) {
      await expect(getComputedStyle(flyout).backgroundColor).toBe("rgb(40, 40, 40)");
      await expect(getComputedStyle(frame).backgroundColor).toBe(tokenColor(frame, "--metro-input"));
    }
    await user.type(input, "At the coast");
    if (!forcedColors)
      await expect(getComputedStyle(frame).backgroundColor).toBe(tokenColor(frame, "--metro-input-focus"));

    await user.click(canvas.getByRole("button", { name: "Switch theme" }));
    await expect(getComputedStyle(flyout).colorScheme).toBe("light");
    if (!forcedColors) {
      await expect(getComputedStyle(flyout).backgroundColor).toBe("rgb(255, 255, 255)");
      await expect(getComputedStyle(frame).backgroundColor).toBe(tokenColor(frame, "--metro-input-focus"));
    }
    await expect(input).toHaveValue("At the coast");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

export const PhoneThemeSwitch: Story = { ...ThemeSwitch, parameters: { platform: "phone" } };

/** A trigger element instead of a render function: the flyout clones it with the trigger props. */
export const TriggerElement: Story = {
  args: { trigger: <Button className="story-trigger">Delete album</Button> },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Delete album" });
    await expect(trigger).toHaveClass("story-trigger");
    await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    await userEvent.click(trigger);
    const flyout = await canvas.findByRole("dialog", { name: "Delete this album?" });
    await waitFor(() => expect(flyout).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

function AnchoredFlyout(props: Omit<FlyoutProps, "anchor" | "trigger" | "open" | "onOpenChange">): ReactElement {
  const [cell, setCell] = useState<HTMLElement | null>(null);
  return (
    <>
      <div style={{ display: "flex", gap: 10 }}>
        {["Monday", "Tuesday", "Wednesday"].map((day) => (
          <Button key={day} onClick={(event) => setCell(event.currentTarget)}>
            {day}
          </Button>
        ))}
      </div>
      <Flyout
        {...props}
        anchor={cell}
        open={cell !== null}
        onOpenChange={(open) => {
          if (!open) setCell(null);
        }}
      />
    </>
  );
}

/** `anchor` places the flyout against any element, here the day the user picked, without a trigger. */
export const Anchor: Story = {
  args: { title: "New event", placement: "bottom", children: <TextField label="Title" /> },
  render: ({ trigger: _trigger, open: _open, onOpenChange: _change, ...args }) => <AnchoredFlyout {...args} />,
  play: async ({ canvas }) => {
    const day = canvas.getByRole("button", { name: "Tuesday" });
    await userEvent.click(day);
    const flyout = await canvas.findByRole("dialog", { name: "New event" });
    await waitFor(() => expect(flyout).toBeVisible());
    const cell = day.getBoundingClientRect();
    await waitFor(() => expect(flyout.getBoundingClientRect().top).toBeGreaterThanOrEqual(cell.bottom - 1));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(flyout).not.toBeVisible());
    await waitFor(() => expect(day).toHaveFocus());
  },
};

/** Removing one flyout preserves the anchor used by a second flyout. */
export const SharedAnchor: Story = {
  render: function SharedAnchorFlyouts(args) {
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
    const [showFirst, setShowFirst] = useState(true);
    const [showSecond, setShowSecond] = useState(true);
    return (
      <div className="sb-metro-stack">
        <Button ref={setAnchor} style={{ anchorName: "--shared-anchor" }}>
          Shared anchor
        </Button>
        <Button onClick={() => setShowFirst(false)}>Remove first flyout</Button>
        <Button onClick={() => setShowSecond(false)}>Remove second flyout</Button>
        {showFirst && <Flyout {...args} anchor={anchor} title="First flyout" trigger={<Button>Open first</Button>} />}
        {showSecond && (
          <Flyout {...args} anchor={anchor} title="Second flyout" trigger={<Button>Open second</Button>} />
        )}
      </div>
    );
  },
  play: async ({ canvas }) => {
    const anchor = canvas.getByRole("button", { name: "Shared anchor" });
    const names = (): string[] =>
      getComputedStyle(anchor)
        .getPropertyValue("anchor-name")
        .split(/\s*,\s*/u);
    await waitFor(() => expect(names()).toHaveLength(3));
    await userEvent.click(canvas.getByRole("button", { name: "Remove first flyout" }));
    await waitFor(() => expect(names()).toHaveLength(2));
    await userEvent.click(canvas.getByRole("button", { name: "Open second" }));
    const flyout = await canvas.findByRole("dialog", { name: "Second flyout" });
    expect(names()).toContain(getComputedStyle(flyout).getPropertyValue("position-anchor"));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(canvas.getByRole("button", { name: "Remove second flyout" }));
    await waitFor(() => expect(names()).toEqual(["--shared-anchor"]));
  },
};
