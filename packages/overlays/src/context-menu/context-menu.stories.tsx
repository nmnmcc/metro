import { Button, Text, TextField } from "@nmnmcc/metro-controls";
import { MetroProvider } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fireEvent, fn, spyOn, userEvent, waitFor } from "storybook/test";

import { Flyout } from "../flyout/flyout.js";
import { MenuItem, MenuSeparator } from "../menu/menu-item.js";
import { ContextMenu } from "./context-menu.js";
import type { ContextMenuAnchor } from "./context-menu.js";

const onOpenPhoto = fn();
const onDetails = fn();

const items = (
  <>
    <MenuItem onClick={onOpenPhoto}>Open</MenuItem>
    <MenuItem onClick={onDetails}>Details</MenuItem>
    <MenuSeparator />
    <MenuItem>Delete</MenuItem>
  </>
);

const tile = { display: "block", padding: "1.25rem", border: "2px solid currentColor", inlineSize: "16rem" } as const;

const meta = {
  title: "Overlays/ContextMenu",
  component: ContextMenu,
  args: {
    label: "Photo actions",
    items,
    onOpenChange: fn(),
    children: (
      <Text tabIndex={0} style={tile}>
        Coast at dawn
      </Text>
    ),
  },
  parameters: { controls: { exclude: ["items", "children", "anchor"] } },
  decorators: [
    (Story) => (
      <div style={{ display: "grid", placeItems: "center", minBlockSize: "40rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ContextMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Right-click opens the menu just above the pointer; picking a command runs it and closes the menu. */
export const RightClick: Story = {
  play: async ({ canvas }) => {
    const owner = canvas.getByText("Coast at dawn");
    const box = owner.getBoundingClientRect();
    const point = { clientX: box.left + 40, clientY: box.top + 30 };
    await userEvent.pointer({ keys: "[MouseRight]", target: owner, coords: point });
    const menu = await canvas.findByRole("menu", { name: "Photo actions" });
    await waitFor(() => expect(menu).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Open" })).toHaveFocus());
    await waitFor(() => {
      const placed = menu.getBoundingClientRect();
      expect(placed.bottom).toBeCloseTo(point.clientY - 4, 0);
      expect(placed.left + placed.width / 2).toBeCloseTo(point.clientX, 0);
    });
    await userEvent.click(canvas.getByRole("menuitem", { name: "Details" }));
    await expect(onDetails).toHaveBeenCalledOnce();
    await waitFor(() => expect(menu).not.toBeVisible());
  },
};

/** Shift+F10 and the Menu key open the menu above the focused owner; Esc closes it and focus returns. */
export const Keyboard: Story = {
  play: async ({ canvas }) => {
    const owner = canvas.getByText("Coast at dawn");
    owner.focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    const menu = await canvas.findByRole("menu", { name: "Photo actions" });
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Open" })).toHaveFocus());
    await waitFor(() =>
      expect(menu.getBoundingClientRect().bottom).toBeLessThanOrEqual(owner.getBoundingClientRect().top),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menu).not.toBeVisible());
    await waitFor(() => expect(owner).toHaveFocus());
    await userEvent.keyboard("{ContextMenu}");
    await waitFor(() => expect(menu).toBeVisible());
    await userEvent.keyboard("{ArrowUp}{Enter}");
    await waitFor(() => expect(menu).not.toBeVisible());
  },
};

export const TabLeavesMenu: Story = {
  render: () => (
    <MetroProvider platform="phone" style={{ inlineSize: "min(100%, 400px)", blockSize: 440 }}>
      <TextField aria-label="Previous photo" />
      <ContextMenu label="Photo actions" items={items}>
        <button type="button">Coast at dawn</button>
      </ContextMenu>
      <TextField aria-label="Next photo" />
    </MetroProvider>
  ),
  play: async ({ canvas }) => {
    const browser = await import("vitest/browser").catch(() => null);
    if (!browser) return;
    const owner = canvas.getByRole("button", { name: "Coast at dawn" });
    owner.focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    const menu = await canvas.findByRole("menu", { name: "Photo actions" });
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Open" })).toHaveFocus());
    await browser.userEvent.keyboard("{Tab}");
    await waitFor(() => expect(menu).not.toBeVisible());
    await expect(canvas.getByRole("textbox", { name: "Next photo" })).toHaveFocus();
    owner.focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Open" })).toHaveFocus());
    await browser.userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await waitFor(() => expect(menu).not.toBeVisible());
    await expect(canvas.getByRole("textbox", { name: "Previous photo" })).toHaveFocus();
  },
};

/** A new right-click on the same object moves the commands to the latest point. */
export const Reposition: Story = {
  play: async ({ canvas }) => {
    const owner = canvas.getByText("Coast at dawn");
    const box = owner.getBoundingClientRect();
    const firstPoint = { clientX: box.left + 40, clientY: box.top + 30 };
    await userEvent.pointer({ keys: "[MouseRight]", target: owner, coords: firstPoint });
    const menu = await canvas.findByRole("menu", { name: "Photo actions" });
    const first = canvas.getByRole("menuitem", { name: "Open" });
    await expect(first).toHaveFocus();
    const nextPoint = { clientX: box.right - 40, clientY: box.bottom - 10 };
    const pointer = { pointerType: "mouse", pointerId: 1, button: 2, buttons: 2, ...nextPoint };
    owner.focus();
    fireEvent.pointerDown(owner, pointer);
    fireEvent.contextMenu(owner, pointer);
    // WebKit dismisses the previous auto popover as the secondary pointer is released.
    menu.hidePopover();
    fireEvent.pointerUp(owner, { ...pointer, buttons: 0 });
    await waitFor(() => expect(menu).toBeVisible());
    await waitFor(() => expect(first).toHaveFocus());
    await waitFor(() => {
      const placed = menu.getBoundingClientRect();
      expect(placed.bottom).toBeCloseTo(nextPoint.clientY - 4, 0);
      expect(placed.left + placed.width / 2).toBeCloseTo(nextPoint.clientX, 0);
    });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menu).not.toBeVisible());
    await waitFor(() => expect(owner).toHaveFocus());
  },
};

/** Opening local actions inside a flyout keeps the parent and its focus history intact. */
export const NestedInFlyout: Story = {
  render: () => (
    <Flyout title="Photo information" trigger={(props) => <button {...props}>Show photo information</button>}>
      <ContextMenu label="Photo actions" items={items}>
        <button type="button">Photo filename</button>
      </ContextMenu>
    </Flyout>
  ),
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show photo information" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const flyout = await canvas.findByRole("dialog", { name: "Photo information" });
    const owner = canvas.getByRole("button", { name: "Photo filename" });
    await waitFor(() => expect(owner).toHaveFocus());
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    const menu = await canvas.findByRole("menu", { name: "Photo actions" });
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Open" })).toHaveFocus());
    await expect(flyout.matches(":popover-open")).toBe(true);
    await waitFor(() => expect(flyout).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menu).not.toBeVisible());
    await waitFor(() => expect(owner).toHaveFocus());
    await expect(flyout.matches(":popover-open")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(flyout).not.toBeVisible());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Press and hold with a finger opens the menu at the finger. */
export const PressAndHold: Story = {
  play: async ({ canvas }) => {
    const owner = canvas.getByText("Coast at dawn");
    const box = owner.getBoundingClientRect();
    const at = { pointerType: "touch", isPrimary: true, pointerId: 3, clientX: box.left + 60, clientY: box.top + 20 };
    fireEvent.pointerDown(owner, at);
    const menu = await canvas.findByRole("menu", { name: "Photo actions" });
    await waitFor(() => expect(menu).toBeVisible(), { timeout: 2000 });
    fireEvent.pointerUp(owner, at);
    await waitFor(() => expect(menu.getBoundingClientRect().bottom).toBeCloseTo(at.clientY - 4, 0));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menu).not.toBeVisible());
  },
};

/** Text fields keep the browser's own clipboard menu. */
export const NativeTextMenu: Story = {
  args: {
    children: (
      <label style={{ display: "grid", gap: "0.3125rem" }}>
        Caption
        <input defaultValue="Coast at dawn" />
      </label>
    ),
  },
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Caption" });
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
    field.dispatchEvent(event);
    await expect(event.defaultPrevented).toBe(false);
    const menu = canvas.getByRole("menu", { hidden: true });
    const opened = fn();
    menu.addEventListener("beforetoggle", opened);
    field.focus();
    const at = { pointerType: "touch", isPrimary: true, pointerId: 3 };
    fireEvent.pointerDown(field, at);
    await new Promise((resolve) => {
      setTimeout(resolve, 550);
    });
    fireEvent.pointerUp(field, at);
    await expect(opened).not.toHaveBeenCalled();
    await expect(menu).not.toBeVisible();
    await expect(field).toHaveFocus();
  },
};

function SelectionDemo(): ReactElement {
  const [anchor, setAnchor] = useState<ContextMenuAnchor | undefined>();
  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setAnchor({ x: box.x, y: box.y, width: box.width, height: box.height });
        }}
      >
        Show commands for this selection
      </button>
      <ContextMenu
        label="Selection"
        items={items}
        anchor={anchor}
        placement="below"
        open={anchor !== undefined}
        onOpenChange={(open) => !open && setAnchor(undefined)}
      />
    </>
  );
}

/** The app opens the menu below a selection rectangle. */
export const Selection: Story = {
  render: () => <SelectionDemo />,
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Show commands for this selection" });
    await userEvent.click(button);
    const menu = await canvas.findByRole("menu", { name: "Selection" });
    await waitFor(() => expect(menu).toBeVisible());
    await waitFor(() =>
      expect(menu.getBoundingClientRect().top).toBeCloseTo(button.getBoundingClientRect().bottom + 4, 0),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menu).not.toBeVisible());
  },
};

/**
 * Phone: press and hold for one second. The page zooms out to 94% and fades toward the canvas, the photo stays lifted
 * at full size, and a full-width menu unfolds below it. Tapping outside closes it.
 */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement }) => {
    const owner = canvas.getByText("Coast at dawn");
    const box = owner.getBoundingClientRect();
    const at = { pointerType: "touch", isPrimary: true, pointerId: 5, clientX: box.left + 30, clientY: box.top + 20 };
    const menu = canvas.getByRole("menu", { hidden: true });
    const ownerHasCapture = spyOn(owner, "hasPointerCapture").mockImplementation((id) => id === at.pointerId);
    const capture = spyOn(menu, "setPointerCapture").mockImplementation(() => {
      // Synthetic pointers cannot take native capture.
    });
    try {
      fireEvent.pointerDown(owner, at);
      const other = { ...at, isPrimary: false, pointerId: 6 };
      fireEvent.pointerDown(owner, other);
      fireEvent.pointerUp(owner, other);
      await waitFor(() => expect(menu).toBeVisible(), { timeout: 2500 });
      await waitFor(() => expect(capture).toHaveBeenCalledWith(at.pointerId));
      fireEvent.pointerUp(menu, at);
      fireEvent.click(canvas.getByRole("menuitem", { name: "Open" }), { detail: 1 });
      await expect(onOpenPhoto).not.toHaveBeenCalled();
    } finally {
      ownerHasCapture.mockRestore();
      capture.mockRestore();
    }
    const screen = canvasElement.querySelector(".metro-provider")?.getBoundingClientRect();
    await waitFor(() => expect(menu.getAnimations().length).toBe(0));
    const placed = menu.getBoundingClientRect();
    await expect(placed.width).toBeCloseTo(screen?.width ?? 0, 0);
    await expect(placed.top).toBeCloseTo(box.bottom, 0);
    const shade = canvasElement.querySelector<HTMLElement>(".metro-context-menu-shade");
    await waitFor(() => expect(Number(getComputedStyle(shade ?? owner).opacity)).toBeCloseTo(0.3, 2));
    const lifted = canvasElement.querySelector(".metro-context-menu-lifted");
    await expect(lifted?.getBoundingClientRect().width).toBeCloseTo(box.width, 0);
    await expect(owner.closest(".metro-context-menu-owner")).toHaveStyle({ visibility: "hidden" });
    await userEvent.click(canvas.getByRole("menuitem", { name: "Open" }));
    await expect(onOpenPhoto).toHaveBeenCalled();
    await waitFor(() => expect(menu).not.toBeVisible());
    await waitFor(() => expect(canvasElement.querySelector(".metro-context-menu-shade")).toBeNull());
    await expect(owner.closest(".metro-context-menu-owner")).not.toHaveStyle({ visibility: "hidden" });
    await waitFor(() => expect(owner).toHaveFocus());
  },
};

/** Closing during entry and reopening reuses the phone backdrop and keeps the menu's focus. */
export const PhoneInterrupted: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement }) => {
    const owner = canvas.getByText("Coast at dawn");
    const menu = canvas.getByRole("menu", { hidden: true });
    const shade = (): NodeListOf<Element> => canvasElement.querySelectorAll(".metro-context-menu-shade");
    await expect(menu).not.toBeVisible();
    await expect(menu.getAnimations({ subtree: true })).toHaveLength(0);
    await expect(shade()).toHaveLength(0);

    owner.focus();
    fireEvent.keyDown(owner, { key: "F10", shiftKey: true });
    await waitFor(() => expect(menu.matches(":popover-open")).toBe(true));
    await waitFor(() => expect(shade()).toHaveLength(1));
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Open" })).toHaveFocus());
    fireEvent.keyDown(menu, { key: "Escape" });
    await waitFor(() => expect(owner).toHaveFocus());
    fireEvent.keyDown(owner, { key: "F10", shiftKey: true });

    await waitFor(() => expect(menu).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Open" })).toHaveFocus());
    await waitFor(() => {
      expect(shade()).toHaveLength(1);
      expect(Number(getComputedStyle(shade().item(0)).opacity)).toBeCloseTo(0.3, 2);
    });
    fireEvent.keyDown(menu, { key: "Escape" });
    await waitFor(() => expect(shade()).toHaveLength(0));
    await expect(owner).toHaveFocus();
  },
};

export const PhoneReducedMotionDuringOpen: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas, canvasElement }) => {
    const query = "(prefers-reduced-motion: reduce)";
    const matchMedia = window.matchMedia.bind(window);
    const preference = matchMedia(query);
    if (preference.matches) return;
    const mock = spyOn(window, "matchMedia").mockImplementation((media) =>
      media === query ? preference : matchMedia(media),
    );
    try {
      const owner = canvas.getByText("Coast at dawn");
      const provider = owner.closest(".metro-provider");
      const layer = Array.from(provider?.children ?? []).find((child) => child.contains(owner));
      if (!layer) throw new Error("Expected the page layer behind the menu.");
      owner.focus();
      fireEvent.keyDown(owner, { key: "F10", shiftKey: true });
      const menu = await canvas.findByRole("menu");
      await waitFor(() => expect(layer.getAnimations()).toHaveLength(1));
      const zoom = layer.getAnimations().at(0);
      if (!zoom) throw new Error("Expected an active page zoom.");
      zoom.pause();
      zoom.currentTime = 210;
      expect(Number(getComputedStyle(layer).scale)).toBeLessThan(1);

      Object.defineProperty(preference, "matches", { configurable: true, value: true });
      preference.dispatchEvent(new MediaQueryListEvent("change", { media: query, matches: true }));
      await waitFor(() => expect(getComputedStyle(layer).scale).toBe("none"));
      expect(menu).toBeVisible();
      expect(canvasElement.querySelectorAll(".metro-context-menu-shade")).toHaveLength(1);

      fireEvent.keyDown(menu, { key: "Escape" });
      await waitFor(() => expect(canvasElement.querySelector(".metro-context-menu-shade")).toBeNull());
      expect(owner).toHaveFocus();
    } finally {
      mock.mockRestore();
    }
  },
};

export const PhoneToDesktopWhileOpen: Story = {
  render: function Render(args) {
    const [phone, setPhone] = useState(true);
    return (
      <MetroProvider
        platform={phone ? "phone" : "desktop"}
        style={{ inlineSize: "min(100%, 400px)", minBlockSize: 360 }}
      >
        <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
          <Button onClick={() => setPhone(false)}>Use desktop layout</Button>
          <ContextMenu {...args} defaultOpen />
        </div>
      </MetroProvider>
    );
  },
  play: async ({ canvas, canvasElement }) => {
    const owner = canvasElement.querySelector(".metro-context-menu-owner:not(.metro-context-menu-lifted)");
    await waitFor(() => expect(owner).toHaveStyle({ visibility: "hidden" }));
    expect(canvasElement.querySelector(".metro-context-menu-shade")).toBeInTheDocument();
    fireEvent.click(canvas.getByRole("button", { name: "Use desktop layout" }));
    const menu = await canvas.findByRole("menu");
    expect(menu).toHaveAttribute("data-platform", "desktop");
    expect(owner).not.toHaveStyle({ visibility: "hidden" });
    expect(canvasElement.querySelector(".metro-context-menu-shade")).toBeNull();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menu).not.toBeVisible());
  },
};

/** Every command stays reachable when the phone menu is taller than its window. */
export const CompactPhone: Story = {
  render: () => (
    <MetroProvider platform="phone" dir="rtl" style={{ inlineSize: 320, blockSize: 160, minBlockSize: 0 }}>
      <ContextMenu
        label="Photo actions"
        items={
          <>
            <MenuItem>Open</MenuItem>
            <MenuItem>Save</MenuItem>
            <MenuItem>Share</MenuItem>
            <MenuItem>Details</MenuItem>
            <MenuItem>Delete</MenuItem>
          </>
        }
      >
        <button type="button">Coast at dawn</button>
      </ContextMenu>
    </MetroProvider>
  ),
  play: async ({ canvas }) => {
    const owner = canvas.getByRole("button", { name: "Coast at dawn" });
    const viewport = owner.closest<HTMLElement>(".metro-provider");
    if (!viewport) throw new Error("The phone viewport is missing.");
    const windowBounds = viewport.getBoundingClientRect();
    owner.focus();
    await userEvent.keyboard("{Shift>}{F10}{/Shift}");
    const menu = await canvas.findByRole("menu", { name: "Photo actions" });
    await waitFor(() => expect(menu).toHaveAttribute("data-reversed"));
    await waitFor(() => expect(menu.getAnimations({ subtree: true })).toHaveLength(0));
    await expect(menu.getBoundingClientRect().top).toBeGreaterThanOrEqual(windowBounds.top - 1);
    await expect(menu.getBoundingClientRect().bottom).toBeLessThanOrEqual(windowBounds.bottom + 1);
    await expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
    await userEvent.keyboard("{End}");
    const last = canvas.getByRole("menuitem", { name: "Delete" });
    await expect(last).toHaveFocus();
    await expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(menu.getBoundingClientRect().bottom + 1);
    Object.assign(viewport.style, { inlineSize: "280px", blockSize: "140px" });
    await waitFor(() => expect(menu.getBoundingClientRect().width).toBeCloseTo(280, 0));
    await expect(menu.getAnimations({ subtree: true })).toHaveLength(0);
    await expect(last).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(owner).toHaveFocus());
  },
};
