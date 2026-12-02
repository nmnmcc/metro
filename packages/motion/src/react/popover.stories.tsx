import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect } from "storybook/test";

import { bindPopoverMotion, startPopoverMotion } from "../primitives/popover.js";

function attachPopover(element: HTMLDivElement | null): (() => void) | undefined {
  if (!element) return;
  return bindPopoverMotion(element, (opening) =>
    startPopoverMotion(element, opening, { from: "48px 0", enterDuration: 500, exitDuration: 500 }),
  );
}

function PopoverTarget(): ReactElement {
  return (
    <>
      <button className="metro-button" type="button" popoverTarget="motion-message">
        Show message
      </button>
      <div
        id="motion-message"
        popover="auto"
        ref={attachPopover}
        style={{ transition: "display 500ms allow-discrete, overlay 500ms allow-discrete" }}
      >
        The album is ready.
      </div>
    </>
  );
}

const meta = { title: "Motion/Popover", component: PopoverTarget } satisfies Meta<typeof PopoverTarget>;
export default meta;
type Story = StoryObj<typeof meta>;

export const InterruptedEntrance: Story = {
  play: async ({ canvas }) => {
    const popup = canvas.getByText<HTMLDivElement>("The album is ready.");
    if (popup.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const translation = (): Animation | undefined =>
      popup.getAnimations().find((animation) => {
        const effect = animation.effect;
        return effect instanceof KeyframeEffect && effect.getKeyframes().some((frame) => "translate" in frame);
      });
    popup.showPopover();
    const enter = translation();
    if (!enter) throw new Error("Expected the popover to slide in");
    enter.pause();
    enter.currentTime = 50;
    const beforeClose = getComputedStyle(popup).translate;

    popup.hidePopover();
    const close = translation();
    if (!close) throw new Error("Expected the closing popover to hold its position");
    close.pause();
    close.currentTime = 100;
    await expect(getComputedStyle(popup).translate).toBe(beforeClose);
    await expect(popup.inert).toBe(true);

    popup.showPopover();
    const reopen = translation();
    if (!reopen) throw new Error("Expected the popover to resume sliding in");
    reopen.pause();
    reopen.currentTime = 0;
    await expect(getComputedStyle(popup).translate).toBe(beforeClose);
    reopen.finish();
    await expect(popup.inert).toBe(false);
    popup.hidePopover();
  },
};

export const ReopenedAfterVeto: Story = {
  play: async ({ canvas }) => {
    const popup = canvas.getByText<HTMLDivElement>("The album is ready.");
    if (popup.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    popup.addEventListener("beforetoggle", (event) => event.preventDefault(), { once: true });
    popup.showPopover();
    const vetoed = !popup.matches(":popover-open");
    popup.showPopover();
    popup.hidePopover();
    const exit = popup.getAnimations().find((animation) => {
      const effect = animation.effect;
      return effect instanceof KeyframeEffect && effect.getKeyframes().some((frame) => "opacity" in frame);
    });
    await expect(vetoed).toBe(true);
    if (!exit) throw new Error("Expected the latest native toggle to animate");
    await expect(exit.playState).not.toBe("idle");
    await expect(popup.inert).toBe(true);
  },
};
