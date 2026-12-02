import { Link, Text, TextField } from "@nmnmcc/metro-controls";
import { MetroProvider } from "@nmnmcc/metro-core";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useCallback, useEffect, useState } from "react";
import type { ReactElement } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { Pivot, PivotTab } from "./pivot.js";
import type { PivotProps } from "./pivot.js";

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

function scrollerFor(canvasElement: HTMLElement): HTMLElement {
  const scroller = canvasElement.querySelector<HTMLElement>(".metro-pivot-scroller");
  if (!scroller) throw new Error("Pivot scroller did not render");
  return scroller;
}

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
  await Promise.allSettled(timed.map((animation) => animation.finished));
}

function order(tab: HTMLElement): number {
  return Number(getComputedStyle(tab).order);
}

/** The selected header is first and in the text color; the others follow, muted. */
export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("Mail")).toHaveStyle({ textTransform: "uppercase" });
    const all = canvas.getByRole("tab", { name: "all" });
    const unread = canvas.getByRole("tab", { name: "unread" });
    await expect(all).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel", { name: "all" })).toBeVisible();
    expect(getComputedStyle(all).color).not.toBe(getComputedStyle(unread).color);
    expect(all.getBoundingClientRect().left).toBeLessThan(unread.getBoundingClientRect().left);
    expect(canvasElement.querySelector(".metro-pivot")?.getAnimations({ subtree: true })).toHaveLength(0);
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

/** Rapid keyboard input activates the incoming panel before Tab advances into it. */
export const RapidKeyboard: Story = {
  args: {
    children: [
      <PivotTab key="all" value="all" header="all">
        <Text as="p">All messages.</Text>
      </PivotTab>,
      tabs[1],
      tabs[2],
      tabs[3],
    ],
  },
  play: async ({ canvas, userEvent }) => {
    const all = canvas.getByRole("tab", { name: "all" });
    const unread = canvas.getByRole("tab", { name: "unread" });
    all.focus();
    await userEvent.keyboard("{ArrowLeft}{ArrowRight}{ArrowRight}{Tab}");
    await expect(unread).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel", { name: "unread" })).toHaveFocus();
    await userEvent.keyboard("{Tab}");
    await expect(canvas.getByRole("tabpanel", { name: "unread" }).querySelector("a")).toHaveFocus();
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

/** With two tabs, dragging forward settles on the next real slot without reversing through the wrap copy. */
export const TwoTabSwipe: Story = {
  args: { children: tabs.slice(0, 2) },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const scroller = scrollerFor(canvasElement);
    const panel = canvas.getByRole("tabpanel", { name: "all" });
    const box = scroller.getBoundingClientRect();
    const start = scroller.scrollLeft;
    const x = box.left + box.width * 0.85;
    const y = box.top + 100;
    const positions: number[] = [];
    const remember = () => positions.push(scroller.scrollLeft);
    scroller.addEventListener("scroll", remember);
    try {
      await userEvent.pointer([
        { keys: "[MouseLeft>]", target: panel, coords: { clientX: x, clientY: y } },
        { target: panel, coords: { clientX: x - box.width * 0.3, clientY: y } },
        { target: panel, coords: { clientX: x - box.width * 0.6, clientY: y } },
        { keys: "[/MouseLeft]", target: panel, coords: { clientX: x - box.width * 0.6, clientY: y } },
      ]);
      await waitFor(() => expect(canvas.getByRole("tab", { name: "unread" })).toHaveAttribute("aria-selected", "true"));
      expect(positions.length).toBeGreaterThan(0);
      expect(Math.min(...positions)).toBeGreaterThanOrEqual(start - 1);
      await waitFor(() => expect(Math.abs(scroller.scrollLeft - start - box.width)).toBeLessThanOrEqual(1));
    } finally {
      scroller.removeEventListener("scroll", remember);
    }
  },
};

/** Pointer capture cannot pull a second page into view in a single drag. */
export const LongMouseDrag: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const scroller = scrollerFor(canvasElement);
    const panel = canvas.getByRole("tabpanel", { name: "all" });
    const box = scroller.getBoundingClientRect();
    const start = scroller.scrollLeft;
    const x = box.left + box.width * 0.9;
    const y = box.top + 100;
    const pastNext = x - box.width * 1.5;

    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: panel, coords: { clientX: x, clientY: y } },
      { target: panel, coords: { clientX: pastNext, clientY: y } },
    ]);
    expect(scroller.scrollLeft).toBeLessThanOrEqual(start + scroller.clientWidth + 1);
    await userEvent.pointer({ keys: "[/MouseLeft]", target: panel, coords: { clientX: pastNext, clientY: y } });
    await waitFor(() => expect(canvas.getByRole("tab", { name: "unread" })).toHaveAttribute("aria-selected", "true"));
  },
};

/** A gesture uses the current header width after text scales independently of the viewport. */
export const HeaderResize: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const scroller = scrollerFor(canvasElement);
    const panel = canvas.getByRole("tabpanel", { name: "all" });
    const tabList = canvas.getByRole("tablist");
    const all = canvas.getByRole("tab", { name: "all" });
    const initialWidth = all.offsetWidth;
    tabList.style.setProperty("--metro-header-size", "2rem");
    expect(all.offsetWidth).toBeLessThan(initialWidth);
    const box = scroller.getBoundingClientRect();
    const x = box.left + box.width * 0.9;
    const y = box.top + 100;
    const moveX = x - scroller.clientWidth / 4;

    await userEvent.pointer([
      { keys: "[MouseLeft>]", target: panel, coords: { clientX: x, clientY: y } },
      { target: panel, coords: { clientX: moveX, clientY: y } },
    ]);
    await waitFor(() => expect(Number(tabList.style.translate.split("px", 1)[0])).toBeCloseTo(-all.offsetWidth / 4, 0));
    await userEvent.pointer({ keys: "[/MouseLeft]", target: panel, coords: { clientX: moveX, clientY: y } });
    await waitFor(() => expect(scroller).not.toHaveAttribute("data-metro-settling"));
  },
};

/** A controlled Pivot restores the selected panel and keeps focus when a navigation request is declined. */
export const Controlled: Story = {
  args: { value: "all", onValueChange: fn() },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const all = canvas.getByRole("tab", { name: "all" });
    all.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("unread");
    await expect(all).toHaveAttribute("aria-selected", "true");
    await expect(all).toHaveFocus();

    const scroller = scrollerFor(canvasElement);
    const start = scroller.scrollLeft;
    scroller.scrollBy({ left: scroller.clientWidth, behavior: "instant" });
    await waitFor(() => expect(args.onValueChange).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(Math.abs(scroller.scrollLeft - start)).toBeLessThanOrEqual(1));
    await expect(canvas.getByRole("tabpanel", { name: "all" })).not.toHaveAttribute("inert");
    await expect(all).toHaveFocus();
  },
};

/** A native snap leaves keyboard focus on the visible tab. */
export const SwipeWithFocusedHeader: Story = {
  play: async ({ canvas, canvasElement }) => {
    canvas.getByRole("tab", { name: "all" }).focus();
    const scroller = scrollerFor(canvasElement);
    scroller.scrollBy({ left: scroller.clientWidth, behavior: "instant" });

    const unread = canvas.getByRole("tab", { name: "unread" });
    await waitFor(() => expect(unread).toHaveAttribute("aria-selected", "true"));
    await expect(unread).toHaveFocus();
  },
};

function ExternallyControlledPivot(args: PivotProps): ReactElement {
  const [selection, setSelection] = useState("all");
  return (
    <>
      <Pivot {...args} value={selection} onValueChange={setSelection} style={{ blockSize: "24rem" }} />
      <button type="button" onClick={() => setSelection("unread")}>
        Select unread
      </button>
    </>
  );
}

/** An external value change recovers focus when it makes the focused panel inert. */
export const ExternalSelection: Story = {
  render: (args) => <ExternallyControlledPivot {...args} />,
  play: async ({ canvas }) => {
    canvas.getByRole("link", { name: "Ana Trujillo" }).focus();
    canvas.getByRole("button", { name: "Select unread" }).click();

    const unread = canvas.getByRole("tab", { name: "unread" });
    await waitFor(() => expect(unread).toHaveAttribute("aria-selected", "true"));
    await expect(unread).toHaveFocus();
  },
};

/** Long labels and scrollable content stay reachable on a narrow phone without a visual title. */
export const NarrowUntitled: Story = {
  args: {
    title: undefined,
    label: "Mail",
    defaultValue: "removed-tab",
    children: [
      <PivotTab value="inbox" key="inbox" header="Alle eingegangenen Nachrichten">
        {list(Array.from({ length: 20 }, (_, index) => `Message ${index + 1}`))}
      </PivotTab>,
      <PivotTab value="sent" key="sent" header="Gesendet">
        <Text as="p">No sent messages.</Text>
      </PivotTab>,
    ],
  },
  render: (args) => (
    <div style={{ inlineSize: "min(100%, 320px)" }}>
      <Pivot {...args} style={{ blockSize: "9rem" }} />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const inbox = canvas.getByRole("tab", { name: "Alle eingegangenen Nachrichten" });
    const panel = canvas.getByRole("tabpanel", { name: "Alle eingegangenen Nachrichten" });
    const scroller = scrollerFor(canvasElement);
    const tabList = canvas.getByRole("tablist", { name: "Mail" });
    await expect(tabList).toBeVisible();
    await expect(inbox).toHaveAttribute("aria-selected", "true");
    await expect(panel).not.toHaveAttribute("inert");
    expect(scroller.clientWidth).toBeLessThanOrEqual(320);
    expect(inbox.getBoundingClientRect().width).toBeLessThanOrEqual(scroller.clientWidth);
    const pivot = scroller.parentElement;
    if (!pivot) throw new Error("Missing Pivot container");
    const bounds = pivot.getBoundingClientRect();
    expect(tabList.getBoundingClientRect().top).toBeGreaterThanOrEqual(bounds.top);
    expect(tabList.getBoundingClientRect().bottom).toBeLessThanOrEqual(bounds.bottom);
    expect(panel.clientHeight).toBeGreaterThanOrEqual(48);
    expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
    panel.scrollTop = panel.scrollHeight;
    expect(panel.scrollTop).toBeGreaterThan(0);
  },
};

interface BillingFieldProps {
  readonly name: string;
  readonly label: string;
  readonly initialValue: string;
  readonly onMount: () => void;
}

function BillingField({ name, label, initialValue, onMount }: BillingFieldProps): ReactElement {
  useEffect(onMount, [onMount]);
  return <TextField id={`billing-${name}`} name={name} label={label} defaultValue={initialValue} />;
}

function BillingForm(): ReactElement {
  const [count, setCount] = useState(0);
  const onMount = useCallback(() => setCount((current) => current + 1), []);
  return (
    <form aria-label="Billing details">
      <Pivot title="Billing" defaultValue="address" style={{ blockSize: "24rem" }}>
        <PivotTab value="customer" header="customer">
          <BillingField name="name" label="Full name" initialValue="Ada Lovelace" onMount={onMount} />
        </PivotTab>
        <PivotTab value="address" header="address">
          <BillingField name="postalCode" label="Postcode" initialValue="WC2" onMount={onMount} />
        </PivotTab>
      </Pivot>
      <output aria-label="Loaded billing fields">{count}</output>
    </form>
  );
}

/** Wrapping a form keeps one mount, one authored ID, one submitted value and the native label target. */
export const FormInLoop: Story = {
  render: () => <BillingForm />,
  play: async ({ canvas, userEvent }) => {
    const form = canvas.getByRole("form", { name: "Billing details" });
    if (!(form instanceof HTMLFormElement)) throw new TypeError("Billing form did not render");
    const postcode = canvas.getByRole("textbox", { name: "Postcode" });
    await expect(canvas.getByLabelText("Loaded billing fields")).toHaveTextContent("2");
    expect(form.querySelectorAll("#billing-postalCode")).toHaveLength(1);
    await userEvent.click(canvas.getByText("Postcode"));
    await expect(postcode).toHaveFocus();
    await userEvent.clear(postcode);
    await userEvent.type(postcode, "WC1");
    expect(Array.from(new FormData(form).entries())).toEqual([
      ["name", "Ada Lovelace"],
      ["postalCode", "WC1"],
    ]);
    await userEvent.click(canvas.getByRole("tab", { name: "address" }));
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    await expect(postcode).toHaveValue("WC1");
    await expect(canvas.getByLabelText("Loaded billing fields")).toHaveTextContent("2");
    await animationsDone();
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
