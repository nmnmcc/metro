import { MetroProvider } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import { PanoramaViewer } from "./panorama-viewer.js";
import type { PanoramaViewerProps } from "./panorama-viewer.js";

/** A generated 1200 × 300 skyline, so nothing is fetched from the network. */
function skyline(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 300;
  const context = canvas.getContext("2d");
  if (context) {
    const sky = context.createLinearGradient(0, 0, 1200, 0);
    sky.addColorStop(0, "#1b4f8a");
    sky.addColorStop(1, "#d9822b");
    context.fillStyle = sky;
    context.fillRect(0, 0, 1200, 300);
    context.fillStyle = "#10202e";
    for (let x = 0; x < 1200; x += 60) context.fillRect(x, 300 - 60 - ((x * 7) % 120), 48, 300);
  }
  return canvas.toDataURL("image/png");
}

const src = skyline();

function Viewer(props: Partial<PanoramaViewerProps>): ReactElement {
  return <PanoramaViewer src={src} label="Harbor at dusk" style={{ blockSize: 300 }} {...props} />;
}

const meta = {
  title: "Media/PanoramaViewer",
  component: Viewer,
  args: { onValueChange: fn() },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Viewer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The heading is a range input: arrow keys turn the view, and the heading is spoken in degrees. */
export const Keyboard: Story = {
  play: async ({ args, canvas }) => {
    const heading = canvas.getByRole<HTMLInputElement>("slider", { name: /Harbor at dusk, 360° view/u });
    await expect(heading).toHaveAttribute("aria-valuetext", "Facing 0°");
    heading.focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenCalled());
    await waitFor(() => expect(Number(heading.value)).toBeGreaterThan(0));
    await expect(heading.getAttribute("aria-valuetext")).toMatch(/^Facing \d+°$/u);
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    await waitFor(() => expect(Number(heading.value)).toBeGreaterThan(300));
  },
};

/** Dragging pans the strip and wraps past the seam without an end. */
export const Drag: Story = {
  args: { hideButtons: true },
  play: async ({ canvas, canvasElement }) => {
    const heading = canvas.getByRole<HTMLInputElement>("slider");
    const viewport = canvasElement.querySelector<HTMLElement>(".metro-panorama-viewer-viewport");
    if (!viewport) throw new Error("No viewport");
    await expect(canvas.queryByRole("button")).toBeNull();
    const strip = canvasElement.querySelector<HTMLElement>(".metro-panorama-viewer-strip");
    await waitFor(() => expect(strip?.style.translate).toBeTruthy());
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: viewport, coords: { clientX: 400, clientY: 150 } },
      { target: viewport, coords: { clientX: 500, clientY: 150 } },
      { target: viewport, coords: { clientX: 600, clientY: 150 } },
    ]);
    await waitFor(() => expect(Number(heading.value)).toBeGreaterThan(180));
    await userEvent.pointer({ keys: "[/MouseLeft]", target: viewport, coords: { clientX: 600, clientY: 150 } });
  },
};

function Controlled(): ReactElement {
  const [heading, setHeading] = useState(90);
  return (
    <>
      <output aria-label="Heading">{heading}</output>
      <button type="button" onClick={() => setHeading(180)}>
        Face south
      </button>
      <Viewer value={heading} onValueChange={setHeading} />
    </>
  );
}

/** `value` sets the heading from outside, and the Look buttons turn it. */
export const ControlledHeading: Story = {
  render: () => <Controlled />,
  play: async ({ canvas }) => {
    const heading = canvas.getByRole<HTMLInputElement>("slider");
    await waitFor(() => expect(heading.value).toBe("90"));
    await userEvent.click(canvas.getByRole("button", { name: "Face south" }));
    await waitFor(() => expect(heading.value).toBe("180"));
    await userEvent.click(canvas.getByRole("button", { name: "Look right" }));
    await waitFor(() =>
      expect(Number(canvas.getByRole("status", { name: "Heading" }).textContent)).toBeGreaterThan(180),
    );
  },
};

/** A full 360° picture repeats without a mirror. In right-to-left layouts the start button looks right. */
export const WrapRightToLeft: Story = {
  args: { seam: "wrap" },
  render: (args) => (
    <MetroProvider dir="rtl">
      <Viewer {...args} />
    </MetroProvider>
  ),
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector(".metro-panorama-viewer-mirror")).toBeNull();
    const start = canvas.getByRole("button", { name: "Look right" });
    await expect(start).toHaveClass("metro-panorama-viewer-look--start");
    await expect(canvas.getByRole("button", { name: "Look left" })).toHaveClass("metro-panorama-viewer-look--end");
  },
};
