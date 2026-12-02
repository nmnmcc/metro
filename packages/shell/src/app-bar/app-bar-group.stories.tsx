import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";

import { AppBarGroup, useAppBarGroup } from "./app-bar-group.js";
import type { AppBarGroupProps } from "./app-bar-group.js";
import { AppBar } from "./app-bar.js";
import { AppBarButton } from "./commands.js";
import { AppBarNavItem } from "./nav-item.js";

const sections = ["Home", "Destinations", "Panoramas"] as const;

function swatch(color: string): ReactElement {
  return (
    <svg viewBox="0 0 16 9" preserveAspectRatio="none">
      <rect width="16" height="9" fill={color} />
    </svg>
  );
}

function ShowBars(): ReactElement | null {
  const group = useAppBarGroup();
  if (!group) return null;
  return (
    <button type="button" onClick={() => group.setOpen(!group.open)}>
      {group.open ? "Hide bars" : "Show bars"}
    </button>
  );
}

function TravelPage(args: AppBarGroupProps): ReactElement {
  const canvas = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<string>("Home");
  return (
    <AppBarGroup {...args}>
      <div ref={canvas} style={{ minBlockSize: 240 }}>
        <h1>{page}</h1>
        <a href="#coast" className="sb-tile" style={{ display: "inline-block", padding: 24 }}>
          Coast tile
        </a>
        <p>
          <label>
            Notes <input />
          </label>
        </p>
        <ShowBars />
      </div>
      <AppBar edge="top" label="Navigation" trigger={false}>
        {sections.map((section, index) => (
          <AppBarNavItem
            key={section}
            label={section}
            image={swatch(["#2d5f7a", "#7a5c2d", "#2d7a4a"][index] ?? "#444")}
            current={section === page}
            onClick={() => setPage(section)}
          />
        ))}
      </AppBar>
      <AppBar label="Page commands" canvasRef={canvas} triggerPlacement="corner" triggerLabel="Show commands">
        <AppBarButton icon="refresh" label="Refresh" />
      </AppBar>
    </AppBarGroup>
  );
}

const meta = {
  title: "Shell/AppBarGroup",
  component: AppBarGroup,
  render: (args) => <TravelPage {...args} />,
} satisfies Meta<typeof AppBarGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The navigation bar and the command bar open and close together, from either trigger or the group's state. */
export const OpenTogether: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show commands" }));
    const top = await canvas.findByRole("dialog", { name: "Navigation" });
    const bottom = await canvas.findByRole("dialog", { name: "Page commands" });
    await waitFor(() => {
      expect(top.matches(":popover-open")).toBe(true);
      expect(bottom.matches(":popover-open")).toBe(true);
    });
    const destinations = within(top).getByRole("button", { name: "Destinations" });
    expect(within(top).getByRole("button", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await userEvent.click(destinations);
    expect(canvas.getByRole("heading", { name: "Destinations" })).toBeInTheDocument();
    await waitFor(() => {
      expect(top.matches(":popover-open")).toBe(false);
      expect(bottom.matches(":popover-open")).toBe(false);
    });
    const opener = canvas.getByRole("button", { name: "Show bars" });
    opener.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(top.matches(":popover-open")).toBe(true));
    expect(within(top).getByRole("button", { name: "Destinations" })).toHaveAttribute("aria-current", "page");
    await userEvent.keyboard("{Escape}");
    await expect(opener).toHaveFocus();
  },
};

export const IndependentBars: Story = {
  render: () => (
    <>
      <AppBar edge="top" label="Navigation" defaultOpen sticky trigger={false}>
        <AppBarNavItem label="Destinations" href="#destinations" />
      </AppBar>
      <AppBar label="Page commands" defaultOpen sticky trigger={false}>
        <AppBarButton icon="refresh" label="Refresh" />
      </AppBar>
    </>
  ),
  play: async ({ canvas }) => {
    const top = await canvas.findByRole("dialog", { name: "Navigation" });
    const bottom = await canvas.findByRole("dialog", { name: "Page commands" });
    within(bottom).getByRole("button", { name: "Refresh" }).focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(bottom.matches(":popover-open")).toBe(false));
    await expect(top.matches(":popover-open")).toBe(true);
  },
};

/** A right-click on a tile opens the bars; a right-click in a text field keeps the browser's menu. */
export const RightClick: Story = {
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Notes" });
    expect(fireEvent.contextMenu(field)).toBe(true);
    expect(canvas.queryAllByRole("dialog")).toHaveLength(0);
    const tile = canvas.getByRole("link", { name: "Coast tile" });
    fireEvent.pointerDown(tile, { button: 2 });
    expect(fireEvent.contextMenu(tile)).toBe(false);
    const top = await canvas.findByRole("dialog", { name: "Navigation" });
    await waitFor(() => expect(top.matches(":popover-open")).toBe(true));
    fireEvent.pointerDown(tile, { button: 2 });
    fireEvent.contextMenu(tile);
    await waitFor(() => expect(top.matches(":popover-open")).toBe(false));
  },
};

/**
 * The corner trigger is Metro's minimal bar: a small "…" handle at the bottom end of the window, with no round
 * outline, that keeps clear of most of the canvas. A narrow window stretches it into a strip across the edge.
 */
export const CornerTrigger: Story = {
  play: ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole("button", { name: "Show commands" });
    const view = canvasElement.ownerDocument.documentElement;
    const box = trigger.getBoundingClientRect();
    const style = getComputedStyle(trigger);
    expect(style.position).toBe("fixed");
    expect(style.borderBlockStartWidth).toBe("0px");
    expect(trigger.querySelectorAll(".metro-app-bar-dots > span")).toHaveLength(3);
    if (matchMedia("(pointer: fine)").matches) expect(box.height).toBeLessThanOrEqual(24);
    if (!("strip" in trigger.dataset)) expect(box.width).toBeLessThanOrEqual(64);
    expect(window.innerHeight - box.bottom).toBeLessThan(1);
    if (getComputedStyle(trigger).direction === "rtl") expect(box.left).toBeLessThan(16);
    else expect(view.clientWidth - box.right).toBeLessThan(16);
  },
};

/**
 * An accent navigation bar: the bar takes the accent color, and tiles without a picture take a shade of it, so each
 * tile and its label stay readable. The current page keeps an on-accent outline.
 */
export const AccentNavigation: Story = {
  render: () => (
    <AppBar edge="top" label="Views" appearance="accent" defaultOpen sticky trigger={false}>
      {["Day", "Week", "Month"].map((view) => (
        <AppBarNavItem key={view} label={view} href={`#${view.toLowerCase()}`} current={view === "Month"} />
      ))}
    </AppBar>
  ),
  play: async ({ canvas }) => {
    const bar = await canvas.findByRole("dialog", { name: "Views" });
    await waitFor(() => expect(bar.matches(":popover-open")).toBe(true));
    const month = within(bar).getByRole("link", { name: "Month" });
    await expect(month).toHaveAttribute("aria-current", "page");
    const barStyle = getComputedStyle(bar);
    const tileStyle = getComputedStyle(month);
    const label = month.querySelector(".metro-app-bar-nav-item-label");
    if (!label) throw new Error("Expected the tile label.");
    await expect(tileStyle.backgroundColor).not.toBe(barStyle.backgroundColor);
    await expect(getComputedStyle(label).color).toBe(barStyle.color);
    await expect(tileStyle.outlineColor).toBe(barStyle.color);
  },
};
