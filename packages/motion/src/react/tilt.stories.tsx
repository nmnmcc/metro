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
    const press = {
      isPrimary: true,
      button: 0,
      clientX: bounds.left + bounds.width / 4,
      clientY: bounds.top + bounds.height / 4,
    };
    if (view.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      fireEvent.pointerDown(button, { ...press, pointerId: 1 });
      await expect(button.style.transform).toBe("");
      return;
    }

    fireEvent.pointerDown(button, { ...press, pointerId: 1 });
    const topLeft = new DOMMatrix(view.getComputedStyle(button).transform);
    // Depth increases to the right and down, so the pressed top-left corner recedes.
    await expect(topLeft.m13).toBeGreaterThan(0);
    await expect(topLeft.m23).toBeGreaterThan(0);
    const firstTilt = button.style.transform;
    fireEvent.pointerMove(button, { ...press, pointerId: 1 });
    await expect(button.style.transform).toBe(firstTilt);

    fireEvent.pointerMove(button, {
      ...press,
      pointerId: 1,
      clientX: bounds.right - bounds.width / 4,
      clientY: bounds.bottom - bounds.height / 4,
    });
    const bottomRight = new DOMMatrix(view.getComputedStyle(button).transform);
    await expect(bottomRight.m13).toBeLessThan(0);
    await expect(bottomRight.m23).toBeLessThan(0);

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

export const PreservesExistingTransform: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole<HTMLButtonElement>("button", { name: "Open album" });
    const view = button.ownerDocument.defaultView;
    if (!view || view.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    button.style.setProperty("transform", "translateX(10px)", "important");
    button.style.transitionProperty = "color";
    const bounds = button.getBoundingClientRect();
    fireEvent.pointerDown(button, {
      isPrimary: true,
      pointerId: 1,
      button: 0,
      clientX: bounds.left + bounds.width / 2,
      clientY: bounds.top + bounds.height / 2,
    });
    const transform = new DOMMatrix(view.getComputedStyle(button).transform);
    await expect(transform.m41 / transform.m44).toBeCloseTo(10);
    await expect(transform.m43).toBeLessThan(0);
    fireEvent.blur(view);
    await expect(button.style.transform).toBe("translateX(10px)");
    await expect(button.style.getPropertyPriority("transform")).toBe("important");
    await expect(button.style.transitionProperty).toBe("color");
  },
};
