import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";

import { RatingDisplay } from "./rating-display.js";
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

/** A canceled drag stays canceled on release, and incidental mouse movement leaves keyboard previews intact. */
export const InterruptedPreview: Story = {
  args: { defaultValue: 2 },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const rating = canvas.getByRole("slider", { name: "Your rating" });
    const stars = canvasElement.querySelector(".metro-rating-stars");
    if (!stars) throw new Error("No rating stars");
    const box = stars.getBoundingClientRect();
    const init: PointerEventInit = {
      bubbles: true,
      pointerId: 7,
      isPrimary: true,
      pointerType: "mouse",
      button: 0,
      buttons: 1,
      clientX: box.left + box.width * 0.9,
      clientY: box.top + box.height / 2,
    };

    stars.dispatchEvent(new PointerEvent("pointerdown", init));
    await waitFor(() => expect(rating).toHaveAttribute("aria-valuenow", "5"));
    await expect(rating).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    stars.dispatchEvent(new PointerEvent("pointerup", { ...init, buttons: 0 }));
    await expect(rating).toHaveAttribute("aria-valuenow", "2");
    await expect(args.onCancel).toHaveBeenCalledOnce();
    await expect(args.onValueChange).not.toHaveBeenCalled();

    stars.dispatchEvent(new PointerEvent("pointermove", { ...init, buttons: 0 }));
    await waitFor(() => expect(rating).toHaveAttribute("aria-valuenow", "5"));
    await userEvent.keyboard("{ArrowRight}");
    await expect(rating).toHaveAttribute("aria-valuenow", "3");
    stars.dispatchEvent(new PointerEvent("pointerout", { ...init, buttons: 0, relatedTarget: canvasElement }));
    await expect(rating).toHaveAttribute("aria-valuenow", "3");
    await userEvent.keyboard("{Tab}");
    await expect(args.onValueChange).toHaveBeenCalledOnce();
    await expect(args.onValueChange).toHaveBeenLastCalledWith(3);
    await expect(args.onCancel).toHaveBeenCalledOnce();

    stars.dispatchEvent(new PointerEvent("pointerdown", init));
    await waitFor(() => expect(rating).toHaveAttribute("aria-valuenow", "5"));
    stars.dispatchEvent(new PointerEvent("pointercancel", { ...init, buttons: 0 }));
    await waitFor(() => expect(rating).toHaveAttribute("aria-valuenow", "3"));
    await expect(args.onCancel).toHaveBeenCalledTimes(2);
    await expect(args.onValueChange).toHaveBeenCalledOnce();

    stars.dispatchEvent(new PointerEvent("pointermove", { ...init, buttons: 0 }));
    await waitFor(() => expect(rating).toHaveAttribute("aria-valuenow", "5"));
    await userEvent.keyboard("{Tab}");
    await expect(args.onValueChange).toHaveBeenCalledOnce();

    stars.dispatchEvent(new PointerEvent("pointermove", { ...init, buttons: 0 }));
    stars.dispatchEvent(new PointerEvent("pointerout", { ...init, buttons: 0, relatedTarget: canvasElement }));
    await waitFor(() => expect(args.onCancel).toHaveBeenCalledTimes(4));
    await expect(rating).toHaveAttribute("aria-valuenow", "3");
  },
};

/** Until the user rates, the average shows in the foreground color, partly filling a star. */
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

export const RightToLeft: Story = {
  args: { dir: "rtl", average: 0.5 },
  render: (args) => (
    <div dir="rtl">
      <Rating {...args} />
      <Rating {...args} dir="ltr" aria-label="Left-to-right rating" />
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const rating = canvas.getByRole("slider", { name: "Your rating" });
    const ltrRating = canvas.getByRole("slider", { name: "Left-to-right rating" });
    await expect(rating).toHaveAttribute("aria-valuenow", "0.5");
    const partial = rating.querySelector("[data-fill='partial'] .metro-rating-full");
    const ltrPartial = ltrRating.querySelector("[data-fill='partial'] .metro-rating-full");
    if (!partial || !ltrPartial) throw new Error("No partially filled star");
    await expect(getComputedStyle(partial).clipPath).toMatch(/^inset\(0(?:px)? 0(?:px)? 0(?:px)? 50%\)$/u);
    await expect(getComputedStyle(ltrPartial).clipPath).toMatch(/^inset\(0(?:px)? 50% 0(?:px)? 0(?:px)?\)$/u);

    rating.focus();
    await userEvent.keyboard("{ArrowLeft}{Enter}");
    await expect(rating).toHaveAttribute("aria-valuenow", "1");
    await userEvent.keyboard("{ArrowRight}");
    await expect(rating).toHaveAttribute("aria-valuenow", "0");
    await userEvent.keyboard("{Enter}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith(0);
    await expect(rating).toHaveAttribute("aria-valuenow", "0.5");
  },
};

export const NativeForm: Story = {
  args: { clearable: false, form: "review-form", name: "rating" },
  render: (args) => (
    <>
      <form id={args.form} aria-label="Review">
        <button type="reset">Reset</button>
      </form>
      <Rating {...args} />
      <Rating {...args} aria-label="Disabled rating" disabled defaultValue={4} name="disabled" />
      <Rating aria-label="Unnamed form field" form="review-form" defaultValue={2} />
    </>
  ),
  play: async ({ canvas, userEvent }) => {
    const rating = canvas.getByRole("slider", { name: "Your rating" });
    const unnamed = canvas.getByRole("slider", { name: "Unnamed form field" });
    const form = canvas.getByRole<HTMLFormElement>("form", { name: "Review" });
    await expect(rating).toHaveAttribute("aria-valuemin", "1");
    await expect(rating).toHaveAttribute("aria-valuenow", "1");
    await expect(rating).toHaveAttribute("aria-valuetext", "No rating");
    await expect(new FormData(form).has("disabled")).toBe(false);

    rating.focus();
    await userEvent.keyboard("{End}");
    await expect(new FormData(form).get("rating")).toBe("0");
    await userEvent.keyboard("{Enter}");
    await expect(new FormData(form).get("rating")).toBe("5");

    unnamed.focus();
    await userEvent.keyboard("{End}{Enter}");
    await expect(unnamed).toHaveAttribute("aria-valuenow", "5");
    form.reset();
    await waitFor(() => expect(new FormData(form).get("rating")).toBe("0"));
    await expect(rating).toHaveAttribute("aria-valuetext", "No rating");
    await expect(unnamed).toHaveAttribute("aria-valuenow", "2");
  },
};

/** `RatingDisplay`: small read-only stars for a list or tile, with one spoken label and an optional count. */
export const Display: Story = {
  render: () => (
    <ul style={{ display: "grid", gap: 10, padding: 0, margin: 0, listStyle: "none" }}>
      <li>
        <RatingDisplay value={4.5} count="1,204 reviews" />
      </li>
      <li>
        <RatingDisplay
          value={3}
          max={4}
          getLabel={(value, max) => `${value} of ${max} stars`}
          count="2,381 reviews"
          style={{ inlineSize: "7rem" }}
        />
      </li>
    </ul>
  ),
  play: async ({ canvas }) => {
    const stars = canvas.getByRole("img", { name: "Rated 4.5 out of 5" });
    await expect(stars.querySelectorAll(".metro-rating-star")).toHaveLength(5);
    await expect(stars.querySelector("[data-fill='partial']")).not.toBeNull();
    await expect(canvas.getByText("1,204 reviews")).toBeVisible();
    const narrowStars = canvas.getByRole("img", { name: "3 of 4 stars" });
    const narrowCount = canvas.getByText("2,381 reviews");
    await expect(narrowCount.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      narrowStars.getBoundingClientRect().bottom,
    );
    await expect(canvas.queryByRole("slider")).toBeNull();
  },
};
