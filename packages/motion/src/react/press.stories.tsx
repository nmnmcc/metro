import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect, fireEvent, waitFor } from "storybook/test";

function PressTargets(): ReactElement {
  return (
    <div>
      <button className="metro-button metro-press" type="button">
        <span>Open album</span>
      </button>
      <button className="metro-button" type="button">
        Next album
      </button>
    </div>
  );
}

const meta = { title: "Motion/Press", component: PressTargets } satisfies Meta<typeof PressTargets>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ReleasesOutsideTarget: Story = {
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Open album" });
    if (button.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const label = canvas.getByText("Open album");
    const outside = canvas.getByRole("button", { name: "Next album" });
    const mouse = { button: 0, pointerId: 1, pointerType: "mouse", isPrimary: true };
    fireEvent.pointerDown(label, mouse);
    await waitFor(() => expect(getComputedStyle(button).scale).toBe("0.975"));
    fireEvent.pointerOut(label, { ...mouse, relatedTarget: button });
    await expect(getComputedStyle(button).scale).toBe("0.975");
    fireEvent.pointerOut(button, { ...mouse, relatedTarget: outside });
    await waitFor(() => expect(getComputedStyle(button).scale).toBe("1"));
  },
};
