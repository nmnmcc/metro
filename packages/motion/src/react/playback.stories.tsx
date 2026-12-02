import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { expect } from "storybook/test";

import { readingOrder, reducedMotion, startMotion } from "../primitives/run.js";

function PlaybackTarget(): ReactElement {
  return (
    <section>
      <div style={{ opacity: 0.75, translate: "20px" }}>Album cover</div>
      <div dir="rtl" style={{ display: "flex" }}>
        <span dir="ltr">First item</span>
        <span>Second item</span>
      </div>
      <iframe title="Embedded album" sandbox="allow-same-origin" hidden />
    </section>
  );
}

const meta = { title: "Motion/Playback", component: PlaybackTarget } satisfies Meta<typeof PlaybackTarget>;
export default meta;
type Story = StoryObj<typeof meta>;

function pauseAt(element: HTMLElement, time: number): Animation {
  const animation = element.getAnimations().at(0);
  if (!animation) throw new Error("Expected a running animation");
  animation.pause();
  animation.currentTime = time;
  return animation;
}

export const HeldEndState: Story = {
  play: async ({ canvas }) => {
    if (reducedMotion()) return;
    const element = canvas.getByText("Album cover");
    const timing = { duration: 1000, fill: "both" } satisfies KeyframeAnimationOptions;
    const original = startMotion(element, [{ opacity: 0.75 }, { opacity: 0.65 }], timing);
    pauseAt(element, 1000).finish();
    await expect(original.finished).resolves.toBe(true);
    await expect(getComputedStyle(element).opacity).toBe("0.65");

    const replacement = startMotion(element, [{ opacity: 0 }, { opacity: 1 }], timing);
    const animation = pauseAt(element, 0);
    original.cancel();
    await expect(getComputedStyle(element).opacity).toBe("0.65");
    animation.finish();
    await expect(replacement.finished).resolves.toBe(true);
    replacement.cancel();
    await expect(getComputedStyle(element).opacity).toBe("0.75");
  },
};

export const InterruptedAdditiveTrack: Story = {
  play: async ({ canvas }) => {
    if (reducedMotion()) return;
    const element = canvas.getByText("Album cover");
    const timing = { duration: 1000, fill: "both" } satisfies KeyframeAnimationOptions;
    const outgoing = startMotion(
      element,
      [
        { translate: "4px", composite: "add" },
        { translate: "24px", composite: "add" },
      ],
      timing,
    );
    pauseAt(element, 500);
    await expect(getComputedStyle(element).translate).toBe("34px");

    const incoming = startMotion(element, [{ translate: "24px" }, { translate: "0px" }], {
      ...timing,
      composite: "add",
    });
    const animation = pauseAt(element, 0);
    await expect(outgoing.finished).resolves.toBe(false);
    await expect(getComputedStyle(element).translate).toBe("34px");
    animation.finish();
    await expect(incoming.finished).resolves.toBe(true);
    await expect(getComputedStyle(element).translate).toBe("20px");
    incoming.cancel();
  },
};

export const EmbeddedDocumentAndReadingOrder: Story = {
  play: async ({ canvas }) => {
    const first = canvas.getByText("First item");
    const second = canvas.getByText("Second item");
    await expect(readingOrder([second, first])).toEqual([first, second]);

    const frame = canvas.getByTitle<HTMLIFrameElement>("Embedded album");
    const document = frame.contentDocument;
    if (!document) throw new Error("Expected an embedded document");
    const item = document.createElement("div");
    document.body.append(item);
    try {
      const playback = startMotion(item, [{ opacity: 1 }, { opacity: 0.5 }], { duration: 0, fill: "forwards" });
      await expect(playback.finished).resolves.toBe(true);
      await expect(item.style.opacity).toBe("0.5");
      playback.cancel();
      await expect(item.style.opacity).toBe("");

      const replaced = startMotion(item, [{ opacity: 0.5 }], { duration: 0, fill: "forwards" });
      item.style.opacity = "0.75";
      replaced.cancel();
      await expect(item.style.opacity).toBe("0.75");
    } finally {
      item.remove();
    }
  },
};
