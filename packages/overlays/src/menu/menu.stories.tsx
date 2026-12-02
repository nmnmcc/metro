import { Button, IconButton, TextField } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, type KeyboardEvent as ReactKeyboardEvent, useState } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import { MenuCheckboxItem, MenuItem, MenuSeparator } from "./menu-item.js";
import { Menu } from "./menu.js";

const onSort = fn();
const onTriggerKey = fn((event: ReactKeyboardEvent<HTMLButtonElement>) => {
  if (event.key === "ArrowUp") event.preventDefault();
});

const meta = {
  title: "Overlays/Menu",
  component: Menu,
  args: {
    placement: "bottom",
    onOpenChange: fn(),
    trigger: ((props) => <Button {...props}>Sort</Button>) as ComponentProps<typeof Menu>["trigger"],
    children: (
      <>
        <MenuItem onClick={() => void onSort("date")}>Date taken</MenuItem>
        <MenuItem onClick={() => void onSort("name")}>Name</MenuItem>
        <MenuItem aria-disabled onClick={() => void onSort("rating")}>
          Rating
        </MenuItem>
        <MenuItem hidden>Hidden selection</MenuItem>
        <MenuItem style={{ display: "none" }}>Unavailable selection</MenuItem>
        <MenuSeparator />
        <MenuItem onClick={() => void onSort("place")}>Place</MenuItem>
      </>
    ),
  },
  argTypes: { placement: { control: "inline-radio", options: ["top", "bottom", "start", "end"] } },
  parameters: { layout: "centered", controls: { exclude: ["trigger", "children"] } },
  decorators: [
    (Story) => (
      <div style={{ display: "grid", placeItems: "center", minBlockSize: "24rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Clicking an item runs it, closes the menu and returns focus to the button. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sort" });
    await userEvent.click(trigger);
    const menu = await canvas.findByRole("menu", { name: "Sort" });
    await waitFor(() => expect(menu).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Date taken" })).toHaveFocus());
    const disabled = canvas.getByRole("menuitem", { name: "Rating" });
    await expect(disabled).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(disabled);
    await expect(onSort).not.toHaveBeenCalledWith("rating");
    await expect(menu).toBeVisible();
    await userEvent.click(canvas.getByRole("menuitem", { name: "Name" }));
    await expect(onSort).toHaveBeenLastCalledWith("name");
    await waitFor(() => expect(menu).not.toBeVisible());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Arrow keys wrap and skip disabled items, letters type ahead, Esc closes. */
export const Keyboard: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sort" });
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    const date = await canvas.findByRole("menuitem", { name: "Date taken" });
    await waitFor(() => expect(date).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(canvas.getByRole("menuitem", { name: "Place" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(date).toHaveFocus();
    await userEvent.keyboard("{End}");
    await expect(canvas.getByRole("menuitem", { name: "Place" })).toHaveFocus();
    await userEvent.keyboard("n ");
    await expect(canvas.getByRole("menuitem", { name: "Name" })).toHaveFocus();
    await expect(canvas.getByRole("menu", { name: "Sort" }).matches(":popover-open")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.getByRole("menu", { hidden: true })).not.toBeVisible());
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Place" })).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await expect(onSort).toHaveBeenLastCalledWith("place");

    trigger.click();
    await waitFor(() => expect(date).toHaveFocus());
    date.dispatchEvent(new KeyboardEvent("keydown", { key: "p", bubbles: true, cancelable: true }));
    const place = canvas.getByRole("menuitem", { name: "Place" });
    await expect(place).toHaveFocus();
    place.click();
    trigger.click();
    await waitFor(() => expect(date).toHaveFocus());
    date.dispatchEvent(new KeyboardEvent("keydown", { key: "n", bubbles: true, cancelable: true }));
    await expect(canvas.getByRole("menuitem", { name: "Name" })).toHaveFocus();
  },
};

const onShuffle = fn();

/** Options that switch on and off. Labels of plain items keep the check mark's indent. */
export const CheckboxItems: Story = {
  args: {
    trigger: (props) => <IconButton {...props} icon="more" label="View options" />,
    children: (
      <>
        <MenuCheckboxItem defaultChecked>Show captions</MenuCheckboxItem>
        <MenuCheckboxItem onCheckedChange={onShuffle}>Shuffle</MenuCheckboxItem>
        <MenuSeparator />
        <MenuItem>Slide show</MenuItem>
      </>
    ),
  },
  play: async ({ canvas }) => {
    const browser = await import("vitest/browser").catch(() => null);
    const trigger = canvas.getByRole("button", { name: "View options" });
    const open = (): Promise<void> => browser?.userEvent.click(trigger) ?? userEvent.click(trigger);
    await open();
    const captions = await canvas.findByRole("menuitemcheckbox", { name: "Show captions" });
    await expect(captions).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(captions).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}[Space]");
    await expect(onShuffle).toHaveBeenCalledWith(true);
    await open();
    await waitFor(() =>
      expect(canvas.getByRole("menuitemcheckbox", { name: "Shuffle" })).toHaveAttribute("aria-checked", "true"),
    );
    const plain = canvas.getByRole("menuitem", { name: "Slide show" });
    const label = captions.querySelector(".metro-menu-item-label");
    await expect(
      Math.round(plain.getBoundingClientRect().left + Number(getComputedStyle(plain).paddingLeft.replace("px", ""))),
    ).toBe(Math.round(label?.getBoundingClientRect().left ?? 0));
    const menu = canvas.getByRole("menu", { name: "View options" });
    await waitFor(() => expect(menu.getAnimations()).toHaveLength(0));
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sort" });
    const menu = await canvas.findByRole("menu", { name: "Sort" });
    const first = canvas.getByRole("menuitem", { name: "Date taken" });
    await waitFor(() => expect(first).toHaveFocus());
    await expect(Number(getComputedStyle(first).fontSize.replace("px", ""))).toBeGreaterThan(0);
    await expect(menu.getAnimations()).toHaveLength(0);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Dismissal can be interrupted. Tab and Shift+Tab then continue from the trigger. */
export const Interrupted: Story = {
  render: (args) => (
    <div className="sb-metro-actions" style={{ inlineSize: "min(100%, 32rem)" }}>
      <TextField aria-label="Previous" />
      <Menu {...args} />
      <TextField aria-label="Next" />
    </div>
  ),
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sort" });
    const previous = canvas.getByRole("textbox", { name: "Previous" });
    const next = canvas.getByRole("textbox", { name: "Next" });
    const closed = canvas.getByRole("menu", { hidden: true });
    await expect(closed).not.toBeVisible();
    await expect(closed.getAnimations()).toHaveLength(0);

    trigger.focus();
    await userEvent.keyboard("{ArrowUp}");
    const first = await canvas.findByRole("menuitem", { name: "Date taken" });
    const last = canvas.getByRole("menuitem", { name: "Place" });
    await waitFor(() => expect(last).toHaveFocus());
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));
    last.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    const exitStaysVertical =
      getComputedStyle(closed).display === "none" ||
      last.getBoundingClientRect().top > first.getBoundingClientRect().top;
    trigger.focus();
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    await expect(exitStaysVertical).toBe(true);
    await waitFor(() => expect(first).toHaveFocus());
    await expect(closed.matches(":popover-open")).toBe(true);

    const browser = await import("vitest/browser").catch(() => null);
    if (!browser) return;
    await browser.userEvent.keyboard("{Tab}");
    await waitFor(() => expect(next).toHaveFocus());
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));

    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() => expect(first).toHaveFocus());
    await browser.userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await waitFor(() => expect(previous).toHaveFocus());
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
  },
};

/** A controlled menu follows the owning state on open, Escape and outside dismissal. */
export const Controlled: Story = {
  render: function ControlledMenu(args) {
    const [open, setOpen] = useState(false);
    return (
      <div className="sb-metro-actions" style={{ inlineSize: "min(100%, 32rem)" }}>
        <Menu
          {...args}
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            args.onOpenChange?.(next);
          }}
        />
        <Button onClick={() => setOpen(true)}>Open externally</Button>
        <TextField aria-label="Outside the menu" />
      </div>
    );
  },
  play: async ({ args, canvas }) => {
    const browser = await import("vitest/browser").catch(() => null);
    const trigger = canvas.getByRole("button", { name: "Sort" });
    const external = canvas.getByRole("button", { name: "Open externally" });
    const outside = canvas.getByRole("textbox", { name: "Outside the menu" });
    await userEvent.click(external);
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Date taken" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
    if (browser) await browser.userEvent.click(trigger);
    else await userEvent.click(trigger);
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Date taken" })).toHaveFocus());
    await expect(args.onOpenChange).toHaveBeenLastCalledWith(true);

    if (browser) {
      await browser.userEvent.click(outside);
      await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
      await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
      await expect(outside).toHaveFocus();
    }
  },
};

/** A short, narrow menu scrolls and gives wrapped commands their full height. */
export const LongCommands: Story = {
  args: {
    defaultOpen: true,
    style: { maxInlineSize: "17rem", maxBlockSize: "6rem" },
    children: (
      <>
        <MenuItem>Die Details und Freigaberechte zu diesem freigegebenen Foto anzeigen</MenuItem>
        <MenuCheckboxItem>AutomatischeBenachrichtigungseinstellungen</MenuCheckboxItem>
      </>
    ),
  },
  play: async ({ canvas }) => {
    const menu = await canvas.findByRole("menu", { name: "Sort" });
    const command = canvas.getByRole("menuitem");
    const option = canvas.getByRole("menuitemcheckbox");
    await Promise.all(
      [command, option].map(async (item) => {
        await expect(item.scrollWidth).toBeLessThanOrEqual(item.clientWidth);
        const bounds = item.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(item.querySelector(".metro-menu-item-label") ?? item);
        const labelBounds = range.getBoundingClientRect();
        expect(labelBounds.top).toBeGreaterThanOrEqual(bounds.top);
        expect(labelBounds.bottom).toBeLessThanOrEqual(bounds.bottom);
        expect(bounds.height).toBeGreaterThan(48);
      }),
    );
    await expect(menu.getBoundingClientRect().width).toBeLessThanOrEqual(272);
    expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
    await userEvent.keyboard("{End}");
    expect(option).toHaveFocus();
    expect(option.getBoundingClientRect().bottom).toBeLessThanOrEqual(menu.getBoundingClientRect().bottom);
  },
};

/** Keyboard focus stays visible in a long list, including in right-to-left layouts. */
export const Scrollable: Story = {
  globals: { locale: "ar" },
  decorators: [
    (Story) => (
      <div style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center" }}>
        <Story />
      </div>
    ),
  ],
  args: {
    children: Array.from({ length: 24 }, (_, index) => (
      <MenuItem key={index + 1}>{index === 23 ? "حديث" : `الخيار ${index + 1}`}</MenuItem>
    )),
  },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sort" });
    trigger.focus();
    await userEvent.keyboard("{ArrowUp}");
    const menu = await canvas.findByRole("menu", { name: "Sort" });
    const first = canvas.getByRole("menuitem", { name: "الخيار 1" });
    const last = canvas.getByRole("menuitem", { name: "حديث" });
    await waitFor(() => expect(last).toHaveFocus());
    await waitFor(() =>
      expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(menu.getBoundingClientRect().bottom),
    );
    await expect(menu.scrollTop).toBeGreaterThan(0);
    await expect(menu.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
    await expect(menu.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);

    await userEvent.keyboard("{Home}");
    await expect(first).toHaveFocus();
    await expect(first.getBoundingClientRect().top).toBeGreaterThanOrEqual(menu.getBoundingClientRect().top);

    await userEvent.keyboard("{End}");
    await expect(last).toHaveFocus();
    await expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(menu.getBoundingClientRect().bottom);

    await userEvent.keyboard("{Home}ح");
    await expect(last).toHaveFocus();
    await expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(menu.getBoundingClientRect().bottom);
  },
};

/** A trigger element instead of a render function. Its own handlers still run, and ArrowDown opens the menu. */
export const TriggerElement: Story = {
  args: { trigger: <Button onKeyDown={onTriggerKey}>Sort</Button>, "aria-label": "Photo sorting" },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Sort" });
    trigger.focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect(trigger).toHaveFocus();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{ArrowDown}");
    await expect(onTriggerKey).toHaveBeenCalled();
    const menu = await canvas.findByRole("menu", { name: "Photo sorting" });
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Date taken" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(menu).not.toBeVisible());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** An open menu stays inside its trigger's landmark, so all page content is still inside landmarks. */
export const InLandmark: Story = {
  parameters: { a11y: { config: { rules: [{ id: "region", enabled: true }] } } },
  render: (args) => (
    <main aria-label="Photos">
      <Menu {...args} />
    </main>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort" }));
    const menu = await canvas.findByRole("menu", { name: "Sort" });
    await waitFor(() => expect(menu).toBeVisible());
    await expect(menu.closest("main")).not.toBeNull();
  },
};
