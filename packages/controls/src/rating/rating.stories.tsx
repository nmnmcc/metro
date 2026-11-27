import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { Rating } from "./rating.js";

const meta = {
  title: "Controls/Choices/Rating",
  component: Rating,
  args: { "aria-label": "Your rating", onValueChange: fn(), onPreview: fn(), onCancel: fn() },
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ paddingBlockStart: "2.5rem" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Rating>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Arrow keys preview a rating with a tool tip; Enter commits it, Esc cancels. */
export const Default: Story = {
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const rating = canvas.getByRole("slider", { name: "Your rating" });
    await expect(rating).toHaveAttribute("aria-valuenow", "0");
    rating.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    await expect(rating).toHaveAttribute("aria-valuenow", "3");
    await expect(args.onPreview).toHaveBeenLastCalledWith(3);
    await expect(canvasElement.querySelector(".metro-rating-tooltip")).toHaveTextContent("3");
    await userEvent.keyboard("{Enter}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(3);
    await userEvent.keyboard("{End}");
    await expect(rating).toHaveAttribute("aria-valuenow", "5");
    await userEvent.keyboard("{Escape}");
    await expect(rating).toHaveAttribute("aria-valuenow", "3");
    await expect(args.onCancel).toHaveBeenCalledOnce();
    await userEvent.keyboard("0{Enter}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(0);
    await expect(rating).toHaveAttribute("aria-valuetext", "Clear your rating");
  },
};

/** Dragging a finger across the stars previews each rating; lifting commits it. */
export const TouchDrag: Story = {
  play: async ({ args, canvasElement }) => {
    const stars = canvasElement.querySelector<HTMLElement>(".metro-rating-stars");
    const rating = canvasElement.querySelector<HTMLElement>(".metro-rating");
    if (!stars || !rating) throw new Error("No rating");
    const box = stars.getBoundingClientRect();
    const at = (fraction: number): number => box.left + box.width * fraction;
    const init = {
      bubbles: true,
      pointerId: 3,
      isPrimary: true,
      pointerType: "touch",
      button: 0,
      clientY: box.top + 5,
    };
    stars.dispatchEvent(new PointerEvent("pointerdown", { ...init, clientX: at(0.1) }));
    await waitFor(() => expect(args.onPreview).toHaveBeenLastCalledWith(1));
    stars.dispatchEvent(new PointerEvent("pointermove", { ...init, clientX: at(0.5) }));
    await waitFor(() => expect(args.onPreview).toHaveBeenLastCalledWith(3));
    stars.dispatchEvent(new PointerEvent("pointermove", { ...init, clientX: at(0.7) }));
    stars.dispatchEvent(new PointerEvent("pointerup", { ...init, clientX: at(0.7) }));
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(4));
    await expect(rating).toHaveAttribute("aria-valuenow", "4");
  },
};

/** Until the user rates, the average shows in the foreground color, partially filling a star. */
export const Average: Story = {
  args: { average: 3.5, getAverageLabel: (average: number) => `Average ${average} stars` },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const rating = canvas.getByRole("slider", { name: "Your rating" });
    await expect(rating).toHaveAttribute("data-mode", "average");
    await expect(rating).toHaveAttribute("aria-valuetext", "Average 3.5 stars");
    await expect(canvasElement.querySelectorAll(".metro-rating-star[data-fill='partial']")).toHaveLength(1);
    rating.focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect(rating).toHaveAttribute("data-mode", "user");
  },
};

/** Custom labels; without clearing the lowest rating is 1. */
export const Labels: Story = {
  args: {
    defaultValue: 2,
    clearable: false,
    getLabel: (value: number) => ["Clear", "Poor", "Fair", "Good", "Very good", "Excellent"][value] ?? String(value),
  },
  play: async ({ canvas, userEvent }) => {
    const rating = canvas.getByRole("slider", { name: "Your rating" });
    await expect(rating).toHaveAttribute("aria-valuetext", "Fair");
    await expect(rating).toHaveAttribute("aria-valuemin", "1");
    rating.focus();
    await userEvent.keyboard("{Home}{ArrowLeft}");
    await expect(rating).toHaveAttribute("aria-valuenow", "1");
    await expect(rating).toHaveAttribute("aria-valuetext", "Poor");
  },
};

export const ReadOnly: Story = {
  args: { defaultValue: 4, readOnly: true },
  play: async ({ args, canvas, userEvent }) => {
    const rating = canvas.getByRole("slider", { name: "Your rating" });
    rating.focus();
    await userEvent.keyboard("{ArrowLeft}{Enter}");
    await expect(rating).toHaveAttribute("aria-valuenow", "4");
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
};

export const Disabled: Story = {
  args: { defaultValue: 2, disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("slider", { name: "Your rating" })).toHaveAttribute("aria-disabled", "true");
  },
};

export const Phone: Story = { args: { defaultValue: 3 }, parameters: { platform: "phone" } };
