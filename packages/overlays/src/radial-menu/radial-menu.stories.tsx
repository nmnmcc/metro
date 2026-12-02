import { Icon, MetroProvider } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import type { RadialMenuItemData } from "./geometry.js";
import { RadialMenuItem, RadialMenuSpacer } from "./radial-menu-item.js";
import { RadialMenu } from "./radial-menu.js";
import type { RadialMenuProps } from "./radial-menu.js";

const onBold = fn();
const onSize = fn();
const onUndo = fn();

const sizes: RadialMenuItemData[] = [11, 14, 18, 24, 28, 36, 48, 72].map((size) => ({
  id: String(size),
  label: `${size} point`,
  text: String(size),
  checked: size === 14,
  onSelect: () => void onSize(size),
}));

const items: (RadialMenuItemData | null)[] = [
  { id: "bold", label: "Bold", icon: <Icon name="bold" />, checked: false, onSelect: () => void onBold() },
  { id: "italic", label: "Italic", icon: <Icon name="italic" />, checked: false, onSelect: () => {} },
  { id: "size", label: "Font size", icon: <Icon name="font" />, dial: true, items: sizes },
  null,
  { id: "list", label: "Bulleted list", icon: <Icon name="bulleted-list" />, onSelect: () => {} },
  { id: "undo", label: "Undo", icon: <Icon name="undo" />, onSelect: () => void onUndo() },
  { id: "copy", label: "Copy", icon: <Icon name="copy" />, disabled: true, onSelect: () => {} },
  { id: "paste", label: "Paste", icon: <Icon name="paste" />, onSelect: () => {} },
];

function Demo(props: Partial<RadialMenuProps>): ReactElement {
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  return (
    <div style={{ display: "grid", gap: 20, padding: 20, minBlockSize: 420 }}>
      <textarea aria-label="Note" defaultValue="Select text, then format it." rows={3} />
      <RadialMenu
        label="Text formatting"
        icon={<Icon name="edit" />}
        items={items}
        anchor={{ x: 220, y: 260 }}
        {...props}
        open={open}
        onOpenChange={setOpen}
      />
    </div>
  );
}

const meta = {
  title: "Overlays/RadialMenu",
  component: Demo,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The keyboard opens the ring, moves around it, runs a command, and returns focus to the note. */
export const Keyboard: Story = {
  play: async ({ canvas }) => {
    const note = canvas.getByRole("textbox", { name: "Note" });
    const center = canvas.getByRole("button", { name: "Text formatting" });
    note.focus();
    center.focus();
    await userEvent.keyboard("{Enter}");
    const bold = await canvas.findByRole("menuitemcheckbox", { name: "Bold" });
    await waitFor(() => expect(bold).toHaveFocus());
    await waitFor(() => expect(canvas.getByRole("menu", { name: "Text formatting" })).toBeVisible());
    await expect(center).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{ArrowLeft}");
    await expect(canvas.getByRole("menuitem", { name: "Paste" })).toHaveFocus();
    await userEvent.keyboard("{Home}{Enter}");
    await expect(onBold).toHaveBeenCalledOnce();
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
    await waitFor(() => expect(center).toHaveFocus());
  },
};

/** A dial ring picks one value and previews it in the center. Esc steps back to the main ring, then closes. */
export const DialRing: Story = {
  play: async ({ canvas }) => {
    canvas.getByRole("button", { name: "Text formatting" }).focus();
    await userEvent.keyboard("{Enter}");
    const size = await canvas.findByRole("menuitem", { name: "Font size" });
    size.focus();
    await userEvent.keyboard("{Enter}");
    await canvas.findByRole("menu", { name: "Font size" });
    await waitFor(() => expect(canvas.getByRole("menuitemradio", { name: "11 point" })).toHaveFocus());
    await expect(canvas.getByRole("menuitemradio", { name: "14 point" })).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard("{ArrowRight}");
    await expect(canvas.getByRole("button", { name: "Back to Text formatting" })).toHaveTextContent("14");
    await userEvent.keyboard("{Escape}");
    await canvas.findByRole("menu", { name: "Text formatting" });
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Font size" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
  },
};

/** Measures the middle of `element` once the ring has settled. */
async function pointOf(element: HTMLElement): Promise<{ clientX: number; clientY: number }> {
  const menu = element.closest(".metro-radial-menu");
  await waitFor(() => expect(menu?.getAnimations({ subtree: true }) ?? []).toHaveLength(0));
  const box = element.getBoundingClientRect();
  return { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
}

/** Presses and releases the pointer at the middle of `element`. */
async function tap(element: HTMLElement): Promise<void> {
  const coords = await pointOf(element);
  await userEvent.pointer([
    { keys: "[MouseLeft>]", target: element, coords },
    { keys: "[/MouseLeft]", target: element, coords },
  ]);
}

/** Tap a wedge to run it; a press outside the ring closes it. Disabled wedges and canceled drags do nothing. */
export const Pointer: Story = {
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    const copy = await canvas.findByRole("menuitem", { name: "Copy" });
    await expect(copy).toHaveAttribute("aria-disabled", "true");
    await tap(copy);
    await expect(canvas.getByRole("menu")).toBeInTheDocument();
    const undo = canvas.getByRole("menuitem", { name: "Undo" });
    const coords = await pointOf(undo);
    const outside = { clientX: coords.clientX - 200, clientY: coords.clientY + 200 };
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: undo, coords },
      { target: undo, coords: outside },
      { keys: "[/MouseLeft]", target: undo, coords: outside },
    ]);
    await expect(onUndo).not.toHaveBeenCalled();
    await expect(canvas.getByRole("menu")).toBeInTheDocument();
    await tap(undo);
    await expect(onUndo).toHaveBeenCalledOnce();
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
    const note = canvas.getByRole("textbox", { name: "Note" });
    note.focus();
    await tap(canvas.getByRole("button", { name: "Text formatting" }));
    await canvas.findByRole("menu");
    await expect(note).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
    await expect(note).toHaveFocus();
    await tap(canvas.getByRole("button", { name: "Text formatting" }));
    await canvas.findByRole("menu");
    await userEvent.click(note);
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
  },
};

/** Items built from `RadialMenuItem` children; nested items form a ring, and a rim arrow opens it. */
export const Children: Story = {
  args: {
    items: undefined,
    children: (
      <>
        <RadialMenuItem id="bold" label="Bold" icon={<Icon name="bold" />} onSelect={() => void onBold()} />
        <RadialMenuItem id="color" label="Font color" icon={<Icon name="font-color" />} onSelect={() => {}}>
          <RadialMenuItem id="red" label="Red" swatch="#e51400" onSelect={() => {}} />
          <RadialMenuItem id="none" label="No color" swatch="transparent" onSelect={() => {}} />
        </RadialMenuItem>
        <RadialMenuSpacer />
        <RadialMenuItem id="undo" label="Undo" icon={<Icon name="undo" />} onSelect={() => void onUndo()} />
      </>
    ),
  },
  play: async ({ canvas }) => {
    canvas.getByRole("button", { name: "Text formatting" }).focus();
    await userEvent.keyboard("{Enter}");
    await canvas.findByRole("menu", { name: "Text formatting" });
    await expect(canvas.getAllByRole("menuitem")).toHaveLength(4);
    canvas.getByRole("menuitem", { name: "More Font color options" }).focus();
    await userEvent.keyboard("{Enter}");
    await canvas.findByRole("menu", { name: "Font color" });
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Red" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "More Font color options" })).toHaveFocus());
  },
};

/** The ring and its arrows mirror in a right-to-left layout. */
export const RightToLeft: Story = {
  args: { defaultOpen: true },
  render: (args) => (
    <MetroProvider dir="rtl">
      <Demo {...args} />
    </MetroProvider>
  ),
  play: async ({ canvas }) => {
    const bold = await canvas.findByRole("menuitemcheckbox", { name: "Bold" });
    const list = canvas.getByRole("menuitem", { name: "Bulleted list" });
    await expect(bold.getBoundingClientRect().top).toBeLessThan(list.getBoundingClientRect().top);
    const italic = canvas.getByRole("menuitemcheckbox", { name: "Italic" });
    await expect(italic.getBoundingClientRect().left).toBeLessThan(bold.getBoundingClientRect().left);
  },
};
