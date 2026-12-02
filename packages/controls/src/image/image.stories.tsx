import { Icon } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Button } from "../button/button.js";
import { storyPicture } from "../field/story-image.js";
import { Image } from "./image.js";

const landscape = storyPicture(320, 180);
const brokenImage = "data:image/png;base64,broken";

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
  args: { src: brokenImage, fallback: <Icon name="image" /> },
  play: async ({ args, canvas, canvasElement }) => {
    await waitFor(() => expect(args.onError).toHaveBeenCalled());
    await expect(canvasElement.querySelector(".metro-image")).toHaveAttribute("data-state", "failed");
    await expect(canvas.getByRole("img", { name: "Hills under an evening sun" })).toHaveClass("metro-image-fallback");
    const failedImage = canvasElement.querySelector("img");
    if (!failedImage) throw new Error("Expected the native image for retries");
    await expect(getComputedStyle(failedImage).visibility).toBe("hidden");
  },
};

export const WrappedFallback: Story = {
  args: {
    src: brokenImage,
    alt: "Distant hills under an evening sun 夕陽下的遠山",
    width: 80,
    height: 48,
    style: undefined,
  },
  play: async ({ args, canvas }) => {
    const fallback = await canvas.findByText(args.alt);
    const frame = fallback.parentElement;
    if (!frame) throw new Error("Expected the image frame");
    await fallback.ownerDocument.fonts.ready;
    const range = fallback.ownerDocument.createRange();
    range.selectNodeContents(fallback);
    const text = range.getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    await expect(box.width).toBe(80);
    await expect(box.height).toBeGreaterThan(48);
    await expect(text.top).toBeGreaterThanOrEqual(box.top);
    await expect(text.bottom).toBeLessThanOrEqual(box.bottom);
  },
};

/** A decorative image (empty `alt`) is left out of the reading order. */
export const Decorative: Story = {
  args: { alt: "" },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("img")).toBeNull();
  },
};

export const Hidden: Story = {
  tags: ["!dev", "!autodocs"],
  args: { src: brokenImage, hidden: true },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".metro-image")).toHaveStyle({ display: "none" });
  },
};

export const NarrowFrame: Story = {
  args: { width: 180, height: 100, style: undefined },
  render: (args) => (
    <div style={{ inlineSize: 120 }}>
      <Image {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const image = canvas.getByRole("img");
    await waitFor(() => expect(image.parentElement).toHaveAttribute("data-state", "loaded"));
    expect(image.getBoundingClientRect().width).toBe(120);
  },
};

/** The frame and image description stay available if a request fails and is retried. */
export const RecoveringSource: Story = {
  args: { src: brokenImage, width: 180, height: 100, style: undefined },
  render: function Render(args) {
    const [src, setSource] = useState(args.src);
    return (
      <div style={{ display: "grid", justifyItems: "start", gap: "var(--metro-target-gap)" }}>
        <Image {...args} src={src} />
        <Button onClick={() => setSource(landscape)}>Retry image</Button>
        <Button onClick={() => setSource(brokenImage)}>Load broken image</Button>
      </div>
    );
  },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const frame = canvasElement.querySelector(".metro-image");
    if (!frame) throw new Error("Expected the image frame");
    const name = "Hills under an evening sun";
    await waitFor(() => expect(frame).toHaveAttribute("data-state", "failed"));
    await expect(canvas.getByRole("img", { name })).toHaveTextContent(name);
    await expect(canvas.getByText(name)).toBeVisible();
    await expect(frame.getBoundingClientRect()).toMatchObject({ width: 180, height: 100 });

    await userEvent.click(canvas.getByRole("button", { name: "Retry image" }));
    await waitFor(() => expect(frame).toHaveAttribute("data-state", "loaded"));
    await expect(canvas.getByRole("img", { name })).toHaveClass("metro-image-element");
    await expect(frame.getBoundingClientRect()).toMatchObject({ width: 180, height: 100 });
    await expect(args.onLoad).toHaveBeenCalledTimes(1);

    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(frame).toHaveAttribute("data-state", "failed"));
    await expect(canvas.getByText(name)).toBeVisible();
    await expect(args.onError).toHaveBeenCalledTimes(2);
  },
};

/** An image that settled before hydration becomes visible without a new native load event. */
export const LoadedBeforeHydration: Story = {
  tags: ["!dev", "!autodocs"],
  render: () => <div data-testid="server-image" />,
  play: async ({ args, canvas }) => {
    const [{ hydrateRoot }, { renderToString }] = await Promise.all([
      import("react-dom/client"),
      import("react-dom/server"),
    ]);
    const host = canvas.getByTestId("server-image");
    const image = <Image {...args} />;
    host.innerHTML = renderToString(image);
    const serverImage = host.querySelector("img");
    if (!serverImage) throw new Error("Expected a server-rendered image");
    await serverImage.decode();
    await expect(serverImage.complete).toBe(true);
    const root = hydrateRoot(host, image);
    try {
      await waitFor(() => expect(serverImage.parentElement).toHaveAttribute("data-state", "loaded"));
      await expect(canvas.getByRole("img", { name: args.alt })).toBe(serverImage);
    } finally {
      root.unmount();
    }
  },
};
