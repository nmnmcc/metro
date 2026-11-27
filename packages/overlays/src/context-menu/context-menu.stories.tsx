import { Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fireEvent, fn, userEvent, waitFor } from "storybook/test";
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
    await expect(canvas.getByRole("menu", { hidden: true })).not.toBeVisible();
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
    fireEvent.pointerDown(owner, at);
    const menu = await canvas.findByRole("menu", { name: "Photo actions" }, { timeout: 2500 });
    await waitFor(() => expect(menu).toBeVisible(), { timeout: 2500 });
    fireEvent.pointerUp(owner, at);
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
  },
};
