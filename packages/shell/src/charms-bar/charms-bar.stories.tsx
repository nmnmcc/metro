import { Button } from "@nmnmcc/metro-controls";
import { MetroProvider } from "@nmnmcc/metro-core";
import type { Accent } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, userEvent, waitFor } from "storybook/test";
import { CharmsBar } from "./charms-bar.js";
import type { CharmsBarProps } from "./charms-bar.js";
import { ShellProvider, useCharms } from "./shell-provider.js";

function SettingsEntry() {
  const charms = useCharms();
  return <Button onClick={(event) => charms.invoke("settings", event.currentTarget)}>Open shell settings</Button>;
}

function ShellEntries() {
  const [query, setQuery] = useState("");
  const charms = useCharms({
    search: {
      suggest: (text) =>
        ["Canyon", "Coast", "Lake"]
          .filter((name) => name.toLowerCase().startsWith(text.toLowerCase()))
          .map((name) => ({ label: name, value: name.toLowerCase() })),
      onSearch: setQuery,
    },
    devices: { print: false },
  });
  return (
    <div className="sb-metro-stack">
      <div className="sb-metro-actions">
        <Button onClick={charms.show}>Open charms</Button>
        <SettingsEntry />
      </div>
      {query && <p style={{ margin: 0 }}>Search results for {query}</p>}
    </div>
  );
}

const meta = {
  title: "Shell/CharmsBar",
  component: CharmsBar,
  render: (args) => (
    <ShellProvider appName="Photo library">
      <ShellEntries />
      <CharmsBar {...args} />
    </ShellProvider>
  ),
} satisfies Meta<typeof CharmsBar>;

export default meta;
type Story = StoryObj<typeof meta>;

function AccentExample(args: CharmsBarProps) {
  const [accent, setAccent] = useState<Accent>("cobalt");
  return (
    <MetroProvider accent={accent}>
      <ShellProvider appName="Photo library">
        <div className="sb-metro-stack" style={{ justifyItems: "start" }}>
          <Button onClick={() => setAccent("emerald")}>Change accent</Button>
          <ShellEntries />
        </div>
        <CharmsBar {...args} />
      </ShellProvider>
    </MetroProvider>
  );
}

/** The charms surfaces follow the page accent as it changes. */
export const ChangingAccent: Story = {
  render: (args) => <AccentExample {...args} />,
  play: async ({ canvas, canvasElement }) => {
    const surface = canvasElement.querySelector(".metro-shell-surfaces");
    if (!surface) throw new Error("Expected the charms surfaces.");
    const accent = () => getComputedStyle(surface).getPropertyValue("--metro-accent").trim();
    await waitFor(() => expect(accent()).toBe("#0050ef"));
    await userEvent.click(canvas.getByRole("button", { name: "Change accent" }));
    await waitFor(() => expect(accent()).toBe("#008a00"));
  },
};

/** The toolbar has one tab stop, restores focus on Escape, and appears only as a visual hint in the hot corner. */
export const Default: Story = {
  play: async ({ canvas }) => {
    expect(canvas.queryByRole("toolbar", { name: "Charms" })).not.toBeInTheDocument();
    expect(canvas.queryByRole("group", { name: "Date and time" })).not.toBeInTheDocument();
    const trigger = canvas.getByRole("button", { name: "Open charms" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const bar = await canvas.findByRole("toolbar", { name: "Charms" });
    const search = canvas.getByRole("button", { name: "Search" });
    const devices = canvas.getByRole("button", { name: "Devices" });
    expect(search).toHaveFocus();
    expect(bar.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
    await waitFor(() => expect(canvas.getByRole("group", { name: "Date and time" })).toBeVisible());
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(devices).toHaveFocus();
    expect(devices).toHaveAttribute("tabindex", "0");
    await userEvent.keyboard("{End}");
    expect(canvas.getByRole("button", { name: /^Settings$/u })).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(search).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
    await waitFor(() => expect(bar.matches(":popover-open")).toBe(false));

    const { ownerDocument } = bar;
    const width = ownerDocument.documentElement.clientWidth;
    const end = ownerDocument.dir === "rtl" ? 1 : width - 1;
    fireEvent.pointerMove(ownerDocument, { pointerType: "mouse", clientX: end, clientY: 1 });
    await waitFor(() => expect(bar).toHaveAttribute("data-mode", "hint"));
    expect(bar).toHaveAttribute("inert");
    expect(canvas.queryByRole("toolbar", { name: "Charms" })).not.toBeInTheDocument();
    fireEvent.pointerMove(ownerDocument, { pointerType: "mouse", clientX: end, clientY: 60 });
    await waitFor(() => expect(bar).toHaveAttribute("data-mode", "open"));
    expect(bar).not.toHaveAttribute("inert");
    fireEvent.pointerMove(ownerDocument, { pointerType: "mouse", clientX: width / 2, clientY: 60 });
    await waitFor(() => expect(bar).toHaveAttribute("data-mode", "hidden"));
    expect(trigger).toHaveFocus();
  },
};

/** An exiting hint keeps its glyph-only appearance, and reopening reverses a slide in progress. */
export const InterruptedBar: Story = {
  play: async ({ canvas, canvasElement }) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bar = canvasElement.querySelector<HTMLElement>(".metro-charms");
    const label = bar?.querySelector(".metro-charm-label");
    if (!bar || !label) throw new Error("Expected the charms bar and its labels.");
    const trigger = canvas.getByRole("button", { name: "Open charms" });
    const { ownerDocument } = bar;
    const width = ownerDocument.documentElement.clientWidth;
    const end = ownerDocument.dir === "rtl" ? 1 : width - 1;
    fireEvent.pointerMove(ownerDocument, { pointerType: "mouse", clientX: end, clientY: 1 });
    await waitFor(() => expect(bar).toHaveAttribute("data-mode", "hint"));
    for (const animation of bar.getAnimations()) animation.finish();
    fireEvent.pointerMove(ownerDocument, { pointerType: "mouse", clientX: width / 2, clientY: 60 });
    await waitFor(() => expect(bar).toHaveAttribute("data-mode", "hidden"));
    expect(bar.matches(":popover-open")).toBe(true);
    expect(getComputedStyle(label).visibility).toBe("hidden");
    for (const animation of bar.getAnimations()) animation.finish();
    expect(getComputedStyle(bar).opacity).toBe("0");
    await waitFor(() => expect(bar.matches(":popover-open")).toBe(false));

    trigger.focus();
    fireEvent.click(trigger);
    await waitFor(() => expect(bar).toHaveAttribute("data-mode", "open"));
    for (const animation of bar.getAnimations()) animation.finish();
    fireEvent.keyDown(bar, { key: "Escape" });
    await waitFor(() => expect(bar).toHaveAttribute("data-mode", "hidden"));
    const slide = bar
      .getAnimations()
      .find(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.getKeyframes().some((frame) => "translate" in frame),
      );
    if (!slide) throw new Error("Expected the charms exit slide.");
    slide.pause();
    slide.currentTime = 100;
    expect(bar.matches(":popover-open")).toBe(true);
    expect(bar).toHaveAttribute("inert");
    expect(trigger).toHaveFocus();

    fireEvent.click(trigger);
    await waitFor(() => expect(slide.playState).toBe("idle"));
    await waitFor(() => expect(bar.getAnimations()).toHaveLength(0));
    expect(bar.matches(":popover-open")).toBe(true);
    expect(bar).not.toHaveAttribute("inert");
    expect(canvas.getByRole("button", { name: "Search" })).toHaveFocus();

    fireEvent.keyDown(bar, { key: "Escape" });
    await waitFor(() => expect(bar).toHaveAttribute("data-mode", "hidden"));
    for (const animation of bar.getAnimations()) animation.finish();
    const bounds = bar.getBoundingClientRect();
    if (ownerDocument.dir === "rtl") expect(bounds.right).toBeLessThanOrEqual(0);
    else expect(bounds.left).toBeGreaterThanOrEqual(width);
    await waitFor(() => expect(bar.matches(":popover-open")).toBe(false));
  },
};

/** In-pane navigation and changing notification settings each keep a usable focus stop. */
export const PermissionsAndNotifications: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Open shell settings" });
    await userEvent.click(trigger);
    const permissions = await canvas.findByRole("button", { name: "Permissions" });
    expect(permissions).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const permissionPane = await canvas.findByRole("dialog", { name: "Permissions" });
    expect(permissionPane).toHaveAttribute("open");
    expect(canvas.getByRole("button", { name: "Back" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(canvas.getByRole("button", { name: "Permissions" })).toHaveFocus();

    canvas.getByRole("button", { name: "Hide for 3 hours" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(canvas.getByRole("button", { name: "Show notifications" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(canvas.getByRole("button", { name: "Hide for 1 hour" })).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: /^Close$/u }));
    await waitFor(() => {
      expect(canvas.queryByRole("dialog")).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });
  },
};

/** The search pane focuses the box, navigates suggestions, and returns to the toolbar's trigger. */
export const Search: Story = {
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Open charms" });
    await userEvent.click(trigger);
    expect(canvas.getByRole("button", { name: "Search" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const searchBox = await canvas.findByRole("searchbox", { name: "Search" });
    expect(searchBox).toHaveFocus();
    await userEvent.keyboard("c");
    const first = await canvas.findByRole("button", { name: "Canyon" });
    await userEvent.keyboard("{ArrowDown}");
    expect(first).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(searchBox).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(canvas.getByText("Search results for coast")).toBeInTheDocument();
    await waitFor(() => {
      expect(canvas.queryByRole("dialog")).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });
  },
};

/** The settings content remains in the modal during exit and survives a rapid reopen. */
export const InterruptedSettings: Story = {
  args: { hotCorners: false },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole("button", { name: "Open shell settings" });
    await userEvent.click(trigger);
    const pane = await canvas.findByRole("dialog", { name: "Settings" });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const entering = pane.getAnimations().at(0);
      if (!entering) throw new Error("Expected the shell settings to slide in.");
      entering.pause();
      entering.currentTime = 80;
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(entering.playState).toBe("idle"));
      expect(pane).toHaveAttribute("open");
      expect(pane).toHaveAttribute("inert");
      expect(pane.querySelector("h2")).toHaveTextContent("Settings");
      const leaving = pane.getAnimations().at(0);
      if (!leaving) throw new Error("Expected the shell settings to slide out.");
      leaving.pause();
      leaving.currentTime = 60;
      fireEvent.click(trigger);
      await waitFor(() => expect(leaving.playState).toBe("idle"));
      await waitFor(() => expect(pane.getAnimations()).toHaveLength(0));
      expect(pane).toHaveAttribute("open");
      expect(pane).not.toHaveAttribute("inert");
    }
    await userEvent.keyboard("{Escape}");
    await waitFor(() => {
      expect(pane).not.toHaveAttribute("open");
      expect(pane).toBeEmptyDOMElement();
      expect(trigger).toHaveFocus();
    });
  },
};
