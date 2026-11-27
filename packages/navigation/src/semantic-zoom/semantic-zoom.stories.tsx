import { Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties } from "react";
import { expect, fireEvent, fn, waitFor } from "storybook/test";
import { Hub, HubSection } from "../hub/hub.js";
import { SemanticZoom } from "./semantic-zoom.js";

const months = ["January 2026", "February 2026", "March 2026", "April 2026", "May 2026", "June 2026"];
const groups = months.map((label, index) => ({ id: `m${index + 1}`, label, summary: `${4 + index} photos` }));

const photo: CSSProperties = {
  display: "grid",
  alignContent: "end",
  blockSize: 120,
  padding: 8,
  color: "var(--metro-on-accent)",
  background: "var(--metro-accent)",
  textDecoration: "none",
};

const items = (
  <div style={{ display: "grid", gap: 40 }}>
    {groups.map((group, index) => (
      <section key={group.id} data-metro-anchor={group.id}>
        <Text as="h2" textStyle="title" tabIndex={-1}>
          {group.label}
        </Text>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 10 }}>
          {Array.from({ length: 4 + index }, (_, photoIndex) => (
            <a key={String(photoIndex)} href={`#${group.id}-${photoIndex}`} style={photo}>
              {`Photo ${photoIndex + 1}`}
            </a>
          ))}
        </div>
      </section>
    ))}
  </div>
);

/** Waits for the view switch so the accessibility check sees the resting views. */
async function animationsDone(): Promise<void> {
  const timed = document.getAnimations().filter((animation) => animation.timeline === document.timeline);
  await Promise.all(timed.map((animation) => animation.finished.catch(() => undefined)));
}

const meta = {
  title: "Navigation/SemanticZoom",
  component: SemanticZoom,
  args: {
    label: "Months",
    groups,
    children: items,
    showOverviewLabel: "Show groups",
    showItemsLabel: "Show photos",
    onZoomedOutChange: fn(),
  },
  parameters: { layout: "padded" },
} satisfies Meta<typeof SemanticZoom>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The overview switch shows the groups; picking a group returns to the items with it in view and focused. */
export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show groups" }));
    await expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(true);
    const march = canvas.getByRole("button", { name: /March 2026/ });
    await waitFor(() => expect(march).toBeVisible());
    await userEvent.click(march);
    await waitFor(() => expect(canvas.getByRole("heading", { name: "March 2026" })).toHaveFocus());
    await expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(canvas.getByRole("button", { name: /March 2026/, hidden: true })).not.toBeVisible());
    await animationsDone();
  },
};

/** Ctrl + Minus zooms out with focus on the group in view; Ctrl + Plus zooms back in. */
export const Keyboard: Story = {
  play: async ({ args, canvas, userEvent }) => {
    canvas.getAllByRole("link", { name: "Photo 1" })[0]?.focus();
    await userEvent.keyboard("{Control>}-{/Control}");
    await waitFor(() => expect(canvas.getByRole("button", { name: /January 2026/ })).toHaveFocus());
    await expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Control>}={/Control}");
    await waitFor(() => expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(false));
    await waitFor(() => expect(canvas.getByRole("heading", { name: "January 2026" })).toHaveFocus());
    await animationsDone();
  },
};

/** Ctrl + wheel: down zooms out, up zooms in. */
export const ControlWheel: Story = {
  play: async ({ args, canvas }) => {
    const stage = canvas.getByRole("heading", { name: "January 2026" });
    fireEvent.wheel(stage, { deltaY: 100, ctrlKey: true });
    await waitFor(() => expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(true));
    fireEvent.wheel(canvas.getByRole("button", { name: /January 2026/ }), { deltaY: -100, ctrlKey: true });
    await waitFor(() => expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(false));
    await animationsDone();
  },
};

/** Desktop: moving the mouse reveals the zoom-out button at the bottom end corner. */
export const ZoomOutButton: Story = {
  render: ({ showOverviewLabel: _overview, showItemsLabel: _items, ...args }) => <SemanticZoom {...args} />,
  play: async ({ args, canvasElement, canvas }) => {
    const button = canvasElement.querySelector<HTMLButtonElement>(".metro-semantic-zoom-button");
    await expect(button).toHaveAttribute("data-state", "hidden");
    const target = canvas.getByRole("heading", { name: "January 2026" });
    fireEvent.pointerMove(target, { pointerType: "mouse", clientX: 10, clientY: 10 });
    fireEvent.pointerMove(target, { pointerType: "mouse", clientX: 40, clientY: 40 });
    await waitFor(() => expect(button).toHaveAttribute("data-state", "visible"));
    button?.click();
    await waitFor(() => expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(true));
    await animationsDone();
  },
};

/** Two-finger pinch closer zooms out. */
export const Pinch: Story = {
  play: async ({ args, canvas }) => {
    const target = canvas.getByRole("heading", { name: "January 2026" });
    const touch = (type: string, pointerId: number, clientX: number) =>
      fireEvent(
        target,
        new PointerEvent(type, {
          pointerId,
          pointerType: "touch",
          clientX,
          clientY: 100,
          bubbles: true,
          cancelable: true,
        }),
      );
    touch("pointerdown", 1, 100);
    touch("pointerdown", 2, 300);
    for (const step of [1, 2, 3]) {
      touch("pointermove", 1, 100 + step * 20);
      touch("pointermove", 2, 300 - step * 20);
    }
    touch("pointerup", 1, 160);
    touch("pointerup", 2, 240);
    await waitFor(() => expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(true));
    await animationsDone();
  },
};

/** A locked Semantic Zoom keeps its view. */
export const Locked: Story = {
  args: { locked: true },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "Show groups" })).toBeDisabled();
    canvas.getAllByRole("link", { name: "Photo 1" })[0]?.focus();
    await userEvent.keyboard("{Control>}-{/Control}");
    await expect(args.onZoomedOutChange).not.toHaveBeenCalled();
  },
};

/** A hub as the item view: its sections are the groups (`value` becomes the anchor). */
export const WithHub: Story = {
  args: {
    groups: [
      { id: "recent", label: "Recent" },
      { id: "albums", label: "Albums" },
    ],
    children: (
      <Hub label="Library">
        <HubSection header="Recent" value="recent">
          <Text as="p">Recent photos.</Text>
        </HubSection>
        <HubSection header="Albums" value="albums">
          <Text as="p">All albums.</Text>
        </HubSection>
      </Hub>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show groups" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Albums" }));
    await waitFor(() => expect(canvas.getByRole("heading", { name: "Albums" })).toBeVisible());
    await animationsDone();
  },
};

/** Phone: the views cross-fade; there is no hover button. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvasElement, canvas, userEvent }) => {
    await expect(canvasElement.querySelector(".metro-semantic-zoom-button")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Show groups" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: /February 2026/ })).toBeVisible());
    await animationsDone();
  },
};
