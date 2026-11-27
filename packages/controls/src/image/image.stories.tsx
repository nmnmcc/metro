import { Icon } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { storyPicture } from "../field/story-image.js";
import { Image } from "./image.js";

const landscape = storyPicture(320, 180);

const meta = {
  title: "Controls/Media/Image",
  component: Image,
  args: {
    src: landscape,
    alt: "Hills under an evening sun",
    fit: "contain",
    style: { inlineSize: "15rem", blockSize: "15rem" },
    onLoad: fn(),
    onError: fn(),
  },
  argTypes: { fit: { control: "inline-radio", options: ["contain", "cover", "fill", "none"] } },
  parameters: { layout: "padded" },
} satisfies Meta<typeof Image>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The picture fades in once it has loaded. */
export const Default: Story = {
  play: async ({ args, canvas, canvasElement }) => {
    const image = canvas.getByRole("img", { name: "Hills under an evening sun" });
    await waitFor(() => expect(args.onLoad).toHaveBeenCalled());
    await expect(canvasElement.querySelector(".metro-image")).toHaveAttribute("data-state", "loaded");
    await expect(getComputedStyle(image).objectFit).toBe("contain");
  },
};

export const Cover: Story = {
  args: { fit: "cover" },
  play: async ({ canvas }) => {
    await expect(getComputedStyle(canvas.getByRole("img")).objectFit).toBe("cover");
  },
};

export const Fill: Story = { args: { fit: "fill" } };
export const NaturalSize: Story = { args: { fit: "none" } };

/** A failed image keeps its surface, shows the fallback and still carries its description. */
export const Failed: Story = {
  args: { src: "data:image/png;base64,broken", fallback: <Icon name="image" /> },
  play: async ({ args, canvas, canvasElement }) => {
    await waitFor(() => expect(args.onError).toHaveBeenCalled());
    await expect(canvasElement.querySelector(".metro-image")).toHaveAttribute("data-state", "failed");
    await expect(canvas.getByRole("img", { name: "Hills under an evening sun" })).toHaveClass("metro-image-fallback");
  },
};

/** A decorative image (empty `alt`) is left out of the reading order. */
export const Decorative: Story = {
  args: { alt: "" },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("img")).toBeNull();
  },
};
