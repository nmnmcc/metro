import { Button } from "@nmnmcc/metro-controls";
import { Icon } from "@nmnmcc/metro-core";
import { Flyout, Menu, MenuItem } from "@nmnmcc/metro-overlays";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import type { ReactElement } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";

import { AppBar } from "./app-bar.js";
import type { AppBarProps } from "./app-bar.js";
import { AppBarButton, AppBarMenuItem, AppBarToggleButton } from "./commands.js";
import { AppBarNavItem } from "./nav-item.js";

function PhotoCommands(args: AppBarProps): ReactElement {
  const canvas = useRef<HTMLDivElement>(null);
  const [lastCommand, setLastCommand] = useState("No command run");
  return (
    <>
      <h1>Photo library</h1>
      <div ref={canvas} style={{ minBlockSize: 160 }}>
        <Button onClick={() => setLastCommand("Viewing photos")}>View photos</Button>
      </div>
      <output>{lastCommand}</output>
      <AppBar
        {...args}
        canvasRef={canvas}
        start={<AppBarButton label="Select all" icon="check" keepOpen onClick={() => setLastCommand("Selected all")} />}
        create={<AppBarButton label="Add" icon="add" onClick={() => setLastCommand("Added photo")} />}
      >
        <AppBarToggleButton icon="filter" label="Favorites only" />
        <AppBarButton icon="share" label="Share" onClick={() => setLastCommand("Shared photo")} />
        <AppBarButton icon="download" label="Download" onClick={() => setLastCommand("Downloaded photo")} />
        <AppBarButton icon="refresh" label="Refresh" onClick={() => setLastCommand("Refreshed photos")} />
        <AppBarMenuItem label="Export archive" href="#archive" disabled />
        <AppBarMenuItem label="Settings" onClick={() => setLastCommand("Opened settings")} />
      </AppBar>
    </>
  );
}

const meta = {
  title: "Shell/AppBar",
  component: AppBar,
  args: { label: "Photo commands", triggerLabel: "Show photo commands", closeLabel: "Close commands" },
  render: (args) => <PhotoCommands {...args} />,
} satisfies Meta<typeof AppBar>;
export default meta;
type Story = StoryObj<typeof meta>;

function dispatchKeydown(target: HTMLElement, key: string): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

function commandTargets(buttons: HTMLElement[]): DOMRect[] {
  expect(buttons).toHaveLength(5);
  const boxes = buttons.map((button) => button.getBoundingClientRect());
  for (const [index, box] of boxes.entries()) {
    expect(box.width).toBeGreaterThanOrEqual(48);
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(boxes.slice(index + 1).every((other) => other.left - box.right >= 10 || box.left - other.right >= 10)).toBe(
      true,
    );
  }
  return boxes;
}

export const Desktop: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show photo commands" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByRole("dialog", { name: "Photo commands" })).not.toBeInTheDocument();
    canvas.getByRole("button", { name: "View photos" }).focus();
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    const hint = await canvas.findByRole("tooltip");
    await expect(hint).toHaveTextContent("Show photo commands");
    await userEvent.keyboard("{Enter}");
    const bar = await canvas.findByRole("dialog", { name: "Photo commands" });
    const commands = within(bar);
    await waitFor(() => expect(hint).not.toBeVisible());
    const selectAll = commands.getByRole("button", { name: "Select all" });
    await expect(selectAll).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(commands.getByRole("button", { name: "Close commands" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(selectAll).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(canvas.getByText("Selected all")).toBeInTheDocument();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("{Escape}");
    await expect(trigger).toHaveFocus();
    await waitFor(() => expect(bar.matches(":popover-open")).toBe(false));
    canvas.getByRole("button", { name: "View photos" }).focus();
    await waitFor(() => expect(hint).not.toBeVisible());
  },
};

export const KeepTaskFocus: Story = {
  args: { focusOnOpen: false },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show photo commands" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const bar = await canvas.findByRole("dialog", { name: "Photo commands" });
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(bar.matches(":popover-open")).toBe(false));
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const task = canvas.getByRole("button", { name: "View photos" });
    task.focus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(bar.matches(":popover-open")).toBe(false));
    await expect(task).toHaveFocus();
  },
};

export const OppositeEdgeSwipe: Story = {
  args: { defaultOpen: true },
  play: async ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole("button", { name: "Show photo commands" });
    const page = canvas.getByRole("heading", { name: "Photo library" });
    const touch = { pointerId: 1, pointerType: "touch", isPrimary: true, clientX: canvasElement.clientWidth / 2 };
    fireEvent.pointerDown(page, { ...touch, clientY: 1 });
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
    fireEvent.pointerMove(page, { ...touch, clientY: 64 });
    fireEvent.pointerUp(page, { ...touch, clientY: 64 });
    await waitFor(() => expect(canvas.queryByRole("dialog", { name: "Photo commands" })).toBeNull());
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  },
};

export const Snapped: Story = {
  args: { style: { inlineSize: 320 } },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show photo commands" });
    await userEvent.click(trigger);
    const bar = await canvas.findByRole("dialog", { name: "Photo commands" });
    const commands = within(bar);
    const more = commands.getByRole("button", { name: "More options" });
    await waitFor(() => {
      const panel = bar.getBoundingClientRect();
      for (const box of commandTargets(commands.getAllByRole("button"))) {
        expect(box.left).toBeGreaterThanOrEqual(panel.left);
        expect(box.right).toBeLessThanOrEqual(panel.right);
      }
    });
    more.focus();
    await userEvent.keyboard("{ArrowDown}");
    const menu = await commands.findByRole("menu", { name: "More options" });
    const items = within(menu);
    await waitFor(() => expect(items.getByRole("menuitem", { name: "Share" })).toHaveFocus());
    await userEvent.keyboard("{End}");
    await expect(items.getByRole("menuitem", { name: "Settings" })).toHaveFocus();
    const disabled = items.getByRole("menuitem", { name: "Export archive" });
    await expect(disabled).toHaveAttribute("aria-disabled", "true");
    await expect(disabled).not.toHaveAttribute("href");
    await expect(fireEvent.click(disabled)).toBe(false);
    await userEvent.keyboard("{Escape}");
    await expect(more).toHaveFocus();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(commands.getByRole("button", { name: "Close commands" }));
    await expect(trigger).toHaveFocus();
  },
};

export const OverflowPointer: Story = {
  args: { style: { inlineSize: 320 } },
  play: async ({ canvas }) => {
    const browser = await import("vitest/browser").catch(() => null);
    const click = (element: HTMLElement): Promise<void> =>
      browser?.userEvent.click(element) ?? userEvent.click(element);
    const trigger = canvas.getByRole("button", { name: "Show photo commands" });
    await click(trigger);
    const bar = await canvas.findByRole("dialog", { name: "Photo commands" });
    const commands = within(bar);
    const more = commands.getByRole("button", { name: "More options" });
    const next = commands.getByRole("button", { name: "Add" });
    const previous = commands.getByRole("button", { name: "Favorites only" });
    // Safari may skip native buttons unless they are explicitly in the tab order.
    next.tabIndex = 0;
    previous.tabIndex = 0;
    const open = async (): Promise<HTMLElement> => {
      await click(more);
      const menu = await commands.findByRole("menu", { name: "More options" });
      await waitFor(() => expect(within(menu).getByRole("menuitem", { name: "Share" })).toHaveFocus());
      return menu;
    };
    const menu = await open();
    if (!browser) return;
    await browser.userEvent.keyboard("{Tab}");
    await expect(menu.matches(":popover-open")).toBe(false);
    await expect(next).toHaveFocus();

    await open();
    await browser.userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect(menu.matches(":popover-open")).toBe(false);
    await expect(previous).toHaveFocus();
    await expect(bar.matches(":popover-open")).toBe(true);

    const items = within(await open());
    const first = items.getByRole("menuitem", { name: "Share" });
    const refresh = items.getByRole("menuitem", { name: "Refresh" });
    const download = items.getByRole("menuitem", { name: "Download" });
    dispatchKeydown(first, "r");
    const focusedRefresh = document.activeElement === refresh;
    dispatchKeydown(refresh, "Tab");
    dispatchKeydown(more, "ArrowDown");
    await Promise.resolve();
    const focusedFirst = document.activeElement === first;
    dispatchKeydown(first, "d");
    await expect(focusedRefresh).toBe(true);
    await expect(focusedFirst).toBe(true);
    await expect(download).toHaveFocus();
  },
};

export const ResponsiveCommands: Story = {
  args: { style: { inlineSize: 900 } },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show photo commands" }));
    const bar = await canvas.findByRole("dialog", { name: "Photo commands" });
    const commands = within(bar);
    const filter = commands.getByRole("button", { name: "Favorites only" });
    filter.focus();
    await userEvent.keyboard(" ");
    await expect(filter).toHaveAttribute("aria-pressed", "true");

    bar.style.inlineSize = "260px";
    await waitFor(() => expect(filter).not.toBeInTheDocument());
    const more = commands.getByRole("button", { name: "More options" });
    await expect(more).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    const checked = await commands.findByRole("menuitemcheckbox", { name: "Favorites only" });
    await expect(checked).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard(" ");
    await expect(more).toHaveFocus();
    bar.style.inlineSize = "900px";
    await expect(await commands.findByRole("button", { name: "Favorites only" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  },
};

export const PairedBars: Story = {
  render: (args) => (
    <>
      <PhotoCommands {...args} />
      <AppBar edge="top" label="Photo navigation" trigger={false}>
        <AppBarButton icon="search" label="Browse albums" />
      </AppBar>
    </>
  ),
  play: async ({ canvas }) => {
    const platform = Object.getOwnPropertyDescriptor(navigator, "platform");
    const agentData = Object.getOwnPropertyDescriptor(navigator, "userAgentData");
    Object.defineProperty(navigator, "platform", { configurable: true, value: "Win32" });
    Object.defineProperty(navigator, "userAgentData", { configurable: true, value: undefined });
    try {
      const task = canvas.getByRole("button", { name: "View photos" });
      task.focus();
      const shortcut = (): boolean =>
        (document.activeElement ?? task).dispatchEvent(
          new KeyboardEvent("keydown", { key: "z", metaKey: true, bubbles: true, cancelable: true }),
        );
      task.addEventListener("keydown", (event) => event.preventDefault(), { once: true });
      await expect(shortcut()).toBe(false);
      await expect(canvas.queryAllByRole("dialog")).toHaveLength(0);
      await expect(shortcut()).toBe(false);
      const top = await canvas.findByRole("dialog", { name: "Photo navigation" });
      const bottom = await canvas.findByRole("dialog", { name: "Photo commands" });
      await waitFor(() => expect(within(top).getByRole("button", { name: "Browse albums" })).toHaveFocus());
      shortcut();
      await waitFor(() => {
        expect(top.matches(":popover-open")).toBe(false);
        expect(bottom.matches(":popover-open")).toBe(false);
      });
      await expect(task).toHaveFocus();
    } finally {
      if (platform) Object.defineProperty(navigator, "platform", platform);
      else Reflect.deleteProperty(navigator, "platform");
      if (agentData) Object.defineProperty(navigator, "userAgentData", agentData);
      else Reflect.deleteProperty(navigator, "userAgentData");
    }
  },
};

function RouterNavigation(): ReactElement {
  const [page, setPage] = useState("Photos");
  return (
    <>
      <h1>{page}</h1>
      <p id="albums-hint">Albums grouped by month</p>
      <AppBar edge="top" label="Photo navigation" triggerLabel="Show navigation">
        <AppBarButton
          icon={<Icon name="folder" label="Folder" />}
          label="Albums"
          href="#albums"
          data-route="albums"
          aria-describedby="albums-hint"
          onClick={(event) => {
            // A client-side router handles the link itself.
            event.preventDefault();
            setPage("Albums");
          }}
        />
      </AppBar>
    </>
  );
}

/** A link command that a client-side router handles still closes the bar, and keeps its own attributes. */
export const RouterLinks: Story = {
  render: () => <RouterNavigation />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show navigation" }));
    const bar = await canvas.findByRole("dialog", { name: "Photo navigation" });
    const link = within(bar).getByRole("link", { name: "Albums" });
    await expect(link).toHaveAttribute("data-route", "albums");
    await expect(link).toHaveAccessibleDescription("Albums grouped by month");
    await userEvent.click(link);
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Albums");
    await expect(window.location.hash).not.toBe("#albums");
    await waitFor(() => expect(bar.matches(":popover-open")).toBe(false));
  },
};

export const PhoneNavigation: Story = {
  parameters: { platform: "phone" },
  render: () => (
    <AppBar edge="top" label="Views" style={{ inlineSize: 320 }}>
      <AppBarNavItem label="Day" href="#day" current />
      <AppBarNavItem label="Week" href="#week" />
      <AppBarNavItem label="Month" href="#month" aria-disabled="true" />
    </AppBar>
  ),
  play: async ({ canvas }) => {
    const toolbar = await canvas.findByRole("toolbar", { name: "Views" });
    const commands = within(toolbar);
    await expect(commands.getByRole("link", { name: /^day$/iu })).toHaveAttribute("aria-current", "page");
    await expect(commands.getByRole("link", { name: /^week$/iu })).toHaveAttribute("href", "#week");
    await userEvent.click(commands.getByRole("button", { name: "More options" }));
    const more = await canvas.findByRole("group", { name: "More options" });
    const month = within(more).getByRole("link", { name: /^month$/iu });
    await expect(month).toHaveAttribute("aria-disabled", "true");
    await expect(month).not.toHaveAttribute("href");
    await expect(month).toHaveAttribute("tabindex", "0");
    await expect(fireEvent.click(month)).toBe(false);
  },
};

export const Phone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    const toolbar = await canvas.findByRole("toolbar", { name: "Photo commands" });
    const commands = within(toolbar);
    const more = commands.getByRole("button", { name: "More options" });
    await waitFor(() => commandTargets(commands.getAllByRole("button")));
    await expect(commands.getByRole("button", { name: "Add" })).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Settings" })).not.toBeInTheDocument();
    more.focus();
    await userEvent.keyboard("{Enter}");
    await expect(more).toHaveAttribute("aria-expanded", "true");
    const group = await canvas.findByRole("group", { name: "More options" });
    const filter = commands.getByRole("button", { name: "Favorites only" });
    const bar = toolbar.parentElement;
    const label = filter.querySelector<HTMLElement>(".metro-app-bar-button-label");
    if (!bar || !label) throw new Error("Expected the phone bar and its command label.");
    bar.style.setProperty("--metro-caption-size", "1.125rem");
    bar.style.setProperty("--metro-caption-leading", "1.625rem");
    bar.style.maxBlockSize = "15rem";
    await waitFor(() => {
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
      expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
      expect(group.scrollHeight).toBeGreaterThan(group.clientHeight);
    });
    filter.focus();
    await userEvent.keyboard(" ");
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(more).toHaveAttribute("aria-expanded", "true");
    within(group).getByRole("button", { name: "Settings" }).focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText("Opened settings")).toBeInTheDocument();
    await expect(more).toHaveFocus();
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(group).not.toBeVisible());
  },
};

/** A command's flyout and menu render once: the copy that measures overflow leaves its popups out. */
export const CommandPopups: Story = {
  render: function CommandPopups(args) {
    const [sortOpen, setSortOpen] = useState(false);
    return (
      <>
        <h1>Photo library</h1>
        <AppBar {...args} defaultOpen sticky>
          <Flyout
            key="sort"
            title="Sort by"
            open={sortOpen}
            onOpenChange={setSortOpen}
            trigger={<AppBarButton icon="list" label="Sort" keepOpen />}
          >
            <Button onClick={() => setSortOpen(false)}>Date taken</Button>
          </Flyout>
          <Menu key="view" trigger={<AppBarButton icon="document" label="View" keepOpen />}>
            <MenuItem>Details</MenuItem>
            <MenuItem>Thumbnails</MenuItem>
          </Menu>
        </AppBar>
      </>
    );
  },
  play: async ({ canvas, canvasElement }) => {
    const bar = await canvas.findByRole("dialog", { name: "Photo commands" });
    const commands = within(bar);
    await waitFor(() => expect(commands.getByRole("button", { name: "Sort" })).toBeVisible());
    const root = canvasElement.ownerDocument;
    await expect(root.querySelectorAll(".metro-flyout")).toHaveLength(1);
    await expect(root.querySelectorAll(".metro-menu")).toHaveLength(1);
    await userEvent.click(commands.getByRole("button", { name: "Sort" }));
    const flyout = await canvas.findByRole("dialog", { name: "Sort by" });
    await waitFor(() => expect(flyout).toBeVisible());
    await expect(canvas.getAllByRole("dialog", { name: "Sort by" })).toHaveLength(1);
    await userEvent.click(within(flyout).getByRole("button", { name: "Date taken" }));
    await waitFor(() => expect(flyout).not.toBeVisible());
    await userEvent.click(commands.getByRole("button", { name: "View" }));
    await waitFor(() => expect(canvas.getByRole("menuitem", { name: "Details" })).toHaveFocus());
    await expect(canvas.getAllByRole("menuitem", { name: "Details" })).toHaveLength(1);
    await userEvent.keyboard("{Escape}");
  },
};

export const OverflowCommandPopups: Story = {
  ...CommandPopups,
  args: { style: { inlineSize: 160 } },
  play: async ({ canvas }) => {
    const bar = await canvas.findByRole("dialog", { name: "Photo commands" });
    const more = await within(bar).findByRole("button", { name: "More options", expanded: false });
    more.focus();
    await userEvent.keyboard("{ArrowDown}");
    const overflow = await within(bar).findByRole("menu", { name: "More options" });
    const sort = within(overflow).getByRole("menuitem", { name: "Sort" });
    await waitFor(() => expect(sort).toHaveFocus());
    await waitFor(() => expect(more).toHaveAttribute("aria-expanded", "true"));
    await userEvent.keyboard("{Enter}");
    const flyout = await canvas.findByRole("dialog", { name: "Sort by" });
    await waitFor(() => expect(within(flyout).getByRole("button", { name: "Date taken" })).toHaveFocus());
    await expect(overflow.matches(":popover-open")).toBe(true);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(sort).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}{Enter}");
    const viewMenu = await canvas.findByRole("menu", { name: "View" });
    await waitFor(() => expect(within(viewMenu).getByRole("menuitem", { name: "Details" })).toHaveFocus());
    await expect(overflow.matches(":popover-open")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(overflow).getByRole("menuitem", { name: "View" })).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await expect(more).toHaveFocus();
    await waitFor(() => expect(more).toHaveAttribute("aria-expanded", "false"));
  },
};

export const OverflowNavigationFocus: Story = {
  render: () => (
    <>
      <h1>Photo library</h1>
      <AppBar label="Library navigation" edge="top" defaultOpen sticky style={{ inlineSize: 320 }}>
        <AppBarNavItem label="Photos" href="#photos" current />
        <AppBarNavItem label="Albums" href="#albums" onClick={(event) => event.preventDefault()} />
        <AppBarNavItem label="Places" href="#places" />
      </AppBar>
    </>
  ),
  play: async ({ canvas }) => {
    const browser = await import("vitest/browser").catch(() => null);
    const click = (element: HTMLElement): Promise<void> =>
      browser?.userEvent.click(element) ?? userEvent.click(element);
    const bar = await canvas.findByRole("dialog", { name: "Library navigation" });
    const commands = within(bar);
    const more = await commands.findByRole("button", { name: "More options" });
    await click(more);
    const albums = await commands.findByRole("menuitem", { name: "Albums" });
    await waitFor(() => expect(albums).toHaveFocus());
    await click(albums);
    await waitFor(() => expect(more).toHaveFocus());

    bar.style.inlineSize = "600px";
    await waitFor(() => expect(more).not.toBeInTheDocument());
    await expect(commands.getByRole("link", { name: "Photos" })).toHaveFocus();
  },
};

function animationOf(element: Element): Animation {
  const animation = element
    .getAnimations()
    .find(
      (motion) =>
        motion.effect instanceof KeyframeEffect && motion.effect.getKeyframes().some((frame) => "translate" in frame),
    );
  if (!animation) throw new Error("Expected the bar's edge slide.");
  return animation;
}

export const InterruptedDesktop: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Show photo commands" });
    await userEvent.click(trigger);
    const bar = await canvas.findByRole("dialog", { name: "Photo commands" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const entry = animationOf(bar);
      entry.pause();
      entry.currentTime = 70;
      await userEvent.keyboard("{Escape}");
      await expect(trigger).toHaveFocus();
      await expect(bar).toHaveAttribute("inert");
      await expect(bar.matches(":popover-open")).toBe(true);
      const exit = animationOf(bar);
      exit.pause();
      exit.currentTime = 70;
      fireEvent.click(trigger);
      await waitFor(() => expect(exit.playState).toBe("idle"));
      await expect(bar).not.toHaveAttribute("inert");
      await expect(within(bar).getByRole("button", { name: "Select all" })).toHaveFocus();
    }
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(bar.matches(":popover-open")).toBe(false));
    await expect(trigger).toHaveFocus();
  },
};

export const InterruptedPhone: Story = {
  parameters: { platform: "phone" },
  play: async ({ canvas }) => {
    const toolbar = await canvas.findByRole("toolbar", { name: "Photo commands" });
    const bar = toolbar.parentElement;
    if (!bar) throw new Error("Expected the phone bar.");
    const more = within(toolbar).getByRole("button", { name: "More options" });
    await expect(bar.getAnimations()).toHaveLength(0);
    fireEvent.click(more);
    const menu = await canvas.findByRole("group", { name: "More options" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const entry = animationOf(bar);
      entry.pause();
      entry.currentTime = 70;
      fireEvent.click(more);
      await expect(menu).toHaveAttribute("inert");
      await expect(menu).toBeVisible();
      const exit = animationOf(bar);
      exit.pause();
      exit.currentTime = 70;
      fireEvent.click(more);
      await waitFor(() => expect(exit.playState).toBe("idle"));
      await expect(menu).not.toHaveAttribute("inert");
      await expect(more).toHaveAttribute("aria-expanded", "true");
    }
    fireEvent.click(more);
    await waitFor(() => expect(menu).not.toBeVisible());
    await expect(more).toHaveAttribute("aria-expanded", "false");
  },
};

export const MinimizedPhoneFocus: Story = {
  parameters: { platform: "phone" },
  args: { minimized: true },
  play: async ({ canvas }) => {
    const toolbar = await canvas.findByRole("toolbar", { name: "Photo commands" });
    const commands = within(toolbar);
    const more = commands.getByRole("button", { name: "More options" });
    more.focus();
    await userEvent.keyboard("{Enter}");
    const add = await commands.findByRole("button", { name: "Add" });
    add.focus();
    await userEvent.keyboard("{Enter}");
    await expect(more).toHaveFocus();
    await waitFor(() => expect(add).not.toBeVisible());
  },
};
