import { Button, Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Fragment, useState } from "react";
import type { CSSProperties } from "react";
import { expect, fireEvent, fn, spyOn, waitFor } from "storybook/test";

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
  await Promise.all(timed.map((animation) => animation.finished.catch(() => null)));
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
    const march = canvas.getByRole("button", { name: /March 2026/u });
    await waitFor(() => expect(march).toBeVisible());
    await userEvent.click(march);
    await waitFor(() => expect(canvas.getByRole("heading", { name: "March 2026" })).toHaveFocus());
    await expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(canvas.getByRole("button", { name: /March 2026/u, hidden: true })).not.toBeVisible());
    await animationsDone();
  },
};

/** Ctrl + Minus zooms out with focus on the group in view; Ctrl + Plus zooms back in. */
export const Keyboard: Story = {
  play: async ({ args, canvas, userEvent }) => {
    canvas.getAllByRole("link", { name: "Photo 1" })[0]?.focus();
    await userEvent.keyboard("{Control>}-{/Control}");
    await waitFor(() => expect(canvas.getByRole("button", { name: /January 2026/u })).toHaveFocus());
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
  play: async ({ args, canvas, canvasElement }) => {
    const stage = canvas.getByRole("heading", { name: "January 2026" });
    fireEvent.wheel(stage, { deltaY: 100, ctrlKey: true });
    await waitFor(() => expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(true));
    const overview = canvasElement.querySelector(".metro-semantic-zoom-overview");
    const scale = overview
      ?.getAnimations()
      .find(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.getKeyframes().some((frame) => "scale" in frame),
      );
    if (scale) scale.pause();
    const group = canvas.getByRole("button", { name: /January 2026/u });
    fireEvent.wheel(group, { deltaY: 100, ctrlKey: true });
    if (scale) await expect(overview?.getAnimations()).toContain(scale);
    fireEvent.wheel(group, { deltaY: -100, ctrlKey: true });
    await waitFor(() => expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(false));
    await waitFor(() => expect(stage).toHaveFocus());
    await expect(args.onZoomedOutChange).toHaveBeenCalledTimes(2);
    await animationsDone();
  },
};

/** Zooming with the pointer keeps the group under it even if a different group has keyboard focus. */
export const PointerAnchor: Story = {
  play: async ({ canvas }) => {
    const january = canvas.getByRole("heading", { name: "January 2026" });
    const april = canvas.getByRole("heading", { name: "April 2026" });
    january.focus({ preventScroll: true });
    april.scrollIntoView({ block: "center", behavior: "instant" });
    const bounds = april.getBoundingClientRect();
    fireEvent.wheel(april, {
      deltaY: 100,
      ctrlKey: true,
      clientX: bounds.left + bounds.width / 2,
      clientY: bounds.top + bounds.height / 2,
    });
    await waitFor(() => expect(canvas.getByRole("button", { name: /April 2026/u })).toHaveFocus());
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
    await expect(button?.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
    button?.click();
    await waitFor(() => expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(true));
    await animationsDone();
  },
};

/** The keyboard shortcut has a focusable entry point even when the item view contains only text. */
export const KeyboardWithoutSwitch: Story = {
  render: ({ showOverviewLabel: _overview, showItemsLabel: _items, ...args }) => (
    <SemanticZoom {...args}>
      <section data-metro-anchor="m1">
        <h2>January 2026</h2>
        <p>Four photos in the archive.</p>
      </section>
    </SemanticZoom>
  ),
  play: async ({ canvas, userEvent }) => {
    const collection = canvas.getByRole("group", { name: "Months" });
    await userEvent.tab();
    await expect(collection).toHaveFocus();
    await userEvent.keyboard("{Control>}-{/Control}");
    await waitFor(() => expect(canvas.getByRole("button", { name: /January 2026/u })).toHaveFocus());
    await userEvent.keyboard("{Control>}={/Control}");
    await waitFor(() => expect(canvas.getByRole("heading", { name: "January 2026" })).toHaveFocus());
    await animationsDone();
  },
};

/** The app can change the view while the user is working in a group. */
export const Controlled: Story = {
  render: function ControlledZoom(args) {
    const [zoomedOut, setZoomedOut] = useState(false);
    return (
      <div className="sb-metro-stack">
        <div className="sb-metro-actions">
          <Button onClick={() => setZoomedOut(!zoomedOut)}>Change app view</Button>
        </div>
        <SemanticZoom {...args} zoomedOut={zoomedOut} onZoomedOutChange={setZoomedOut} />
      </div>
    );
  },
  play: async ({ canvas }) => {
    const changer = canvas.getByRole("button", { name: "Change app view" });
    const april = canvas.getByRole("heading", { name: "April 2026" });
    april.focus();
    fireEvent.click(changer);
    await waitFor(() => expect(canvas.getByRole("button", { name: /April 2026/u })).toHaveFocus());
    fireEvent.click(changer);
    await waitFor(() => expect(april).toHaveFocus());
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
    const heading = canvas.getByRole("heading", { name: "January 2026" });
    heading.focus();
    await userEvent.keyboard("{Control>}-{/Control}");
    const wheel = new WheelEvent("wheel", { bubbles: true, cancelable: true, ctrlKey: true, deltaY: 100 });
    await expect(heading.dispatchEvent(wheel)).toBe(true);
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
    await waitFor(() => expect(canvas.getByRole("button", { name: /February 2026/u })).toBeVisible());
    await animationsDone();
  },
};

async function checkFadeHandoff(stage: HTMLElement, outgoing: HTMLElement, trigger: HTMLElement): Promise<void> {
  fireEvent.click(trigger);
  const fade = outgoing
    .getAnimations()
    .find(
      ({ effect }) => effect instanceof KeyframeEffect && effect.getKeyframes().some((frame) => "opacity" in frame),
    );
  if (!fade) throw new Error("Expected an outgoing fade");
  const hiddenOnRelease: boolean[] = [];
  const cancel = fade.cancel.bind(fade);
  const release = spyOn(fade, "cancel").mockImplementation(() => {
    cancel();
    hiddenOnRelease.push(outgoing.hasAttribute("hidden") || getComputedStyle(outgoing).opacity === "0");
  });
  try {
    for (const animation of stage.getAnimations({ subtree: true })) animation.finish();
    await waitFor(() => expect(outgoing).toHaveAttribute("hidden"));
    expect(hiddenOnRelease).toEqual([true]);
  } finally {
    release.mockRestore();
  }
}

/** The faded view stays transparent until it is hidden, in either direction. */
export const FadeHandoff: Story = {
  play: async ({ canvasElement, canvas }) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const stage = canvasElement.querySelector<HTMLElement>(".metro-semantic-zoom-stage");
    const itemView = stage?.querySelector<HTMLElement>(".metro-semantic-zoom-items");
    const overview = stage?.querySelector<HTMLElement>(".metro-semantic-zoom-overview");
    if (!stage || !itemView || !overview) throw new Error("Expected both Semantic Zoom views");

    await checkFadeHandoff(stage, itemView, canvas.getByRole("button", { name: "Show groups" }));
    await checkFadeHandoff(stage, overview, canvas.getByRole("button", { name: /March 2026/u }));
    await expect(canvas.getByRole("heading", { name: "March 2026" })).toHaveFocus();
  },
};

export const PhoneFadeHandoff: Story = { ...FadeHandoff, parameters: { platform: "phone" } };

/** Removing the outgoing view after the fade keeps the stage and scroll position. */
export const DifferentViewHeights: Story = {
  render: (args) => (
    <div style={{ blockSize: 320, overflowY: "auto" }}>
      <SemanticZoom {...args} />
    </div>
  ),
  play: async ({ canvasElement, canvas }) => {
    const stage = canvasElement.querySelector<HTMLElement>(".metro-semantic-zoom-stage");
    const overview = stage?.querySelector<HTMLElement>(".metro-semantic-zoom-overview");
    const scroller = stage?.parentElement?.parentElement;
    if (!stage || !overview || !scroller) throw new Error("Expected both Semantic Zoom views and their scroller");
    const itemHeight = stage.offsetHeight;
    const june = canvas.getByRole("heading", { name: "June 2026" });
    june.focus({ preventScroll: true });
    scroller.scrollTop = scroller.scrollHeight;
    expect(scroller.scrollTop).toBeGreaterThan(0);

    fireEvent.click(canvas.getByRole("button", { name: "Show groups" }));
    const running = stage.getAnimations({ subtree: true });
    for (const animation of running) animation.pause();
    await expect(canvas.getByRole("button", { name: "Show photos" })).toHaveAttribute("aria-pressed", "true");
    const overviewHeight = overview.offsetHeight;
    const scrollHeight = scroller.scrollHeight;
    const scrollTop = scroller.scrollTop;
    await expect(overviewHeight).toBeLessThan(itemHeight);
    await expect(stage.offsetHeight).toBe(overviewHeight);

    for (const animation of running) animation.finish();
    await waitFor(() => expect(stage.querySelector(".metro-semantic-zoom-items")).toHaveAttribute("hidden"));
    await expect(stage.offsetHeight).toBe(overviewHeight);
    expect(scroller.scrollHeight).toBe(scrollHeight);
    expect(scroller.scrollTop).toBe(scrollTop);
  },
};

const anchoredItems = (
  <div style={{ display: "grid", gap: 40 }}>
    {groups.slice(0, 3).map((group) => (
      <section key={group.id} data-metro-anchor={group.id}>
        <Text as="h2" textStyle="title" tabIndex={-1}>
          {group.label}
        </Text>
        {["a", "b"].map((key) => (
          <a key={key} href={`#${group.id}-${key}`} data-metro-anchor={`${group.id}-${key}`} style={photo}>
            {`${group.label} photo ${key}`}
          </a>
        ))}
      </section>
    ))}
  </div>
);

/** Items with their own `data-metro-anchor` (for view restore) still zoom out to their group. */
export const ItemAnchors: Story = {
  args: { children: anchoredItems },
  play: async ({ args, canvas, userEvent }) => {
    canvas.getByRole("link", { name: "February 2026 photo b" }).focus();
    await userEvent.keyboard("{Control>}-{/Control}");
    await expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(true);
    await waitFor(() => expect(canvas.getByRole("button", { name: /February 2026/u })).toHaveFocus());
    await animationsDone();
  },
};

/** In a pane with a fixed height, the stage and the showing view fill it, so a full-height child gets a size. */
export const FillsHeight: Story = {
  render: ({ showOverviewLabel: _overview, showItemsLabel: _items, ...args }) => (
    <SemanticZoom {...args} style={{ blockSize: 300 }}>
      <div data-fill="" style={{ blockSize: "100%", overflow: "auto" }}>
        {items}
      </div>
    </SemanticZoom>
  ),
  play: ({ canvasElement }) => {
    const fill = canvasElement.querySelector<HTMLElement>("[data-fill]");
    expect(Math.round(fill?.getBoundingClientRect().height ?? 0)).toBe(300);
  },
};

const flatItems = (
  <div style={{ display: "grid", gap: 10 }}>
    {groups.slice(0, 3).map((group) => (
      <Fragment key={group.id}>
        <Text as="h2" textStyle="title" data-metro-anchor={group.id}>
          {group.label}
        </Text>
        {["a", "b", "c"].map((name) => (
          <div key={name} data-metro-group-anchor={group.id}>
            <a href={`#${group.id}-${name}`} data-metro-anchor={`${group.id}-${name}`} style={photo}>
              {`${group.label} photo ${name}`}
            </a>
          </div>
        ))}
      </Fragment>
    ))}
  </div>
);

/**
 * In a flat list the headers sit beside their items; items name their group with `data-metro-group-anchor`. Inside
 * the page's main landmark, both views and their controls stay inside it.
 */
export const SiblingHeaders: Story = {
  args: { children: flatItems },
  parameters: { a11y: { config: { rules: [{ id: "region", enabled: true }] } } },
  render: (args) => (
    <main>
      <SemanticZoom {...args} />
    </main>
  ),
  play: async ({ args, canvas, userEvent }) => {
    canvas.getByRole("link", { name: "March 2026 photo b" }).focus();
    await userEvent.keyboard("{Control>}-{/Control}");
    await expect(args.onZoomedOutChange).toHaveBeenLastCalledWith(true);
    await waitFor(() => expect(canvas.getByRole("button", { name: /March 2026/u })).toHaveFocus());
    await animationsDone();
  },
};

export const AnchorsInScrolledPane: Story = {
  args: { children: flatItems },
  render: (args) => (
    <div data-scroll-pane="" style={{ marginBlockStart: 240, blockSize: 160, overflow: "auto" }}>
      <SemanticZoom {...args} />
    </div>
  ),
  play: async ({ canvas, userEvent, canvasElement }) => {
    const pane = canvasElement.querySelector<HTMLElement>("[data-scroll-pane]");
    if (!pane) throw new Error("Expected a scroll pane");
    const march = canvas.getByRole("heading", { name: "March 2026" });
    const toggle = canvas.getByRole("button", { name: "Show groups" });
    toggle.focus({ preventScroll: true });
    pane.scrollTop += march.getBoundingClientRect().top - pane.getBoundingClientRect().top;

    await userEvent.keyboard("{Control>}-{/Control}");
    await waitFor(() => expect(canvas.getByRole("button", { name: /March 2026/u })).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(march).toHaveFocus());
    await userEvent.tab();
    await expect(canvas.getByRole("link", { name: "March 2026 photo a" })).toHaveFocus();
    await animationsDone();
  },
};
