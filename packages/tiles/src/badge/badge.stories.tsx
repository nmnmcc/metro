import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, waitFor } from "storybook/test";

import { createManualScheduler } from "../scheduler/scheduler.js";
import { badgeGlyphLabels, badgeGlyphs, countBadge, glyphBadge } from "./badge-content.js";
import { useBadge } from "./badge-state.js";
import { Badge } from "./badge.js";

const meta = {
  title: "Tiles/Badge",
  component: Badge,
  args: { badge: countBadge(12) },
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A badge shows a count or status icon. Give the count a label in the user's language. If the tile already names it, make the badge decorative.",
      },
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Counts: Story = {
  render: (args) => (
    <div style={{ display: "grid", justifyItems: "start", gap: 10 }}>
      <div>
        Inbox <Badge {...args} labels={{ count: (count) => `${count} unread messages` }} />
      </div>
      <div>
        Updates <Badge badge={countBadge(250)} labels={{ count: (count) => `${count} available updates` }} />
      </div>
      <div lang="ar-EG" dir="rtl">
        الوارد <Badge badge={countBadge(120)} lang="ar-EG" />
      </div>
      <div>
        Drafts <Badge badge={countBadge(5)} lang="" />
      </div>
      <div>
        Deleted <Badge badge={countBadge(2)} aria-label="2 recoverable messages" />
      </div>
      <Button aria-label="Archive, 4 items">
        Archive <Badge badge={countBadge(4)} decorative />
      </Button>
      <div>
        Sent <Badge badge={countBadge(0)} />
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    const count = canvas.getByRole("img", { name: "12 unread messages" });
    await expect(count).toHaveTextContent("12");
    await expect(count.getAnimations()).toHaveLength(0);
    await expect(canvas.getByRole("img", { name: "250 available updates" })).toHaveTextContent("99+");
    const arabic = canvas.getByRole("img", { name: "٩٩+" });
    await expect(arabic).toHaveTextContent("٩٩+");
    await expect(arabic.querySelector("bdi")).toHaveAttribute("dir", "ltr");
    await expect(canvas.getByRole("img", { name: new Intl.NumberFormat().format(5) })).toHaveAttribute("lang", "");
    await expect(canvas.getByRole("img", { name: "2 recoverable messages" })).toHaveTextContent("2");
    await expect(canvas.getByRole("button", { name: "Archive, 4 items" })).toHaveTextContent("4");
    await expect(canvas.getAllByRole("img")).toHaveLength(5);
  },
};

function Glyphs(): ReactElement {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 15 }}>
      {badgeGlyphs.map((glyph) => (
        <Badge key={glyph} badge={glyphBadge(glyph)} />
      ))}
    </div>
  );
}

export const DesktopGlyphs: Story = {
  render: () => <Glyphs />,
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("img")).toHaveLength(badgeGlyphs.length);
    await Promise.all(
      badgeGlyphs.map((glyph) => expect(canvas.getByRole("img", { name: badgeGlyphLabels[glyph] })).toBeVisible()),
    );
  },
};

export const PhoneGlyphs: Story = {
  parameters: { platform: "phone" },
  render: () => <Glyphs />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Alert" })).toBeVisible();
    await expect(canvas.getByRole("img", { name: "Attention" })).toBeVisible();
    await expect(canvas.getAllByRole("img")).toHaveLength(2);
  },
};

function BadgeUpdates(): ReactElement {
  const [scheduler] = useState(createManualScheduler);
  const [badge, store] = useBadge({ scheduler });
  const [animate, setAnimate] = useState(true);
  return (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      <div>
        Inbox <Badge badge={badge} animate={animate} />
      </div>
      <div className="sb-metro-actions">
        <Button onClick={() => store.set(countBadge(7), { expires: scheduler.now() + 1000 })}>Add messages</Button>
        <Button onClick={() => store.set(glyphBadge("alert"))}>Show alert</Button>
        <Button onClick={() => scheduler.advance(1000)}>Advance time</Button>
        <Button onClick={store.clear}>Clear badge</Button>
        <Button onClick={() => setAnimate(!animate)} aria-pressed={animate}>
          Animate updates
        </Button>
      </div>
    </div>
  );
}

export const Updates: Story = {
  render: () => <BadgeUpdates />,
  play: async ({ canvas, userEvent }) => {
    const add = canvas.getByRole("button", { name: "Add messages" });
    const alert = canvas.getByRole("button", { name: "Show alert" });
    const time = canvas.getByRole("button", { name: "Advance time" });
    const animate = canvas.getByRole("button", { name: "Animate updates" });

    await expect(canvas.queryByRole("img")).toBeNull();
    await userEvent.tab();
    await expect(add).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const count = canvas.getByRole("img", { name: "7" });
    const originalMotion = count.getAnimations();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const durations = originalMotion.map((animation) => animation.effect?.getComputedTiming().duration);
      await expect(durations).toEqual(expect.arrayContaining([367, 1333]));
    }
    await userEvent.click(alert);
    await expect(canvas.queryByRole("img", { name: "7" })).toBeNull();
    await expect(
      canvas
        .getByRole("img", { name: "Alert" })
        .getAnimations()
        .some((animation) => originalMotion.includes(animation)),
    ).toBe(false);
    await userEvent.click(time);
    await waitFor(() => expect(canvas.getByRole("img", { name: "Alert" })).toBeVisible());

    await userEvent.click(add);
    time.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.queryByRole("img")).toBeNull();
    await expect(time).toHaveFocus();

    await userEvent.click(animate);
    await userEvent.click(alert);
    await expect(canvas.getByRole("img", { name: "Alert" }).getAnimations()).toHaveLength(0);
  },
};
