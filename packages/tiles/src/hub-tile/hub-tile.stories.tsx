import { Button } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { ReactElement } from "react";
import { expect, fireEvent, fn, waitFor } from "storybook/test";

import { createManualScheduler } from "../scheduler/scheduler.js";
import { createHubTileAnimator } from "./hub-tile-animator.js";
import { HubTile } from "./hub-tile.js";

const image = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><path fill="#8ac8e2" d="M0 0h180v180H0z"/><path fill="#214d54" d="m0 115 54-71 32 40 34-30 60 61v65H0z"/></svg>',
)}`;

const meta = {
  title: "Tiles/HubTile",
  component: HubTile,
  parameters: { platform: "phone" },
  args: { title: "Photos", image, onClick: fn() },
} satisfies Meta<typeof HubTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SizesAndActions: Story = {
  render: (args) => (
    <div className="sb-metro-actions" style={{ alignItems: "start" }}>
      <HubTile {...args} frozen />
      <HubTile {...args} title="People" size="small" href="#people" />
      <HubTile {...args} title="Travel" frozen size="medium" />
      <HubTile {...args} title="Collections" frozen size="large" />
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const photos = canvas.getByRole("button", { name: "Photos" });
    const people = canvas.getByRole("link", { name: "People" });
    await expect(people).toHaveAttribute("href", "#people");
    await expect(people.getBoundingClientRect().width).toBeGreaterThanOrEqual(48);
    await expect(canvas.getByRole("button", { name: "Collections" }).getBoundingClientRect().width).toBeGreaterThan(
      canvas.getByRole("button", { name: "Travel" }).getBoundingClientRect().width,
    );
    photos.closest<HTMLElement>(".sb-metro")?.focus();
    await userEvent.tab();
    await expect(photos).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onClick).toHaveBeenCalledOnce();
    await userEvent.tab();
    await expect(people).toHaveFocus();
  },
};

export const UnavailableActions: Story = {
  args: { onClick: fn() },
  render: (args) => (
    <div className="sb-metro-actions">
      <HubTile {...args} aria-disabled="true" title="Archived photos" href="#archive" />
      <HubTile aria-disabled title="No camera" onClick={args.onClick} />
      <Button>Next action</Button>
    </div>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const link = canvas.getByRole("link", { name: "Archived photos" });
    const button = canvas.getByRole("button", { name: "No camera" });
    await expect(link).not.toHaveAttribute("href");
    await expect(button).toBeDisabled();
    await expect(button.querySelector(".metro-hub-tile-front-label")).toHaveTextContent("No camera");
    await fireEvent.click(link);
    await fireEvent.click(button);
    await expect(args.onClick).not.toHaveBeenCalled();
    link.closest<HTMLElement>(".sb-metro")?.focus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Next action" })).toHaveFocus();
  },
};

export const ImageFallback: Story = {
  args: { image: "data:image/png,invalid", title: "Travel", frozen: true },
  play: async ({ canvas }) => {
    const tile = canvas.getByRole("button", { name: "Travel" });
    await waitFor(() => expect(tile.querySelector(".metro-hub-tile-front-label")).toHaveTextContent("Travel"));
  },
};

const zeroRandom = (): number => 0;

async function waitForVisibleTiles(...tiles: HTMLElement[]): Promise<void> {
  await new Promise<void>((resolve) => {
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      if (visible.size !== tiles.length) return;
      observer.disconnect();
      requestAnimationFrame(() => resolve());
    });
    for (const tile of tiles) observer.observe(tile);
  });
}

function CadenceFixture(): ReactElement {
  const [clock] = useState(createManualScheduler);
  const [animator] = useState(() => createHubTileAnimator({ scheduler: { ...clock, random: zeroRandom } }));
  const [mounted, setMounted] = useState(true);
  const [href, setHref] = useState<string>();
  const [paused, setPaused] = useState(false);
  const [notification, setNotification] = useState(true);
  return (
    <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
      {mounted && (
        <div className="sb-metro-actions" data-orientation="vertical">
          <HubTile animator={animator} size="small" title="Static photo" image={image} />
          <HubTile animator={animator} href={href} group="photos" title="Photos" image={image} />
          <HubTile
            animator={animator}
            aria-label={notification ? "Photo updates, 3 new photos" : "Photo updates"}
            image={image}
            showNotification
            notification={notification ? "3 new photos" : ""}
          />
        </div>
      )}
      <div className="sb-metro-actions">
        <Button onClick={() => clock.advance(2499)}>Advance 2499 ms</Button>
        <Button onClick={() => clock.advance(1)}>Advance 1 ms</Button>
        <Button onClick={clock.runNext}>Next tick</Button>
        <Button
          onClick={() => {
            if (paused) animator.unfreezeGroup("photos");
            else animator.freezeGroup("photos");
            setPaused(!paused);
          }}
        >
          {paused ? "Resume photos" : "Freeze photos"}
        </Button>
        <Button onClick={() => setHref((value) => (value ? undefined : "#photos"))}>Change tile action</Button>
        <Button onClick={() => setNotification((value) => !value)}>Toggle notification</Button>
        <Button onClick={() => setMounted((value) => !value)}>Toggle tile mounting</Button>
      </div>
    </div>
  );
}

export const Cadence: Story = {
  render: () => <CadenceFixture />,
  play: async ({ canvas, userEvent }) => {
    const photos = canvas.getByRole("button", { name: /^Photos$/u });
    const staticPhoto = canvas.getByRole("button", { name: "Static photo" });
    const updates = canvas.getByRole("button", { name: /^Photo updates/u });
    await waitForVisibleTiles(photos, updates);
    await expect(photos).toHaveAttribute("data-state", "expanded");
    await expect(photos.getAnimations({ subtree: true })).toHaveLength(0);
    await userEvent.click(canvas.getByRole("button", { name: "Advance 2499 ms" }));
    await expect(photos).toHaveAttribute("data-state", "expanded");
    await userEvent.click(canvas.getByRole("button", { name: "Advance 1 ms" }));
    await expect(photos).toHaveAttribute("data-state", "semiexpanded");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const panel = photos.querySelector<HTMLElement>(".metro-hub-tile-panel");
      const track = panel?.getAnimations().find((animation) => animation.effect instanceof KeyframeEffect)?.effect;
      await expect(track).toBeInstanceOf(KeyframeEffect);
      if (track instanceof KeyframeEffect)
        await expect(track.getKeyframes().at(-1)?.["translate"]).toMatch(/-22\.83%$/u);
    }
    await expect(staticPhoto).toHaveAttribute("data-state", "expanded");
    await expect(updates).toHaveAttribute("data-state", "expanded");
    await userEvent.click(canvas.getByRole("button", { name: "Next tick" }));
    await expect(updates).toHaveAttribute("data-state", "flipped");
    await userEvent.click(canvas.getByRole("button", { name: "Toggle notification" }));
    await expect(updates).toHaveAttribute("data-state", "expanded");
    await expect(updates.getAnimations({ subtree: true })).toHaveLength(0);
    await expect(updates).toHaveAccessibleName("Photo updates");
    await userEvent.click(canvas.getByRole("button", { name: "Freeze photos" }));
    await expect(photos).toHaveAttribute("data-frozen");
    const next = canvas.getByRole("button", { name: "Next tick" });
    for (let index = 0; index < 5; index++) next.click();
    await expect(photos).toHaveAttribute("data-state", "semiexpanded");
    await userEvent.click(canvas.getByRole("button", { name: "Resume photos" }));
    await expect(photos).not.toHaveAttribute("data-frozen");
    await userEvent.click(canvas.getByRole("button", { name: "Next tick" }));
    await expect(photos).toHaveAttribute("data-state", "collapsed");
    await userEvent.click(canvas.getByRole("button", { name: "Toggle tile mounting" }));
    await waitFor(() => expect(photos).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole("button", { name: "Toggle tile mounting" }));
    await expect(canvas.getByRole("button", { name: /^Photos$/u })).toHaveAttribute("data-state", "expanded");
  },
};

export const FocusAfterActionChange: Story = {
  render: () => <CadenceFixture />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Change tile action" }));
    const link = canvas.getByRole("link", { name: "Photos" });
    const updates = canvas.getByRole("button", { name: "Photo updates, 3 new photos" });
    await waitForVisibleTiles(link, updates);
    canvas.getByRole("button", { name: "Static photo" }).focus();
    await userEvent.tab();
    await expect(link).toHaveFocus();
    canvas.getByRole("button", { name: "Advance 2499 ms" }).click();
    canvas.getByRole("button", { name: "Advance 1 ms" }).click();
    await expect(link).toHaveAttribute("data-state", "expanded");
    await expect(updates).toHaveAttribute("data-state", "flipped");
    await userEvent.tab();
    await expect(updates).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Next tick" }));
    await expect(link).toHaveAttribute("data-state", "semiexpanded");
  },
};
