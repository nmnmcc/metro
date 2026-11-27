import { IconButton } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn, userEvent, waitFor } from "storybook/test";
import { Tooltip } from "./tooltip.js";

const meta = {
  title: "Overlays/Tooltip",
  component: Tooltip,
  args: {
    content: "Add to favorites",
    placement: "top",
    onOpenChange: fn(),
    trigger: (props) => <IconButton {...props} icon="favorite" label="Favorite" />,
  },
  argTypes: { placement: { control: "inline-radio", options: ["top", "bottom", "start", "end"] } },
  parameters: { layout: "centered", controls: { exclude: ["trigger"] } },
  decorators: [
    (Story) => (
      <div style={{ display: "grid", placeItems: "center", minBlockSize: "16rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Shows after hovering for 400 ms, 20px above the control, and hides when the pointer leaves. */
export const Hover: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    await expect(button).toHaveAccessibleDescription("Add to favorites");
    await userEvent.hover(button);
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    await expect(tooltip).not.toBeVisible();
    await waitFor(() => expect(tooltip).toBeVisible());
    await waitFor(() =>
      expect(button.getBoundingClientRect().top - tooltip.getBoundingClientRect().bottom).toBeCloseTo(20, 0),
    );
    await userEvent.unhover(button);
    await waitFor(() => expect(tooltip).not.toBeVisible());
  },
};

/** Keyboard focus shows the tooltip; Esc hides it without moving focus. */
export const Keyboard: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    await waitFor(() => expect(tooltip).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(tooltip).not.toBeVisible());
    await expect(button).toHaveFocus();
  },
};

const onFavorite = fn();

/** Press and hold shows the tooltip clear of the finger; lifting the finger hides it and does not click. */
export const PressAndHold: Story = {
  args: { trigger: (props) => <IconButton {...props} icon="favorite" label="Favorite" onClick={onFavorite} /> },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Favorite" });
    const tooltip = canvas.getByRole("tooltip", { hidden: true });
    const box = button.getBoundingClientRect();
    const at = { pointerType: "touch", isPrimary: true, pointerId: 7, clientX: box.left + 10, clientY: box.top + 10 };
    fireEvent.pointerDown(button, at);
    await waitFor(() => expect(tooltip).toBeVisible());
    await waitFor(() => expect(box.top - tooltip.getBoundingClientRect().bottom).toBeCloseTo(45, 0));
    fireEvent.pointerUp(button, at);
    fireEvent.click(button);
    await waitFor(() => expect(tooltip).not.toBeVisible());
    await expect(onFavorite).not.toHaveBeenCalled();
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  args: { defaultOpen: true },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole("tooltip")).toBeVisible());
  },
};
