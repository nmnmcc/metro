import { Button, IconButton } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";
import { Menu } from "./menu.js";
import { MenuCheckboxItem, MenuItem, MenuSeparator } from "./menu-item.js";

const onSort = fn();

const meta = {
  title: "Overlays/Menu",
  component: Menu,
  args: {
    placement: "bottom",
    onOpenChange: fn(),
    trigger: (props) => <Button {...props}>Sort</Button>,
    children: (
      <>
        <MenuItem onClick={() => void onSort("date")}>Date taken</MenuItem>
        <MenuItem onClick={() => void onSort("name")}>Name</MenuItem>
        <MenuItem disabled>Rating</MenuItem>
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
    await expect(canvas.getByRole("menuitem", { name: "Rating" })).toHaveAttribute("aria-disabled", "true");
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
    await userEvent.keyboard("n");
    await expect(canvas.getByRole("menuitem", { name: "Name" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.getByRole("menu", { hidden: true })).not.toBeVisible());
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Place" })).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await expect(onSort).toHaveBeenLastCalledWith("place");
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
    await userEvent.click(canvas.getByRole("button", { name: "View options" }));
    const captions = await canvas.findByRole("menuitemcheckbox", { name: "Show captions" });
    await expect(captions).toHaveAttribute("aria-checked", "true");
    await userEvent.click(canvas.getByRole("menuitemcheckbox", { name: "Shuffle" }));
    await expect(onShuffle).toHaveBeenCalledWith(true);
    await userEvent.click(canvas.getByRole("button", { name: "View options" }));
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
    await waitFor(() => expect(canvas.getByRole("menu", { name: "Sort" })).toBeVisible());
  },
};
