import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { readView, restoreView } from "./view.js";

const meta = { title: "Core/View History" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const AxisChange: Story = {
  render: () => (
    <div data-testid="reader">
      <div
        data-metro-pan=""
        data-testid="reader-pan"
        style={{ display: "flex", maxInlineSize: 320, overflowX: "auto" }}
      >
        <header data-metro-anchor="lead" style={{ flex: "0 0 380px", minBlockSize: "100vh" }}>
          <h1 data-metro-page-heading="" id="history-headline" tabIndex={-1}>
            A coast in spring
          </h1>
        </header>
        <p data-metro-anchor="body" style={{ flex: "0 0 380px", minBlockSize: "100vh", margin: 0 }}>
          The tide had gone out by the time we reached the beach.
        </p>
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    const reader = canvas.getByTestId("reader");
    const pan = canvas.getByTestId("reader-pan");
    const heading = canvas.getByRole("heading", { name: "A coast in spring" });
    const paragraph = canvas.getByText("The tide had gone out by the time we reached the beach.");

    heading.focus({ preventScroll: true });
    await expect(readView(reader).anchor).toBe("lead");

    pan.scrollTo({ left: 380, behavior: "instant" });
    await expect(heading).toHaveFocus();
    const snapshot = readView(reader);
    await expect(snapshot).toMatchObject({ axis: "horizontal", anchor: "body", focus: "history-headline" });

    heading.blur();
    pan.style.display = "block";
    pan.style.overflowX = "visible";
    restoreView(reader, snapshot);
    await expect(paragraph).toHaveFocus();
    await expect(paragraph.getBoundingClientRect().top).toBeCloseTo(0, 0);
  },
};
