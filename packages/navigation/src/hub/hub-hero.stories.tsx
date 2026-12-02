import { Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, waitFor } from "storybook/test";

import { Page } from "../page/page.js";
import { HubHero } from "./hub-hero.js";
import { Hub, HubSection } from "./hub.js";

function Window({ width, children }: { width: number; children: ReactNode }) {
  return (
    <div data-window="" style={{ container: "metro / inline-size", inlineSize: width }}>
      {children}
    </div>
  );
}

function TravelHub() {
  return (
    <Hub label="Travel home">
      <HubHero label="Featured destination" value="hero">
        <div
          className="metro-on-media metro-on-media--scrim"
          style={{ position: "absolute", insetInline: 0, insetBlockEnd: 60, padding: "1rem 7.5rem" }}
        >
          <a href="#lisbon" style={{ color: "inherit" }}>
            Lisbon, Portugal
          </a>
        </div>
      </HubHero>
      <HubSection header="Featured" value="featured" style={{ inlineSize: 500 }}>
        <ul style={{ margin: 0, paddingInlineStart: 20 }}>
          <li>
            <a href="#kyoto">Kyoto</a>
          </li>
          <li>
            <a href="#quito">Quito</a>
          </li>
        </ul>
      </HubSection>
      <HubSection header="Magazine" value="magazine" style={{ inlineSize: 500 }}>
        <Text as="p">Ten great walks by the sea.</Text>
      </HubSection>
    </Hub>
  );
}

const meta = {
  title: "Navigation/HubHero",
  component: HubHero,
  args: { label: "Featured destination" },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof HubHero>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Wide: the hero runs from the window's start edge and fills the hub's height. The page title lies over it and
 * turns light; the sections keep the content top.
 */
export const Wide: Story = {
  render: () => (
    <Window width={1366}>
      <Page title="Travel" axis="responsive">
        <TravelHub />
      </Page>
    </Window>
  ),
  play: async ({ canvas, canvasElement }) => {
    const page = canvasElement.querySelector<HTMLElement>(".metro-page");
    const hero = canvas.getByRole("region", { name: "Featured destination" });
    const frame = canvasElement.querySelector("[data-window]")?.getBoundingClientRect();
    await expect(page).toHaveAttribute("data-hero");
    await waitFor(() => expect(page).toHaveAttribute("data-over-hero"));
    expect(Math.round(hero.getBoundingClientRect().left - (frame?.left ?? 0))).toBe(0);
    expect(Math.round(hero.getBoundingClientRect().top - (frame?.top ?? 0))).toBe(0);
    const hub = canvas.getByRole("region", { name: "Travel home" });
    expect(Math.round(hero.getBoundingClientRect().height)).toBe(hub.clientHeight);
    await expect(hero).toHaveAttribute("data-metro-anchor", "hero");
  },
};

export const GrowsToFitContent: Story = {
  render: () => (
    <Window width={1366}>
      <Page title="Travel" axis="responsive">
        <Hub label="Travel home" orientation="horizontal">
          <HubHero label="Featured destination" />
          <HubSection header="Your trip" style={{ inlineSize: 500 }}>
            <div style={{ minBlockSize: "120dvh" }}>Itinerary</div>
            <a href="#booking">Booking details</a>
          </HubSection>
        </Hub>
      </Page>
    </Window>
  ),
  play: async ({ canvas }) => {
    const page = canvas.getByRole("main");
    await waitFor(() => expect(page).toHaveAttribute("data-over-hero"));
    const hub = canvas.getByRole("region", { name: "Travel home" });
    const booking = canvas.getByRole("link", { name: "Booking details" });
    expect(booking.getBoundingClientRect().bottom).toBeLessThanOrEqual(hub.getBoundingClientRect().bottom);
  },
};

/** Once the hub pans past the hero, the title returns to the theme's text color. */
export const PannedPastHero: Story = {
  render: () => (
    <Window width={1366}>
      <Page title="Travel" axis="responsive">
        <TravelHub />
      </Page>
    </Window>
  ),
  play: async ({ canvas, canvasElement }) => {
    const page = canvasElement.querySelector<HTMLElement>(".metro-page");
    const region = canvas.getByRole("region", { name: "Travel home" });
    await waitFor(() => expect(page).toHaveAttribute("data-over-hero"));
    region.scrollTo({ left: region.scrollWidth });
    await waitFor(() => expect(page).not.toHaveAttribute("data-over-hero"));
  },
};

/** Narrow: the hero runs edge to edge above the stacked sections, under the page title. */
export const Narrow: Story = {
  render: () => (
    <Window width={600}>
      <Page title="Travel" axis="responsive">
        <TravelHub />
      </Page>
    </Window>
  ),
  play: async ({ canvas, canvasElement }) => {
    const hero = canvas.getByRole("region", { name: "Featured destination" });
    const frame = canvasElement.querySelector("[data-window]")?.getBoundingClientRect();
    await waitFor(() => expect(canvasElement.querySelector(".metro-page")).toHaveAttribute("data-over-hero"));
    const box = hero.getBoundingClientRect();
    expect(Math.round(box.left - (frame?.left ?? 0))).toBe(0);
    expect(Math.round(box.width)).toBe(600);
  },
};

/** Phone: the title stays above the hub. */
export const Phone: Story = {
  parameters: { platform: "phone" },
  render: () => (
    <Page appTitle="Travel" title="home" axis="responsive">
      <TravelHub />
    </Page>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".metro-page")).not.toHaveAttribute("data-hero");
  },
};
