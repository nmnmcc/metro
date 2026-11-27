import { MetroProvider } from "@nmnmcc/metro-core";
import { Link, Text } from "@nmnmcc/metro-controls";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { Pivot, PivotTab } from "./pivot.js";

function list(names: readonly string[]) {
  return (
    <ul style={{ display: "grid", gap: 12, margin: 0, padding: 0, listStyle: "none" }}>
      {names.map((name) => (
        <li key={name}>
          <Link href={`#${name}`} className="metro-type--subtitle" style={{ color: "var(--metro-text)" }}>
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

const tabs = [
  <PivotTab key="all" value="all" header="all">
    {list(["Ana Trujillo", "Bo Chen", "Chidi Okafor"])}
  </PivotTab>,
  <PivotTab key="unread" value="unread" header="unread">
    {list(["Bo Chen"])}
  </PivotTab>,
  <PivotTab key="flagged" value="flagged" header="flagged">
    <Text as="p">No flagged messages.</Text>
  </PivotTab>,
  <PivotTab key="urgent" value="urgent" header="urgent">
    <Text as="p">Nothing urgent.</Text>
  </PivotTab>,
];

const meta = {
  title: "Navigation/Pivot",
  component: Pivot,
  args: { title: "Mail", children: tabs, onValueChange: fn() },
  parameters: { platform: "phone", layout: "fullscreen" },
  render: (args) => <Pivot {...args} style={{ blockSize: "40rem" }} />,
} satisfies Meta<typeof Pivot>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Waits for running animations so the accessibility check sees the resting colors. */
async function animationsDone(): Promise<void> {
  const timed = document.getAnimations().filter((animation) => animation.timeline === document.timeline);
  await Promise.all(timed.map((animation) => animation.finished.catch(() => undefined)));
}

function order(tab: HTMLElement): number {
  return Number(getComputedStyle(tab).order);
}

/** The selected header is first and in the text color; the others follow, muted. */
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Mail")).toHaveStyle({ textTransform: "uppercase" });
    const all = canvas.getByRole("tab", { name: "all" });
    const unread = canvas.getByRole("tab", { name: "unread" });
    await expect(all).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel", { name: "all" })).toBeVisible();
    expect(getComputedStyle(all).color).not.toBe(getComputedStyle(unread).color);
    expect(all.getBoundingClientRect().left).toBeLessThan(unread.getBoundingClientRect().left);
  },
};

/** Tapping a header switches to it and rotates the strip so it comes first. */
export const TapHeader: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const flagged = canvas.getByRole("tab", { name: "flagged" });
    await userEvent.click(flagged);
    await waitFor(() => expect(flagged).toHaveAttribute("aria-selected", "true"));
    await expect(args.onValueChange).toHaveBeenLastCalledWith("flagged");
    expect(order(flagged)).toBe(0);
    expect(order(canvas.getByRole("tab", { name: "all" }))).toBe(2);
    await waitFor(() => expect(canvas.getByRole("tabpanel", { name: "flagged" })).toBeVisible());
    await animationsDone();
  },
};

/** Tabs pattern keyboard: arrows select with wrap, Home and End jump. */
export const Keyboard: Story = {
  play: async ({ args, canvas, userEvent }) => {
    canvas.getByRole("tab", { name: "all" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(canvas.getByRole("tab", { name: "unread" })).toHaveAttribute("aria-selected", "true"));
    await expect(canvas.getByRole("tab", { name: "unread" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("urgent"));
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("all"));
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("urgent"));
    await userEvent.keyboard("{Home}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("all"));
    await animationsDone();
  },
};

/** A mouse drag moves the content with the pointer; releasing past half a page switches and loops. */
export const SwipeLoop: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const panel = canvas.getByRole("tabpanel", { name: "all" });
    const box = panel.getBoundingClientRect();
    const y = box.top + 100;
    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: panel, coords: { clientX: box.left + 40, clientY: y } },
      { target: panel, coords: { clientX: box.left + 120, clientY: y } },
      { target: panel, coords: { clientX: box.left + 260, clientY: y } },
      { keys: "[/MouseLeft]", target: panel, coords: { clientX: box.left + 300, clientY: y } },
    ]);
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("urgent"));
    await waitFor(() => expect(canvas.getByRole("tab", { name: "urgent" })).toHaveAttribute("aria-selected", "true"));
  },
};

/** Lazy tabs render their content once shown (and next to the selected tab). */
export const Lazy: Story = {
  args: { lazy: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const panels = () =>
      Array.from(canvasElement.querySelectorAll(".metro-pivot-slot:not([inert]) .metro-pivot-panel"));
    expect(panels()[2]?.childElementCount).toBe(0);
    await userEvent.click(canvas.getByRole("tab", { name: "unread" }));
    await waitFor(() => expect(panels()[2]?.childElementCount).toBe(1));
    await animationsDone();
  },
};

/** Desktop: the pivot sits on the page grid with the desktop type ramp. */
export const Desktop: Story = {
  parameters: { platform: "desktop" },
  render: (args) => <Pivot {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "unread" }));
    await waitFor(() => expect(canvas.getByRole("tab", { name: "unread" })).toHaveAttribute("aria-selected", "true"));
    await animationsDone();
  },
};

/** Right to left: headers run from the right; Left arrow selects the next tab. */
export const RightToLeft: Story = {
  render: (args) => (
    <MetroProvider dir="rtl" platform="phone">
      <Pivot {...args} title="البريد" style={{ blockSize: "40rem" }} />
    </MetroProvider>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const all = canvas.getByRole("tab", { name: "all" });
    const unread = canvas.getByRole("tab", { name: "unread" });
    expect(all.getBoundingClientRect().right).toBeGreaterThan(unread.getBoundingClientRect().right);
    all.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith("unread"));
  },
};
