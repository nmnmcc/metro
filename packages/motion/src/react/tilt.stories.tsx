import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect, fireEvent, waitFor } from "storybook/test";
import { useTilt } from "./hooks.js";

function TiltTarget(): ReactElement {
  const ref = useTilt<HTMLButtonElement>();
  return (
    <button className="metro-button metro-tilt" ref={ref} type="button">
      Open album
    </button>
  );
}

const meta = { title: "Motion/Tilt", component: TiltTarget } satisfies Meta<typeof TiltTarget>;
export default meta;
type Story = StoryObj<typeof meta>;

export const InterruptedPress: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole<HTMLButtonElement>("button", { name: "Open album" });
    const view = button.ownerDocument.defaultView;
    if (!view) throw new Error("Expected a browser window");
    const bounds = button.getBoundingClientRect();
    const press = { isPrimary: true, button: 0, clientX: bounds.left + 12, clientY: bounds.top + 12 };
    if (view.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      fireEvent.pointerDown(button, { ...press, pointerId: 1 });
      await expect(button.style.transform).toBe("");
      return;
    }

    fireEvent.pointerDown(button, { ...press, pointerId: 1 });
    await expect(button.style.transform).toContain("rotateX");
    fireEvent.lostPointerCapture(button, { pointerId: 2 });
    await expect(button.style.transform).toContain("rotateX");

    fireEvent.blur(view);
    await expect(button.style.transform).toBe("");
    await expect(button.getAnimations()).toHaveLength(0);

    fireEvent.pointerDown(button, { ...press, pointerId: 3 });
    await expect(button.style.transform).toContain("rotateX");
    fireEvent.pointerUp(button, { pointerId: 3 });
    await expect(button.getAnimations().length).toBeGreaterThan(0);
    await waitFor(() => expect(button.getAnimations()).toHaveLength(0));
    await expect(button.style.transition).toBe("");
  },
};
